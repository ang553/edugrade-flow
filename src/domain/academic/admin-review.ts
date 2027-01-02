import type { AcademicLevel, CaptureSubmissionStatus } from "./types";

export type AdminReviewStatus = CaptureSubmissionStatus | "none";
export const ADMIN_REVIEW_STATUS_LABELS: Record<AdminReviewStatus, string> = {
  none: "Sin entrega",
  pending: "Pendiente de envío",
  draft: "En borrador",
  submitted: "Enviada por revisar",
  correction_requested: "Corrección solicitada",
  validated: "Validada",
};

export type AdminReviewFilters = Partial<Record<
  "cycleId" | "termId" | "academicLevel" | "officialGroupId" | "englishLevelId" | "teacherId" | "subjectId" | "status" | "search",
  string
>>;

export type AdminReviewRow = {
  key: string;
  assignmentId: string;
  submissionId: string | null;
  cycleId: string;
  cycleName: string;
  termId: string;
  termName: string;
  academicLevel: AcademicLevel;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  teacherActive: boolean;
  isEnglish: boolean;
  englishLevelId: string | null;
  targetLabel: string;
  officialGroups: Array<{ id: string; name: string }>;
  status: AdminReviewStatus;
  submittedAt: string | null;
  updatedAt: string | null;
  entryCount: number;
  expectedStudentCount: number;
};

export type AdminReviewInboxData = {
  rows: AdminReviewRow[];
  cycles: Array<{ id: string; name: string }>;
  terms: Array<{ id: string; name: string; cycleId: string }>;
  defaultCycleId: string;
  defaultTermId: string;
};

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/** Filters only whole deliveries; a group filter never slices an English level. */
export function filterAdminReviewRows(rows: readonly AdminReviewRow[], filters: AdminReviewFilters): AdminReviewRow[] {
  const selected = (value: string | undefined) => Boolean(value && value !== "all");
  return rows.filter((row) => {
    for (const key of ["cycleId", "termId", "academicLevel", "englishLevelId", "teacherId", "subjectId", "status"] as const) {
      if (selected(filters[key]) && row[key] !== filters[key]) return false;
    }
    if (selected(filters.officialGroupId) && !row.officialGroups.some((g) => g.id === filters.officialGroupId)) return false;
    const query = normalize(filters.search ?? "");
    return !query || normalize([
      row.assignmentId, row.submissionId ?? "", row.cycleName, row.termName,
      row.subjectName, row.teacherName, row.targetLabel,
      ADMIN_REVIEW_STATUS_LABELS[row.status], ...row.officialGroups.map((g) => g.name),
    ].join(" ")).includes(query);
  });
}
