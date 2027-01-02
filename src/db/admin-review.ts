import { eq } from "drizzle-orm";
import { filterAdminReviewRows, type AdminReviewFilters, type AdminReviewInboxData, type AdminReviewRow } from "../domain/academic/admin-review";
import type { AppDatabase } from "./client";
import { users } from "./schema";
import { AdminValidationError, getAdminValidationPreview } from "./admin-validation";

export class AdminReviewError extends Error {
  constructor(public readonly code: "UNAUTHORIZED" | "FORBIDDEN" | "SUBMISSION_NOT_FOUND" | "REVIEW_CHANGED", public readonly statusCode: 401 | 403 | 404 | 409, message: string) {
    super(message);
    this.name = "AdminReviewError";
  }
}

async function assertAdmin(db: AppDatabase, actorUserId: string): Promise<void> {
  const actor = await db.query.users.findFirst({
    where: eq(users.id, actorUserId),
    columns: { id: true, role: true, isActive: true, banned: true },
  });
  if (!actor || !actor.isActive || actor.banned) throw new AdminReviewError("UNAUTHORIZED", 401, "Se requiere una cuenta administrativa activa.");
  if (actor.role !== "admin") throw new AdminReviewError("FORBIDDEN", 403, "Consulta reservada a Secretaría Académica.");
}

/** All academic operations in this module are SELECTs. No init, seed or mutation. */
async function loadReviewRecords(db: AppDatabase, actorUserId: string) {
  await assertAdmin(db, actorUserId);
  const [cycles, terms, assignments, submissions, entries, teachers, accountStates, subjects, groups, levels, students, enrollments] = await Promise.all([
    db.query.schoolCycles.findMany(), db.query.terms.findMany(),
    db.query.teacherAssignments.findMany(), db.query.captureSubmissions.findMany(),
    db.query.gradeEntries.findMany(), db.query.teachers.findMany(),
    db.query.users.findMany({ columns: { id: true, isActive: true, banned: true } }),
    db.query.subjects.findMany(), db.query.officialGroups.findMany(),
    db.query.englishLevels.findMany(), db.query.students.findMany(),
    db.query.englishLevelEnrollments.findMany(),
  ]);
  const cycleById = new Map(cycles.map((x) => [x.id, x]));
  const termById = new Map(terms.map((x) => [x.id, x]));
  const assignmentById = new Map(assignments.map((x) => [x.id, x]));
  const subjectById = new Map(subjects.map((x) => [x.id, x]));
  const teacherById = new Map(teachers.map((x) => [x.id, x]));
  const accountById = new Map(accountStates.map((x) => [x.id, x]));
  const groupById = new Map(groups.map((x) => [x.id, x]));
  const levelById = new Map(levels.map((x) => [x.id, x]));
  const studentById = new Map(students.map((x) => [x.id, x]));
  const defaultCycle = cycles.find((c) => c.isActive) ?? cycles[0];
  const defaultTerm = terms.filter((t) => t.cycleId === defaultCycle?.id).sort((a, b) => a.order - b.order).find((t) => t.status === "active")
    ?? terms.filter((t) => t.cycleId === defaultCycle?.id).sort((a, b) => a.order - b.order)[0];

  function buildRow(assignment: typeof assignments[number], termId: string, submission?: typeof submissions[number]): AdminReviewRow {
    const subject = subjectById.get(assignment.subjectId);
    const teacher = teacherById.get(assignment.teacherId);
    const account = teacher?.userId ? accountById.get(teacher.userId) : undefined;
    const ownEntries = submission ? entries.filter((e) => e.submissionId === submission.id) : [];
    const isEnglish = subject?.isEnglish ?? false;
    const currentStudents = students.filter((s) => s.cycleId === assignment.cycleId && s.isActive && groupById.get(s.officialGroupId)?.isActive && (
      isEnglish
        ? enrollments.some((e) => e.cycleId === assignment.cycleId && e.englishLevelId === assignment.englishLevelId && e.studentId === s.id && e.isActive)
        : s.officialGroupId === assignment.officialGroupId
    ));
    const groupIds = new Set([
      ...ownEntries.map((e) => e.officialGroupId), ...currentStudents.map((s) => s.officialGroupId),
      ...(!isEnglish && assignment.officialGroupId ? [assignment.officialGroupId] : []),
    ]);
    const term = termById.get(termId);
    const cycle = cycleById.get(submission?.cycleId ?? assignment.cycleId);
    return {
      key: submission?.id ?? `unsubmitted:${assignment.id}:${termId}`,
      assignmentId: assignment.id, submissionId: submission?.id ?? null,
      cycleId: submission?.cycleId ?? assignment.cycleId, cycleName: cycle?.name ?? "Ciclo no disponible",
      termId, termName: term?.name ?? "Trimestre no disponible",
      academicLevel: subject?.level ?? groupById.get(assignment.officialGroupId ?? "")?.level ?? levelById.get(assignment.englishLevelId ?? "")?.level ?? "preparatoria",
      subjectId: assignment.subjectId, subjectName: subject?.name ?? "Materia no disponible",
      teacherId: assignment.teacherId, teacherName: teacher?.fullName ?? "Docente no disponible",
      teacherActive: Boolean(teacher?.isActive && (!account || (account.isActive && !account.banned))),
      isEnglish, englishLevelId: assignment.englishLevelId,
      targetLabel: isEnglish ? levelById.get(assignment.englishLevelId ?? "")?.name ?? "Nivel no disponible" : groupById.get(assignment.officialGroupId ?? "")?.name ?? "Grupo no disponible",
      officialGroups: [...groupIds].map((id) => ({ id, name: groupById.get(id)?.name ?? "Grupo no disponible" })).sort((a, b) => a.name.localeCompare(b.name, "es") || a.id.localeCompare(b.id)),
      status: submission?.status ?? "none", submittedAt: submission?.submittedAt ?? null,
      updatedAt: submission?.updatedAt ?? null, entryCount: ownEntries.length, expectedStudentCount: currentStudents.length,
    };
  }
  // Start from submissions, not active teachers: history must remain visible.
  const rows: AdminReviewRow[] = submissions.flatMap((sub) => {
    const assignment = assignmentById.get(sub.assignmentId);
    return assignment ? [buildRow(assignment, sub.termId, sub)] : [];
  });
  for (const assignment of assignments.filter((a) => a.isActive && subjectById.get(a.subjectId)?.isActive)) {
    for (const term of terms.filter((t) => t.cycleId === assignment.cycleId)) {
      if (!submissions.some((s) => s.assignmentId === assignment.id && s.termId === term.id)) rows.push(buildRow(assignment, term.id));
    }
  }
  rows.sort((a, b) => a.cycleName.localeCompare(b.cycleName) || a.termName.localeCompare(b.termName) || a.subjectName.localeCompare(b.subjectName, "es") || a.targetLabel.localeCompare(b.targetLabel, "es") || a.key.localeCompare(b.key));
  return { cycles, terms, submissions, entries, rows, studentById, groupById, defaultCycleId: defaultCycle?.id ?? "all", defaultTermId: defaultTerm?.id ?? "all" };
}

