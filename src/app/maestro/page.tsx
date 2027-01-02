import {
  BookOpen,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  GraduationCap,
  Lock,
} from "lucide-react";
import { connection } from "next/server";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { TeacherAssignmentsPanel } from "@/components/maestro/TeacherAssignmentsPanel";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MetricCard } from "@/components/ui/MetricCard";
import { captureWindowStatusLabel } from "@/domain/academic/window-presentation";
import {
  getAuthenticatedTeacherPortalData,
  getExistingRuntimeAuth,
  requireTeacher,
  type TeacherPortalData,
} from "@/lib/auth";

type TeacherWindowItem = TeacherPortalData["captureWindows"][number];

const fallbackCaptureWindows: readonly TeacherWindowItem[] = [
  {
    academicLevel: "secundaria",
    levelLabel: "Secundaria",
    status: "locked",
    statusLabel: "Bloqueada",
  },
  {
    academicLevel: "preparatoria",
    levelLabel: "Preparatoria",
    status: "locked",
    statusLabel: "Bloqueada",
  },
];

function renderWindowStatusPill(win: TeacherWindowItem) {
  if (win.status === "active") {
    return (
      <span
        key={win.academicLevel}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-success-border bg-success-bg px-2.5 py-0.5 text-xs font-semibold text-success-fg"
      >
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full bg-success-fg"
        />
        <span>{win.levelLabel} activa</span>
      </span>
    );
  }

  if (win.status === "closed") {
    return (
      <span
        key={win.academicLevel}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-warning-border bg-warning-bg px-2.5 py-0.5 text-xs font-medium text-warning-fg"
      >
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full bg-warning-fg"
        />
        <span>{win.levelLabel} cerrada</span>
      </span>
    );
  }

  return (
    <span
      key={win.academicLevel}
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-border bg-neutral-bg px-2.5 py-0.5 text-xs font-medium text-neutral-fg"
    >
      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{win.levelLabel} bloqueada</span>
    </span>
  );
}

