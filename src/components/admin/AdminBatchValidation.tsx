"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { ADMIN_BATCH_LIMIT, BATCH_CATEGORY_LABELS, type AdminBatchPreview, type AdminBatchResult } from "@/domain/academic/admin-validation-batch";
import { getAdminBatchResultPresentation, getBatchRequestErrorVariant } from "@/domain/academic/admin-batch-result-presentation";

export function AdminBatchResultNotice({ result }: { result: AdminBatchResult }) {
  const presentation = getAdminBatchResultPresentation(result);
  return <Alert variant={presentation.variant} title={presentation.summary}>
    {presentation.technicalFailure ? <p>{result.message}</p> : null}
    <details className="mt-1">
      <summary className="cursor-pointer font-semibold">Ver detalle y motivos ({result.entries.length} {result.entries.length === 1 ? "entrega" : "entregas"})</summary>
      <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">{result.entries.map((entry) => <li key={entry.submissionId}><p className="font-semibold">{entry.label} — {BATCH_CATEGORY_LABELS[entry.category]}</p><p className="break-all text-xs">Entrega: {entry.submissionId}</p>{entry.reasons.map((reason) => <p key={reason}>{reason}</p>)}</li>)}</ul>
      <p className="mt-2">Las validadas y ya validadas salen de la selección; las restantes requieren una nueva revisión antes de confirmar.</p>
    </details>
  </Alert>;
}

