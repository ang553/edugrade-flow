import { parseBatchConfirmationRequest, parseBatchPreviewRequest, type AdminBatchPreview, type AdminBatchResult, type BatchEntry, type BatchResultCategory } from "../domain/academic/admin-validation-batch";
import { extractDatabaseErrorMessage, type AppDatabase } from "./client";
import { AdminValidationError, loadAdminValidationContext, persistAdminValidation, requireActiveAdmin, type AdminValidationReader } from "./admin-validation";

function parse<T>(parser: (raw: unknown) => T, raw: unknown): T {
  try { return parser(raw); } catch { throw new AdminValidationError("INVALID_REQUEST", 400, "Selecciona entre 1 y 50 entregas y confirma únicamente las elegibles con sus versiones consultadas."); }
}
async function readEntry(db: AdminValidationReader, submissionId: string) {
  try { return await loadAdminValidationContext(db, submissionId); }
  catch (error) { if (error instanceof AdminValidationError && error.code === "SUBMISSION_NOT_FOUND") return null; throw error; }
}
type Context = Awaited<ReturnType<typeof readEntry>>;
function previewEntry(id: string, context: Context): BatchEntry {
  if (!context) return { submissionId: id, label: "Entrega no disponible", version: null, category: "excluded", reasons: ["La entrega seleccionada no existe o ya no está disponible."] };
  if (context.submission.status === "validated") return { submissionId: id, label: context.label, version: context.version, category: "already_validated", reasons: ["La entrega ya estaba validada. Se conservarán su responsable y fecha originales."] };
  return { submissionId: id, label: context.label, version: context.version, category: context.reasons.length ? "excluded" : "eligible", reasons: context.reasons };
}

/** Two complete SELECT-only passes guard against labels/eligibility from different snapshots. */
export async function getAdminBatchValidationPreview(db: AdminValidationReader, actorUserId: string, raw: unknown): Promise<AdminBatchPreview> {
  const request = parse(parseBatchPreviewRequest, raw);
  await requireActiveAdmin(db, actorUserId);
  const before: Context[] = [];
  for (const id of request.submissionIds) before.push(await readEntry(db, id));
  const after: Context[] = [];
  for (const id of request.submissionIds) after.push(await readEntry(db, id));
  await requireActiveAdmin(db, actorUserId);
  if (before.some((entry, index) => entry?.version !== after[index]?.version)) throw new AdminValidationError("STALE_REVIEW", 409, "Una entrega o su contexto cambió durante la consulta. Revisa nuevamente el lote.");
  const entries = request.submissionIds.map((id, index) => previewEntry(id, after[index]));
  return { entries, counts: { eligible: entries.filter((e) => e.category === "eligible").length, already_validated: entries.filter((e) => e.category === "already_validated").length, excluded: entries.filter((e) => e.category === "excluded").length } };
}

function result(entries: BatchEntry<BatchResultCategory>[], forced?: "rolled_back" | "conflict"): AdminBatchResult {
  const counts = { validated: 0, already_validated: 0, excluded: 0, conflict: 0, rolled_back: 0 };
  for (const entry of entries) counts[entry.category]++;
  const outcome = forced ?? (counts.validated === entries.length ? "complete" : counts.validated > 0 ? "partial" : "no_changes");
  const message = outcome === "rolled_back" ? "Falló la operación técnica. No se conservó ninguna validación nueva de este lote." : outcome === "conflict" ? "Otra operación impidió revisar el lote. No se realizaron validaciones nuevas; actualiza la revisión." : outcome === "complete" ? `Se validaron las ${counts.validated} entregas confirmadas. Sus calificaciones se conservaron.` : `Resultado del lote: ${counts.validated} validadas ahora, ${counts.already_validated} ya validadas, ${counts.excluded} excluidas y ${counts.conflict} con cambios. Revisa cada resultado antes de continuar.`;
  return { entries, counts, outcome, message };
}

export async function validateAdminSubmissionBatch(db: AppDatabase, actorUserId: string, raw: unknown, now = new Date()): Promise<AdminBatchResult> {
  const request = parse(parseBatchConfirmationRequest, raw);
  // Authorization failure must not reveal even a partial academic report.
  await requireActiveAdmin(db, actorUserId);
  const expectedVersions = new Map(request.expectedVersions.map((e) => [e.submissionId, e.version]));
  let plan: BatchEntry<BatchResultCategory>[] = [];
  const plannedContexts: NonNullable<Context>[] = [];
  let currentWritingId: string | null = null;
  try {
    return await db.transaction(async (tx) => {
      await requireActiveAdmin(tx, actorUserId);
      for (const id of request.submissionIds) {
        const context = await readEntry(tx, id);
        const entry = previewEntry(id, context);
        if (!context || entry.category === "already_validated") {
          plan.push({ ...entry, category: entry.category === "already_validated" ? "already_validated" : "excluded" });
        } else if (!request.confirmedEligibleIds.includes(id)) {
          plan.push({ ...entry, category: "excluded", reasons: entry.reasons.length ? entry.reasons : ["No estaba entre las elegibles confirmadas. Revisa nuevamente el lote para incluirla."] });
        } else if (expectedVersions.get(id) !== context.version) {
          plan.push({ ...entry, category: "conflict", reasons: ["La entrega o su contexto cambió desde la revisión. Actualiza el lote; no se validó una versión nueva."] });
        } else if (context.reasons.length) {
          plan.push({ ...entry, category: "excluded" });
        } else {
          plannedContexts.push(context);
          plan.push({ ...entry, category: "validated", reasons: [] });
        }
      }
      const nowIso = now.toISOString();
      for (const context of plannedContexts) {
        currentWritingId = context.submission.id;
        await persistAdminValidation(tx, context, actorUserId, nowIso);
      }
      return result(plan);
    });
  } catch (error) {
    if (error instanceof AdminValidationError && [401, 403].includes(error.statusCode)) throw error;
    const busy = /SQLITE_BUSY|SQLITE_LOCKED|database is locked/i.test(extractDatabaseErrorMessage(error));
    if (plan.length !== request.submissionIds.length) {
      // Preserve known history/exclusions; no writes run until every selected entry was read.
      plan = request.submissionIds.map((id) => {
        const known = plan.find((entry) => entry.submissionId === id);
        if (known && known.category !== "validated") return known;
        return { submissionId: id, label: known?.label ?? "Entrega pendiente de nueva consulta", version: known?.version ?? null, category: known && !busy ? "rolled_back" : "conflict", reasons: ["No se pudo completar la revisión. No se guardaron validaciones nuevas; actualiza el lote."] };
      });
    } else {
      plan = plan.map((entry) => entry.category === "validated" ? error instanceof AdminValidationError && error.statusCode === 409 && entry.submissionId === currentWritingId
        ? { ...entry, category: "conflict", reasons: ["La entrega cambió durante la operación. Actualiza el lote. La transacción completa se revirtió."] }
        : { ...entry, category: "rolled_back", reasons: ["La transacción completa de elegibles se revirtió por un fallo técnico. No se conservó esta validación."] } : entry);
    }
    return result(plan, busy && currentWritingId === null ? "conflict" : "rolled_back");
  }
}
