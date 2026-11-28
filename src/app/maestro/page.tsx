import { connection } from "next/server";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import {
  getAuthenticatedTeacherPortalData,
  getExistingRuntimeAuth,
  requireTeacher,
} from "@/lib/auth";

function resolveWindowTone(
  statusLabel: "Activa" | "Bloqueada" | "Cerrada",
): "green" | "amber" | "slate" {
  if (statusLabel === "Activa") return "green";
  if (statusLabel === "Cerrada") return "amber";
  return "slate";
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
  const hasEnglishAssignment = assignments.some((item) => item.isEnglish);

  return (
    <AppShell
      topbarTitle="Panel del maestro"
      topbarSubtitle={`Ciclo escolar ${cycleLabel} • ${termLabel}`}
      activeModule="Capturas"
      authUser={session.user}
    >
      <div className="space-y-6">
        <section className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <Card
            title="Perfil docente autenticado"
            description="Información vinculada a su cuenta institucional en SQLite."
            actions={<Badge tone="green">Cuenta activa</Badge>}
          >
            <dl className="grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Docente
                </dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {session.teacherProfile.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Correo institucional
                </dt>
                <dd className="mt-1 text-slate-900">{session.user.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Ciclo escolar
                </dt>
                <dd className="mt-1 text-slate-900">{cycleLabel}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Periodo de referencia
                </dt>
                <dd className="mt-1 text-slate-900">{termLabel}</dd>
              </div>
            </dl>

            <div className="mt-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs leading-5 text-blue-900">
              Escalas vigentes por nivel educativo: Secundaria se evalúa en
              escala de <strong>1 a 10</strong> y Preparatoria en escala de{" "}
              <strong>0 a 100</strong>. La captura tabular interactiva sobre
              SQLite corresponde a la unidad <strong>CAP-01</strong>.
            </div>

            {hasEnglishAssignment ? (
              <p className="mt-2 text-xs text-slate-600">
                Para Inglés, la captura se realiza por nivel, pero los reportes
                se generarán por grupo oficial.
              </p>
            ) : null}
          </Card>

          <Card
            title="Ventanas de captura"
            description="La habilitación real depende de ciclo escolar, trimestre y nivel educativo."
          >
            <div className="space-y-2.5">
              {(portalData?.captureWindows ?? []).map((win) => (
                <div
                  key={win.academicLevel}
                  className="flex items-center justify-between gap-2 rounded-md border border-slate-200 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {win.levelLabel}
                    </p>
                    <p className="text-xs text-slate-500">{termLabel}</p>
                  </div>
                  <Badge tone={resolveWindowTone(win.statusLabel)}>
                    {win.statusLabel}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </section>

        <section>
          <Card
            title="Mis asignaciones activas"
            description="Consulta en modo solo lectura de los grupos y niveles asignados a su perfil docente."
            actions={
              <Badge tone="blue">{assignments.length} asignaciones</Badge>
            }
          >
            {assignments.length === 0 ? (
              <p className="text-sm text-slate-600">
                Su cuenta docente se encuentra activa, pero aún no tiene
                materias o grupos asignados en el ciclo escolar actual.
                Secretaría Académica asignará su carga correspondiente.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                      <th className="px-3 py-3">Materia</th>
                      <th className="px-3 py-3">Grupo oficial / Nivel</th>
                      <th className="px-3 py-3">Nivel educativo</th>
                      <th className="px-3 py-3">Escala</th>
                      <th className="px-3 py-3">Alumnos</th>
                      <th className="px-3 py-3">Ventana</th>
                      <th className="px-3 py-3">Estado de entrega</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignments.map((item) => (
                      <tr
                        key={item.assignmentId}
                        className="border-b border-slate-100 align-middle"
                      >
                        <td className="px-3 py-3 font-medium text-slate-900">
                          {item.subjectName}
                        </td>
                        <td className="px-3 py-3 text-slate-700">
                          {item.targetLabel}
                        </td>
                        <td className="px-3 py-3 text-slate-700">
                          {item.levelLabel}
                        </td>
                        <td className="px-3 py-3 text-slate-700">
                          {item.scaleLabel}
                        </td>
                        <td className="px-3 py-3 text-slate-700">
                          {item.expectedStudentsCount}
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={resolveWindowTone(item.windowStatusLabel)}>
                            {item.windowStatusLabel}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-600">
                          {item.windowStatus === "active"
                            ? `${item.submissionStatusLabel} (CAP-01 pendiente)`
                            : `Captura no habilitada (${item.submissionStatusLabel})`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
