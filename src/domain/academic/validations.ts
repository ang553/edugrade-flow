import { calculateFinalGrade, normalizeFloatingPoint } from "./calculations";
import { resolveGradeScale } from "./scales";
import type {
  AcademicLevel,
  EvaluationCriteriaValues,
  EvaluationCriterionKey,
  GradeEntryStatus,
  GradeMetadataFieldKey,
  GradeScaleConfig,
  RawNumericInput,
  ValidationIssue,
} from "./types";
import { detectDuplicateGradeEntries } from "./uniqueness";

export const EVALUATION_CRITERIA_KEYS: readonly EvaluationCriterionKey[] = [
  "participation",
  "project",
  "assignments",
  "exam",
];

export const REQUIRED_METADATA_KEYS: readonly GradeMetadataFieldKey[] = [
  "cycleId",
  "termId",
  "studentId",
  "officialGroupId",
  "subjectId",
  "teacherId",
];

export const CRITERIA_LABELS: Readonly<Record<EvaluationCriterionKey, string>> =
  {
    participation: "Participación",
    project: "Proyecto",
    assignments: "Trabajos",
    exam: "Examen",
  };

const METADATA_LABELS: Readonly<Record<GradeMetadataFieldKey, string>> = {
  cycleId: "Ciclo escolar",
  termId: "Trimestre",
  studentId: "Alumno",
  officialGroupId: "Grupo oficial",
  subjectId: "Materia",
  teacherId: "Maestro",
};

const STRICT_DECIMAL_PATTERN = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;

type ParsedNumericField =
  | { kind: "empty" }
  | { kind: "non_numeric" }
  | { kind: "number"; value: number };

export type GradeEntryValidationInput = {
  id?: string;
  cycleId?: string | null;
  termId?: string | null;
  studentId?: string | null;
  officialGroupId?: string | null;
  subjectId?: string | null;
  teacherId?: string | null;
  englishLevelId?: string | null;
  absences?: RawNumericInput;
  participation?: RawNumericInput;
  project?: RawNumericInput;
  assignments?: RawNumericInput;
  exam?: RawNumericInput;
  recordedFinalGrade?: RawNumericInput;
  scaleConfirmed?: boolean;
};

export type ValidateGradeEntryOptions = {
  requireMetadata?: boolean;
};

export type GradeEntryValidationResult = {
  status: GradeEntryStatus;
  canSubmit: boolean;
  finalGrade: number | null;
  normalizedValues: {
    absences: number | null;
    participation: number | null;
    project: number | null;
    assignments: number | null;
    exam: number | null;
  };
  scaleConfirmed: boolean;
  issues: ValidationIssue[];
};

export type SubmissionEntryCandidate = GradeEntryValidationInput & {
  studentId: string;
  status?: GradeEntryStatus;
  academicLevel?: AcademicLevel;
  scale?: GradeScaleConfig;
  isEnglish?: boolean;
};

export type ValidateSubmissionEntriesOptions = {
  scale?: GradeScaleConfig | AcademicLevel;
  requireMetadata?: boolean;
};

export type SubmissionValidationResult = {
  canSubmit: boolean;
  nextSubmissionStatus: "submitted" | null;
  missingStudentIds: string[];
  unexpectedStudentIds: string[];
  pendingStudentIds: string[];
  errorStudentIds: string[];
  duplicateStudentIds: string[];
  unconfirmedScaleWarningStudentIds: string[];
  issues: ValidationIssue[];
};

function parseRawNumericField(raw: RawNumericInput): ParsedNumericField {
  if (raw === null || raw === undefined) {
    return { kind: "empty" };
  }

  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed === "") {
      return { kind: "empty" };
    }
    if (!STRICT_DECIMAL_PATTERN.test(trimmed)) {
      return { kind: "non_numeric" };
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      return { kind: "non_numeric" };
    }
    return {
      kind: "number",
      value: Object.is(parsed, -0) ? 0 : parsed,
    };
  }

  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      return { kind: "non_numeric" };
    }
    return {
      kind: "number",
      value: Object.is(raw, -0) ? 0 : raw,
    };
  }

  return { kind: "non_numeric" };
}

