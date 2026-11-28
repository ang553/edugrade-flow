import {
  getAuthenticatedTeacherPortalData,
  getExistingRuntimeAuth,
  requireApiTeacher,
} from "@/lib/auth";

export async function GET(request: Request): Promise<Response> {
  const guard = await requireApiTeacher(request);
  if (!guard.ok) {
    return guard.response;
  }

  const runtime = getExistingRuntimeAuth();
  if (!runtime) {
    return Response.json(
      { error: "Base de datos local no inicializada.", code: "DB_UNINITIALIZED" },
      { status: 503 },
    );
  }

  await runtime.ensureReady();
  const data = await getAuthenticatedTeacherPortalData(
    runtime.connection.db,
    guard.session.user.id,
  );

  if (!data) {
    return Response.json(
      { error: "Perfil docente inactivo o no encontrado.", code: "UNAUTHORIZED" },
      { status: 401 },
    );
  }

  return Response.json(data, { status: 200 });
}
