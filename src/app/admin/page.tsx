import { connection } from "next/server";
import { CaptureStatusTable } from "@/components/admin/CaptureStatusTable";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  getAdminDashboardData,
  type CaptureWindowSpanishLabel,
  type UninitializedDatabaseReason,
} from "@/db";
import { requireAdmin } from "@/lib/auth";

function resolveWindowBadgeTone(
  statusLabel: CaptureWindowSpanishLabel,
): "green" | "amber" | "slate" {
  if (statusLabel === "Activa") return "green";
  if (statusLabel === "Cerrada") return "amber";
  return "slate";
}

function formatIsoDateShort(isoValue: string | null): string | null {
  if (!isoValue) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(isoValue.trim());
  if (match) return match[1];
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function formatWindowDateRange(
  opensAt: string | null,
  closesAt: string | null,
): string {
  const start = formatIsoDateShort(opensAt);
  const end = formatIsoDateShort(closesAt);

  if (start && end) {
    return `Vigencia: ${start} al ${end}`;
  }
  if (start) {
    return `Apertura: ${start}`;
  }
  if (end) {
    return `Cierre: ${end}`;
  }
  return "Sin fechas límite configuradas";
}

function describeUninitializedReason(
  reason: UninitializedDatabaseReason,
): string {
  if (reason === "missing_migrations") {
    return "El archivo SQLite existe pero aún no cuenta con todas las tablas requeridas.";
  }
  if (reason === "empty_catalog") {
    return "El esquema SQLite está creado, pero todavía no contiene ciclos escolares ni catálogos iniciales.";
  }
  return "No se encontró el archivo local de base de datos SQLite.";
}

export default async function AdminDashboardPage() {
  await connection();
  const session = await requireAdmin();
  const result = await getAdminDashboardData();

  if (result.status === "uninitialized") {
    return (
      <AppShell
        topbarTitle="Panel administrativo"
        topbarSubtitle="Secretaría Académica • Sesión autenticada"
        activeModule="Dashboard"
        authUser={session.user}
      >
        <div className="space-y-6">
          <Card
            title="Catálogo escolar pendiente de carga inicial"
            description={describeUninitializedReason(result.reason)}
            actions={<Badge tone="amber">Catálogo vacío</Badge>}
          >
            <div className="space-y-4 text-sm text-slate-700">
              <p>
                Su sesión administrativa está activa, pero la base de datos SQLite
                aún no cuenta con catálogos académicos cargados. Puede ejecutar
                la carga inicial ficticia o administrar cuentas docentes.
              </p>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Inicialización de catálogo ficticio local
                </p>
                <p className="mt-1 font-mono text-xs text-slate-900">
                  npm run db:init
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Ruta activa:{" "}
                  <span className="font-mono">{result.expectedPath}</span>
                </p>
              </div>

              <div className="flex justify-end">
                <Button href="/admin/cuentas">
                  Administrar cuentas docentes
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </AppShell>
    );
  }

  const {
    cycle,
    referenceTerm,
    captureWindows,
    hasActiveCaptureWindow,
    catalogMetrics,
    termMetrics,
    captureRows,
    persistedSubmissionsSummary,
  } = result;

  return (
    <AppShell
      topbarTitle="Panel administrativo"
      topbarSubtitle={`Ciclo escolar ${cycle.name} • Ventanas por nivel educativo (${referenceTerm?.name ?? "Sin trimestre activo"})`}
      activeModule="Dashboard"
      authUser={session.user}
    >
      <div className="space-y-6">
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Control operativo de Secretaría
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Sesión autenticada con validación en servidor sobre SQLite.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="green">Sesión autenticada</Badge>
              <Badge tone="blue">Conectado a SQLite</Badge>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button href="/admin/cuentas">Administrar cuentas docentes</Button>
            <Button href="/demo/admin/revision" variant="secondary">
              Vista demo de revisión (REV-01 pendiente)
            </Button>
            <Button href="/demo/admin/documentos" variant="secondary">
              Vista demo de documentos (XLSX pendiente)
            </Button>
          </div>
        </section>

        <section>
          <Card
            title="Ventanas de captura"
            description="Estado real por nivel educativo y trimestre de referencia en SQLite."
            actions={<Badge tone="blue">Conectado a SQLite</Badge>}
          >
            <div className="grid gap-3 lg:grid-cols-2">
              {captureWindows.map((window) => (
                <div
                  key={window.id}
                  className="rounded-md border border-slate-200 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900">
                      {window.levelLabel}
                    </p>
                    <Badge tone={resolveWindowBadgeTone(window.statusLabel)}>
                      {window.statusLabel}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Ciclo {window.cycleName} • {window.termName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatWindowDateRange(window.opensAt, window.closesAt)}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </section>

        <section className="grid gap-4 lg:grid-cols-4">
          <MetricCard
            title="Grupos activos"
            value={catalogMetrics.activeGroupsCount}
            helperText={`${catalogMetrics.activeSecundariaGroupsCount} secundaria • ${catalogMetrics.activePreparatoriaGroupsCount} preparatoria`}
            status="completo"
          />
          <MetricCard
            title="Alumnos activos"
            value={catalogMetrics.activeStudentsCount}
            helperText="Inscritos en grupos oficiales"
            status="validado"
          />
          <MetricCard
            title="Maestros activos"
            value={catalogMetrics.activeTeachersCount}
            helperText={`${catalogMetrics.activeAssignmentsCount} asignaciones activas`}
            status="completo"
          />
          <MetricCard
            title="Materias registradas"
            value={catalogMetrics.activeSubjectsCount}
            helperText="Secundaria y preparatoria"
            status="completo"
          />
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          <MetricCard
            title="Asignaciones pendientes"
            value={termMetrics.pendingAssignmentsCount}
            helperText={`De ${catalogMetrics.activeAssignmentsCount} asignaciones del trimestre`}
            status={
              termMetrics.pendingAssignmentsCount > 0 ? "pendiente" : "completo"
            }
          />
          <MetricCard
            title="Capturas con error"
            value={termMetrics.errorGradeEntriesCount}
            helperText={`Calificaciones con error en SQLite (${termMetrics.duplicateGradeEntriesCount} duplicados)`}
            status={
              termMetrics.errorGradeEntriesCount > 0
                ? "con error"
                : termMetrics.duplicateGradeEntriesCount > 0
                  ? "duplicado"
                  : "completo"
            }
          />
          <MetricCard
            title="Entregas validadas"
            value={termMetrics.validatedSubmissionsCount}
            helperText={`${termMetrics.submittedSubmissionsCount} enviadas por revisar`}
            status={
              termMetrics.validatedSubmissionsCount ===
                catalogMetrics.activeAssignmentsCount &&
              catalogMetrics.activeAssignmentsCount > 0
                ? "validado"
                : "en progreso"
            }
          />
        </section>

        <section>
          <Card
            title="Estado de captura"
            description="Seguimiento en SQLite de asignaciones pertenecientes a niveles con ventana activa."
            actions={<Badge tone="blue">Conectado a SQLite</Badge>}
          >
            {hasActiveCaptureWindow ? (
              <CaptureStatusTable rows={captureRows} />
            ) : (
              <p className="text-sm text-slate-600">
                No hay ventanas de captura activas para este trimestre en SQLite.
              </p>
            )}
          </Card>
        </section>

        <section>
          <Card
            title="Entregas registradas en SQLite"
            description={`Lotes persistidos en ${referenceTerm?.name ?? "el trimestre actual"} con conteo real de alumnos evaluados.`}
            actions={<Badge tone="blue">Conectado a SQLite</Badge>}
          >
            {persistedSubmissionsSummary.length > 0 ? (
              <ul className="space-y-2.5 text-sm text-slate-700">
                {persistedSubmissionsSummary.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 p-3"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {item.subjectName} • {item.groupLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {item.teacherName} • {item.capturedEntriesCount}/
                        {item.expectedStudentsCount} alumnos capturados (
                        {item.statusLabel})
                      </p>
                    </div>
                    <StatusBadge status={item.badgeStatus} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-600">
                Aún no existen entregas registradas en SQLite para este trimestre.
              </p>
            )}
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