export async function getAdminReviewInbox(db: AppDatabase, actorUserId: string, filters: AdminReviewFilters = {}): Promise<AdminReviewInboxData> {
  const data = await loadReviewRecords(db, actorUserId);
  const provided: AdminReviewFilters = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined && value !== ""));
  return {
    rows: filterAdminReviewRows(data.rows, { cycleId: data.defaultCycleId, termId: provided.cycleId !== undefined && provided.termId === undefined ? "all" : data.defaultTermId, ...provided }),
    cycles: data.cycles.map(({ id, name }) => ({ id, name })),
    terms: data.terms.map(({ id, name, cycleId }) => ({ id, name, cycleId })),
    defaultCycleId: data.defaultCycleId, defaultTermId: data.defaultTermId,
  };
}

export async function getAdminReviewDetail(db: AppDatabase, actorUserId: string, submissionId: string) {
  const preview = async () => {
    try { return await getAdminValidationPreview(db, actorUserId, submissionId); }
    catch (error) {
      if (error instanceof AdminValidationError && error.statusCode === 404) throw new AdminReviewError("SUBMISSION_NOT_FOUND", 404, error.message);
      if (error instanceof AdminValidationError && error.statusCode === 401) throw new AdminReviewError("UNAUTHORIZED", 401, error.message);
      if (error instanceof AdminValidationError && error.statusCode === 403) throw new AdminReviewError("FORBIDDEN", 403, error.message);
      throw error;
    }
  };
  const before = await preview();
  const data = await loadReviewRecords(db, actorUserId);
  const submission = data.submissions.find((s) => s.id === submissionId);
  const row = data.rows.find((r) => r.submissionId === submissionId);
  if (!submission || !row) throw new AdminReviewError("SUBMISSION_NOT_FOUND", 404, "La entrega solicitada no existe.");
  const validation = await preview();
  if (before.version !== validation.version) throw new AdminReviewError("REVIEW_CHANGED", 409, "La entrega cambió durante la consulta. Actualiza el detalle.");
  return {
    row,
    validation,
    distribution: { participation: submission.participationMax, project: submission.projectMax, assignments: submission.assignmentsMax, exam: submission.examMax },
    validatedAt: submission.validatedAt, reviewNotes: submission.reviewNotes,
    rows: data.entries.filter((e) => e.submissionId === submission.id).map((e) => {
      const student = data.studentById.get(e.studentId);
      return {
        entryId: e.id, studentId: e.studentId, listNumber: student?.listNumber ?? null,
        studentName: student?.fullName ?? "Alumno no disponible", studentActive: student?.isActive ?? false,
        officialGroupId: e.officialGroupId, officialGroupName: data.groupById.get(e.officialGroupId)?.name ?? "Grupo no disponible",
        absences: e.absences, participation: e.participation, project: e.project, assignments: e.assignments, exam: e.exam,
        finalGrade: e.finalGrade, scaleConfirmed: e.scaleConfirmed, status: e.status,
      };
    }).sort((a, b) => a.officialGroupName.localeCompare(b.officialGroupName, "es") || (a.listNumber ?? Infinity) - (b.listNumber ?? Infinity) || a.studentId.localeCompare(b.studentId)),
  };
}

export type AdminReviewDetailData = Awaited<ReturnType<typeof getAdminReviewDetail>>;
