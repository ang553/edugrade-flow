import {
  CaptureStatusTable,
  type CaptureStatusRow,
} from "@/components/admin/CaptureStatusTable";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  captureWindows,
  gradeEntries,
  officialGroups,
  students,
  subjects,
  teachers,
  terms,
} from "@/data";

export default function DemoAdminPage() {
  const activeTerm = terms.find((term) => term.status === "active") ?? terms[0];
  const activeGroups = officialGroups.filter((group) => group.isActive);
  const activeStudents = students.filter((student) => student.isActive);
  const activeTeachers = teachers.filter((teacher) => teacher.isActive);
  const activeSubjects = subjects.filter((subject) => subject.isActive);

  const secGroupsCount = activeGroups.filter(
    (g) => g.level === "secundaria",
  ).length;
  const prepGroupsCount = activeGroups.filter(
    (g) => g.level === "preparatoria",
  ).length;

  const termWindows = captureWindows.filter(
    (win) => win.termId === activeTerm?.id,
  );
  const activeWindowLevels = new Set(
    termWindows
      .filter((win) => win.status === "Activo")
      .map((win) => win.level),
  );

  const errorEntriesCount = gradeEntries.filter(
    (entry) => entry.status === "con error",
  ).length;
  const duplicateEntriesCount = gradeEntries.filter(
    (entry) => entry.status === "duplicado",
  ).length;
  const pendingEntriesCount = gradeEntries.filter(
    (entry) => entry.status === "pendiente",
  ).length;

  const demoCaptureRows: CaptureStatusRow[] = activeGroups
    .filter((group) => activeWindowLevels.has(group.level))
    .flatMap((group) =>
      activeSubjects
        .filter((sub) => sub.level === group.level && !sub.isEnglish)
        .map((sub) => {
          const assignedTeacher =
            activeTeachers.find((t) => t.subjectIds.includes(sub.id)) ??
            activeTeachers[0];
          const groupStudents = activeStudents.filter(
            (s) => s.officialGroupId === group.id,
          );
          const matchingEntries = gradeEntries.filter(
            (entry) =>
              entry.officialGroupId === group.id && entry.subjectId === sub.id,
          );

          const hasDuplicate = matchingEntries.some(
            (e) => e.status === "duplicado",
          );
          const hasError = matchingEntries.some(
            (e) => e.status === "con error",
          );
          const completedCount = matchingEntries.filter(
            (e) => e.status === "completo" || e.status === "validado",
          ).length;

          const progress =
            groupStudents.length > 0
              ? Math.min(
                  100,
                  Math.round((completedCount / groupStudents.length) * 100),
                )
              : 0;

          let status: CaptureStatusRow["status"] = "Pendiente";
          if (hasDuplicate) {
            status = "Duplicado";
          } else if (hasError) {
            status = "Con error";
          } else if (progress === 100) {
            status = "Completo";
          } else if (progress > 0) {
            status = "En progreso";
          }

          return {
            id: `demo_${group.id}_${sub.id}`,
            group: group.name,
            subject: sub.name,
            teacher: assignedTeacher?.fullName ?? "Maestro asignado",
            progress,
            status,
          };
        }),
    );

  return (
    <AppShell
      topbarTitle="Panel administrativo (Demostración)"
      topbarSubtitle={`Ciclo escolar 2025-2026 • Datos sintéticos en memoria (${activeTerm?.name ?? "II Trimestre"})`}
      roleLabel="Secretaría / Admin"
      activeModule="Dashboard"
    >
      <div className="space-y-6">
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Vista pública de demostración (sin permisos reales)
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Esta pantalla utiliza exclusivamente catálogos estáticos en
                memoria para portafolio. Para operar sobre SQLite y administrar
                cuentas docentes, inicie sesión con una cuenta autorizada.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="slate">Datos estáticos en memoria</Badge>
              <Button href="/login">Ir a acceso autenticado</Button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button href="/demo/admin/revision" variant="secondary">
              Revisar pendientes (demo)
            </Button>
            <Button href="/demo/admin/documentos" variant="secondary">
              Generar acta y boleta (demo)
            </Button>
          </div>
        </section>

        <section>
          <Card
            title="Ventanas de captura"
            description="La habilitación se controla de forma independiente por ciclo escolar, trimestre y nivel educativo."
            actions={<Badge tone="slate">Simulación estática</Badge>}
          >
            <div className="grid gap-3 lg:grid-cols-2">
              {termWindows.map((win) => {
                const levelLabel =
                  win.level === "secundaria" ? "Secundaria" : "Preparatoria";
                return (
                  <div
                    key={win.id}
                    className="rounded-md border border-slate-200 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">
                        {levelLabel}
                      </p>
                      <Badge
                        tone={win.status === "Activo" ? "green" : "slate"}
                      >
                        {win.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Ciclo 2025-2026 • {activeTerm?.name ?? "II Trimestre"}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </section>

        <section className="grid gap-4 lg:grid-cols-4">
          <MetricCard
            title="Grupos activos"
            value={activeGroups.length}
            helperText={`${secGroupsCount} secundaria • ${prepGroupsCount} preparatoria`}
            status="completo"
          />
          <MetricCard
            title="Alumnos activos"
            value={activeStudents.length}
            helperText="Catálogo ficticio de muestra"
            status="validado"
          />
          <MetricCard
            title="Capturas con error"
            value={errorEntriesCount}
            helperText={`${duplicateEntriesCount} duplicados detectados en muestra`}
            status={errorEntriesCount > 0 ? "con error" : "completo"}
          />
          <MetricCard
            title="Registros pendientes"
            value={pendingEntriesCount}
            helperText="Calificaciones de muestra sin completar"
            status={pendingEntriesCount > 0 ? "pendiente" : "completo"}
          />
        </section>

        <section>
          <Card
            title="Estado de captura (niveles con ventana activa)"
            description="Muestra estática para grupos de preparatoria con ventana activa."
          >
            <CaptureStatusTable rows={demoCaptureRows} />
          </Card>
        </section>

        <section>
          <Card
            title="Muestra de alertas de validación"
            description="Ejemplos estáticos de estados operativos en el flujo escolar."
          >
            <ul className="space-y-2 text-sm text-slate-700">
              {gradeEntries.slice(0, 4).map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 p-3"
                >
                  <span>
                    Registro {entry.id} • Alumno {entry.studentId} • Calificación
                    final: {entry.finalGrade ?? "Sin calcular"}
                  </span>
                  <StatusBadge status={entry.status} />
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
