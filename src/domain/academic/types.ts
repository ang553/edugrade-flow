export type AcademicLevel = "secundaria" | "preparatoria";

export type ValidationSeverity = "error" | "warning" | "info";

export type GradeEntryStatus =
  | "pending"
  | "scale_warning"
  | "error"
  | "duplicate"
  | "ready"
  | "validated"
  | "corrected";

export type CaptureWindowStatus = "locked" | "active" | "closed";

export type TermStatus = "locked" | "active" | "closed";

export type CaptureSubmissionStatus =
  | "pending"
  | "draft"
  | "submitted"
  | "correction_requested"
  | "validated";

export type EvaluationCriterionKey =
  | "participation"
  | "project"
  | "assignments"
  | "exam";

export type GradeCaptureFieldKey = "absences" | EvaluationCriterionKey;

export type GradeMetadataFieldKey =
  | "cycleId"
  | "termId"
  | "studentId"
  | "officialGroupId"
  | "subjectId"
  | "teacherId";

export type RawNumericInput = number | string | null | undefined;

export type EvaluationCriteriaValues = Record<EvaluationCriterionKey, number>;

export type GradeScaleConfig = {
  academicLevel: AcademicLevel;
  minGrade: number;
  maxGrade: number;
  decimalsAllowed: boolean;
  suspiciousLowThreshold: number | null;
  maxCriterionScores?: Partial<Record<EvaluationCriterionKey, number>>;
  roundingStrategy?: (value: number) => number;
};

export type ValidationCode =
  | "V01"
  | "V02"
  | "V03"
  | "V04"
  | "V05"
  | "V06"
  | "V07"
  | "V08"
  | "V09"
  | "V10"
  | "V11"
  | "V12"
  | "V13"
  | "V14"
  | "V15"
  | "V21"
  | "V28"
  | "V29"
  | "V30"
  | "V31"
  | "V32"
  | "ENGLISH_LEVEL_MISMATCH"
  | "CYCLE_MISMATCH"
  | "ASSIGNMENT_XOR_VIOLATION"
  | "ASSIGNMENT_LEVEL_MISMATCH"
  | "ASSIGNMENT_DUPLICATE";

export type ValidationIssue = {
  code: ValidationCode;
  severity: ValidationSeverity;
  message: string;
  field?: string;
};

export type TermWindowRef = {
  id: string;
  cycleId: string;
  status: TermStatus;
  name?: string;
  order?: 1 | 2 | 3 | number;
};

export type CaptureWindowRef = {
  id?: string;
  cycleId: string;
  termId: string;
  academicLevel: AcademicLevel;
  status: CaptureWindowStatus;
  opensAt?: Date | string | null;
  closesAt?: Date | string | null;
};

export type GradeUniquenessInput = {
  id?: string;
  cycleId: string;
  termId: string;
  studentId: string;
  subjectId: string;
  englishLevelId?: string | null;
  isEnglish?: boolean;
};

export type EnglishLevelRef = {
  id: string;
  cycleId: string;
  level: AcademicLevel;
  name?: string;
  isActive?: boolean;
};

export type EnglishLevelEnrollmentInput = {
  id?: string;
  cycleId: string;
  englishLevelId: string;
  studentId: string;
  isActive?: boolean;
};

export type SubjectRef = {
  id: string;
  level: AcademicLevel;
  isEnglish: boolean;
  name?: string;
  isActive?: boolean;
};

export type OfficialGroupRef = {
  id: string;
  cycleId: string;
  level: AcademicLevel;
  name?: string;
  isActive?: boolean;
};

export type TeacherAssignmentInput = {
  id?: string;
  cycleId: string;
  teacherId: string;
  subjectId: string;
  officialGroupId: string | null;
  englishLevelId: string | null;
  isActive?: boolean;
};