function capitalize(text: string): string {
  return text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);
}

export function validateGradeEntry(
  input: GradeEntryValidationInput,
  scaleOrLevel: GradeScaleConfig | AcademicLevel,
  options?: ValidateGradeEntryOptions,
): GradeEntryValidationResult {
  const scale = resolveGradeScale(scaleOrLevel);
  const issues: ValidationIssue[] = [];
  const scaleConfirmed = input.scaleConfirmed === true;

  // V04: validar metadatos obligatorios cuando se exige registro completo o se pasan explícitamente vacíos
  for (const key of REQUIRED_METADATA_KEYS) {
    const rawMeta = input[key];
    const wasExplicitlyProvided = key in input && rawMeta !== undefined;
    if (options?.requireMetadata === true || wasExplicitlyProvided) {
      if (typeof rawMeta !== "string" || rawMeta.trim().length === 0) {
        issues.push({
          code: "V04",
          severity: "error",
          message: `El campo obligatorio "${METADATA_LABELS[key]}" está vacío.`,
          field: key,
        });
      }
    }
  }

  // Validar inasistencias (V05, V06): entero >= 0 cuando se captura
  let normalizedAbsences: number | null = null;
  const parsedAbsences = parseRawNumericField(input.absences);
  if (parsedAbsences.kind === "non_numeric") {
    issues.push({
      code: "V05",
      severity: "error",
      message: "Inasistencias debe ser un número entero válido.",
      field: "absences",
    });
  } else if (parsedAbsences.kind === "number") {
    if (parsedAbsences.value < 0) {
      issues.push({
        code: "V06",
        severity: "error",
        message: "Inasistencias no permite valores negativos.",
        field: "absences",
      });
    }
    if (!Number.isInteger(parsedAbsences.value)) {
      issues.push({
        code: "V05",
        severity: "error",
        message: "Inasistencias debe ser un número entero sin decimales.",
        field: "absences",
      });
    }
    if (parsedAbsences.value >= 0 && Number.isInteger(parsedAbsences.value)) {
      normalizedAbsences = parsedAbsences.value;
    }
  }

  // Validar los 4 criterios de evaluación (V05, V06, V07, V10)
  const normalizedCriteria: Record<EvaluationCriterionKey, number | null> = {
    participation: null,
    project: null,
    assignments: null,
    exam: null,
  };
  const missingCriteria: EvaluationCriterionKey[] = [];

  for (const key of EVALUATION_CRITERIA_KEYS) {
    const label = CRITERIA_LABELS[key];
    const parsed = parseRawNumericField(input[key]);

    if (parsed.kind === "empty") {
      missingCriteria.push(key);
      continue;
    }

    if (parsed.kind === "non_numeric") {
      issues.push({
        code: "V05",
        severity: "error",
        message: `${label} debe contener un valor numérico válido.`,
        field: key,
      });
      continue;
    }

    const value = parsed.value;
    let fieldHasError = false;

    if (value < 0) {
      fieldHasError = true;
      issues.push({
        code: "V06",
        severity: "error",
        message: `${label} no permite valores negativos.`,
        field: key,
      });
    }

    if (!scale.decimalsAllowed && !Number.isInteger(value)) {
      fieldHasError = true;
      issues.push({
        code: "V05",
        severity: "error",
        message: `${label} no permite valores decimales en la configuración actual.`,
        field: key,
      });
    }

    const maxScore = scale.maxCriterionScores?.[key];
    if (maxScore !== undefined && value > maxScore) {
      fieldHasError = true;
      issues.push({
        code: "V07",
        severity: "error",
        message: `${label} supera el puntaje máximo permitido (${maxScore}).`,
        field: key,
      });
    }

    if (!fieldHasError) {
      normalizedCriteria[key] = value;
    }
  }

  if (missingCriteria.length > 0) {
    for (const key of missingCriteria) {
      issues.push({
        code: "V10",
        severity: "warning",
        message: `Falta capturar el criterio "${CRITERIA_LABELS[key]}".`,
        field: key,
      });
    }
  }

  const hasCriticalFieldErrors = issues.some(
    (issue) => issue.severity === "error",
  );

  if (hasCriticalFieldErrors) {
    return {
      status: "error",
      canSubmit: false,
      finalGrade: null,
      normalizedValues: {
        absences: normalizedAbsences,
        ...normalizedCriteria,
      },
      scaleConfirmed,
      issues,
    };
  }

  // V10: Si falta cualquiera de los 4 criterios y no hay errores de formato/rango -> pending, sin coercionar a 0
  if (missingCriteria.length > 0) {
    return {
      status: "pending",
      canSubmit: false,
      finalGrade: null,
      normalizedValues: {
        absences: normalizedAbsences,
        ...normalizedCriteria,
      },
      scaleConfirmed,
      issues,
    };
  }

  // Todos los criterios están presentes y son números válidos >= 0
  const completeCriteria: EvaluationCriteriaValues = {
    participation: normalizedCriteria.participation as number,
    project: normalizedCriteria.project as number,
    assignments: normalizedCriteria.assignments as number,
    exam: normalizedCriteria.exam as number,
  };

  const finalGrade = calculateFinalGrade(completeCriteria, {
    roundingStrategy: scale.roundingStrategy,
  });

  // V09: Si se proporcionó una calificación final registrada previa, verificar suma exacta
  if (
    input.recordedFinalGrade !== undefined &&
    input.recordedFinalGrade !== null &&
    !(
      typeof input.recordedFinalGrade === "string" &&
      input.recordedFinalGrade.trim() === ""
    )
  ) {
    const parsedRecorded = parseRawNumericField(input.recordedFinalGrade);
    if (parsedRecorded.kind !== "number") {
      issues.push({
        code: "V05",
        severity: "error",
        message: "La calificación final registrada no es un número válido.",
        field: "recordedFinalGrade",
      });
    } else if (
      normalizeFloatingPoint(parsedRecorded.value) !== finalGrade
    ) {
      issues.push({
        code: "V09",
        severity: "error",
        message: `La calificación final registrada (${parsedRecorded.value}) no coincide con la suma calculada (${finalGrade}).`,
        field: "finalGrade",
      });
    }
  }

  const levelDisplay = capitalize(scale.academicLevel);

  // V07 / V30 / V31: Rango por escala del nivel educativo
  if (finalGrade < scale.minGrade) {
    issues.push({
      code: "V30",
      severity: "error",
      message: `${levelDisplay} usa escala de ${scale.minGrade} a ${scale.maxGrade}. La calificación final (${finalGrade}) es menor al mínimo permitido (${scale.minGrade}).`,
      field: "finalGrade",
    });
  } else if (finalGrade > scale.maxGrade) {
    issues.push({
      code: "V07",
      severity: "error",
      message: `La calificación final (${finalGrade}) supera el máximo permitido (${scale.maxGrade}).`,
      field: "finalGrade",
    });

    if (
      scale.academicLevel === "secundaria" &&
      finalGrade > 10 &&
      finalGrade <= 100
    ) {
      const suggested = normalizeFloatingPoint(finalGrade / 10);
      const scaleMessage = `Secundaria usa escala de ${scale.minGrade} a ${scale.maxGrade}. Revisa si quisiste capturar ${suggested} en lugar de ${finalGrade}.`;
      issues.push({
        code: "V30",
        severity: "error",
        message: scaleMessage,
        field: "finalGrade",
      });
      issues.push({
        code: "V31",
        severity: "error",
        message: scaleMessage,
        field: "finalGrade",
      });
    } else {
      issues.push({
        code: "V30",
        severity: "error",
        message: `${levelDisplay} usa escala de ${scale.minGrade} a ${scale.maxGrade}. La calificación final (${finalGrade}) está fuera del rango permitido.`,
        field: "finalGrade",
      });
    }
  }

  if (issues.some((issue) => issue.severity === "error")) {
    return {
      status: "error",
      canSubmit: false,
      finalGrade,
      normalizedValues: {
        absences: normalizedAbsences,
        ...completeCriteria,
      },
      scaleConfirmed,
      issues,
    };
  }

  // V31: Advertencia preventiva de escala baja (ej. 8 en lugar de 80 en preparatoria)
  if (
    scale.suspiciousLowThreshold !== null &&
    finalGrade <= scale.suspiciousLowThreshold
  ) {
    const canSuggestTenfold =
      finalGrade > 0 &&
      normalizeFloatingPoint(finalGrade * 10) <= scale.maxGrade;
    const suggestedTenfold = normalizeFloatingPoint(finalGrade * 10);

    if (!scaleConfirmed) {
      const warningMessage = canSuggestTenfold
        ? `${levelDisplay} usa escala de ${scale.minGrade} a ${scale.maxGrade}. Revisa si quisiste capturar ${suggestedTenfold} en lugar de ${finalGrade}.`
        : `La calificación ${finalGrade} se encuentra en zona de advertencia de escala (${scale.minGrade} a ${scale.maxGrade}) para ${scale.academicLevel}. Confirma explícitamente si el valor es correcto.`;

      issues.push({
        code: "V31",
        severity: "warning",
        message: warningMessage,
        field: "finalGrade",
      });

      return {
        status: "scale_warning",
        canSubmit: false,
        finalGrade,
        normalizedValues: {
          absences: normalizedAbsences,
          ...completeCriteria,
        },
        scaleConfirmed: false,
        issues,
      };
    }

    issues.push({
      code: "V31",
      severity: "info",
      message: `Calificación baja (${finalGrade}) confirmada explícitamente por el docente en escala ${scale.minGrade} a ${scale.maxGrade}.`,
      field: "finalGrade",
    });
  }

  return {
    status: "ready",
    canSubmit: true,
    finalGrade,
    normalizedValues: {
      absences: normalizedAbsences,
      ...completeCriteria,
    },
    scaleConfirmed,
    issues,
  };
}

