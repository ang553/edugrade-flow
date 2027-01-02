import crypto from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { applyDistributionToScale, getGradeScaleConfig, validateEvaluationDistribution, validateGradeEntry, validateSubmissionEntries } from "../domain/academic";
import { extractDatabaseErrorMessage, type AppDatabase } from "./client";
import { captureSubmissions, gradeEntries, users } from "./schema";

export type AdminValidationReader = Pick<AppDatabase, "query">;
type Reader = AdminValidationReader;
type ValidationTransaction = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export class AdminValidationError extends Error {
  constructor(public readonly code: string, public readonly statusCode: 400 | 401 | 403 | 404 | 409 | 422, message: string, public readonly reasons: string[] = []) {
    super(message);
    this.name = "AdminValidationError";
  }
}

export async function requireActiveAdmin(db: Reader, actorUserId: string) {
  if (typeof actorUserId !== "string" || !actorUserId.trim()) throw new AdminValidationError("UNAUTHORIZED", 401, "Se requiere una cuenta administrativa activa.");
  const actor = await db.query.users.findFirst({ where: eq(users.id, actorUserId), columns: { id: true, role: true, isActive: true, banned: true } });
  if (!actor || !actor.isActive || actor.banned) throw new AdminValidationError("UNAUTHORIZED", 401, "Se requiere una cuenta administrativa activa.");
  if (actor.role !== "admin") throw new AdminValidationError("FORBIDDEN", 403, "Solo Secretaría Académica puede validar una entrega.");
}

