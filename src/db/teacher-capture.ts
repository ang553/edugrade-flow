import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import {
  applyDistributionToScale,
  evaluateCaptureWindowAccess,
  getDefaultDistributionSuggestion,
  getGradeScaleConfig,
  getScaleBannerMessage,
  validateEvaluationDistribution,
  validateGradeEntry,
  validateSubmissionEntries,
  type AcademicLevel,
  type CaptureSubmissionStatus,
  type CaptureWindowStatus,
  type EvaluationCriterionKey,
  type EvaluationDistribution,
  type GradeCaptureFieldKey,
  type GradeEntryStatus,
  type GradeEntryValidationResult,
  type GradeScaleConfig,
  type RawEvaluationDistributionInput,
  type RawNumericInput,
  type SubmissionEntryCandidate,
  type SubmissionValidationResult,
  type TermStatus,
  type ValidationCode,
  type ValidationIssue,
} from "../domain/academic";
import {
  getAuthenticatedTeacherPortalData,
  type TeacherPortalAssignmentItem,
} from "../lib/auth/teacher-portal";
import type { AppDatabase } from "./client";
import {
  captureSubmissions,
  captureWindows,
  englishLevelEnrollments,
  englishLevels,
  gradeEntries,
  gradeScales,
  officialGroups,
  students,
  subjects,
  teacherAssignments,
  teachers,
  terms,
  users,
} from "./schema";

export type TeacherCaptureErrorCode =
  | "UNAUTHORIZED_ACTOR"
  | "FORBIDDEN_TEACHER_ONLY"
  | "FORBIDDEN_ASSIGNMENT_OWNER"
  | "ASSIGNMENT_NOT_FOUND"
  | "TERM_UNAVAILABLE"
  | "CAPTURE_WINDOW_CLOSED"
  | "SUBMISSION_LOCKED"
  | "INVALID_DISTRIBUTION"
  | "CONFIRMATION_REQUIRED"
  | "DUPLICATE_GRADE_ENTRY"
  | "VALIDATION_FAILED";

export type TeacherCaptureErrorStatusCode = 400 | 401 | 403 | 404 | 409 | 422;

export type StudentCaptureErrorFieldKey =
  | GradeCaptureFieldKey
  | "finalGrade"
  | "scaleConfirmed"
  | "studentId";

export type StudentCaptureErrorDetail = {
  studentId: string;
  status: GradeEntryStatus;
  fieldErrors: Partial<Record<StudentCaptureErrorFieldKey, string>>;
  issues: ValidationIssue[];
};

export type TeacherCaptureErrorDetails = {
  issues?: ValidationIssue[];
  distributionFieldErrors?: Partial<Record<EvaluationCriterionKey, string>>;
  studentErrors?: Record<string, StudentCaptureErrorDetail>;
  submissionValidation?: SubmissionValidationResult;
};

export class TeacherCaptureServiceError extends Error {
  public readonly code: TeacherCaptureErrorCode;
  public readonly statusCode: TeacherCaptureErrorStatusCode;
  public readonly details?: TeacherCaptureErrorDetails;

  constructor(
    code: TeacherCaptureErrorCode,
    statusCode: TeacherCaptureErrorStatusCode,
    message: string,
    details?: TeacherCaptureErrorDetails,
  ) {
    super(message);
    this.name = "TeacherCaptureServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export type TeacherCaptureEntryInput = {
  studentId: string;
  /** Ignorado en servidor (RB04): officialGroupId siempre se deriva de Student.officialGroupId */
  officialGroupId?: string;
  absences?: RawNumericInput;
  participation?: RawNumericInput;
  project?: RawNumericInput;
  assignments?: RawNumericInput;
  exam?: RawNumericInput;
  scaleConfirmed?: boolean;
};

export type GetTeacherCaptureWorkspaceParams = {
  actorUserId: string;
  assignmentId: string;
  now?: Date | string;
};

export type SaveTeacherCaptureDraftParams = {
  actorUserId: string;
  assignmentId: string;
  distribution: RawEvaluationDistributionInput;
  entries: TeacherCaptureEntryInput[];
  now?: Date | string;
};

export type SubmitTeacherCaptureParams = {
  actorUserId: string;
  assignmentId: string;
  distribution: RawEvaluationDistributionInput;
  entries: TeacherCaptureEntryInput[];
  confirmedByTeacher: boolean;
  now?: Date | string;
};

export type TeacherCaptureStudentRow = {
  studentId: string;
  listNumber: number;
  fullName: string;
  officialGroupId: string;
  officialGroupName: string;
  entryId: string | null;
  absences: number | null;
  participation: number | null;
  project: number | null;
  assignments: number | null;
  exam: number | null;
  finalGrade: number | null;
  scaleConfirmed: boolean;
  status: GradeEntryStatus;
  updatedAt: string | null;
  externalConflict: boolean;
  conflictIssue: ValidationIssue | null;
  validation: GradeEntryValidationResult;
};

export type TeacherCaptureWorkspace = {
  teacher: {
    id: string;
    userId: string;
    fullName: string;
  };
  cycle: {
    id: string;
    name: string;
  };
  term: {
    id: string;
    name: string;
    order: number;
    status: TermStatus;
  };
  assignment: {
    id: string;
    subjectId: string;
    subjectName: string;
    isEnglish: boolean;
    academicLevel: AcademicLevel;
    levelLabel: "Secundaria" | "Preparatoria";
    officialGroupId: string | null;
    officialGroupName: string | null;
    englishLevelId: string | null;
    englishLevelName: string | null;
    targetLabel: string;
  };
  captureWindow: {
    id: string | null;
    status: CaptureWindowStatus;
    effectiveStatus: CaptureWindowStatus;
    opensAt: string | null;
    closesAt: string | null;
  };
  scale: GradeScaleConfig;
  scaleBannerMessage: string;
  canEdit: boolean;
  lockReasonCode: ValidationCode | null;
  lockMessage: string | null;
  windowAccessIssues: ValidationIssue[];
  submission: {
    id: string;
    status: CaptureSubmissionStatus;
    statusLabel: string;
    submittedAt: string | null;
    submittedBy: string | null;
    validatedAt: string | null;
    validatedBy: string | null;
    reviewNotes: string | null;
    updatedAt: string | null;
  } | null;
  reviewNotes: string | null;
  distribution: EvaluationDistribution | null;
  defaultDistributionSuggestion: EvaluationDistribution;
  rows: TeacherCaptureStudentRow[];
  summary: {
    expectedStudentsCount: number;
    draftEntriesCount: number;
    readyCount: number;
    pendingCount: number;
    scaleWarningCount: number;
    errorCount: number;
    externalConflictCount: number;
  };
  teacherAssignments: TeacherPortalAssignmentItem[];
};

type ExpectedStudentContext = {
  studentId: string;
  listNumber: number;
  fullName: string;
  officialGroupId: string;
  officialGroupName: string;
};

type ResolvedCaptureContext = {
  user: typeof users.$inferSelect;
  teacher: typeof teachers.$inferSelect;
  cycle: {
    id: string;
    name: string;
  };
  term: typeof terms.$inferSelect;
  assignment: typeof teacherAssignments.$inferSelect;
  subject: typeof subjects.$inferSelect;
  officialGroup: typeof officialGroups.$inferSelect | null;
  englishLevel: typeof englishLevels.$inferSelect | null;
  captureWindow: typeof captureWindows.$inferSelect | undefined;
  baseScale: GradeScaleConfig;
  submission: typeof captureSubmissions.$inferSelect | undefined;
  expectedStudents: ExpectedStudentContext[];
};

function generateCaptureId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

function toIsoTimestamp(now: Date | string): string {
  const date = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(date.getTime())) {
    throw new TeacherCaptureServiceError(
      "CAPTURE_WINDOW_CLOSED",
      409,
      "La fecha de evaluación proporcionada es inválida.",
    );
  }
  return date.toISOString();
}