function hasRawCriteriaFields(entry: SubmissionEntryCandidate): boolean {
  return (
    "participation" in entry ||
    "project" in entry ||
    "assignments" in entry ||
    "exam" in entry ||
    "absences" in entry
  );
}

export function validateSubmissionEntries(
  entries: SubmissionEntryCandidate[],
  expectedStudentIds: string[],
  options?: ValidateSubmissionEntriesOptions,
): SubmissionValidationResult {
  const issues: ValidationIssue[] = [];
  const expectedSet = new Set(expectedStudentIds.map((id) => id.trim()));

  const missingStudentIds: string[] = [];
  const unexpectedSet = new Set<string>();
  const pendingSet = new Set<string>();
  const errorSet = new Set<string>();
  const duplicateSet = new Set<string>();
  const unconfirmedScaleWarningSet = new Set<string>();

  const seenStudentCounts = new Map<string, number>();
  for (const entry of entries) {
    const sid = entry.studentId.trim();
    seenStudentCounts.set(sid, (seenStudentCounts.get(sid) ?? 0) + 1);
    if (!expectedSet.has(sid)) {
      unexpectedSet.add(sid);
    }
  }

  for (const expectedId of expectedSet) {
    if (!seenStudentCounts.has(expectedId)) {
      missingStudentIds.push(expectedId);
      issues.push({
        code: "V10",
        severity: "error",
        message: `El alumno "${expectedId}" no tiene registro de captura en la entrega.`,
        field: "studentId",
      });
    }
  }

  for (const unexpectedId of unexpectedSet) {
    issues.push({
      code: "V04",
      severity: "error",
      message: `El alumno "${unexpectedId}" no pertenece a la lista esperada de la asignación.`,
      field: "studentId",
    });
  }

  for (const [studentId, count] of seenStudentCounts.entries()) {
    if (count > 1) {
      duplicateSet.add(studentId);
      issues.push({
        code: "V13",
        severity: "error",
        message: `El alumno "${studentId}" aparece duplicado (${count} veces) dentro de la entrega.`,
        field: "studentId",
      });
    }
  }

  // También verificar duplicados por llave canónica cuando las entradas incluyen metadatos completos
  const entriesWithFullKeys = entries.filter(
    (
      e,
    ): e is SubmissionEntryCandidate & {
      cycleId: string;
      termId: string;
      subjectId: string;
    } =>
      typeof e.cycleId === "string" &&
      e.cycleId.trim().length > 0 &&
      typeof e.termId === "string" &&
      e.termId.trim().length > 0 &&
      typeof e.subjectId === "string" &&
      e.subjectId.trim().length > 0,
  );

  if (entriesWithFullKeys.length > 1) {
    const duplicateReport = detectDuplicateGradeEntries(entriesWithFullKeys);
    for (const collision of duplicateReport.collisions) {
      duplicateSet.add(collision.studentId);
      issues.push({
        code: collision.code,
        severity: "error",
        message: collision.message,
        field: "studentId",
      });
    }
  }

  for (const entry of entries) {
    const sid = entry.studentId.trim();

    if (entry.status === "duplicate") {
      duplicateSet.add(sid);
      issues.push({
        code: "V13",
        severity: "error",
        message: `El registro del alumno "${sid}" está marcado como duplicado.`,
        field: "studentId",
      });
      continue;
    }

    const effectiveScale =
      entry.scale ?? entry.academicLevel ?? options?.scale ?? null;

    if (effectiveScale !== null && hasRawCriteriaFields(entry)) {
      const evaluated = validateGradeEntry(entry, effectiveScale, {
        requireMetadata: options?.requireMetadata,
      });

      if (evaluated.status === "pending") {
        pendingSet.add(sid);
        issues.push({
          code: "V10",
          severity: "error",
          message: `El alumno "${sid}" tiene criterios pendientes de captura.`,
          field: "studentId",
        });
      } else if (evaluated.status === "error") {
        errorSet.add(sid);
        issues.push(...evaluated.issues.filter((i) => i.severity === "error"));
      } else if (evaluated.status === "scale_warning") {
        unconfirmedScaleWarningSet.add(sid);
        issues.push({
          code: "V31",
          severity: "error",
          message: `El alumno "${sid}" requiere confirmación explícita de escala antes de enviar la entrega.`,
          field: "scaleConfirmed",
        });
      }
      continue;
    }

    // Evaluación por estado canónico precalculado cuando no se pasa escala para reevaluar crudos
    const status = entry.status ?? "pending";
    if (status === "pending") {
      pendingSet.add(sid);
      issues.push({
        code: "V10",
        severity: "error",
        message: `El alumno "${sid}" se encuentra en estado pendiente.`,
        field: "studentId",
      });
    } else if (status === "error") {
      errorSet.add(sid);
      issues.push({
        code: "V05",
        severity: "error",
        message: `El alumno "${sid}" presenta errores críticos de captura.`,
        field: "studentId",
      });
    } else if (status === "scale_warning" && entry.scaleConfirmed !== true) {
      unconfirmedScaleWarningSet.add(sid);
      issues.push({
        code: "V31",
        severity: "error",
        message: `El alumno "${sid}" tiene una advertencia de escala sin confirmar.`,
        field: "scaleConfirmed",
      });
    }
  }

  const unexpectedStudentIds = Array.from(unexpectedSet);
  const pendingStudentIds = Array.from(pendingSet);
  const errorStudentIds = Array.from(errorSet);
  const duplicateStudentIds = Array.from(duplicateSet);
  const unconfirmedScaleWarningStudentIds = Array.from(
    unconfirmedScaleWarningSet,
  );

  const canSubmit =
    expectedSet.size > 0 &&
    missingStudentIds.length === 0 &&
    unexpectedStudentIds.length === 0 &&
    pendingStudentIds.length === 0 &&
    errorStudentIds.length === 0 &&
    duplicateStudentIds.length === 0 &&
    unconfirmedScaleWarningStudentIds.length === 0;

  if (expectedSet.size === 0) {
    issues.push({
      code: "V10",
      severity: "error",
      message:
        "No se puede enviar una entrega sin alumnos activos esperados en la asignación.",
      field: "expectedStudentIds",
    });
  }

  return {
    canSubmit,
    nextSubmissionStatus: canSubmit ? "submitted" : null,
    missingStudentIds,
    unexpectedStudentIds,
    pendingStudentIds,
    errorStudentIds,
    duplicateStudentIds,
    unconfirmedScaleWarningStudentIds,
    issues,
  };
}