export async function loadAdminValidationContext(db: Reader, submissionId: string) {
  const submission = await db.query.captureSubmissions.findFirst({ where: eq(captureSubmissions.id, submissionId) });
  if (!submission) throw new AdminValidationError("SUBMISSION_NOT_FOUND", 404, "La entrega solicitada no existe.");
  // Deliberately no capture_windows: closing a teacher window does not revoke review.
  const [assignments, cycles, terms, subjects, teachers, groups, levels, students, enrollments, scales, entries] = await Promise.all([
    db.query.teacherAssignments.findMany(), db.query.schoolCycles.findMany(), db.query.terms.findMany(),
    db.query.subjects.findMany(), db.query.teachers.findMany({ columns: { id: true, userId: true } }),
    db.query.officialGroups.findMany(), db.query.englishLevels.findMany(),
    db.query.students.findMany({ columns: { id: true, cycleId: true, officialGroupId: true, isActive: true } }),
    db.query.englishLevelEnrollments.findMany(), db.query.gradeScales.findMany(),
    db.query.gradeEntries.findMany({ where: eq(gradeEntries.submissionId, submission.id) }),
  ]);
  const assignment = assignments.find((a) => a.id === submission.assignmentId);
  const cycle = cycles.find((c) => c.id === submission.cycleId);
  const term = terms.find((t) => t.id === submission.termId);
  const subject = subjects.find((s) => s.id === assignment?.subjectId);
  const teacher = teachers.find((t) => t.id === assignment?.teacherId);
  const group = groups.find((g) => g.id === assignment?.officialGroupId);
  const level = levels.find((l) => l.id === assignment?.englishLevelId);
  const scale = scales.find((s) => s.academicLevel === subject?.level);
  const relevantEnrollments = enrollments.filter((e) => e.cycleId === submission.cycleId && e.isActive && (e.englishLevelId === assignment?.englishLevelId || entries.some((r) => r.studentId === e.studentId)));
  const expected = students.filter((s) => s.cycleId === submission.cycleId && s.isActive && groups.some((g) => g.id === s.officialGroupId && g.isActive && g.cycleId === submission.cycleId && g.level === subject?.level) && (
    subject?.isEnglish ? relevantEnrollments.some((e) => e.studentId === s.id && e.englishLevelId === assignment?.englishLevelId) : s.officialGroupId === assignment?.officialGroupId
  ));
  const relatedStudentIds = new Set([...expected.map((s) => s.id), ...entries.map((e) => e.studentId)]);
  const relatedStudents = students.filter((s) => relatedStudentIds.has(s.id)).sort((a, b) => a.id.localeCompare(b.id));
  const relatedGroupIds = new Set([group?.id, ...relatedStudents.map((s) => s.officialGroupId), ...entries.map((e) => e.officialGroupId)]);
  const relatedGroups = groups.filter((g) => relatedGroupIds.has(g.id)).sort((a, b) => a.id.localeCompare(b.id));
  const contextualGrades = subject ? await db.query.gradeEntries.findMany({ where: and(eq(gradeEntries.cycleId, submission.cycleId), eq(gradeEntries.termId, submission.termId), eq(gradeEntries.subjectId, subject.id)) }) : [];
  const collisions = contextualGrades.filter((e) => e.submissionId !== submission.id && relatedStudentIds.has(e.studentId)).sort((a, b) => a.id.localeCompare(b.id));
  entries.sort((a, b) => a.id.localeCompare(b.id));
  const version = crypto.createHash("sha256").update(JSON.stringify({
    submission, assignment, cycle, term, subject, teacher, group, level, scale, entries,
    students: relatedStudents, groups: relatedGroups,
    enrollments: subject?.isEnglish ? relevantEnrollments.sort((a, b) => a.id.localeCompare(b.id)) : [], collisions,
  })).digest("hex");
  const reasons: string[] = [];
  if (submission.status !== "submitted") reasons.push(submission.status === "validated" ? "Esta entrega ya está validada." : "Solo una entrega enviada puede validarse.");
  if (submission.status === "submitted" && (submission.validatedAt !== null || submission.validatedBy !== null)) reasons.push("La entrega contiene datos de una validación previa incompatibles con su estado enviado.");
  if (!submission.submittedAt || !Number.isFinite(Date.parse(submission.submittedAt)) || !submission.submittedBy || submission.submittedBy !== teacher?.userId) reasons.push("La autoría o fecha de envío no corresponde a la entrega docente.");
  if (!cycle?.isActive || !term || term.cycleId !== cycle.id || term.status !== "active") reasons.push("La validación ordinaria requiere ciclo y trimestre activos y coherentes.");
  if (!assignment || assignment.cycleId !== submission.cycleId || !subject?.isActive || !teacher) reasons.push("La asignación, materia o docente no corresponde al contexto de la entrega.");
  if (subject?.isEnglish) {
    if (assignment?.officialGroupId !== null || !level?.isActive || level.cycleId !== submission.cycleId || level.level !== subject.level) reasons.push("El nivel de Inglés no corresponde a la asignación y su ciclo.");
  } else if (!group?.isActive || assignment?.englishLevelId !== null || group.cycleId !== submission.cycleId || group.level !== subject?.level) reasons.push("El grupo oficial no corresponde a la asignación y su ciclo.");
  const expectedIds = new Set(expected.map((s) => s.id));
  const missingStudents = expected.filter((s) => !entries.some((e) => e.studentId === s.id)).length;
  const unexpectedRows = entries.filter((e) => !expectedIds.has(e.studentId)).length;
  if (expectedIds.size === 0 || entries.length !== expectedIds.size || missingStudents > 0 || unexpectedRows > 0) reasons.push(`La matrícula actual tiene ${expectedIds.size} alumnos y la entrega ${entries.length} filas: faltan ${missingStudents} alumnos y ${unexpectedRows} filas ya no corresponden a la lista actual. No se borrarán ni reasignarán alumnos.`);
  if (collisions.length > 0 || new Set(entries.map((e) => e.studentId)).size !== entries.length) reasons.push("Existen calificaciones duplicadas o registradas en otra entrega.");
  if (entries.some((e) => {
    const student = relatedStudents.find((s) => s.id === e.studentId);
    return e.cycleId !== submission.cycleId || e.termId !== submission.termId || e.subjectId !== assignment?.subjectId || e.teacherId !== assignment?.teacherId || !student || student.cycleId !== submission.cycleId || e.englishLevelId !== (subject?.isEnglish ? assignment?.englishLevelId : null);
  })) reasons.push("Hay discrepancias en el ciclo, trimestre, asignación o autoría de las calificaciones.");
  const changedGroups = entries.filter((e) => relatedStudents.some((s) => s.id === e.studentId && s.officialGroupId !== e.officialGroupId)).length;
  if (changedGroups > 0) reasons.push(`${changedGroups} filas tienen un grupo oficial distinto del actual. No se reasignarán alumnos ni se modificarán las calificaciones.`);
  const standardMin = subject?.level === "secundaria" ? 1 : 0;
  const standardMax = subject?.level === "secundaria" ? 10 : 100;
  if (!scale || scale.minGrade !== standardMin || scale.maxGrade !== standardMax || (scale.suspiciousLowThreshold !== null && (!Number.isFinite(scale.suspiciousLowThreshold) || scale.suspiciousLowThreshold < standardMin || scale.suspiciousLowThreshold > standardMax))) reasons.push("La escala persistida no es válida para el nivel educativo.");
  if (scale && subject) {
    const baseScale = getGradeScaleConfig(subject.level, { minGrade: scale.minGrade, maxGrade: scale.maxGrade, decimalsAllowed: scale.decimalsAllowed, suspiciousLowThreshold: scale.suspiciousLowThreshold });
    const distribution = validateEvaluationDistribution({ participation: submission.participationMax, project: submission.projectMax, assignments: submission.assignmentsMax, exam: submission.examMax }, baseScale);
    if (!distribution.isValid || !distribution.normalizedDistribution) reasons.push("La distribución guardada está incompleta o no suma el máximo de la escala.");
    else {
      const effectiveScale = applyDistributionToScale(baseScale, distribution.normalizedDistribution);
      const candidates = entries.map((e) => ({ id: e.id, cycleId: e.cycleId, termId: e.termId, studentId: e.studentId, officialGroupId: e.officialGroupId, subjectId: e.subjectId, teacherId: e.teacherId, englishLevelId: e.englishLevelId, absences: e.absences, participation: e.participation, project: e.project, assignments: e.assignments, exam: e.exam, recordedFinalGrade: e.finalGrade, scaleConfirmed: e.scaleConfirmed, status: e.status, isEnglish: subject.isEnglish }));
      const report = validateSubmissionEntries(candidates, [...expectedIds], { scale: effectiveScale, requireMetadata: true });
      if (!report.canSubmit || candidates.some((e) => validateGradeEntry(e, effectiveScale, { requireMetadata: true }).status !== "ready")) reasons.push("Hay criterios, faltas, sumas o confirmaciones de escala pendientes o inválidos.");
    }
  }
  if (entries.some((e) => e.finalGrade === null || !Number.isFinite(e.finalGrade))) reasons.push("Falta una calificación final registrada válida.");
  if (entries.some((e) => e.absences === null || !Number.isInteger(e.absences) || e.absences < 0)) reasons.push("Las inasistencias deben estar registradas como enteros no negativos.");
  if (entries.some((e) => !["ready", "scale_warning"].includes(e.status))) reasons.push("Hay estados de fila incompatibles con una entrega enviada pendiente de validación.");
  return { submission, entries, version, reasons: [...new Set(reasons)], label: `${subject?.name ?? "Materia no disponible"} · ${subject?.level === "secundaria" ? "Secundaria" : subject?.level === "preparatoria" ? "Preparatoria" : "Nivel educativo no disponible"} · ${subject?.isEnglish ? level?.name ?? "Nivel no disponible" : group?.name ?? "Grupo no disponible"} · ${term?.name ?? "Trimestre no disponible"} · ${cycle?.name ?? "Ciclo no disponible"}` };
}

