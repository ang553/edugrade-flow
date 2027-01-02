import { ArrowLeft } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { AdminReviewDetailData } from "@/db/admin-review";
import { ADMIN_REVIEW_STATUS_LABELS } from "@/domain/academic/admin-review";
import { AdminValidateSubmissionButton } from "./AdminValidateSubmissionButton";

const display = (value: number | null) => value === null ? "—" : String(value);
const timestamp = (value: string | null) => {
  if (!value) return "Sin fecha registrada";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Fecha registrada no válida" : date.toLocaleString("es-MX", { timeZone: "UTC", timeZoneName: "short" });
};

export function AdminReviewDetail({ data }: { data: AdminReviewDetailData }) {
  const row = data.row;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><Badge tone={row.status === "submitted" ? "info" : row.status === "validated" ? "success" : "neutral"}>{ADMIN_REVIEW_STATUS_LABELS[row.status]}</Badge><Button href={`/admin/revision?cycleId=${encodeURIComponent(row.cycleId)}&termId=${encodeURIComponent(row.termId)}`} variant="secondary" size="sm" leadingIcon={<ArrowLeft className="h-4 w-4" />}>Volver a la bandeja</Button></div>
    <Alert variant="institutional">Los valores guardados se conservan sin edición. La validación administrativa de una entrega enviada no significa que sus calificaciones sean aprobatorias.{row.status === "draft" ? " Este borrador todavía no ha sido enviado." : ""}</Alert>
    {row.status === "submitted" && row.submissionId ? <AdminValidateSubmissionButton key={data.validation.version} submissionId={row.submissionId} preview={data.validation} /> : null}
    {row.isEnglish ? <Alert variant="info">Entrega completa del nivel de Inglés. El grupo oficial de cada alumno se conserva y se muestra por separado.</Alert> : null}
    {!row.teacherActive ? <Alert variant="warning">El docente está desactivado. Su entrega y sus calificaciones permanecen disponibles para consulta.</Alert> : null}
    <Card title={`${row.subjectName} · ${row.targetLabel}`} description={`${row.cycleName} · ${row.termName} · ${row.academicLevel === "secundaria" ? "Secundaria" : "Preparatoria"}`}>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Docente</dt><dd className="font-medium">{row.teacherName}</dd></div>
        <div><dt className="text-muted-foreground">Envío registrado</dt><dd>{timestamp(row.submittedAt)}</dd></div>
        <div><dt className="text-muted-foreground">ID de asignación</dt><dd className="break-all font-mono text-xs">{row.assignmentId}</dd></div>
        <div><dt className="text-muted-foreground">ID de entrega</dt><dd className="break-all font-mono text-xs">{row.submissionId}</dd></div>
        <div><dt className="text-muted-foreground">Última actualización</dt><dd>{timestamp(row.updatedAt)}</dd></div>
        {data.validatedAt ? <div><dt className="text-muted-foreground">Validación registrada</dt><dd>{timestamp(data.validatedAt)}</dd></div> : null}
        {data.validation.validatedBy ? <div><dt className="text-muted-foreground">Responsable de validación</dt><dd>{data.validation.validatedByName ?? "Usuario no disponible"}</dd></div> : null}
      </dl>
      {data.reviewNotes ? <p className="mt-3 text-sm">Observación registrada: {data.reviewNotes}</p> : null}
    </Card>
    <Card title="Distribución guardada de puntos máximos" description="Los valores no registrados se muestran con un guion; no se sustituyen por una distribución sugerida.">
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {([ ["Participación", data.distribution.participation], ["Proyecto", data.distribution.project], ["Trabajos", data.distribution.assignments], ["Examen", data.distribution.exam] ] as const).map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 font-semibold tabular-nums">{display(value)} pts</dd></div>)}
      </dl>
    </Card>
    <Card title="Calificaciones registradas" description={`${data.rows.length} filas guardadas · ${row.expectedStudentCount} alumnos activos en la lista actual. Se muestran todos los registros de esta entrega.`}>
      {data.rows.length === 0 ? <EmptyState compact title="Sin filas guardadas" description="Esta entrega todavía no contiene calificaciones registradas." /> : <div className="edu-table-wrapper"><table className="edu-table min-w-[1100px]">
        <thead><tr><th>#</th><th>Alumno</th><th>Grupo oficial</th><th>Inasistencias</th><th>Participación</th><th>Proyecto</th><th>Trabajos</th><th>Examen</th><th>Calificación guardada</th><th>Confirmación de escala</th><th>Estado registrado</th></tr></thead>
        <tbody>{data.rows.map((entry) => <tr key={entry.entryId}><td>{entry.listNumber ?? "—"}</td><td className="font-medium">{entry.studentName}{!entry.studentActive ? <p className="text-xs text-muted-foreground">Alumno inactivo</p> : null}</td><td>{entry.officialGroupName}</td><td>{display(entry.absences)}</td><td>{display(entry.participation)}</td><td>{display(entry.project)}</td><td>{display(entry.assignments)}</td><td>{display(entry.exam)}</td><td className="font-semibold tabular-nums">{display(entry.finalGrade)}</td><td>{entry.scaleConfirmed ? "Confirmada por docente" : "Sin confirmación registrada"}</td><td>{entry.status === "ready" ? "Completo" : entry.status === "pending" ? "Pendiente" : entry.status === "validated" ? "Validado" : entry.status === "error" ? "Con error" : entry.status === "duplicate" ? "Duplicado" : entry.status === "scale_warning" ? "Revisar escala" : "Corregido"}</td></tr>)}</tbody>
      </table></div>}
    </Card>
  </div>;
}