function mapSubmissionStatusLabel(status: CaptureSubmissionStatus): string {
  switch (status) {
    case "validated":
      return "Validada";
    case "submitted":
      return "Enviada por revisar";
    case "correction_requested":
      return "Corrección solicitada";
    case "draft":
      return "En borrador";
    case "pending":
    default:
      return "Sin envío registrado";
  }
}

function extractPersistedDistribution(
  submission: typeof captureSubmissions.$inferSelect | undefined,
): EvaluationDistribution | null {
  if (
    !submission ||
    submission.participationMax === null ||
    submission.projectMax === null ||
    submission.assignmentsMax === null ||
    submission.examMax === null
  ) {
    return null;
  }

  return {
    participation: submission.participationMax,
    project: submission.projectMax,
    assignments: submission.assignmentsMax,
    exam: submission.examMax,
  };
}

function buildFieldErrorsMap(
  issues: readonly ValidationIssue[],
): Partial<Record<StudentCaptureErrorFieldKey, string>> {
  const map: Partial<Record<StudentCaptureErrorFieldKey, string>> = {};
  for (const issue of issues) {
    if (issue.severity !== "error" || !issue.field) {
      continue;
    }
    const key = issue.field as StudentCaptureErrorFieldKey;
    if (!(key in map)) {
      map[key] = issue.message;
    }
  }
  return map;
}

function buildExternalConflictIssue(
  studentId: string,
  isEnglish: boolean,
): ValidationIssue {
  return {
    code: isEnglish ? "V14" : "V13",
    severity: "error",
    message: isEnglish
      ? `El alumno "${studentId}" ya tiene una calificación de Inglés registrada en otro nivel durante este trimestre.`
      : `El alumno "${studentId}" ya tiene una calificación registrada en otra entrega para esta materia y trimestre.`,
    field: "studentId",
  };
}

function throwCaptureAccessError(
  term: typeof terms.$inferSelect,
  submissionStatus: CaptureSubmissionStatus,
  reasonCode: ValidationCode | null,
  message: string | null,
  issues: ValidationIssue[],
): never {
  if (
    submissionStatus === "submitted" ||
    submissionStatus === "validated" ||
    reasonCode === "V21"
  ) {
    throw new TeacherCaptureServiceError(
      "SUBMISSION_LOCKED",
      409,
      message ??
        "La captura ya fue enviada o validada y no puede modificarse sin autorización administrativa.",
      { issues },
    );
  }

  if (
    term.status !== "active" &&
    (reasonCode === "V01" || reasonCode === "V02" || reasonCode === "V03")
  ) {
    throw new TeacherCaptureServiceError(
      "TERM_UNAVAILABLE",
      409,
      message ?? "El trimestre actual no permite captura de calificaciones.",
      { issues },
    );
  }

  throw new TeacherCaptureServiceError(
    "CAPTURE_WINDOW_CLOSED",
    409,
    message ??
      "La ventana de captura no se encuentra abierta para este nivel educativo.",
    { issues },
  );
}

