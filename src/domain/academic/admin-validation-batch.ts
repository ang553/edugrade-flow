export const ADMIN_BATCH_LIMIT = 50;
export type BatchPreviewCategory = "eligible" | "already_validated" | "excluded";
export type BatchResultCategory = "validated" | "already_validated" | "excluded" | "conflict" | "rolled_back";
export type BatchEntry<C extends string = BatchPreviewCategory> = {
  submissionId: string; label: string; version: string | null; category: C; reasons: string[];
};
export type AdminBatchPreview = { entries: BatchEntry[]; counts: Record<BatchPreviewCategory, number> };
export type AdminBatchResult = {
  entries: BatchEntry<BatchResultCategory>[]; counts: Record<BatchResultCategory, number>;
  outcome: "complete" | "partial" | "no_changes" | "rolled_back" | "conflict"; message: string;
};
export type BatchPreviewRequest = { submissionIds: string[] };
export type BatchConfirmationRequest = BatchPreviewRequest & {
  confirmed: true; confirmedEligibleIds: string[]; expectedVersions: Array<{ submissionId: string; version: string }>;
};

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("INVALID_BATCH_REQUEST");
  return value as Record<string, unknown>;
}
function keys(value: Record<string, unknown>, expected: string[]) {
  if (Object.keys(value).length !== expected.length || expected.some((key) => !Object.hasOwn(value, key))) throw new Error("INVALID_BATCH_REQUEST");
}
function ids(value: unknown, allowEmpty = false): string[] {
  if (!Array.isArray(value) || value.length > ADMIN_BATCH_LIMIT || (!allowEmpty && value.length === 0) || value.some((id) => typeof id !== "string" || !id.trim() || id !== id.trim() || id.length > 200)) throw new Error("INVALID_BATCH_REQUEST");
  return [...new Set(value as string[])];
}
export function parseBatchPreviewRequest(raw: unknown): BatchPreviewRequest {
  const value = object(raw);
  keys(value, ["submissionIds"]);
  return { submissionIds: ids(value.submissionIds) };
}
export function parseBatchConfirmationRequest(raw: unknown): BatchConfirmationRequest {
  const value = object(raw);
  keys(value, ["submissionIds", "confirmedEligibleIds", "expectedVersions", "confirmed"]);
  const submissionIds = ids(value.submissionIds);
  const confirmedEligibleIds = ids(value.confirmedEligibleIds, true);
  if (value.confirmed !== true || confirmedEligibleIds.some((id) => !submissionIds.includes(id)) || !Array.isArray(value.expectedVersions) || value.expectedVersions.length > ADMIN_BATCH_LIMIT) throw new Error("INVALID_BATCH_REQUEST");
  const versions = new Map<string, string>();
  for (const rawVersion of value.expectedVersions) {
    const entry = object(rawVersion);
    keys(entry, ["submissionId", "version"]);
    if (typeof entry.submissionId !== "string" || !confirmedEligibleIds.includes(entry.submissionId) || typeof entry.version !== "string" || !/^[a-f0-9]{64}$/.test(entry.version) || (versions.has(entry.submissionId) && versions.get(entry.submissionId) !== entry.version)) throw new Error("INVALID_BATCH_REQUEST");
    versions.set(entry.submissionId, entry.version);
  }
  if (versions.size !== confirmedEligibleIds.length) throw new Error("INVALID_BATCH_REQUEST");
  return { submissionIds, confirmedEligibleIds, expectedVersions: [...versions].map(([submissionId, version]) => ({ submissionId, version })), confirmed: true };
}

export const BATCH_CATEGORY_LABELS: Record<BatchPreviewCategory | BatchResultCategory, string> = {
  eligible: "Elegible", validated: "Validada ahora", already_validated: "Ya validada", excluded: "Excluida", conflict: "Cambió: actualizar revisión", rolled_back: "Revertida por fallo técnico",
};
