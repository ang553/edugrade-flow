import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  ExternalLink,
  GraduationCap,
  Layers,
  Lock,
  Users,
} from "lucide-react";
import { connection } from "next/server";
import { AdminDeliveriesTracker } from "@/components/admin/AdminDeliveriesTracker";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MetricCard } from "@/components/ui/MetricCard";
import {
  getAdminDashboardData,
  type AdminDashboardWindowItem,
  type UninitializedDatabaseReason,
} from "@/db";
import { requireAdmin } from "@/lib/auth";
import { captureWindowStatusLabel } from "@/domain/academic/window-presentation";

function formatIsoDateShort(isoValue: string | null): string | null {
  if (!isoValue) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(isoValue.trim());
  if (match) return match[1];
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function formatCompactWindowVigencia(
  opensAt: string | null,
  closesAt: string | null,
): string | null {
  const start = formatIsoDateShort(opensAt);
  const end = formatIsoDateShort(closesAt);

  if (start && end) {
    return `${start} – ${end}`;
  }
  if (start) {
    return `Desde ${start}`;
  }
  if (end) {
    return `Hasta ${end}`;
  }
  return null;
}

function describeUninitializedReason(
  reason: UninitializedDatabaseReason,
): string {
  if (reason === "missing_migrations") {
    return "El archivo local de datos existe, pero aún no cuenta con todas las tablas requeridas.";
  }
  if (reason === "empty_catalog") {
    return "El esquema local está preparado, pero todavía no contiene ciclos escolares ni catálogos iniciales.";
  }
  return "No se encontró el archivo local de almacenamiento académico.";
}

function renderWindowStatusPill(windowItem: AdminDashboardWindowItem) {
  const vigencia = formatCompactWindowVigencia(
    windowItem.opensAt,
    windowItem.closesAt,
  );

  if (windowItem.status === "active") {
    return (
      <div
        key={windowItem.id}
        className="inline-flex flex-wrap items-center gap-2"
      >
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-success-border bg-success-bg px-2.5 py-0.5 text-xs font-semibold text-success-fg">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-success-fg"
          />
          <span>{windowItem.levelLabel} activa</span>
        </span>
        {vigencia ? (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {vigencia}
          </span>
        ) : null}
      </div>
    );
  }

  if (windowItem.status === "closed") {
    return (
      <div
        key={windowItem.id}
        className="inline-flex flex-wrap items-center gap-2"
      >
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-warning-border bg-warning-bg px-2.5 py-0.5 text-xs font-medium text-warning-fg">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-warning-fg"
          />
          <span>{windowItem.levelLabel} cerrada</span>
        </span>
        {vigencia ? (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {vigencia}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div
      key={windowItem.id}
      className="inline-flex flex-wrap items-center gap-2"
    >
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-border bg-neutral-bg px-2.5 py-0.5 text-xs font-medium text-neutral-fg">
        <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{windowItem.levelLabel} bloqueada</span>
      </span>
      {vigencia ? (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {vigencia}
        </span>
      ) : null}
    </div>
  );
}

export default async function AdminDashboardPage() {
  await connection();
  const session = await requireAdmin();
  const result = await getAdminDashboardData();

  if (result.status === "uninitialized") {
    return (
      <AppShell
        topbarTitle="Control de calificaciones"
        periodLabel="Catálogo escolar pendiente de inicialización"
        activeModule="Dashboard"
        authUser={session.user}
      >
        <div className="space-y-4">
          <PageHeader
            title="Control de calificaciones"
            description="Prepare el catálogo académico inicial para habilitar el seguimiento del periodo."
            actions={
              <Button
                href="/admin/cuentas"
                variant="secondary"
                size="sm"
                leadingIcon={<Users className="h-4 w-4" />}
              >
                Cuentas docentes
              </Button>
            }
          />

          <Card
            icon={<Database className="h-4 w-4" />}
            title="Catálogo escolar pendiente de carga inicial"
            description={describeUninitializedReason(result.reason)}
            actions={
              <Badge tone="warning" dot>
                Catálogo vacío
              </Badge>
            }
          >
            <div className="space-y-4 text-sm text-foreground">
              <p className="text-muted-foreground">
                Su cuenta de Secretaría Académica está activa, pero aún no se
                han cargado los catálogos académicos iniciales del ciclo. Puede
                ejecutar la inicialización local con datos ficticios o gestionar
                las cuentas docentes.
              </p>

              <Alert
                variant="institutional"
                title="Comando de inicialización de catálogo ficticio"
              >
                <p className="font-mono text-xs font-semibold text-foreground">
                  npm run db:init
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Archivo esperado:{" "}
                  <span className="font-mono text-foreground">
                    {result.expectedPath}
                  </span>
                </p>
              </Alert>

              <div className="flex justify-end">
                <Button
                  href="/admin/cuentas"
                  leadingIcon={<Users className="h-4 w-4" />}
                >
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
    allTermRows,
  } = result;

  const termDisplay = referenceTerm?.name ?? "Sin trimestre activo";

  // Ordenar ventanas mostrando primero las activas para lectura inmediata
  const sortedWindows = [...captureWindows].sort((a, b) => {
    if (a.status === "active" && b.status !== "active") return -1;
    if (a.status !== "active" && b.status === "active") return 1;
    return 0;
  });

  const activeWindowLabels = sortedWindows
    .filter((win) => win.status === "active")
    .map((win) => win.levelLabel);

  const hasGradeIncidents =
    termMetrics.errorGradeEntriesCount > 0 ||
    termMetrics.duplicateGradeEntriesCount > 0;

  return (
    <AppShell
      topbarTitle="Control de calificaciones"
      periodLabel={`Ciclo escolar ${cycle.name} · ${termDisplay}`}
      activeModule="Dashboard"
      authUser={session.user}
    >
      <div className="space-y-3.5">
        {/* Zona 1 — Encabezado principal sin repetir trimestre */}
        <PageHeader
          title="Control de calificaciones"
          description="Seguimiento de entregas docentes y validación académica del periodo activo."
          actions={
            <>
              <Button
                href="/admin/cuentas"
                variant="secondary"
                size="sm"
                leadingIcon={<Users className="h-4 w-4" />}
              >
                Cuentas docentes
              </Button>
              <Button
                href="/admin/revision"
                variant="ghost"
                size="sm"
                leadingIcon={
                  <ClipboardCheck className="h-3.5 w-3.5 text-muted-foreground" />
                }
              >
                Revisión académica
              </Button>
              <Button
                href="/demo/admin/documentos"
                variant="ghost"
                size="sm"
                leadingIcon={
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                }
              >
                Actas y boletas (Demo)
              </Button>
            </>
          }
        />

        {/* Zona 2 — Franja horizontal compacta de Ventanas de captura */}
        <section
          aria-label="Ventanas de captura por nivel educativo"
          className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface px-3.5 py-2 shadow-xs"
        >
          <div className="inline-flex items-center gap-2">
            <CalendarClock
              className="h-4 w-4 shrink-0 text-brand-deep"
              aria-hidden="true"
            />
            <span className="text-sm font-semibold text-foreground">
              Ventanas de captura
            </span>
          </div>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-border sm:block"
          />

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {sortedWindows.map((win) => <div key={win.id} className="space-y-1"><p className="text-[11px] text-muted-foreground">Disponibilidad ahora</p>{renderWindowStatusPill(win)}<p className="text-[11px] text-muted-foreground">Configurada: {win.configuredStatus ? captureWindowStatusLabel(win.configuredStatus) : "Sin ventana"} · Fechas UTC</p>{win.timingNote ? <p className="max-w-xs text-[11px] text-muted-foreground">{win.timingNote}</p> : null}</div>)}
          </div>
          <Button href="/admin/ventanas" variant="secondary" size="sm">Administrar ventanas</Button>
        </section>

        {/* Zona 3 — Indicadores globales del trimestre en una sola fila desde lg: */}
        <section aria-label="Indicadores globales del trimestre">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Indicadores globales del trimestre
            </h2>
            <span className="text-xs text-muted-foreground">
              Total:{" "}
              <strong className="font-semibold text-foreground">
                {catalogMetrics.activeAssignmentsCount}
              </strong>{" "}
              asignaciones activas
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title="Pendientes de entrega"
              value={termMetrics.pendingAssignmentsCount}
              helperText={`De ${catalogMetrics.activeAssignmentsCount} asignaciones del trimestre`}
              tone="warning"
              icon={<Clock className="h-4 w-4" />}
            />

            <MetricCard
              title="Entregas por revisar"
              value={termMetrics.submittedSubmissionsCount}
              helperText="Enviadas por maestros para revisión"
              tone="info"
              icon={<ClipboardCheck className="h-4 w-4" />}
            />

            <MetricCard
              title="Capturas con error"
              value={termMetrics.errorGradeEntriesCount}
              helperText={
                termMetrics.duplicateGradeEntriesCount > 0
                  ? `Registros con error · ${termMetrics.duplicateGradeEntriesCount} duplicados`
                  : "Registros con inconsistencias"
              }
              tone={hasGradeIncidents ? "danger" : "neutral"}
              icon={<AlertTriangle className="h-4 w-4" />}
            />

            <MetricCard
              title="Entregas validadas"
              value={termMetrics.validatedSubmissionsCount}
              helperText="Aprobadas por Secretaría en el trimestre"
              tone="success"
              icon={<CheckCircle2 className="h-4 w-4" />}
            />
          </div>
        </section>

        {/* Zona 4 — Seguimiento de entregas (Todo el trimestre vs Ventanas activas) */}
        <section aria-label="Seguimiento de entregas por asignatura">
          <AdminDeliveriesTracker
            allTermRows={allTermRows}
            hasActiveCaptureWindow={hasActiveCaptureWindow}
            activeWindowLabels={activeWindowLabels}
          />
        </section>

        {/* Zona 5 — Franja secundaria inferior de catálogo institucional */}
        <section
          aria-label="Resumen de catálogo institucional activo"
          className="rounded-xl border border-institutional-border bg-institutional-bg/70 px-4 py-2.5"
        >
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:divide-x lg:divide-institutional-border">
            <div className="flex items-center gap-2.5 lg:pr-4">
              <Layers
                className="h-4 w-4 shrink-0 text-brand-deep"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm leading-tight text-foreground">
                  <span className="font-bold">
                    {catalogMetrics.activeGroupsCount}
                  </span>{" "}
                  grupos
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {catalogMetrics.activeSecundariaGroupsCount} sec ·{" "}
                  {catalogMetrics.activePreparatoriaGroupsCount} prep
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 lg:px-4">
              <GraduationCap
                className="h-4 w-4 shrink-0 text-brand-deep"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm leading-tight text-foreground">
                  <span className="font-bold">
                    {catalogMetrics.activeStudentsCount}
                  </span>{" "}
                  alumnos
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  inscritos en grupos oficiales
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 lg:px-4">
              <Users
                className="h-4 w-4 shrink-0 text-brand-deep"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm leading-tight text-foreground">
                  <span className="font-bold">
                    {catalogMetrics.activeTeachersCount}
                  </span>{" "}
                  maestros
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {catalogMetrics.activeAssignmentsCount} asignaciones activas
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 lg:pl-4">
              <BookOpen
                className="h-4 w-4 shrink-0 text-brand-deep"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm leading-tight text-foreground">
                  <span className="font-bold">
                    {catalogMetrics.activeSubjectsCount}
                  </span>{" "}
                  materias
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  secundaria y preparatoria
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