async function resolveAuthorizedCaptureContext(
  db: AppDatabase,
  actorUserId: string,
  assignmentId: string,
): Promise<ResolvedCaptureContext> {
  if (!actorUserId || typeof actorUserId !== "string" || !actorUserId.trim()) {
    throw new TeacherCaptureServiceError(
      "UNAUTHORIZED_ACTOR",
      401,
      "Debes iniciar sesión para acceder a la captura docente.",
    );
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, actorUserId.trim()),
  });

  if (!user || !user.isActive || user.banned) {
    throw new TeacherCaptureServiceError(
      "UNAUTHORIZED_ACTOR",
      401,
      "La sesión no corresponde a una cuenta activa.",
    );
  }

  if (user.role !== "teacher") {
    throw new TeacherCaptureServiceError(
      "FORBIDDEN_TEACHER_ONLY",
      403,
      "El módulo de captura docente está reservado exclusivamente para cuentas con rol de maestro.",
    );
  }

  const teacher = await db.query.teachers.findFirst({
    where: eq(teachers.userId, user.id),
  });

  if (!teacher || !teacher.isActive) {
    throw new TeacherCaptureServiceError(
      "UNAUTHORIZED_ACTOR",
      401,
      "El perfil docente asociado a tu cuenta no se encuentra activo.",
    );
  }

  const trimmedAssignmentId = (assignmentId ?? "").trim();
  if (!trimmedAssignmentId) {
    throw new TeacherCaptureServiceError(
      "ASSIGNMENT_NOT_FOUND",
      404,
      "La asignación solicitada no existe.",
    );
  }

  const assignment = await db.query.teacherAssignments.findFirst({
    where: eq(teacherAssignments.id, trimmedAssignmentId),
  });

  if (assignment && assignment.teacherId !== teacher.id) {
    throw new TeacherCaptureServiceError(
      "FORBIDDEN_ASSIGNMENT_OWNER",
      403,
      "No tienes autorización para consultar o capturar calificaciones de una asignación que pertenece a otro docente.",
    );
  }

  if (!assignment || !assignment.isActive) {
    throw new TeacherCaptureServiceError(
      "ASSIGNMENT_NOT_FOUND",
      404,
      "La asignación solicitada no existe o no se encuentra activa.",
    );
  }

  const subject = await db.query.subjects.findFirst({
    where: eq(subjects.id, assignment.subjectId),
  });

  if (!subject || !subject.isActive) {
    throw new TeacherCaptureServiceError(
      "ASSIGNMENT_NOT_FOUND",
      404,
      "La materia asociada a la asignación no se encuentra activa.",
    );
  }

  let officialGroup: typeof officialGroups.$inferSelect | null = null;
  let englishLevel: typeof englishLevels.$inferSelect | null = null;

  if (!subject.isEnglish) {
    if (!assignment.officialGroupId) {
      throw new TeacherCaptureServiceError(
        "ASSIGNMENT_NOT_FOUND",
        404,
        "La asignación ordinaria no cuenta con un grupo oficial válido.",
      );
    }
    const foundGroup = await db.query.officialGroups.findFirst({
      where: eq(officialGroups.id, assignment.officialGroupId),
    });
    if (!foundGroup || !foundGroup.isActive) {
      throw new TeacherCaptureServiceError(
        "ASSIGNMENT_NOT_FOUND",
        404,
        "El grupo oficial asociado a la asignación no se encuentra activo.",
      );
    }
    officialGroup = foundGroup;
  } else {
    if (!assignment.englishLevelId) {
      throw new TeacherCaptureServiceError(
        "ASSIGNMENT_NOT_FOUND",
        404,
        "La asignación de Inglés no cuenta con un nivel válido.",
      );
    }
    const foundLevel = await db.query.englishLevels.findFirst({
      where: eq(englishLevels.id, assignment.englishLevelId),
    });
    if (!foundLevel || !foundLevel.isActive) {
      throw new TeacherCaptureServiceError(
        "ASSIGNMENT_NOT_FOUND",
        404,
        "El nivel de Inglés asociado a la asignación no se encuentra activo.",
      );
    }
    englishLevel = foundLevel;
  }

  const allCycles = await db.query.schoolCycles.findMany();
  const activeCycle = allCycles.find((c) => c.isActive) ?? allCycles[0] ?? null;

  if (!activeCycle || assignment.cycleId !== activeCycle.id) {
    throw new TeacherCaptureServiceError(
      "TERM_UNAVAILABLE",
      409,
      "La asignación no pertenece al ciclo escolar activo.",
    );
  }

  const cycleTerms = (
    await db.query.terms.findMany({
      where: eq(terms.cycleId, activeCycle.id),
    })
  ).sort((a, b) => a.order - b.order);

  const referenceTerm =
    cycleTerms.find((t) => t.status === "active") ?? cycleTerms[0] ?? null;

  if (!referenceTerm) {
    throw new TeacherCaptureServiceError(
      "TERM_UNAVAILABLE",
      409,
      "No existe un trimestre configurado para el ciclo escolar actual.",
    );
  }

  const [captureWindow, persistedScale, submission] = await Promise.all([
    db.query.captureWindows.findFirst({
      where: and(
        eq(captureWindows.cycleId, activeCycle.id),
        eq(captureWindows.termId, referenceTerm.id),
        eq(captureWindows.academicLevel, subject.level),
      ),
    }),
    db.query.gradeScales.findFirst({
      where: eq(gradeScales.academicLevel, subject.level),
    }),
    db.query.captureSubmissions.findFirst({
      where: and(
        eq(captureSubmissions.termId, referenceTerm.id),
        eq(captureSubmissions.assignmentId, assignment.id),
      ),
    }),
  ]);

  const baseScale: GradeScaleConfig = persistedScale
    ? getGradeScaleConfig(persistedScale.academicLevel, {
        minGrade: persistedScale.minGrade,
        maxGrade: persistedScale.maxGrade,
        decimalsAllowed: persistedScale.decimalsAllowed,
        suspiciousLowThreshold: persistedScale.suspiciousLowThreshold,
      })
    : getGradeScaleConfig(subject.level);

  let expectedStudents: ExpectedStudentContext[] = [];

  if (!subject.isEnglish && officialGroup) {
    const groupStudents = await db.query.students.findMany({
      where: and(
        eq(students.cycleId, activeCycle.id),
        eq(students.officialGroupId, officialGroup.id),
        eq(students.isActive, true),
      ),
    });

    expectedStudents = groupStudents
      .map((s) => ({
        studentId: s.id,
        listNumber: s.listNumber,
        fullName: s.fullName,
        officialGroupId: officialGroup.id,
        officialGroupName: officialGroup.name,
      }))
      .sort((a, b) => {
        if (a.listNumber !== b.listNumber) {
          return a.listNumber - b.listNumber;
        }
        return a.fullName.localeCompare(b.fullName, "es");
      });
  } else if (subject.isEnglish && englishLevel) {
    const enrollments = await db.query.englishLevelEnrollments.findMany({
      where: and(
        eq(englishLevelEnrollments.cycleId, activeCycle.id),
        eq(englishLevelEnrollments.englishLevelId, englishLevel.id),
        eq(englishLevelEnrollments.isActive, true),
      ),
      with: {
        student: {
          with: {
            officialGroup: true,
          },
        },
      },
    });

    expectedStudents = enrollments
      .filter(
        (enr) =>
          enr.student &&
          enr.student.isActive &&
          enr.student.cycleId === activeCycle.id &&
          enr.student.officialGroup &&
          enr.student.officialGroup.isActive &&
          enr.student.officialGroup.level === subject.level,
      )
      .map((enr) => ({
        studentId: enr.student.id,
        listNumber: enr.student.listNumber,
        fullName: enr.student.fullName,
        officialGroupId: enr.student.officialGroupId,
        officialGroupName: enr.student.officialGroup.name,
      }))
      .sort((a, b) => {
        const groupCmp = a.officialGroupName.localeCompare(
          b.officialGroupName,
          "es",
        );
        if (groupCmp !== 0) {
          return groupCmp;
        }
        if (a.listNumber !== b.listNumber) {
          return a.listNumber - b.listNumber;
        }
        return a.fullName.localeCompare(b.fullName, "es");
      });
  }

  return {
    user,
    teacher,
    cycle: {
      id: activeCycle.id,
      name: activeCycle.name,
    },
    term: referenceTerm,
    assignment,
    subject,
    officialGroup,
    englishLevel,
    captureWindow,
    baseScale,
    submission,
    expectedStudents,
  };
}

