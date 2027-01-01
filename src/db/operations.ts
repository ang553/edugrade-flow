import { and, eq } from "drizzle-orm";
import {
  getGradeScaleConfig,
  validateEnglishLevelEnrollment,
  validateGradeEntry,
  validateTeacherAssignment,
  type GradeEntryStatus,
  type GradeEntryValidationResult,
  type GradeScaleConfig,
  type RawNumericInput,
  type ValidationIssue,
} from "../domain/academic";
import type { AppDatabase } from "./client";
import {
  captureSubmissions,
  englishLevelEnrollments,
  englishLevels,
  gradeEntries,
  gradeScales,
  officialGroups,
  students,
  subjects,
  teacherAssignments,
} from "./schema";

export type EnrollStudentInEnglishLevelInput = {
  id: string;
  cycleId: string;
  englishLevelId: string;
  studentId: string;
  isActive?: boolean;
};

export type EnrollStudentResult =
  | {
      ok: true;
      enrollment: typeof englishLevelEnrollments.$inferSelect;
      issues: ValidationIssue[];
    }
  | {
      ok: false;
      issues: ValidationIssue[];
    };

export type CreateTeacherAssignmentRecordInput = {
  id: string;
  cycleId: string;
  teacherId: string;
  subjectId: string;
  officialGroupId: string | null;
  englishLevelId: string | null;
  isActive?: boolean;
};

export type CreateTeacherAssignmentResult =
  | {
      ok: true;
      assignment: typeof teacherAssignments.$inferSelect;
      issues: ValidationIssue[];
    }
  | {
      ok: false;
      issues: ValidationIssue[];
    };

export type SaveValidatedGradeEntryInput = {
  id: string;
  submissionId: string;
  studentId: string;
  /** Ignorado en servidor (RB04): officialGroupId siempre se deriva de Student.officialGroupId */
  untrustedOfficialGroupId?: string;
  absences?: RawNumericInput;
  participation?: RawNumericInput;
  project?: RawNumericInput;
  assignments?: RawNumericInput;
  exam?: RawNumericInput;
  scaleConfirmed?: boolean;
  allowDraftIncomplete?: boolean;
  nowIso?: string;
};

export type SaveValidatedGradeEntryResult =
  | {
      ok: true;
      entry: typeof gradeEntries.$inferSelect;
      validation: GradeEntryValidationResult;
    }
  | {
      ok: false;
      status: GradeEntryStatus;
      issues: ValidationIssue[];
    };

export async function enrollStudentInEnglishLevel(
  db: AppDatabase,
  input: EnrollStudentInEnglishLevelInput,
): Promise<EnrollStudentResult> {
  const student = await db.query.students.findFirst({
    where: eq(students.id, input.studentId),
    with: { officialGroup: true },
  });

  if (!student || !student.officialGroup) {
    return {
      ok: false,
      issues: [
        {
          code: "V04",
          severity: "error",
          message: `El alumno "${input.studentId}" o su grupo oficial no existe.`,
          field: "studentId",
        },
      ],
    };
  }

  const englishLevel = await db.query.englishLevels.findFirst({
    where: eq(englishLevels.id, input.englishLevelId),
  });

  if (!englishLevel) {
    return {
      ok: false,
      issues: [
        {
          code: "V04",
          severity: "error",
          message: `El nivel de inglés "${input.englishLevelId}" no existe.`,
          field: "englishLevelId",
        },
      ],
    };
  }

  const activeEnrollments = await db.query.englishLevelEnrollments.findMany({
    where: and(
      eq(englishLevelEnrollments.cycleId, input.cycleId),
      eq(englishLevelEnrollments.studentId, input.studentId),
      eq(englishLevelEnrollments.isActive, true),
    ),
  });

  const validation = validateEnglishLevelEnrollment({
    enrollment: input,
    studentGroupLevel: student.officialGroup.level,
    studentCycleId: student.cycleId,
    englishLevel,
    existingActiveEnrollments: activeEnrollments,
  });

  if (!validation.isValid) {
    return {
      ok: false,
      issues: validation.issues,
    };
  }

  const valuesToInsert: typeof englishLevelEnrollments.$inferInsert = {
    id: input.id,
    cycleId: input.cycleId,
    englishLevelId: input.englishLevelId,
    studentId: input.studentId,
    isActive: input.isActive ?? true,
  };

  await db.insert(englishLevelEnrollments).values(valuesToInsert);

  const inserted = await db.query.englishLevelEnrollments.findFirst({
    where: eq(englishLevelEnrollments.id, input.id),
  });

  if (!inserted) {
    throw new Error(
      `No se pudo recuperar la inscripción de inglés "${input.id}" tras insertarla.`,
    );
  }

  return {
    ok: true,
    enrollment: inserted,
    issues: validation.issues,
  };
}

