"use client";

import { CheckCircle2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import type { AdminValidationPreview } from "@/db/admin-validation";

export function AdminValidateSubmissionButton({ submissionId, preview }: { submissionId: string; preview: AdminValidationPreview }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [feedback, setFeedback] = useState<{ error: boolean; message: string; reasons: string[] } | null>(null);
  async function confirmValidation() {
    if (busy || refreshing) return;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/admin/revision/${encodeURIComponent(submissionId)}/validar`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedVersion: preview.version, confirmed: true }) });
      const result = await response.json() as { message?: string; error?: string; reasons?: string[] };
      setOpen(false);
      setFeedback({ error: !response.ok, message: result.message ?? result.error ?? "No fue posible completar la validación.", reasons: result.reasons ?? [] });
      if (response.ok) router.refresh();
    } catch {
      setOpen(false);
      setFeedback({ error: true, message: "No se pudo confirmar el resultado. Actualiza el detalle para comprobar el estado antes de intentar otra vez.", reasons: [] });
    } finally { setBusy(false); }
  }
  return <div className="space-y-3">
    <Alert variant={preview.canValidate ? "info" : "warning"} title={preview.canValidate ? "Entrega elegible para validación administrativa" : "Esta entrega no puede validarse todavía"}>
      <p>Validar confirma la revisión administrativa; no significa que las calificaciones sean aprobatorias.</p>
      {preview.reasons.length ? <ul className="mt-2 list-inside list-disc">{preview.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul> : null}
    </Alert>
    {feedback ? <Alert variant={feedback.error ? "danger" : "success"}><p>{feedback.message}</p>{feedback.reasons.length ? <ul className="mt-2 list-inside list-disc">{feedback.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul> : null}</Alert> : null}
    <div className="flex flex-wrap gap-2">
      <Button variant="primary" size="sm" disabled={!preview.canValidate || busy || refreshing || Boolean(feedback)} onClick={() => setOpen(true)} leadingIcon={<CheckCircle2 className="h-4 w-4" />}>Validar entrega</Button>
      <Button variant="secondary" size="sm" disabled={busy || refreshing} onClick={() => startRefresh(() => { setFeedback(null); router.refresh(); })} leadingIcon={<RefreshCw className="h-4 w-4" />}>{refreshing ? "Actualizando…" : "Actualizar detalle"}</Button>
    </div>
    <ConfirmationDialog open={open} onClose={() => setOpen(false)} disableClose={busy} tone="info" title="Confirmar validación de la entrega" description="Se validará la entrega completa y todas sus calificaciones. Los valores originales no se editarán y se registrarán tu usuario y la fecha de revisión." actions={<><Button variant="secondary" size="sm" disabled={busy} onClick={() => setOpen(false)}>Volver al detalle</Button><Button variant="primary" size="sm" disabled={busy} onClick={confirmValidation}>{busy ? "Validando…" : "Confirmar validación"}</Button></>}>
      <p className="text-sm text-muted-foreground">El servidor comprobará de nuevo la entrega y la matrícula actual. Si cambiaron desde esta consulta, tendrás que actualizar el detalle.</p>
    </ConfirmationDialog>
  </div>;
}