export async function getTeacherCaptureWorkspace(
  db: AppDatabase,
  params: GetTeacherCaptureWorkspaceParams,
): Promise<TeacherCaptureWorkspace> {
  const now = params.now ?? new Date();
  const ctx = await resolveAuthorizedCaptureContext(
    db,
    params.actorUserId,
    params.assignmentId,
  );

  const [subjectTermGrades, portalData] = await Promise.all([
    db.query.gradeEntries.findMany({
      where: and(
        eq(gradeEntries.cycleId, ctx.cycle.id),
        eq(gradeEntries.termId, ctx.term.id),
        eq(gradeEntries.subjectId, ctx.subject.id),
      ),
    }),
    getAuthenticatedTeacherPortalData(db, ctx.user.id, { now }),
  ]);

  const gradeByStudentId = new Map(
    subjectTermGrades.map((entry) => [entry.studentId, entry]),
  );

  const distribution = extractPersistedDistribution(ctx.submission);
  const effectiveScale = distribution
    ? applyDistributionToScale(ctx.baseScale, distribution)
    : ctx.baseScale;

  const submissionStatus: CaptureSubmissionStatus =
    ctx.submission?.status ?? "pending";

  const windowAccess = evaluateCaptureWindowAccess({
    term: ctx.term,
    captureWindow: ctx.captureWindow,
    academicLevel: ctx.subject.level,
    now,
    submissionStatus,
  });

  const levelOnlyAccess = evaluateCaptureWindowAccess({
    term: ctx.term,
    captureWindow: ctx.captureWindow,
    academicLevel: ctx.subject.level,
    now,
    submissionStatus: "pending",
  });

  let effectiveWindowStatus: CaptureWindowStatus = "locked";
  if (levelOnlyAccess.canCapture) {
    effectiveWindowStatus = "active";
  } else if (
    ctx.term.status === "closed" ||
    ctx.captureWindow?.status === "closed" ||
    levelOnlyAccess.issues.some(
      (issue) => issue.code === "V29" && issue.field === "closesAt",
    )
  ) {
    effectiveWindowStatus = "closed";
  }

  let draftEntriesCount = 0;
  let readyCount = 0;
  let pendingCount = 0;
  let scaleWarningCount = 0;
  let errorCount = 0;
  let externalConflictCount = 0;

  const rows: TeacherCaptureStudentRow[] = ctx.expectedStudents.map(
    (student) => {
      const existingGrade = gradeByStudentId.get(student.studentId);
      const isOwnSubmissionRow = Boolean(
        existingGrade &&
          ctx.submission &&
          existingGrade.submissionId === ctx.submission.id,
      );
      const externalConflict = Boolean(
        existingGrade &&
          (!ctx.submission || existingGrade.submissionId !== ctx.submission.id),
      );

      if (isOwnSubmissionRow) {
        draftEntriesCount += 1;
      }

      const ownGrade = isOwnSubmissionRow ? existingGrade : undefined;
      const derivedEnglishLevelId = ctx.subject.isEnglish
        ? ctx.assignment.englishLevelId
        : null;

      const validation = validateGradeEntry(
        {
          id: ownGrade?.id,
          cycleId: ctx.cycle.id,
          termId: ctx.term.id,
          studentId: student.studentId,
          officialGroupId: student.officialGroupId,
          subjectId: ctx.subject.id,
          teacherId: ctx.teacher.id,
          englishLevelId: derivedEnglishLevelId,
          absences: ownGrade?.absences ?? null,
          participation: ownGrade?.participation ?? null,
          project: ownGrade?.project ?? null,
          assignments: ownGrade?.assignments ?? null,
          exam: ownGrade?.exam ?? null,
          scaleConfirmed: ownGrade?.scaleConfirmed ?? false,
        },
        effectiveScale,
        { requireMetadata: true },
      );

      const conflictIssue = externalConflict
        ? buildExternalConflictIssue(student.studentId, ctx.subject.isEnglish)
        : null;

      let status: GradeEntryStatus = validation.status;
      if (externalConflict) {
        status = "duplicate";
        externalConflictCount += 1;
      } else if (ownGrade?.status === "validated") {
        status = "validated";
        readyCount += 1;
      } else if (ownGrade?.status === "corrected" && validation.status === "ready") {
        status = "corrected";
        readyCount += 1;
      } else {
        if (validation.status === "ready") readyCount += 1;
        else if (validation.status === "pending") pendingCount += 1;
        else if (validation.status === "scale_warning") scaleWarningCount += 1;
        else if (validation.status === "error") errorCount += 1;
      }

      return {
        studentId: student.studentId,
        listNumber: student.listNumber,
        fullName: student.fullName,
        officialGroupId: student.officialGroupId,
        officialGroupName: student.officialGroupName,
        entryId: ownGrade?.id ?? null,
        absences: ownGrade?.absences ?? null,
        participation: ownGrade?.participation ?? null,
        project: ownGrade?.project ?? null,
        assignments: ownGrade?.assignments ?? null,
        exam: ownGrade?.exam ?? null,
        finalGrade: ownGrade?.finalGrade ?? validation.finalGrade,
        scaleConfirmed: ownGrade?.scaleConfirmed ?? false,
        status,
        updatedAt: ownGrade?.updatedAt ?? null,
        externalConflict,
        conflictIssue,
        validation: conflictIssue
          ? {
              ...validation,
              status: "duplicate",
              canSubmit: false,
              issues: [conflictIssue, ...validation.issues],
            }
          : validation,
      };
    },
  );

  const levelLabel: "Secundaria" | "Preparatoria" =
    ctx.subject.level === "secundaria" ? "Secundaria" : "Preparatoria";
  const targetLabel = !ctx.subject.isEnglish
    ? `${ctx.officialGroup?.name ?? ""} ${levelLabel}`.trim()
    : (ctx.englishLevel?.name ?? "");

  return {
    teacher: {
      id: ctx.teacher.id,
      userId: ctx.teacher.userId,
      fullName: ctx.teacher.fullName,
    },
    cycle: ctx.cycle,
    term: {
      id: ctx.term.id,
      name: ctx.term.name,
      order: ctx.term.order,
      status: ctx.term.status,
    },
    assignment: {
      id: ctx.assignment.id,
      subjectId: ctx.subject.id,
      subjectName: ctx.subject.name,
      isEnglish: ctx.subject.isEnglish,
      academicLevel: ctx.subject.level,
      levelLabel,
      officialGroupId: ctx.officialGroup?.id ?? null,
      officialGroupName: ctx.officialGroup?.name ?? null,
      englishLevelId: ctx.englishLevel?.id ?? null,
      englishLevelName: ctx.englishLevel?.name ?? null,
      targetLabel,
    },
    captureWindow: {
      id: ctx.captureWindow?.id ?? null,
      status: ctx.captureWindow?.status ?? "locked",
      effectiveStatus: effectiveWindowStatus,
      opensAt: ctx.captureWindow?.opensAt ?? null,
      closesAt: ctx.captureWindow?.closesAt ?? null,
    },
    scale: effectiveScale,
    scaleBannerMessage: getScaleBannerMessage(ctx.subject.level, ctx.baseScale),
    canEdit: windowAccess.canCapture,
    lockReasonCode: windowAccess.reasonCode,
    lockMessage: windowAccess.canCapture ? null : windowAccess.message,
    windowAccessIssues: windowAccess.issues,
    submission: ctx.submission
      ? {
          id: ctx.submission.id,
          status: ctx.submission.status,
          statusLabel: mapSubmissionStatusLabel(ctx.submission.status),
          submittedAt: ctx.submission.submittedAt,
          submittedBy: ctx.submission.submittedBy,
          validatedAt: ctx.submission.validatedAt,
          validatedBy: ctx.submission.validatedBy,
          reviewNotes: ctx.submission.reviewNotes,
          updatedAt: ctx.submission.updatedAt,
        }
      : null,
    reviewNotes: ctx.submission?.reviewNotes ?? null,
    distribution,
    defaultDistributionSuggestion: getDefaultDistributionSuggestion(
      ctx.subject.level,
    ),
    rows,
    summary: {
      expectedStudentsCount: ctx.expectedStudents.length,
      draftEntriesCount,
      readyCount,
      pendingCount,
      scaleWarningCount,
      errorCount,
      externalConflictCount,
    },
    teacherAssignments: portalData?.assignments ?? [],
  };
}

