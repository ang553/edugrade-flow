import type { EvaluationCriteriaValues } from "./types";

export type CalculateFinalGradeOptions = {
  roundingStrategy?: (value: number) => number;
};

const FLOAT_PRECISION_FACTOR = 1_000_000;

export function normalizeFloatingPoint(value: number): number {
  if (Object.is(value, -0) || value === 0) {
    return 0;
  }

  const sign = value < 0 ? -1 : 1;
  const normalizedAbs =
    Math.round((Math.abs(value) + Number.EPSILON) * FLOAT_PRECISION_FACTOR) /
    FLOAT_PRECISION_FACTOR;

  return normalizedAbs === 0 ? 0 : sign * normalizedAbs;
}

/**
 * V08 / V09: Suma exacta de los cuatro criterios de evaluación.
 * `absences` jamás participa en el cálculo de `finalGrade`.
 */
export function calculateFinalGrade(
  criteria: EvaluationCriteriaValues & { absences?: unknown },
  options?: CalculateFinalGradeOptions,
): number {
  const rawSum =
    criteria.participation +
    criteria.project +
    criteria.assignments +
    criteria.exam;

  const cleanSum = normalizeFloatingPoint(rawSum);

  if (options?.roundingStrategy) {
    return normalizeFloatingPoint(options.roundingStrategy(cleanSum));
  }

  return cleanSum;
}
