import {
  AccountServiceError,
  getExistingRuntimeAuth,
  requireApiAdmin,
  resetTeacherPassword,
  verifyJsonMutationRequest,
} from "@/lib/auth";

type RouteParamsContext = {
  params: Promise<{ userId: string }>;
};

export async function POST(
  request: Request,
  context: RouteParamsContext,
): Promise<Response> {
  const csrfRejection = verifyJsonMutationRequest(request);
  if (csrfRejection) {
    return csrfRejection;
  }

  const guard = await requireApiAdmin(request);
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

  const { userId } = await context.params;

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid JSON");
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return Response.json(
      {
        error: "El cuerpo de la solicitud debe ser un objeto JSON válido.",
        code: "INVALID_JSON",
      },
      { status: 400 },
    );
  }

  try {
    await runtime.ensureReady();
    const result = await resetTeacherPassword(
      runtime.connection.db,
      guard.session.user.id,
      {
        userId,
        newPassword:
          typeof body.newPassword === "string" ? body.newPassword : "",
      },
    );

    return Response.json({ ok: true, ...result }, { status: 200 });
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return Response.json(
      { error: "Error interno al restablecer la contraseña docente." },
      { status: 500 },
    );
  }
}