export async function saveTeacherCaptureDraft(
  db: AppDatabase,
  params: SaveTeacherCaptureDraftParams,
): Promise<TeacherCaptureWorkspace> {
  const now = params.now ?? new Date();
  const nowIso = toIsoTimestamp(now);
  const ctx = await resolveAuthorizedCaptureContext(
    db,
    params.actorUserId,
    params.assignmentId,
  );

  const initialSubmissionStatus: CaptureSubmissionStatus =
    ctx.submission?.status ?? "pending";
  const windowAccess = evaluateCaptureWindowAccess({
    term: ctx.term,
    captureWindow: ctx.captureWindow,
    academicLevel: ctx.subject.level,
    now,
    submissionStatus: initialSubmissionStatus,
  });

  if (!windowAccess.canCapture) {
    throwCaptureAccessError(
      ctx.term,
      initialSubmissionStatus,
      windowAccess.reasonCode,
      windowAccess.message,
      windowAccess.issues,
    );
  }

  const distValidation = validateEvaluationDistribution(
    params.distribution,
    ctx.baseScale,
  );

  if (!distValidation.isValid || !distValidation.normalizedDistribution) {
    throw new TeacherCaptureServiceError(
      "INVALID_DISTRIBUTION",
      422,
      distValidation.issues[0]?.message ??
        "La distribución de puntajes máximos por criterio no es válida.",
      {
        issues: distValidation.issues,
        distributionFieldErrors: distValidation.fieldErrors,
      },
    );
  }

  const normalizedDist = distValidation.normalizedDistribution;
  const scaleWithDist = applyDistributionToScale(ctx.baseScale, normalizedDist);

  if (!Array.isArray(params.entries)) {
    throw new TeacherCaptureServiceError(
      "VALIDATION_FAILED",
      422,
      "El listado de filas de captura es inválido.",
    );
  }

  const expectedStudentById = new Map(
    ctx.expectedStudents.map((s) => [s.studentId, s]),
  );

  const incomingByStudentId = new Map<string, TeacherCaptureEntryInput>();
  const foreignIssues: ValidationIssue[] = [];
  const duplicateIssues: ValidationIssue[] = [];

  for (const rawEntry of params.entries) {
    const sid = typeof rawEntry?.studentId === "string" ? rawEntry.studentId.trim() : "";
    if (!sid || !expectedStudentById.has(sid)) {
      foreignIssues.push({
        code: "V04",
        severity: "error",
        message: `El alumno "${sid || "(vacío)"}" no pertenece a la lista activa de esta asignación.`,
        field: "studentId",
      });
      continue;
    }

    if (incomingByStudentId.has(sid)) {
      duplicateIssues.push({
        code: "V13",
        severity: "error",
        message: `El alumno "${sid}" aparece duplicado en la solicitud de guardado.`,
        field: "studentId",
      });
      continue;
    }

    incomingByStudentId.set(sid, rawEntry);
  }

  if (duplicateIssues.length > 0) {
    throw new TeacherCaptureServiceError(
      "DUPLICATE_GRADE_ENTRY",
      422,
      duplicateIssues[0].message,
      { issues: duplicateIssues },
    );
  }

  if (foreignIssues.length > 0) {
    throw new TeacherCaptureServiceError(
      "VALIDATION_FAILED",
      422,
      foreignIssues[0].message,
      { issues: foreignIssues },
    );
  }

  const existingSubjectGrades = await db.query.gradeEntries.findMany({
    where: and(
      eq(gradeEntries.cycleId, ctx.cycle.id),
      eq(gradeEntries.termId, ctx.term.id),
      eq(gradeEntries.subjectId, ctx.subject.id),
    ),
  });
  const existingGradeByStudentId = new Map(
    existingSubjectGrades.map((g) => [g.studentId, g]),
  );

  const derivedEnglishLevelId = ctx.subject.isEnglish
    ? ctx.assignment.englishLevelId
    : null;

  const evaluatedByStudentId = new Map<
    string,
    {
      student: ExpectedStudentContext;
      validation: GradeEntryValidationResult;
      hasAnyCapturedValue: boolean;
    }
  >();
  const studentErrors: Record<string, StudentCaptureErrorDetail> = {};
  const collectedErrorIssues: ValidationIssue[] = [];
  const externalCollisionIssues: ValidationIssue[] = [];

  for (const student of ctx.expectedStudents) {
    const incoming = incomingByStudentId.get(student.studentId);

    // RB04: officialGroupId se deriva siempre de student.officialGroupId en servidor
    const evaluated = validateGradeEntry(
      {
        cycleId: ctx.cycle.id,
        termId: ctx.term.id,
        studentId: student.studentId,
        officialGroupId: student.officialGroupId,
        subjectId: ctx.subject.id,
        teacherId: ctx.teacher.id,
        englishLevelId: derivedEnglishLevelId,
        absences: incoming?.absences ?? null,
        participation: incoming?.participation ?? null,
        project: incoming?.project ?? null,
        assignments: incoming?.assignments ?? null,
        exam: incoming?.exam ?? null,
        scaleConfirmed: incoming?.scaleConfirmed === true,
      },
      scaleWithDist,
      { requireMetadata: true },
    );

    if (evaluated.status === "error") {
      const errorIssues = evaluated.issues.filter(
        (issue) => issue.severity === "error",
      );
      studentErrors[student.studentId] = {
        studentId: student.studentId,
        status: "error",
        fieldErrors: buildFieldErrorsMap(errorIssues),
        issues: errorIssues,
      };
      collectedErrorIssues.push(...errorIssues);
      continue;
    }

    const norm = evaluated.normalizedValues;
    const hasAnyCapturedValue =
      norm.absences !== null ||
      norm.participation !== null ||
      norm.project !== null ||
      norm.assignments !== null ||
      norm.exam !== null;

    if (hasAnyCapturedValue) {
      const existing = existingGradeByStudentId.get(student.studentId);
      if (
        existing &&
        (!ctx.submission || existing.submissionId !== ctx.submission.id)
      ) {
        externalCollisionIssues.push(
          buildExternalConflictIssue(student.studentId, ctx.subject.isEnglish),
        );
      }
    }

    evaluatedByStudentId.set(student.studentId, {
      student,
      validation: evaluated,
      hasAnyCapturedValue,
    });
  }

  if (externalCollisionIssues.length > 0) {
    throw new TeacherCaptureServiceError(
      "DUPLICATE_GRADE_ENTRY",
      409,
      externalCollisionIssues[0].message,
      { issues: externalCollisionIssues },
    );
  }

  if (Object.keys(studentErrors).length > 0) {
    throw new TeacherCaptureServiceError(
      "VALIDATION_FAILED",
      422,
      "Existen errores en las calificaciones capturadas. Corrige las celdas marcadas antes de guardar el borrador.",
      {
        issues: collectedErrorIssues,
        studentErrors,
      },
    );
  }

  await db.transaction(async (tx) => {
    const currentSubm = await tx.query.captureSubmissions.findFirst({
      where: and(
        eq(captureSubmissions.termId, ctx.term.id),
        eq(captureSubmissions.assignmentId, ctx.assignment.id),
      ),
    });

    const currentStatus: CaptureSubmissionStatus =
      currentSubm?.status ?? "pending";
    if (currentStatus === "submitted" || currentStatus === "validated") {
      throw new TeacherCaptureServiceError(
        "SUBMISSION_LOCKED",
        409,
        "La captura ya fue enviada o validada y no puede modificarse sin autorización administrativa.",
      );
    }

    const nextSubmStatus: CaptureSubmissionStatus =
      currentStatus === "correction_requested"
        ? "correction_requested"
        : "draft";
    const submissionId = currentSubm?.id ?? generateCaptureId("subm");

    if (currentSubm) {
      await tx
        .update(captureSubmissions)
        .set({
          status: nextSubmStatus,
          participationMax: normalizedDist.participation,
          projectMax: normalizedDist.project,
          assignmentsMax: normalizedDist.assignments,
          examMax: normalizedDist.exam,
          updatedAt: nowIso,
        })
        .where(eq(captureSubmissions.id, currentSubm.id));
    } else {
      await tx.insert(captureSubmissions).values({
        id: submissionId,
        cycleId: ctx.cycle.id,
        termId: ctx.term.id,
        assignmentId: ctx.assignment.id,
        status: nextSubmStatus,
        participationMax: normalizedDist.participation,
        projectMax: normalizedDist.project,
        assignmentsMax: normalizedDist.assignments,
        examMax: normalizedDist.exam,
        submittedAt: null,
        submittedBy: null,
        validatedAt: null,
        validatedBy: null,
        reviewNotes: null,
        updatedAt: nowIso,
      });
    }

    const txSubjectGrades = await tx.query.gradeEntries.findMany({
      where: and(
        eq(gradeEntries.cycleId, ctx.cycle.id),
        eq(gradeEntries.termId, ctx.term.id),
        eq(gradeEntries.subjectId, ctx.subject.id),
      ),
    });
    const txGradeByStudentId = new Map(
      txSubjectGrades.map((g) => [g.studentId, g]),
    );

    for (const student of ctx.expectedStudents) {
      const item = evaluatedByStudentId.get(student.studentId);
      if (!item) continue;

      const existingEntry = txGradeByStudentId.get(student.studentId);

      if (!item.hasAnyCapturedValue) {
        if (existingEntry && existingEntry.submissionId === submissionId) {
          await tx
            .delete(gradeEntries)
            .where(eq(gradeEntries.id, existingEntry.id));
        }
        continue;
      }

      if (existingEntry && existingEntry.submissionId !== submissionId) {
        const collisionIssue = buildExternalConflictIssue(
          student.studentId,
          ctx.subject.isEnglish,
        );
        throw new TeacherCaptureServiceError(
          "DUPLICATE_GRADE_ENTRY",
          409,
          collisionIssue.message,
          { issues: [collisionIssue] },
        );
      }

      const norm = item.validation.normalizedValues;
      const entryStatus: GradeEntryStatus = item.validation.status;

      if (existingEntry) {
        await tx
          .update(gradeEntries)
          .set({
            officialGroupId: student.officialGroupId,
            teacherId: ctx.teacher.id,
            englishLevelId: derivedEnglishLevelId,
            absences: norm.absences,
            participation: norm.participation,
            project: norm.project,
            assignments: norm.assignments,
            exam: norm.exam,
            finalGrade: item.validation.finalGrade,
            scaleConfirmed: item.validation.scaleConfirmed,
            status: entryStatus,
            updatedAt: nowIso,
          })
          .where(eq(gradeEntries.id, existingEntry.id));
      } else {
        await tx.insert(gradeEntries).values({
          id: generateCaptureId("grade"),
          submissionId,
          cycleId: ctx.cycle.id,
          termId: ctx.term.id,
          studentId: student.studentId,
          officialGroupId: student.officialGroupId,
          subjectId: ctx.subject.id,
          teacherId: ctx.teacher.id,
          englishLevelId: derivedEnglishLevelId,
          absences: norm.absences,
          participation: norm.participation,
          project: norm.project,
          assignments: norm.assignments,
          exam: norm.exam,
          finalGrade: item.validation.finalGrade,
          scaleConfirmed: item.validation.scaleConfirmed,
          status: entryStatus,
          capturedAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }
  });

  return getTeacherCaptureWorkspace(db, {
    actorUserId: params.actorUserId,
    assignmentId: params.assignmentId,
    now,
  });
}

export async function submitTeacherCapture(
  db: AppDatabase,
  params: SubmitTeacherCaptureParams,
): Promise<TeacherCaptureWorkspace> {
  const now = params.now ?? new Date();
  const nowIso = toIsoTimestamp(now);
  const ctx = await resolveAuthorizedCaptureContext(
    db,
    params.actorUserId,
    params.assignmentId,
  );

  if (params.confirmedByTeacher !== true) {
    throw new TeacherCaptureServiceError(
      "CONFIRMATION_REQUIRED",
      400,
      "Debes confirmar explícitamente el envío definitivo de las calificaciones.",
    );
  }

  const initialSubmissionStatus: CaptureSubmissionStatus =
    ctx.submission?.status ?? "pending";
  const windowAccess = evaluateCaptureWindowAccess({
    term: ctx.term,
    captureWindow: ctx.captureWindow,
    academicLevel: ctx.subject.level,
    now,
    submissionStatus: initialSubmissionStatus,
  });

  if (!windowAccess.canCapture) {
    throwCaptureAccessError(
      ctx.term,
      initialSubmissionStatus,
      windowAccess.reasonCode,
      windowAccess.message,
      windowAccess.issues,
    );
  }

  const distValidation = validateEvaluationDistribution(
    params.distribution,
    ctx.baseScale,
  );

  if (!distValidation.isValid || !distValidation.normalizedDistribution) {
    throw new TeacherCaptureServiceError(
      "INVALID_DISTRIBUTION",
      422,
      distValidation.issues[0]?.message ??
        "La distribución de puntajes máximos por criterio no es válida.",
      {
        issues: distValidation.issues,
        distributionFieldErrors: distValidation.fieldErrors,
      },
    );
  }

  const normalizedDist = distValidation.normalizedDistribution;
  const scaleWithDist = applyDistributionToScale(ctx.baseScale, normalizedDist);

  if (!Array.isArray(params.entries)) {
    throw new TeacherCaptureServiceError(
      "VALIDATION_FAILED",
      422,
      "El listado de calificaciones a enviar es inválido.",
    );
  }

  const expectedStudentById = new Map(
    ctx.expectedStudents.map((s) => [s.studentId, s]),
  );
  const expectedStudentIds = ctx.expectedStudents.map((s) => s.studentId);

  const existingSubjectGrades = await db.query.gradeEntries.findMany({
    where: and(
      eq(gradeEntries.cycleId, ctx.cycle.id),
      eq(gradeEntries.termId, ctx.term.id),
      eq(gradeEntries.subjectId, ctx.subject.id),
    ),
  });
  const existingGradeByStudentId = new Map(
    existingSubjectGrades.map((g) => [g.studentId, g]),
  );

  const externalCollisions: ValidationIssue[] = [];
  for (const student of ctx.expectedStudents) {
    const existing = existingGradeByStudentId.get(student.studentId);
    if (
      existing &&
      (!ctx.submission || existing.submissionId !== ctx.submission.id)
    ) {
      externalCollisions.push(
        buildExternalConflictIssue(student.studentId, ctx.subject.isEnglish),
      );
    }
  }

  if (externalCollisions.length > 0) {
    throw new TeacherCaptureServiceError(
      "DUPLICATE_GRADE_ENTRY",
      409,
      externalCollisions[0].message,
      { issues: externalCollisions },
    );
  }

  const derivedEnglishLevelId = ctx.subject.isEnglish
    ? ctx.assignment.englishLevelId
    : null;

  const submissionCandidates: SubmissionEntryCandidate[] = params.entries.map(
    (entry) => {
      const sid =
        typeof entry?.studentId === "string" ? entry.studentId.trim() : "";
      const expected = expectedStudentById.get(sid);
      return {
        studentId: sid,
        cycleId: ctx.cycle.id,
        termId: ctx.term.id,
        officialGroupId: expected?.officialGroupId ?? "unexpected_group",
        subjectId: ctx.subject.id,
        teacherId: ctx.teacher.id,
        englishLevelId: derivedEnglishLevelId,
        absences: entry?.absences ?? null,
        participation: entry?.participation ?? null,
        project: entry?.project ?? null,
        assignments: entry?.assignments ?? null,
        exam: entry?.exam ?? null,
        scaleConfirmed: entry?.scaleConfirmed === true,
        scale: scaleWithDist,
        isEnglish: ctx.subject.isEnglish,
      };
    },
  );

  const submissionValidation = validateSubmissionEntries(
    submissionCandidates,
    expectedStudentIds,
    {
      scale: scaleWithDist,
      requireMetadata: true,
    },
  );

  const incomingByStudentId = new Map<string, TeacherCaptureEntryInput>();
  for (const entry of params.entries) {
    const sid =
      typeof entry?.studentId === "string" ? entry.studentId.trim() : "";
    if (sid && !incomingByStudentId.has(sid)) {
      incomingByStudentId.set(sid, entry);
    }
  }

  const studentErrors: Record<string, StudentCaptureErrorDetail> = {};
  const readyValidationsByStudentId = new Map<
    string,
    GradeEntryValidationResult
  >();

  for (const student of ctx.expectedStudents) {
    const incoming = incomingByStudentId.get(student.studentId);
    if (!incoming) {
      const missingIssue: ValidationIssue = {
        code: "V10",
        severity: "error",
        message: `El alumno "${student.fullName}" no tiene registro de captura en la entrega.`,
        field: "studentId",
      };
      studentErrors[student.studentId] = {
        studentId: student.studentId,
        status: "pending",
        fieldErrors: { studentId: missingIssue.message },
        issues: [missingIssue],
      };
      continue;
    }

    const evaluated = validateGradeEntry(
      {
        cycleId: ctx.cycle.id,
        termId: ctx.term.id,
        studentId: student.studentId,
        officialGroupId: student.officialGroupId,
        subjectId: ctx.subject.id,
        teacherId: ctx.teacher.id,
        englishLevelId: derivedEnglishLevelId,
        absences: incoming.absences ?? null,
        participation: incoming.participation ?? null,
        project: incoming.project ?? null,
        assignments: incoming.assignments ?? null,
        exam: incoming.exam ?? null,
        scaleConfirmed: incoming.scaleConfirmed === true,
      },
      scaleWithDist,
      { requireMetadata: true },
    );

    if (evaluated.status !== "ready") {
      const convertedIssues: ValidationIssue[] = evaluated.issues.map(
        (issue) =>
          issue.severity === "warning"
            ? { ...issue, severity: "error" }
            : issue,
      );
      studentErrors[student.studentId] = {
        studentId: student.studentId,
        status: evaluated.status,
        fieldErrors: buildFieldErrorsMap(convertedIssues),
        issues: convertedIssues,
      };
      continue;
    }

    readyValidationsByStudentId.set(student.studentId, evaluated);
  }

  if (!submissionValidation.canSubmit) {
    throw new TeacherCaptureServiceError(
      "VALIDATION_FAILED",
      422,
      submissionValidation.issues[0]?.message ??
        "La entrega no cumple todas las validaciones académicas obligatorias para su envío definitivo.",
      {
        issues: submissionValidation.issues,
        studentErrors,
        submissionValidation,
      },
    );
  }

  await db.transaction(async (tx) => {
    const currentSubm = await tx.query.captureSubmissions.findFirst({
      where: and(
        eq(captureSubmissions.termId, ctx.term.id),
        eq(captureSubmissions.assignmentId, ctx.assignment.id),
      ),
    });

    const currentStatus: CaptureSubmissionStatus =
      currentSubm?.status ?? "pending";
    if (currentStatus === "submitted" || currentStatus === "validated") {
      throw new TeacherCaptureServiceError(
        "SUBMISSION_LOCKED",
        409,
        "La captura ya fue enviada o validada y no puede modificarse sin autorización administrativa.",
      );
    }

    const submissionId = currentSubm?.id ?? generateCaptureId("subm");

    const txSubjectGrades = await tx.query.gradeEntries.findMany({
      where: and(
        eq(gradeEntries.cycleId, ctx.cycle.id),
        eq(gradeEntries.termId, ctx.term.id),
        eq(gradeEntries.subjectId, ctx.subject.id),
      ),
    });
    const txGradeByStudentId = new Map(
      txSubjectGrades.map((g) => [g.studentId, g]),
    );

    for (const student of ctx.expectedStudents) {
      const existing = txGradeByStudentId.get(student.studentId);
      if (existing && existing.submissionId !== submissionId) {
        const collisionIssue = buildExternalConflictIssue(
          student.studentId,
          ctx.subject.isEnglish,
        );
        throw new TeacherCaptureServiceError(
          "DUPLICATE_GRADE_ENTRY",
          409,
          collisionIssue.message,
          { issues: [collisionIssue] },
        );
      }
    }

    if (currentSubm) {
      await tx
        .update(captureSubmissions)
        .set({
          status: "submitted",
          participationMax: normalizedDist.participation,
          projectMax: normalizedDist.project,
          assignmentsMax: normalizedDist.assignments,
          examMax: normalizedDist.exam,
          submittedAt: nowIso,
          submittedBy: ctx.user.id,
          updatedAt: nowIso,
        })
        .where(eq(captureSubmissions.id, currentSubm.id));
    } else {
      await tx.insert(captureSubmissions).values({
        id: submissionId,
        cycleId: ctx.cycle.id,
        termId: ctx.term.id,
        assignmentId: ctx.assignment.id,
        status: "submitted",
        participationMax: normalizedDist.participation,
        projectMax: normalizedDist.project,
        assignmentsMax: normalizedDist.assignments,
        examMax: normalizedDist.exam,
        submittedAt: nowIso,
        submittedBy: ctx.user.id,
        validatedAt: null,
        validatedBy: null,
        reviewNotes: null,
        updatedAt: nowIso,
      });
    }

    // Limpiar cualquier fila huérfana de este borrador para alumnos que ya no estén activos en la asignación
    for (const existingRow of txSubjectGrades) {
      if (
        existingRow.submissionId === submissionId &&
        !expectedStudentById.has(existingRow.studentId)
      ) {
        await tx
          .delete(gradeEntries)
          .where(eq(gradeEntries.id, existingRow.id));
      }
    }

    for (const student of ctx.expectedStudents) {
      const evaluated = readyValidationsByStudentId.get(student.studentId);
      if (!evaluated) {
        throw new Error(
          `Inconsistencia interna: falta validación lista para el alumno "${student.studentId}".`,
        );
      }

      const existingEntry = txGradeByStudentId.get(student.studentId);
      const norm = evaluated.normalizedValues;
      const persistedAbsences = norm.absences ?? 0;

      if (existingEntry) {
        await tx
          .update(gradeEntries)
          .set({
            officialGroupId: student.officialGroupId,
            teacherId: ctx.teacher.id,
            englishLevelId: derivedEnglishLevelId,
            absences: persistedAbsences,
            participation: norm.participation,
            project: norm.project,
            assignments: norm.assignments,
            exam: norm.exam,
            finalGrade: evaluated.finalGrade,
            scaleConfirmed: evaluated.scaleConfirmed,
            status: "ready",
            updatedAt: nowIso,
          })
          .where(eq(gradeEntries.id, existingEntry.id));
      } else {
        await tx.insert(gradeEntries).values({
          id: generateCaptureId("grade"),
          submissionId,
          cycleId: ctx.cycle.id,
          termId: ctx.term.id,
          studentId: student.studentId,
          officialGroupId: student.officialGroupId,
          subjectId: ctx.subject.id,
          teacherId: ctx.teacher.id,
          englishLevelId: derivedEnglishLevelId,
          absences: persistedAbsences,
          participation: norm.participation,
          project: norm.project,
          assignments: norm.assignments,
          exam: norm.exam,
          finalGrade: evaluated.finalGrade,
          scaleConfirmed: evaluated.scaleConfirmed,
          status: "ready",
          capturedAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }
  });

  return getTeacherCaptureWorkspace(db, {
    actorUserId: params.actorUserId,
    assignmentId: params.assignmentId,
    now,
  });
}
