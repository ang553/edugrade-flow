import type {
  EnglishLevelEnrollmentInput,
  EnglishLevelRef,
  GradeUniquenessInput,
  OfficialGroupRef,
  SubjectRef,
  TeacherAssignmentInput,
  ValidationIssue,
} from "./types";

export type BuildGradeUniquenessKeyInput = {
  cycleId: string;
  termId: string;
  studentId: string;
  subjectId: string;
};

export type DuplicateCollisionGroup = {
  key: string;
  cycleId: string;
  termId: string;
  studentId: string;
  subjectId: string;
  indices: number[];
  entryIds: string[];
  englishLevelIds: (string | null)[];
  hasCrossEnglishLevelCollision: boolean;
  code: "V13" | "V14";
  message: string;
};

export type DuplicateDetectionResult = {
  hasDuplicates: boolean;
  duplicateKeys: string[];
  collidingIndices: number[];
  collidingEntryIds: string[];
  collisions: DuplicateCollisionGroup[];
  issues: ValidationIssue[];
};

export type ValidateEnglishLevelEnrollmentParams = {
  enrollment: EnglishLevelEnrollmentInput;
  studentGroupLevel: EnglishLevelRef["level"];
  studentCycleId: string;
  englishLevel: EnglishLevelRef;
  existingActiveEnrollments: EnglishLevelEnrollmentInput[];
};

export type ValidateTeacherAssignmentParams = {
  assignment: TeacherAssignmentInput;
  subject: SubjectRef;
  officialGroup?: OfficialGroupRef | null;
  englishLevel?: EnglishLevelRef | null;
  existingActiveAssignments?: TeacherAssignmentInput[];
};

export type InvariantValidationResult = {
  isValid: boolean;
  issues: ValidationIssue[];
};

export function buildGradeUniquenessKey({
  cycleId,
  termId,
  studentId,
  subjectId,
}: BuildGradeUniquenessKeyInput): string {
  return [
    cycleId.trim(),
    termId.trim(),
    studentId.trim(),
    subjectId.trim(),
  ].join("::");
}

export function detectDuplicateGradeEntries(
  entries: GradeUniquenessInput[],
): DuplicateDetectionResult {
  const buckets = new Map<
    string,
    {
      sample: GradeUniquenessInput;
      items: Array<{ index: number; entry: GradeUniquenessInput }>;
    }
  >();

  entries.forEach((entry, index) => {
    const key = buildGradeUniquenessKey(entry);
    const existing = buckets.get(key);
    if (existing) {
      existing.items.push({ index, entry });
    } else {
      buckets.set(key, { sample: entry, items: [{ index, entry }] });
    }
  });

  const duplicateKeys: string[] = [];
  const collidingIndexSet = new Set<number>();
  const collidingEntryIds: string[] = [];
  const collisions: DuplicateCollisionGroup[] = [];
  const issues: ValidationIssue[] = [];

  for (const [key, bucket] of buckets.entries()) {
    if (bucket.items.length < 2) {
      continue;
    }

    duplicateKeys.push(key);
    const indices = bucket.items.map((item) => item.index);
    indices.forEach((idx) => collidingIndexSet.add(idx));

    const entryIds = bucket.items
      .map((item) => item.entry.id)
      .filter((id): id is string => typeof id === "string" && id.length > 0);
    collidingEntryIds.push(...entryIds);

    const englishLevelIds = bucket.items.map((item) =>
      typeof item.entry.englishLevelId === "string" &&
      item.entry.englishLevelId.trim().length > 0
        ? item.entry.englishLevelId.trim()
        : null,
    );

    const distinctEnglishLevels = new Set(
      englishLevelIds.filter((lvl): lvl is string => lvl !== null),
    );

    const isEnglishCollision =
      bucket.items.some((item) => item.entry.isEnglish === true) ||
      distinctEnglishLevels.size > 0;

    const hasCrossEnglishLevelCollision = distinctEnglishLevels.size > 1;
    const code: "V13" | "V14" = isEnglishCollision ? "V14" : "V13";

    const message = isEnglishCollision
      ? hasCrossEnglishLevelCollision
        ? `Calificación duplicada de Inglés para el alumno "${bucket.sample.studentId}" en el trimestre "${bucket.sample.termId}" capturada desde múltiples niveles (${Array.from(distinctEnglishLevels).join(", ")}).`
        : `Calificación duplicada de Inglés para el alumno "${bucket.sample.studentId}" en el trimestre "${bucket.sample.termId}".`
      : `Calificación duplicada para el alumno "${bucket.sample.studentId}", materia "${bucket.sample.subjectId}" y trimestre "${bucket.sample.termId}".`;

    collisions.push({
      key,
      cycleId: bucket.sample.cycleId.trim(),
      termId: bucket.sample.termId.trim(),
      studentId: bucket.sample.studentId.trim(),
      subjectId: bucket.sample.subjectId.trim(),
      indices,
      entryIds,
      englishLevelIds,
      hasCrossEnglishLevelCollision,
      code,
      message,
    });

    issues.push({
      code,
      severity: "error",
      message,
      field: "studentId",
    });
  }

  return {
    hasDuplicates: collisions.length > 0,
    duplicateKeys,
    collidingIndices: Array.from(collidingIndexSet).sort((a, b) => a - b),
    collidingEntryIds,
    collisions,
    issues,
  };
}

