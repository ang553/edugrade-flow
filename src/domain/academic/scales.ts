import type { AcademicLevel, GradeScaleConfig } from "./types";

export const DEFAULT_GRADE_SCALES: Readonly<
  Record<AcademicLevel, GradeScaleConfig>
> = {
  secundaria: {
    academicLevel: "secundaria",
    minGrade: 1,
    maxGrade: 10,
    decimalsAllowed: true,
    suspiciousLowThreshold: null,
  },
  preparatoria: {
    academicLevel: "preparatoria",
    minGrade: 0,
    maxGrade: 100,
    decimalsAllowed: true,
    suspiciousLowThreshold: 10,
  },
};

export type GradeScaleOverrides = Partial<
  Omit<GradeScaleConfig, "academicLevel">
>;

export function getGradeScaleConfig(
  academicLevel: AcademicLevel,
  overrides?: GradeScaleOverrides,
): GradeScaleConfig {
  const base = DEFAULT_GRADE_SCALES[academicLevel];

  if (!overrides) {
    return { ...base };
  }

  return {
    ...base,
    ...overrides,
    academicLevel,
    suspiciousLowThreshold:
      overrides.suspiciousLowThreshold !== undefined
        ? overrides.suspiciousLowThreshold
        : base.suspiciousLowThreshold,
  };
}

export function resolveGradeScale(
  scaleOrLevel: GradeScaleConfig | AcademicLevel,
): GradeScaleConfig {
  if (typeof scaleOrLevel === "string") {
    return getGradeScaleConfig(scaleOrLevel);
  }
  return scaleOrLevel;
}

export function getScaleBannerMessage(
  academicLevel: AcademicLevel,
  scale?: Partial<Pick<GradeScaleConfig, "minGrade" | "maxGrade">>,
): string {
  const defaults = DEFAULT_GRADE_SCALES[academicLevel];
  const minGrade = scale?.minGrade ?? defaults.minGrade;
  const maxGrade = scale?.maxGrade ?? defaults.maxGrade;

  return `Recuerda capturar calificaciones en escala de ${minGrade} a ${maxGrade} para ${academicLevel}.`;
}
