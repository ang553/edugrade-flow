import type { AdminBatchResult } from "./admin-validation-batch";

export function getBatchRequestErrorVariant(status: number | null): "warning" | "danger" {
  return status !== null && status >= 400 && status < 500 ? "warning" : "danger";
}

export function getAdminBatchResultPresentation(result: AdminBatchResult) {
  const { counts } = result;
  const technicalFailure = result.outcome === "rolled_back" || counts.rolled_back > 0;
  const allReviewed = counts.validated + counts.already_validated === result.entries.length && result.entries.length > 0;
  const hasProblems = counts.excluded > 0 || counts.conflict > 0 || counts.rolled_back > 0;
  const variant = technicalFailure ? "danger" as const : allReviewed && !hasProblems ? "success" as const : "warning" as const;
  const parts = [
    counts.validated ? `${counts.validated} ${counts.validated === 1 ? "validada" : "validadas"}` : "",
    counts.already_validated ? `${counts.already_validated} ya ${counts.already_validated === 1 ? "validada" : "validadas"}` : "",
    counts.excluded ? `${counts.excluded} ${counts.excluded === 1 ? "excluida" : "excluidas"}` : "",
    counts.conflict ? `${counts.conflict} ${counts.conflict === 1 ? "conflicto" : "conflictos"}` : "",
    counts.rolled_back ? `${counts.rolled_back} ${counts.rolled_back === 1 ? "revertida" : "revertidas"}` : "",
  ].filter(Boolean);
  return { variant, summary: parts.join(" · ") || "Sin validaciones nuevas", technicalFailure };
}