export function validateEnglishLevelEnrollment({
  enrollment,
  studentGroupLevel,
  studentCycleId,
  englishLevel,
  existingActiveEnrollments,
}: ValidateEnglishLevelEnrollmentParams): InvariantValidationResult {
  const issues: ValidationIssue[] = [];

  if (enrollment.englishLevelId !== englishLevel.id) {
    issues.push({
      code: "ENGLISH_LEVEL_MISMATCH",
      severity: "error",
      message:
        "La inscripción no coincide con el identificador del nivel de inglés proporcionado.",
      field: "englishLevelId",
    });
  }

  if (studentGroupLevel !== englishLevel.level) {
    issues.push({
      code: "ENGLISH_LEVEL_MISMATCH",
      severity: "error",
      message: `No se permite inscribir un alumno de ${studentGroupLevel} en un nivel de inglés de ${englishLevel.level}.`,
      field: "englishLevelId",
    });
  }

  if (
    enrollment.cycleId !== studentCycleId ||
    enrollment.cycleId !== englishLevel.cycleId
  ) {
    issues.push({
      code: "CYCLE_MISMATCH",
      severity: "error",
      message:
        "El ciclo escolar de la inscripción debe coincidir con el del alumno y el del nivel de inglés.",
      field: "cycleId",
    });
  }

  const isEnrollmentActive = enrollment.isActive ?? true;
  if (isEnrollmentActive) {
    const conflictingEnrollment = existingActiveEnrollments.find(
      (existing) =>
        (existing.isActive ?? true) &&
        existing.cycleId === enrollment.cycleId &&
        existing.studentId === enrollment.studentId &&
        (enrollment.id === undefined || existing.id !== enrollment.id),
    );

    if (conflictingEnrollment) {
      issues.push({
        code: "V15",
        severity: "error",
        message: `El alumno "${enrollment.studentId}" ya pertenece a un nivel de inglés activo ("${conflictingEnrollment.englishLevelId}") en el ciclo "${enrollment.cycleId}".`,
        field: "studentId",
      });
    }
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}

export function validateTeacherAssignment({
  assignment,
  subject,
  officialGroup,
  englishLevel,
  existingActiveAssignments = [],
}: ValidateTeacherAssignmentParams): InvariantValidationResult {
  const issues: ValidationIssue[] = [];

  if (assignment.subjectId !== subject.id) {
    issues.push({
      code: "ASSIGNMENT_XOR_VIOLATION",
      severity: "error",
      message:
        "El identificador de materia en la asignación no coincide con la asignatura evaluada.",
      field: "subjectId",
    });
  }

  const hasOfficialGroupId =
    typeof assignment.officialGroupId === "string" &&
    assignment.officialGroupId.trim().length > 0;
  const hasEnglishLevelId =
    typeof assignment.englishLevelId === "string" &&
    assignment.englishLevelId.trim().length > 0;

  if (!subject.isEnglish) {
    if (!hasOfficialGroupId || assignment.englishLevelId !== null) {
      issues.push({
        code: "ASSIGNMENT_XOR_VIOLATION",
        severity: "error",
        message:
          "Una materia ordinaria exige grupo oficial asignado y prohíbe nivel de inglés.",
        field: !hasOfficialGroupId ? "officialGroupId" : "englishLevelId",
      });
    } else if (!officialGroup || officialGroup.id !== assignment.officialGroupId) {
      issues.push({
        code: "ASSIGNMENT_XOR_VIOLATION",
        severity: "error",
        message:
          "El grupo oficial referenciado en la asignación ordinaria no existe o no coincide.",
        field: "officialGroupId",
      });
    } else {
      if (officialGroup.cycleId !== assignment.cycleId) {
        issues.push({
          code: "CYCLE_MISMATCH",
          severity: "error",
          message:
            "El ciclo escolar de la asignación no coincide con el ciclo del grupo oficial.",
          field: "cycleId",
        });
      }
      if (officialGroup.level !== subject.level) {
        issues.push({
          code: "ASSIGNMENT_LEVEL_MISMATCH",
          severity: "error",
          message: `El nivel de la materia (${subject.level}) no coincide con el nivel del grupo oficial (${officialGroup.level}).`,
          field: "officialGroupId",
        });
      }
    }
  } else {
    if (!hasEnglishLevelId || assignment.officialGroupId !== null) {
      issues.push({
        code: "ASSIGNMENT_XOR_VIOLATION",
        severity: "error",
        message:
          "La materia de Inglés exige nivel de inglés asignado y prohíbe grupo oficial directo.",
        field: !hasEnglishLevelId ? "englishLevelId" : "officialGroupId",
      });
    } else if (!englishLevel || englishLevel.id !== assignment.englishLevelId) {
      issues.push({
        code: "ASSIGNMENT_XOR_VIOLATION",
        severity: "error",
        message:
          "El nivel de inglés referenciado en la asignación no existe o no coincide.",
        field: "englishLevelId",
      });
    } else {
      if (englishLevel.cycleId !== assignment.cycleId) {
        issues.push({
          code: "CYCLE_MISMATCH",
          severity: "error",
          message:
            "El ciclo escolar de la asignación no coincide con el ciclo del nivel de inglés.",
          field: "cycleId",
        });
      }
      if (englishLevel.level !== subject.level) {
        issues.push({
          code: "ASSIGNMENT_LEVEL_MISMATCH",
          severity: "error",
          message: `El nivel de la materia de Inglés (${subject.level}) no coincide con el nivel del grupo transversal (${englishLevel.level}).`,
          field: "englishLevelId",
        });
      }
    }
  }

  const isAssignmentActive = assignment.isActive ?? true;
  if (isAssignmentActive) {
    const duplicate = existingActiveAssignments.find((existing) => {
      if (!(existing.isActive ?? true)) {
        return false;
      }
      if (assignment.id !== undefined && existing.id === assignment.id) {
        return false;
      }
      if (
        existing.cycleId !== assignment.cycleId ||
        existing.subjectId !== assignment.subjectId
      ) {
        return false;
      }

      if (!subject.isEnglish && hasOfficialGroupId) {
        return existing.officialGroupId === assignment.officialGroupId;
      }
      if (subject.isEnglish && hasEnglishLevelId) {
        return existing.englishLevelId === assignment.englishLevelId;
      }
      return false;
    });

    if (duplicate) {
      issues.push({
        code: "ASSIGNMENT_DUPLICATE",
        severity: "error",
        message: subject.isEnglish
          ? `Ya existe una asignación activa para Inglés en el nivel "${assignment.englishLevelId}" durante el ciclo "${assignment.cycleId}".`
          : `Ya existe una asignación activa para la materia "${assignment.subjectId}" en el grupo "${assignment.officialGroupId}" durante el ciclo "${assignment.cycleId}".`,
        field: subject.isEnglish ? "englishLevelId" : "officialGroupId",
      });
    }
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}