export async function createValidatedTeacherAssignment(
  db: AppDatabase,
  input: CreateTeacherAssignmentRecordInput,
): Promise<CreateTeacherAssignmentResult> {
  const subject = await db.query.subjects.findFirst({
    where: eq(subjects.id, input.subjectId),
  });

  if (!subject) {
    return {
      ok: false,
      issues: [
        {
          code: "V04",
          severity: "error",
          message: `La materia "${input.subjectId}" no existe.`,
          field: "subjectId",
        },
      ],
    };
  }

  const officialGroup = input.officialGroupId
    ? await db.query.officialGroups.findFirst({
        where: eq(officialGroups.id, input.officialGroupId),
      })
    : null;

  const englishLevel = input.englishLevelId
    ? await db.query.englishLevels.findFirst({
        where: eq(englishLevels.id, input.englishLevelId),
      })
    : null;

  const existingActive = await db.query.teacherAssignments.findMany({
    where: and(
      eq(teacherAssignments.cycleId, input.cycleId),
      eq(teacherAssignments.subjectId, input.subjectId),
      eq(teacherAssignments.isActive, true),
    ),
  });

  const validation = validateTeacherAssignment({
    assignment: input,
    subject,
    officialGroup,
    englishLevel,
    existingActiveAssignments: existingActive,
  });

  if (!validation.isValid) {
    return {
      ok: false,
      issues: validation.issues,
    };
  }

  await db.insert(teacherAssignments).values({
    id: input.id,
    cycleId: input.cycleId,
    teacherId: input.teacherId,
    subjectId: input.subjectId,
    officialGroupId: input.officialGroupId,
    englishLevelId: input.englishLevelId,
    isActive: input.isActive ?? true,
  });

  const created = await db.query.teacherAssignments.findFirst({
    where: eq(teacherAssignments.id, input.id),
  });

  if (!created) {
    throw new Error(
      `No se pudo recuperar la asignación docente "${input.id}" tras insertarla.`,
    );
  }

  return {
    ok: true,
    assignment: created,
    issues: validation.issues,
  };
}

