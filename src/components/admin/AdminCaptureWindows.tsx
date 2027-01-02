"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { AdminCaptureWindowItem, AdminCaptureWindowsData } from "@/db/admin-capture-windows";
import { parseAdminCaptureWindowUpdate, type AdminCaptureWindowUpdate } from "@/domain/academic/admin-capture-windows";
import { captureWindowStatusLabel } from "@/domain/academic/window-presentation";
import { formatWindowDateUtc as displayDate, windowIsoInput as isoInput, windowUtcInput as utcInput } from "@/domain/academic/window-display";

export function AdminCaptureWindows({ data }: { data: AdminCaptureWindowsData }) {
  const router = useRouter();
  const sending = useRef(false);
  const editorRegion = useRef<HTMLElement>(null);
  const [cycleId, setCycleId] = useState(data.defaultCycleId);
  const [termId, setTermId] = useState(data.defaultTermId);
  const [editing, setEditing] = useState<AdminCaptureWindowItem | null>(null);
  const [status, setStatus] = useState("locked");
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [pending, setPending] = useState<AdminCaptureWindowUpdate | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; message: string; reasons?: string[] } | null>(null);
  const rows = data.rows.filter((row) => (cycleId === "all" || row.cycleId === cycleId) && (termId === "all" || row.termId === termId));
  useEffect(() => {
    if (!editing || !editorRegion.current) return;
    const region = editorRegion.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    region.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    region.focus({ preventScroll: true });
  }, [editing]);
  function edit(row: AdminCaptureWindowItem) {
    setEditing(row); setPending(null); setFeedback(null);
    setStatus(row.policy.canEditDates ? row.configuredStatus! : "closed");
    setOpensAt(utcInput(row.opensAt)); setClosesAt(utcInput(row.closesAt));
  }
  function review() {
    if (!editing?.version) return;
    try { setPending(parseAdminCaptureWindowUpdate({ status, opensAt: isoInput(opensAt), closesAt: isoInput(closesAt), expectedVersion: editing.version, confirmed: true })); setFeedback(null); }
    catch (error) { setFeedback({ error: true, message: error instanceof Error ? error.message : "Revisa el estado y las fechas." }); }
  }
  async function confirm() {
    if (!editing?.id || !pending || sending.current) return;
    sending.current = true; setBusy(true);
    try {
      const response = await fetch(`/api/admin/ventanas/${encodeURIComponent(editing.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pending) });
      const body = await response.json() as { message?: string; error?: string; reasons?: string[] };
      setFeedback({ error: !response.ok, message: body.message ?? body.error ?? "No se pudo confirmar el resultado. Actualiza la consulta.", reasons: body.reasons });
      setNeedsRefresh(!response.ok);
      if (response.ok) startRefresh(() => router.refresh());
    } catch { setFeedback({ error: true, message: "No se pudo confirmar el resultado de la solicitud. Actualiza las ventanas para comprobar qué se guardó antes de volver a intentarlo." }); setNeedsRefresh(true); }
    finally { setPending(null); setEditing(null); setBusy(false); sending.current = false; }
  }
  return <div className="space-y-4">
    <Alert variant="institutional">Edición ordinaria: activar una ventana bloqueada, editar sus fechas antes del vencimiento o cerrar una activa. No se reabren ventanas cerradas ni vencidas. Una ventana abierta no permite editar entregas ya enviadas o validadas.</Alert>
    {feedback ? <Alert variant={feedback.error ? "warning" : "success"}><p>{feedback.message}</p>{feedback.reasons?.map((reason) => <p key={reason}>{reason}</p>)}</Alert> : null}
    <Card title="Configuración y disponibilidad actual" description={`Evaluada en ${displayDate(data.evaluatedAt)}. La disponibilidad puede cambiar con el paso del tiempo; navega o actualiza para consultar de nuevo.`}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <Select label="Ciclo escolar" disabled={busy || Boolean(editing)} value={cycleId} onChange={(event) => { setCycleId(event.target.value); setTermId("all"); }} options={[{ value: "all", label: "Todos" }, ...data.cycles.map((cycle) => ({ value: cycle.id, label: cycle.name }))]} />
          <Select label="Trimestre" disabled={busy || Boolean(editing)} value={termId} onChange={(event) => setTermId(event.target.value)} options={[{ value: "all", label: "Todos" }, ...data.terms.filter((term) => cycleId === "all" || term.cycleId === cycleId).map((term) => ({ value: term.id, label: term.name }))]} />
          <Button variant="secondary" size="sm" disabled={busy || refreshing} onClick={() => startRefresh(() => { setEditing(null); setPending(null); setNeedsRefresh(false); router.refresh(); })}>{refreshing ? "Actualizando…" : "Actualizar ventanas"}</Button>
        </div>
        <div className="edu-table-wrapper"><table className="edu-table min-w-[920px]"><thead><tr><th>Periodo y nivel</th><th>Estado configurado</th><th>Disponibilidad ahora</th><th>Fechas UTC</th><th>Edición ordinaria</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.cycleId}_${row.termId}_${row.academicLevel}`}>
          <td><p className="font-semibold">{row.academicLevel === "secundaria" ? "Secundaria" : "Preparatoria"}</p><p>{row.termName} · {row.cycleName}</p></td>
          <td>{row.configuredStatus ? captureWindowStatusLabel(row.configuredStatus) : "Sin ventana configurada"}</td>
          <td><Badge tone={row.effectiveStatus === "active" ? "success" : row.effectiveStatus === "closed" ? "warning" : "neutral"}>{row.effectiveStatus === "active" ? "Disponible" : "No disponible"}</Badge><p className="mt-1 text-xs text-muted-foreground">{row.timingNote ?? "Disponible por estado y fechas para capturas todavía editables."}</p></td>
          <td><p>Apertura: {displayDate(row.opensAt)}</p><p>Cierre: {displayDate(row.closesAt)}</p></td>
          <td>{row.id && (row.policy.canEditDates || row.policy.canClose) ? <Button variant="secondary" size="sm" disabled={busy || refreshing || needsRefresh || Boolean(editing)} onClick={() => edit(row)}>{row.policy.canEditDates ? "Editar ventana" : "Cerrar ventana"}</Button> : null}{row.policy.reasons.map((reason) => <p className="mt-1 max-w-xs text-xs text-muted-foreground" key={reason}>{reason}</p>)}</td>
        </tr>)}</tbody></table></div>
        {!rows.length ? <p className="text-sm text-muted-foreground">No hay trimestres configurados para este contexto.</p> : null}
      </div>
    </Card>
    {editing ? <section ref={editorRegion} tabIndex={-1} aria-label={`Edición en curso: ${editing.academicLevel === "secundaria" ? "Secundaria" : "Preparatoria"} · ${editing.termName} · ${editing.cycleName}`} className="scroll-mt-24 rounded-xl border-2 border-info-border bg-info-bg p-1 focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-brand-primary"><Card title="Edición en curso" description={`${editing.academicLevel === "secundaria" ? "Secundaria" : "Preparatoria"} · ${editing.termName} · ${editing.cycleName}. No se modificarán el nivel, ciclo ni trimestre de esta ventana.`}>
      <div className="space-y-3"><div className="grid gap-3 sm:grid-cols-3">
        <Select label="Estado configurado" disabled={busy || Boolean(pending)} value={status} onChange={(event) => { setStatus(event.target.value); if (event.target.value === "closed") { setOpensAt(utcInput(editing.opensAt)); setClosesAt(utcInput(editing.closesAt)); } }} options={[...(editing.policy.canEditDates ? [{ value: editing.configuredStatus!, label: captureWindowStatusLabel(editing.configuredStatus!) }] : []), ...(editing.policy.canActivate ? [{ value: "active", label: "Activar" }] : []), ...(editing.policy.canClose ? [{ value: "closed", label: "Cerrar" }] : [])]} />
        <Input label="Apertura UTC (opcional)" type="datetime-local" step="0.001" value={opensAt} disabled={busy || Boolean(pending) || status === "closed"} onChange={(event) => setOpensAt(event.target.value)} />
        <Input label="Cierre UTC (opcional)" type="datetime-local" step="0.001" value={closesAt} disabled={busy || Boolean(pending) || status === "closed"} onChange={(event) => setClosesAt(event.target.value)} />
      </div><p className="text-xs text-muted-foreground">Escribe las horas en UTC. Una fecha vacía significa que no se impone ese límite. No se puede extender, quitar ni cambiar fechas después del vencimiento.</p><div className="flex gap-2"><Button disabled={busy || Boolean(pending)} onClick={review}>Revisar cambio</Button><Button variant="secondary" disabled={busy} onClick={() => { setEditing(null); setPending(null); }}>Cancelar edición</Button></div></div>
    </Card></section> : null}
    <ConfirmationDialog open={Boolean(pending)} disableClose={busy} onClose={() => setPending(null)} title="Confirmar cambio de ventana" tone="warning" description={editing ? `${editing.academicLevel === "secundaria" ? "Secundaria" : "Preparatoria"} · ${editing.termName} · ${editing.cycleName}` : ""} actions={<><Button variant="secondary" disabled={busy} onClick={() => setPending(null)}>Volver a editar</Button><Button disabled={busy} onClick={confirm}>{busy ? "Guardando…" : "Confirmar cambio"}</Button></>}>
      {pending ? <div className="space-y-2 text-sm"><p>Estado: {captureWindowStatusLabel(pending.status)}.</p><p>Apertura: {displayDate(pending.opensAt)}.</p><p>Cierre: {displayDate(pending.closesAt)}.</p><p>{pending.status === "closed" ? "El cierre bloqueará guardado y envío docente. No podrá reabrirse con esta operación ordinaria." : "La captura docente solo estará disponible cuando el estado y ambas fechas lo permitan. Las entregas enviadas seguirán bloqueadas."}</p><p>No se cambiarán entregas, calificaciones ni la ventana del otro nivel. El servidor comprobará nuevamente vigencia, contexto y versión.</p></div> : null}
    </ConfirmationDialog>
  </div>;
}