/** Shared transition: the caller owns the write transaction and all eligibility checks. */
export async function persistAdminValidation(tx: ValidationTransaction, context: Awaited<ReturnType<typeof loadAdminValidationContext>>, actorUserId: string, nowIso: string) {
  const updated = await tx.update(captureSubmissions).set({ status: "validated", validatedAt: nowIso, validatedBy: actorUserId, updatedAt: nowIso }).where(and(eq(captureSubmissions.id, context.submission.id), eq(captureSubmissions.status, "submitted"), context.submission.updatedAt === null ? isNull(captureSubmissions.updatedAt) : eq(captureSubmissions.updatedAt, context.submission.updatedAt))).returning({ id: captureSubmissions.id });
  if (updated.length !== 1) throw new AdminValidationError("STALE_REVIEW", 409, "La entrega cambió. Actualiza el detalle.");
  const changedRows = await tx.update(gradeEntries).set({ status: "validated", updatedAt: nowIso }).where(and(eq(gradeEntries.submissionId, context.submission.id), inArray(gradeEntries.id, context.entries.map((e) => e.id)))).returning({ id: gradeEntries.id });
  if (changedRows.length !== context.entries.length) throw new AdminValidationError("STALE_REVIEW", 409, "Cambió el conjunto de calificaciones. Actualiza el detalle.");
}