export async function saveValidatedGradeEntry(
  db: AppDatabase,
  input: SaveValidatedGradeEntryInput,
): Promise<SaveValidatedGradeEntryResult> {
  const submission = await db.query.captureSubmissions.findFirst({
    where: eq(captureSubmissions.id, input.submissionId),
    with: {
      assignment: {
        with: {
          subject: true,
        },
      },
    },
  });

  if (!submission || !submission.assignment || !submission.assignment.subject) {
    return {
      ok: false,
      status: "error",
      issues: [
        {
          code: "V04",
          severity: "error",
          message: `La entrega "${input.submissionId}" o su asignación docente no existe.`,
          field: "submissionId",
        },
      ],
    };
  }

  const student = await db.query.students.findFirst({
    where: eq(students.id, input.studentId),
    with: {
      officialGroup: true,
    },
  });

  if (!student || !student.officialGroup) {
    return {
      ok: false,
      status: "error",
      issues: [
        {
          code: "V04",
          severity: "error",
          message: `El alumno "${input.studentId}" o su grupo oficial no existe.`,
          field: "studentId",
        },
      ],
    };
  }

  const assignment = submission.assignment;
  const subject = assignment.subject;

  // Verificar adscripción del alumno a la asignación (grupo oficial o inscripción activa de Inglés)
  if (!subject.isEnglish) {
    if (assignment.officialGroupId !== student.officialGroupId) {
      return {
        ok: false,
        status: "error",
        issues: [
          {
            code: "V04",
            severity: "error",
            message: `El alumno "${student.id}" pertenece al grupo "${student.officialGroupId}", no al grupo "${assignment.officialGroupId}" de la asignación.`,
            field: "studentId",
          },
        ],
      };
    }
  } else {
    if (!assignment.englishLevelId) {
      return {
        ok: false,
        status: "error",
        issues: [
          {
            code: "ASSIGNMENT_XOR_VIOLATION",
            severity: "error",
            message:
              "La asignación de Inglés carece de nivel de inglés asociado.",
            field: "englishLevelId",
          },
        ],
      };
    }

    const activeEnglishEnrollment =
      await db.query.englishLevelEnrollments.findFirst({
        where: and(
          eq(englishLevelEnrollments.cycleId, submission.cycleId),
          eq(englishLevelEnrollments.englishLevelId, assignment.englishLevelId),
          eq(englishLevelEnrollments.studentId, student.id),
          eq(englishLevelEnrollments.isActive, true),
        ),
      });

    if (!activeEnglishEnrollment) {
      return {
        ok: false,
        status: "error",
        issues: [
          {
            code: "V04",
            severity: "error",
            message: `El alumno "${student.id}" no está inscrito activamente en el nivel de inglés "${assignment.englishLevelId}".`,
            field: "studentId",
          },
        ],
      };
    }
  }

  // Cargar escala persistida en BD para el nivel educativo del grupo oficial del alumno
  const persistedScale = await db.query.gradeScales.findFirst({
    where: eq(gradeScales.academicLevel, student.officialGroup.level),
  });

  const maxCriterionScores =
    submission.participationMax !== null &&
    submission.projectMax !== null &&
    submission.assignmentsMax !== null &&
    submission.examMax !== null
      ? {
          participation: submission.participationMax,
          project: submission.projectMax,
          assignments: submission.assignmentsMax,
          exam: submission.examMax,
        }
      : undefined;

  const scaleConfig: GradeScaleConfig = persistedScale
    ? getGradeScaleConfig(persistedScale.academicLevel, {
        minGrade: persistedScale.minGrade,
        maxGrade: persistedScale.maxGrade,
        decimalsAllowed: persistedScale.decimalsAllowed,
        suspiciousLowThreshold: persistedScale.suspiciousLowThreshold,
        ...(maxCriterionScores ? { maxCriterionScores } : {}),
      })
    : getGradeScaleConfig(
        student.officialGroup.level,
        maxCriterionScores ? { maxCriterionScores } : undefined,
      );

  // RB04: officialGroupId siempre se deriva de Student.officialGroupId en servidor
  const derivedOfficialGroupId = student.officialGroupId;
  const derivedEnglishLevelId = subject.isEnglish
    ? assignment.englishLevelId
    : null;

  const validation = validateGradeEntry(
    {
      id: input.id,
      cycleId: submission.cycleId,
      termId: submission.termId,
      studentId: student.id,
      officialGroupId: derivedOfficialGroupId,
      subjectId: subject.id,
      teacherId: assignment.teacherId,
      englishLevelId: derivedEnglishLevelId,
      absences: input.absences,
      participation: input.participation,
      project: input.project,
      assignments: input.assignments,
      exam: input.exam,
      scaleConfirmed: input.scaleConfirmed,
    },
    scaleConfig,
    { requireMetadata: true },
  );

  if (validation.status === "error") {
    return {
      ok: false,
      status: "error",
      issues: validation.issues,
    };
  }

  if (!input.allowDraftIncomplete && validation.status !== "ready") {
    return {
      ok: false,
      status: validation.status,
      issues: validation.issues,
    };
  }

  // Verificar unicidad previa en BD (V13 / V14) antes de persistir
  const existingForStudentSubjectTerm = await db.query.gradeEntries.findFirst({
    where: and(
      eq(gradeEntries.cycleId, submission.cycleId),
      eq(gradeEntries.termId, submission.termId),
      eq(gradeEntries.studentId, student.id),
      eq(gradeEntries.subjectId, subject.id),
    ),
  });

  if (
    existingForStudentSubjectTerm &&
    existingForStudentSubjectTerm.id !== input.id
  ) {
    return {
      ok: false,
      status: "duplicate",
      issues: [
        {
          code: subject.isEnglish ? "V14" : "V13",
          severity: "error",
          message: subject.isEnglish
            ? `Ya existe una calificación de Inglés registrada para el alumno "${student.id}" en el trimestre "${submission.termId}".`
            : `Ya existe una calificación registrada para el alumno "${student.id}" en la materia "${subject.id}" y trimestre "${submission.termId}".`,
          field: "studentId",
        },
      ],
    };
  }

  const timestamp = input.nowIso ?? new Date().toISOString();
  const persistedAbsences =
    validation.status === "ready"
      ? (validation.normalizedValues.absences ?? 0)
      : validation.normalizedValues.absences;

  const rowValues: typeof gradeEntries.$inferInsert = {
    id: input.id,
    submissionId: submission.id,
    cycleId: submission.cycleId,
    termId: submission.termId,
    studentId: student.id,
    officialGroupId: derivedOfficialGroupId,
    subjectId: subject.id,
    teacherId: assignment.teacherId,
    englishLevelId: derivedEnglishLevelId,
    absences: persistedAbsences,
    participation: validation.normalizedValues.participation,
    project: validation.normalizedValues.project,
    assignments: validation.normalizedValues.assignments,
    exam: validation.normalizedValues.exam,
    finalGrade: validation.finalGrade,
    scaleConfirmed: validation.scaleConfirmed,
    status: validation.status,
    capturedAt: existingForStudentSubjectTerm?.capturedAt ?? timestamp,
    updatedAt: timestamp,
  };

  await db
    .insert(gradeEntries)
    .values(rowValues)
    .onConflictDoUpdate({
      target: gradeEntries.id,
      set: {
        absences: rowValues.absences,
        participation: rowValues.participation,
        project: rowValues.project,
        assignments: rowValues.assignments,
        exam: rowValues.exam,
        finalGrade: rowValues.finalGrade,
        scaleConfirmed: rowValues.scaleConfirmed,
        status: rowValues.status,
        updatedAt: rowValues.updatedAt,
      },
    });

  const saved = await db.query.gradeEntries.findFirst({
    where: eq(gradeEntries.id, input.id),
  });

  if (!saved) {
    throw new Error(
      `No se pudo recuperar la calificación "${input.id}" tras guardarla.`,
    );
  }

  return {
    ok: true,
    entry: saved,
    validation,
  };
}

export async function getGradeEntryWithContext(
  db: AppDatabase,
  gradeEntryId: string,
) {
  return db.query.gradeEntries.findFirst({
    where: eq(gradeEntries.id, gradeEntryId),
    with: {
      student: true,
      officialGroup: true,
      subject: true,
      englishLevel: true,
      teacher: true,
      submission: true,
    },
  });
}