export default async function AuthenticatedTeacherPage() {
  await connection();
  const session = await requireTeacher();
  const runtime = getExistingRuntimeAuth();

  let portalData = null as Awaited<
    ReturnType<typeof getAuthenticatedTeacherPortalData>
  >;
  if (runtime) {
    await runtime.ensureReady();
    portalData = await getAuthenticatedTeacherPortalData(
      runtime.connection.db,
      session.user.id,
    );
  }

  const cycleLabel = portalData?.cycle?.name ?? "Sin ciclo configurado";
  const termLabel = portalData?.referenceTerm?.name ?? "Sin trimestre activo";
  const assignments = portalData?.assignments ?? [];

  const captureWindows = portalData?.captureWindows?.length
    ? portalData.captureWindows
    : fallbackCaptureWindows;

  const sortedWindows = [...captureWindows].sort((a, b) => {
    if (a.status === "active" && b.status !== "active") return -1;
    if (a.status !== "active" && b.status === "active") return 1;
    return 0;
  });

  // Métricas operativas reales calculadas sobre las asignaciones del docente
  const totalStudents = assignments.reduce(
    (sum, item) => sum + item.expectedStudentsCount,
    0,
  );
  const openWindowCount = assignments.filter(
    (item) => item.canEditCapture,
  ).length;
  const validatedCount = assignments.filter(
    (item) => item.submissionStatus === "validated",
  ).length;
  const submittedCount = assignments.filter(
    (item) => item.submissionStatus === "submitted",
  ).length;
  const draftCount = assignments.filter(
    (item) => item.submissionStatus === "draft",
  ).length;
  const correctionRequestedCount = assignments.filter(
    (item) => item.submissionStatus === "correction_requested",
  ).length;
  const submittedOrValidatedCount = validatedCount + submittedCount;
  const pendingCount = assignments.length - submittedOrValidatedCount;
  const unstartedCount = Math.max(
    0,
    pendingCount - draftCount - correctionRequestedCount,
  );

  const pendingHelperText =
    draftCount > 0 && correctionRequestedCount > 0
      ? `${draftCount} en borrador · ${correctionRequestedCount} por corregir · ${unstartedCount} sin iniciar`
      : draftCount > 0
        ? `${draftCount} en borrador · ${unstartedCount} sin iniciar`
        : correctionRequestedCount > 0
          ? `${correctionRequestedCount} por corregir · ${unstartedCount} sin iniciar`
          : "Pendientes de envío o corrección";

  return (
    <AppShell
      topbarTitle="Panel del maestro"
      periodLabel={`Ciclo escolar ${cycleLabel} · ${termLabel}`}
      activeModule="Capturas"
      authUser={session.user}
    >
      <div className="space-y-3.5">
        {/* Zona 1 — Encabezado compacto con identidad docente integrada */}
        <PageHeader
          icon={<ClipboardList className="h-5 w-5" />}
          title="Panel del maestro"
          badge={
            <Badge tone="success" dot>
              Cuenta activa
            </Badge>
          }
          description={`Carga académica asignada a ${session.teacherProfile.fullName} · ${session.user.email}`}
          actions={
            <Button
              href="/demo/maestro/captura"
              variant="ghost"
              size="sm"
              leadingIcon={
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
              }
            >
              Simulador de captura (Demo)
            </Button>
          }
        />

        {/* Zona 2 — Franja horizontal combinada: Ventanas de captura + Escalas vigentes */}
        <section
          aria-label="Ventanas de captura y escalas académicas vigentes"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3.5 py-2 shadow-xs"
        >
          <div className="flex flex-wrap items-center gap-3">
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

            <div className="flex flex-wrap items-center gap-2">
              {sortedWindows.map((win) => <div key={win.academicLevel} className="space-y-1"><p className="text-[11px] text-muted-foreground">Disponibilidad ahora</p>{renderWindowStatusPill(win)}<p className="text-[11px] text-muted-foreground">Configurada: {win.configuredStatus ? captureWindowStatusLabel(win.configuredStatus) : "Sin ventana"}</p>{win.windowTimingNote ? <p className="max-w-xs text-[11px] text-muted-foreground">{win.windowTimingNote}</p> : null}</div>)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-muted-foreground">
              <GraduationCap
                className="h-3.5 w-3.5 shrink-0 text-brand-deep"
                aria-hidden="true"
              />
              <span>Escalas:</span>
            </span>
            <span className="inline-flex items-center whitespace-nowrap rounded-md border border-institutional-border bg-institutional-bg px-2 py-0.5 font-medium tabular-nums text-brand-deep">
              Secundaria: 1 a 10
            </span>
            <span className="inline-flex items-center whitespace-nowrap rounded-md border border-brand-primary/20 bg-brand-primary/10 px-2 py-0.5 font-medium tabular-nums text-brand-deep">
              Preparatoria: 0 a 100
            </span>
          </div>
        </section>

        {/* Zona 3 — Indicadores operativos compactos (solo cuando el docente tiene carga asignada) */}
        {assignments.length > 0 ? (
          <section
            aria-label="Resumen operativo de asignaciones docentes"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <MetricCard
              title="Asignaciones activas"
              value={assignments.length}
              helperText={`${totalStudents} ${totalStudents === 1 ? "alumno" : "alumnos"} en seguimiento`}
              tone="neutral"
              icon={<BookOpen className="h-4 w-4" />}
            />

            <MetricCard
              title="Captura habilitada"
              value={openWindowCount}
              helperText="En niveles con ventana activa"
              tone={openWindowCount > 0 ? "success" : "neutral"}
              icon={<CalendarCheck2 className="h-4 w-4" />}
            />

            <MetricCard
              title="Sin entregar / pendientes"
              value={pendingCount}
              helperText={pendingHelperText}
              tone={pendingCount > 0 ? "warning" : "neutral"}
              icon={<Clock className="h-4 w-4" />}
            />

            <MetricCard
              title="Enviadas o validadas"
              value={submittedOrValidatedCount}
              helperText={`${validatedCount} validadas · ${submittedCount} en revisión`}
              tone={validatedCount > 0 ? "success" : "info"}
              icon={<CheckCircle2 className="h-4 w-4" />}
            />
          </section>
        ) : null}

        {/* Zona 4 — Área protagonista: Mis asignaciones activas */}
        <section aria-label="Listado de asignaciones activas del docente">
          <TeacherAssignmentsPanel assignments={assignments} />
        </section>
      </div>
    </AppShell>
  );
}
