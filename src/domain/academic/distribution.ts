import { calculateFinalGrade, normalizeFloatingPoint } from "./calculations";
import { resolveGradeScale } from "./scales";
import type {
  AcademicLevel,
  EvaluationCriterionKey,
  GradeScaleConfig,
  RawNumericInput,
  ValidationIssue,
} from "./types";
import { CRITERIA_LABELS, EVALUATION_CRITERIA_KEYS } from "./validations";

export type EvaluationDistribution = Record<EvaluationCriterionKey, number>;

export type RawEvaluationDistributionInput = Partial<
  Record<EvaluationCriterionKey, RawNumericInput>
>;

export type EvaluationDistributionValidationResult = {
  isValid: boolean;
  totalMax: number | null;
  expectedMax: number;
  normalizedDistribution: EvaluationDistribution | null;
  fieldErrors: Partial<Record<EvaluationCriterionKey, string>>;
  issues: ValidationIssue[];
};

const STRICT_DECIMAL_PATTERN = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;

type ParsedCriterionMax =
  | { kind: "empty" }
  | { kind: "non_numeric" }
  | { kind: "number"; value: number };

function parseStrictNumericField(raw: RawNumericInput): ParsedCriterionMax {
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
      value: Object.is(parsed, -0) ? 0 : normalizeFloatingPoint(parsed),
    };
  }

  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      return { kind: "non_numeric" };
    }
    return {
      kind: "number",
      value: Object.is(raw, -0) ? 0 : normalizeFloatingPoint(raw),
    };
  }

  return { kind: "non_numeric" };
}

function getAcademicLevelSpanishLabel(
  level: AcademicLevel,
): "Secundaria" | "Preparatoria" {
  return level === "secundaria" ? "Secundaria" : "Preparatoria";
}

/**
 * Sugerencia inicial editable y neutral para precargar el formulario de captura
 * únicamente cuando una asignación aún no tiene distribución guardada.
 * Jamás debe imponerse como tope fijo obligatorio por criterio.
 */
export function getDefaultDistributionSuggestion(
  academicLevel: AcademicLevel,
): EvaluationDistribution {
  if (academicLevel === "secundaria") {
    return {
      participation: 2.5,
      project: 2.5,
      assignments: 2.5,
      exam: 2.5,
    };
  }

  return {
    participation: 25,
    project: 25,
    assignments: 25,
    exam: 25,
  };
}

/**
 * Aplica la distribución configurable de puntajes máximos por criterio sobre la escala del nivel educativo.
 */
export function applyDistributionToScale(
  scaleOrLevel: GradeScaleConfig | AcademicLevel,
  distribution: EvaluationDistribution,
): GradeScaleConfig {
  const base = resolveGradeScale(scaleOrLevel);
  return {
    ...base,
    maxCriterionScores: {
      participation: normalizeFloatingPoint(distribution.participation),
      project: normalizeFloatingPoint(distribution.project),
      assignments: normalizeFloatingPoint(distribution.assignments),
      exam: normalizeFloatingPoint(distribution.exam),
    },
  };
}

/**
 * Valida la distribución de puntajes máximos decidida por el docente:
 * - Cada criterio puede valer 0 o un número positivo (>= 0).
 * - Ningún criterio individual puede superar scale.maxGrade.
 * - La suma exacta de los 4 criterios debe coincidir con scale.maxGrade (10 en secundaria, 100 en preparatoria).
 */
export function validateEvaluationDistribution(
  input: RawEvaluationDistributionInput | null | undefined,
  scaleOrLevel: GradeScaleConfig | AcademicLevel,
): EvaluationDistributionValidationResult {
  const scale = resolveGradeScale(scaleOrLevel);
  const expectedMax = normalizeFloatingPoint(scale.maxGrade);
  const issues: ValidationIssue[] = [];
  const fieldErrors: Partial<Record<EvaluationCriterionKey, string>> = {};

  const nonNegativeValues: Partial<EvaluationDistribution> = {};
  let allFourAreValidNonNegativeNumbers = true;

  for (const key of EVALUATION_CRITERIA_KEYS) {
    const label = CRITERIA_LABELS[key];
    const rawValue = input ? input[key] : undefined;
    const parsed = parseStrictNumericField(rawValue);

    if (parsed.kind === "empty") {
      allFourAreValidNonNegativeNumbers = false;
      const message = `Debes indicar el puntaje máximo de ${label}.`;
      fieldErrors[key] = message;
      issues.push({
        code: "V04",
        severity: "error",
        message,
        field: key,
      });
      continue;
    }

    if (parsed.kind === "non_numeric") {
      allFourAreValidNonNegativeNumbers = false;
      const message = `El puntaje máximo de ${label} debe ser un número válido.`;
      fieldErrors[key] = message;
      issues.push({
        code: "V05",
        severity: "error",
        message,
        field: key,
      });
      continue;
    }

    const value = parsed.value;

    if (value < 0) {
      allFourAreValidNonNegativeNumbers = false;
      const message = `El puntaje máximo de ${label} no permite valores negativos.`;
      fieldErrors[key] = message;
      issues.push({
        code: "V06",
        severity: "error",
        message,
        field: key,
      });
      continue;
    }

    if (!scale.decimalsAllowed && !Number.isInteger(value)) {
      allFourAreValidNonNegativeNumbers = false;
      const message = `El puntaje máximo de ${label} debe ser un número entero sin decimales.`;
      fieldErrors[key] = message;
      issues.push({
        code: "V05",
        severity: "error",
        message,
        field: key,
      });
      continue;
    }

    nonNegativeValues[key] = value;

    if (value > expectedMax) {
      const message = `El puntaje máximo de ${label} no puede superar ${expectedMax}.`;
      fieldErrors[key] = message;
      issues.push({
        code: "V07",
        severity: "error",
        message,
        field: key,
      });
    }
  }

  let totalMax: number | null = null;

  if (allFourAreValidNonNegativeNumbers) {
    const candidateDistribution: EvaluationDistribution = {
      participation: nonNegativeValues.participation as number,
      project: nonNegativeValues.project as number,
      assignments: nonNegativeValues.assignments as number,
      exam: nonNegativeValues.exam as number,
    };

    totalMax = calculateFinalGrade(candidateDistribution, {
      roundingStrategy: scale.roundingStrategy,
    });

    if (totalMax !== expectedMax) {
      const levelLabel = getAcademicLevelSpanishLabel(scale.academicLevel);
      issues.push({
        code: "V09",
        severity: "error",
        message: `La suma de los puntajes máximos (${totalMax}) debe ser exactamente ${expectedMax} puntos para ${levelLabel}.`,
        field: "distributionTotal",
      });
    }
  }

  const isValid =
    allFourAreValidNonNegativeNumbers &&
    issues.every((issue) => issue.severity !== "error");

  return {
    isValid,
    totalMax,
    expectedMax,
    normalizedDistribution: isValid
      ? {
          participation: nonNegativeValues.participation as number,
          project: nonNegativeValues.project as number,
          assignments: nonNegativeValues.assignments as number,
          exam: nonNegativeValues.exam as number,
        }
      : null,
    fieldErrors,
    issues,
  };
}
