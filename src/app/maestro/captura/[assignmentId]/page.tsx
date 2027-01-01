import { ArrowLeft, FileSpreadsheet, ShieldAlert } from "lucide-react";
import { connection } from "next/server";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  TeacherCaptureWorkspace,
  type SerializableTeacherCaptureWorkspace,
} from "@/components/maestro/TeacherCaptureWorkspace";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  getTeacherCaptureWorkspace,
  TeacherCaptureServiceError,
} from "@/db";
import { getExistingRuntimeAuth, requireTeacher } from "@/lib/auth";

export default async function AuthenticatedTeacherCapturePage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  await connection();
  const session = await requireTeacher();
  const { assignmentId } = await params;

  const runtime = getExistingRuntimeAuth();
  if (!runtime) {
    return (
      <AppShell
        topbarTitle="Captura de calificaciones"
        periodLabel="Base local pendiente de inicializar"
        activeModule="Capturas"
        authUser={session.user}
      >
        <div className="space-y-4">
          <PageHeader
            icon={<FileSpreadsheet className="h-5 w-5" />}
            title="Captura de calificaciones"
            badge={
              <Badge tone="warning" dot>
                No disponible
              </Badge>
            }
            description={`Sesión activa: ${session.teacherProfile.fullName}`}
            actions={
              <Button
                href="/maestro"
                variant="secondary"
                size="sm"
                leadingIcon={<ArrowLeft className="h-4 w-4" />}
              >
                Volver al panel del maestro
              </Button>
            }
          />

          <Card className="p-5">
            <EmptyState
              title="Base de datos local no inicializada"
              description="Aún no se encuentra disponible la base de datos local del sistema. Solicita a Secretaría Académica inicializar el entorno escolar."
              action={
                <Button
                  href="/maestro"
                  variant="secondary"
                  size="sm"
                  leadingIcon={<ArrowLeft className="h-4 w-4" />}
                >
                  Volver al panel del maestro
                </Button>
              }
            />
          </Card>
        </div>
      </AppShell>
    );
  }

  let serializableWorkspace: SerializableTeacherCaptureWorkspace | null = null;
  let errorState: {
    isForbidden: boolean;
    title: string;
    message: string;
  } | null = null;

  try {
    await runtime.ensureReady();
    const workspace = await getTeacherCaptureWorkspace(runtime.connection.db, {
      actorUserId: session.user.id,
      assignmentId,
    });

    serializableWorkspace = {
      ...workspace,
      scale: {
        academicLevel: workspace.scale.academicLevel,
        minGrade: workspace.scale.minGrade,
        maxGrade: workspace.scale.maxGrade,
        decimalsAllowed: workspace.scale.decimalsAllowed,
        suspiciousLowThreshold: workspace.scale.suspiciousLowThreshold,
        maxCriterionScores: workspace.scale.maxCriterionScores,
      },
    };
  } catch (error) {
    if (error instanceof TeacherCaptureServiceError) {
      const isForbidden = error.statusCode === 403;
      errorState = {
        isForbidden,
        title: isForbidden
          ? "Acceso restringido a esta asignación"
          : error.statusCode === 404
            ? "Asignación no encontrada o inactiva"
            : "Asignación temporalmente no disponible",
        message: error.message,
      };
    } else {
      errorState = {
        isForbidden: false,
        title: "No fue posible abrir el espacio de captura",
        message:
          "Ocurrió un inconveniente al cargar la información académica de la asignación solicitada.",
      };
    }
  }

  if (!serializableWorkspace || errorState) {
    const resolvedError = errorState ?? {
      isForbidden: false,
      title: "Asignación no disponible",
      message: "No fue posible consultar esta asignación docente.",
    };

    return (
      <AppShell
        topbarTitle="Captura de calificaciones"
        periodLabel="Consulta de asignación docente"
        activeModule="Capturas"
        authUser={session.user}
      >
        <div className="space-y-4">
          <PageHeader
            icon={<FileSpreadsheet className="h-5 w-5" />}
            title="Captura de calificaciones"
            badge={
              <Badge
                tone={resolvedError.isForbidden ? "danger" : "warning"}
                dot
              >
                {resolvedError.isForbidden
                  ? "Acceso restringido"
                  : "No disponible"}
              </Badge>
            }
            description={`Carga académica de ${session.teacherProfile.fullName} · ${session.user.email}`}
            actions={
              <Button
                href="/maestro"
                variant="secondary"
                size="sm"
                leadingIcon={<ArrowLeft className="h-4 w-4" />}
              >
                Volver al panel del maestro
              </Button>
            }
          />

          <Alert
            variant={resolvedError.isForbidden ? "danger" : "warning"}
            title={resolvedError.title}
          >
            <p>{resolvedError.message}</p>
          </Alert>

          <Card className="p-5">
            <EmptyState
              icon={<ShieldAlert className="h-5 w-5" />}
              title={resolvedError.title}
              description="Únicamente puedes abrir asignaciones activas que pertenezcan a tu propio perfil docente en el ciclo escolar actual."
              action={
                <Button
                  href="/maestro"
                  variant="secondary"
                  size="sm"
                  leadingIcon={<ArrowLeft className="h-4 w-4" />}
                >
                  Volver al panel del maestro
                </Button>
              }
            />
          </Card>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      topbarTitle="Captura de calificaciones"
      periodLabel={`Ciclo escolar ${serializableWorkspace.cycle.name} · ${serializableWorkspace.term.name}`}
      activeModule="Capturas"
      authUser={session.user}
    >
      <TeacherCaptureWorkspace
        key={serializableWorkspace.assignment.id}
        initialWorkspace={serializableWorkspace}
      />
    </AppShell>
  );
}