export async function getAdminValidationPreview(db: Reader, actorUserId: string, submissionId: string) {
  await requireActiveAdmin(db, actorUserId);
  const context = await loadAdminValidationContext(db, submissionId);
  const responsible = context.submission.validatedBy ? await db.query.users.findFirst({ where: eq(users.id, context.submission.validatedBy), columns: { name: true } }) : undefined;
  return { version: context.version, canValidate: context.reasons.length === 0, reasons: context.reasons, validatedAt: context.submission.validatedAt, validatedBy: context.submission.validatedBy, validatedByName: responsible?.name ?? null };
}

export type AdminValidationPreview = Awaited<ReturnType<typeof getAdminValidationPreview>>;
export type ValidateAdminSubmissionParams = { actorUserId: string; submissionId: string; expectedVersion: string; confirmed: boolean; now?: Date };

export async function validateAdminSubmission(db: AppDatabase, params: ValidateAdminSubmissionParams) {
  if (params.confirmed !== true || typeof params.expectedVersion !== "string" || !/^[a-f0-9]{64}$/.test(params.expectedVersion)) throw new AdminValidationError("INVALID_REQUEST", 400, "Confirma la validación y proporciona la versión del detalle consultado.");
  try {
    return await db.transaction(async (tx) => {
      await requireActiveAdmin(tx, params.actorUserId);
      const context = await loadAdminValidationContext(tx, params.submissionId);
      if (context.submission.status === "validated") return { outcome: "already_validated" as const, message: "La entrega ya está validada. Actualiza el detalle para consultar el resultado original." };
      if (context.version !== params.expectedVersion) throw new AdminValidationError("STALE_REVIEW", 409, "La entrega o su contexto cambió desde la consulta. Actualiza el detalle antes de continuar.");
      if (context.reasons.length) throw new AdminValidationError("INELIGIBLE_SUBMISSION", 422, "La entrega no cumple los requisitos para su validación administrativa.", context.reasons);
      const nowIso = (params.now ?? new Date()).toISOString();
      await persistAdminValidation(tx, context, params.actorUserId, nowIso);
      return { outcome: "validated" as const, message: "Entrega validada administrativamente. Las calificaciones originales se conservaron." };
    });
  } catch (error) {
    if (error instanceof AdminValidationError) throw error;
    if (/SQLITE_BUSY|SQLITE_LOCKED|database is locked/i.test(extractDatabaseErrorMessage(error))) throw new AdminValidationError("CONCURRENT_REVIEW", 409, "Otra operación está revisando la entrega. Actualiza el detalle antes de volver a intentar.");
    throw error;
  }
}
