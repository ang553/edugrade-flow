import { connection } from "next/server";
import { AppShell } from "@/components/layout/AppShell";
import { CaptureStatusTable } from "@/components/admin/CaptureStatusTable";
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

function describeUninitializedReason(reason: UninitializedDatabaseReason): string {
  if (reason === "missing_migrations") {
    return "El archivo SQLite existe pero aún no cuenta con las tablas migradas requeridas.";
  }
  if (reason === "empty_catalog") {
    return "El esquema SQLite está creado, pero todavía no contiene ciclos escolares ni catálogos iniciales.";
  }
  return "No se encontró el archivo local de base de datos SQLite.";
}

export default async function DemoAdminPage() {
  await connection();

  const result = await getAdminDashboardData();

  if (result.status === "uninitialized") {
    return (
      <AppShell
        topbarTitle="Panel administrativo"
        topbarSubtitle="Consulta institucional en modo solo lectura (SQLite)"
        roleLabel="Secretaría / Admin"
        activeModule="Dashboard"
      >
        <div className="space-y-6">
          <Card
            title="Base de datos local pendiente de inicialización"
            description={describeUninitializedReason(result.reason)}
            actions={<Badge tone="amber">Base de datos no inicializada</Badge>}
          >
            <div className="space-y-4 text-sm text-slate-700">
              <p>
                Este panel consulta catálogos, ventanas de captura, asignaciones
                y entregas reales directamente desde SQLite en modo{" "}
                <strong className="font-semibold text-slate-900">
                  solo lectura
                </strong>
                , sin crear archivos ni insertar registros automáticamente
                durante el renderizado.
              </p>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Inicialización local recomendada (datos 100 % ficticios)
                </p>
                <p className="mt-1 font-mono text-xs text-slate-900">
                  npm run db:init
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Ruta esperada: <span className="font-mono">{result.expectedPath}</span>. Una vez ejecutado el comando, recarga esta pantalla.
                </p>
              </div>

              <div className="flex justify-end">
                <Button href="/demo" variant="secondary">
                  Volver a selección de rol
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

  const moduleStatuses = [
    {
      label: "Panel administrativo (/demo/admin)",
      detail: "Catálogos, ventanas y avance leídos en vivo desde SQLite.",
      badgeLabel: "Conectado a SQLite",
      tone: "green" as const,
    },
    {
      label: "Captura docente (/demo/maestro/captura)",
      detail: "Interfaz interactiva en estado local simulado (pendiente CAP-01).",
      badgeLabel: "Modo demostración",
      tone: "slate" as const,
    },
    {
      label: "Revisión administrativa (/demo/admin/revision)",
      detail: "Bandeja de validación en memoria simulada (pendiente REV-01).",
      badgeLabel: "Modo demostración",
      tone: "slate" as const,
    },
    {
      label: "Actas y Boletas Excel (/demo/admin/documentos)",
      detail: "Vista previa sin exportación real .xlsx (pendiente XLSX-01/02).",
      badgeLabel: "Modo demostración",
      tone: "slate" as const,
    },
  ];

  return (
    <AppShell
      topbarTitle="Panel administrativo"
      topbarSubtitle={`Ciclo escolar ${cycle.name} • Ventanas por nivel educativo (${referenceTerm?.name ?? "Sin trimestre activo"})`}
      roleLabel="Secretaría / Admin"
      activeModule="Dashboard"
    >
      <div className="space-y-6">
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Acciones rápidas
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Este panel lee indicadores reales desde SQLite; las vistas
                enlazadas operan temporalmente en modo demostración.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">Conectado a SQLite (solo lectura)</Badge>
              <Badge tone="slate">Vistas destino en demostración</Badge>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button href="/demo/admin/revision" variant="secondary">
              Revisar pendientes
            </Button>
            <Button href="/demo/admin/revision" variant="secondary">
              Validar capturas
            </Button>
            <Button href="/demo/admin/documentos" variant="secondary">
              Generar acta
            </Button>
            <Button href="/demo/admin/documentos" variant="secondary">
              Generar boleta
            </Button>
          </div>
        </section>

        <section>
          <Card
            title="Ventanas de captura"
            description="Estado persistido en SQLite por nivel educativo y trimestre (consulta de solo lectura)."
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
            description="Seguimiento real en SQLite de asignaciones pertenecientes a niveles con ventana activa."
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

        <section className="grid gap-4 lg:grid-cols-[2fr_1fr]">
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
                        {item.expectedStudentsCount} alumnos capturados ({item.statusLabel})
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

          <Card
            title="Estado de módulos del flujo"
            description="Distinción explícita entre consultas reales SQLite y vistas simuladas."
          >
            <ul className="space-y-3">
              {moduleStatuses.map((mod) => (
                <li
                  key={mod.label}
                  className="rounded-md border border-slate-200 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-800">
                      {mod.label}
                    </p>
                    <Badge tone={mod.tone}>{mod.badgeLabel}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{mod.detail}</p>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section className="flex justify-end">
          <Button href="/demo" variant="secondary">
            Volver a selección de rol
          </Button>
        </section>
      </div>
    </AppShell>
  );
}