export function AdminBatchValidation({ selectedIds, hiddenCount, onClear, onCompleted, onLockChange }: {
  selectedIds: string[]; hiddenCount: number; onClear: () => void;
  onCompleted: (ids: string[]) => void; onLockChange: (locked: boolean) => void;
}) {
  const router = useRouter();
  const generation = useRef(0);
  const confirming = useRef(false);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<AdminBatchPreview | null>(null);
  const [result, setResult] = useState<AdminBatchResult | null>(null);
  const [error, setError] = useState<{ message: string; variant: "warning" | "danger" } | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);

  function cancelPreview() {
    if (confirming.current) return;
    generation.current++;
    setPreview(null);
    setLoading(false);
    onLockChange(false);
  }
  async function review() {
    if (loading || busy || refreshing || needsRefresh || !selectedIds.length) return;
    const requestGeneration = ++generation.current;
    setLoading(true);
    setError(null);
    setResult(null);
    onLockChange(true);
    try {
      const response = await fetch("/api/admin/revision/validar-lote/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ submissionIds: selectedIds }) });
      const body = await response.json();
      if (generation.current !== requestGeneration) return;
      if (!response.ok) { setError({ message: body.error ?? "No se pudo revisar el lote.", variant: getBatchRequestErrorVariant(response.status) }); onLockChange(false); return; }
      setPreview(body as AdminBatchPreview);
    } catch (caught) {
      if (generation.current !== requestGeneration) return;
      setError({ message: caught instanceof Error ? caught.message : "No se pudo revisar el lote. Vuelve a consultar.", variant: getBatchRequestErrorVariant(null) });
      onLockChange(false);
    } finally { if (generation.current === requestGeneration) setLoading(false); }
  }
  async function confirm() {
    if (!preview || confirming.current || !preview.counts.eligible) return;
    confirming.current = true;
    setBusy(true);
    const eligible = preview.entries.filter((entry) => entry.category === "eligible");
    try {
      const response = await fetch("/api/admin/revision/validar-lote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ submissionIds: preview.entries.map((entry) => entry.submissionId), confirmedEligibleIds: eligible.map((entry) => entry.submissionId), expectedVersions: eligible.map((entry) => ({ submissionId: entry.submissionId, version: entry.version })), confirmed: true }) });
      const body = await response.json();
      if (Array.isArray(body.entries) && body.counts && body.outcome) {
        const report = body as AdminBatchResult;
        setResult(report);
        onCompleted(report.entries.filter((entry) => entry.category === "validated" || entry.category === "already_validated").map((entry) => entry.submissionId));
        router.refresh();
      } else {
        setError({ message: body.error ?? "No fue posible confirmar el resultado. Actualiza la bandeja antes de volver a revisar el lote.", variant: getBatchRequestErrorVariant(response.status) });
        setNeedsRefresh(true);
      }
    } catch {
      setError({ message: "No se pudo confirmar el resultado de la solicitud. Puede haber terminado en el servidor. Actualiza la bandeja y revisa nuevamente antes de intentar otra vez.", variant: getBatchRequestErrorVariant(null) });
      setNeedsRefresh(true);
    } finally {
      setPreview(null);
      setBusy(false);
      confirming.current = false;
      onLockChange(false);
    }
  }
  return <section className="space-y-3 rounded-xl border border-border bg-surface-subtle p-4" aria-label="Validación de entregas seleccionadas">
    <p className="text-sm font-semibold" role="status">{selectedIds.length} de {ADMIN_BATCH_LIMIT} entregas seleccionadas en toda la bandeja{hiddenCount > 0 ? ` · ${hiddenCount} fuera de los filtros visibles` : ""}.</p>
    <p className="text-xs text-muted-foreground">La selección se conserva al cambiar filtros. Se revisará cada entrega completa, incluido todo el nivel de Inglés. Validar no significa que las calificaciones sean aprobatorias.</p>
    <div className="flex flex-wrap gap-2">
      <Button variant="primary" size="sm" disabled={!selectedIds.length || loading || busy || refreshing || needsRefresh || Boolean(preview)} onClick={review}>{loading ? "Consultando lote…" : "Revisar selección"}</Button>
      {loading ? <Button variant="secondary" size="sm" onClick={cancelPreview}>Cancelar consulta</Button> : null}
      <Button variant="secondary" size="sm" disabled={!selectedIds.length || loading || busy || Boolean(preview)} onClick={onClear}>Vaciar selección</Button>
      <Button variant="secondary" size="sm" disabled={loading || busy || Boolean(preview) || refreshing} onClick={() => startRefresh(() => { setNeedsRefresh(false); setError(null); router.refresh(); })}>{refreshing ? "Actualizando…" : "Actualizar bandeja"}</Button>
    </div>
    {error ? <Alert variant={error.variant}>{error.message}</Alert> : null}
    {result ? <AdminBatchResultNotice result={result} /> : null}
    <ConfirmationDialog open={Boolean(preview)} onClose={cancelPreview} disableClose={busy} tone="info" title="Revisar y confirmar el lote" description={preview ? `Selección completa: ${preview.entries.length}. Se validarán solo ${preview.counts.eligible} elegibles; ${preview.counts.already_validated} ya validadas conservarán su revisión y ${preview.counts.excluded} quedarán excluidas.` : ""} actions={<><Button variant="secondary" size="sm" disabled={busy} onClick={cancelPreview}>Cancelar y volver</Button><Button variant="primary" size="sm" disabled={busy || !preview?.counts.eligible} onClick={confirm}>{busy ? "Validando lote…" : `Confirmar ${preview?.counts.eligible ?? 0} elegibles`}</Button></>}>
      <p className="text-xs text-muted-foreground">No se editarán cifras ni autores de envío. El servidor comprobará nuevamente versiones y matrícula; las entregas que cambien no se validarán. Un fallo técnico revertirá todas las nuevas validaciones de la transacción.</p>
      <ul className="mt-3 max-h-64 space-y-3 overflow-y-auto text-sm">{preview?.entries.map((entry) => <li key={entry.submissionId}><p className="font-semibold">{entry.label}</p><p>{BATCH_CATEGORY_LABELS[entry.category]}</p><p className="break-all text-xs text-muted-foreground">Entrega: {entry.submissionId}</p>{entry.reasons.map((reason) => <p key={reason} className="text-xs text-muted-foreground">{reason}</p>)}</li>)}</ul>
    </ConfirmationDialog>
  </section>;
}
