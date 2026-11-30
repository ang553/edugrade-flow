import {
  AccountServiceError,
  getExistingRuntimeAuth,
  requireApiAdmin,
  setTeacherAccountActiveStatus,
  verifyJsonMutationRequest,
} from "@/lib/auth";

type RouteParamsContext = {
  params: Promise<{ userId: string }>;
};

async function handleStatusUpdate(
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

  if (typeof body.isActive !== "boolean") {
    return Response.json(
      {
        error: "Debe especificar isActive (boolean).",
        code: "VALIDATION_ERROR",
      },
      { status: 400 },
    );
  }

  try {
    await runtime.ensureReady();
    const updated = await setTeacherAccountActiveStatus(
      runtime.connection.db,
      guard.session.user.id,
      {
        userId,
        isActive: body.isActive,
        reason: typeof body.reason === "string" ? body.reason : undefined,
      },
    );

    return Response.json({ account: updated }, { status: 200 });
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return Response.json(
      { error: "Error interno al actualizar el estado de la cuenta docente." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: RouteParamsContext,
): Promise<Response> {
  return handleStatusUpdate(request, context);
}

export async function POST(
  request: Request,
  context: RouteParamsContext,
): Promise<Response> {
  return handleStatusUpdate(request, context);
}

export async function DELETE(): Promise<Response> {
  return Response.json(
    {
      error:
        "El borrado irreversible de cuentas docentes está prohibido para conservar asignaciones y calificaciones históricas.",
      code: "DELETE_USER_PROHIBITED",
    },
    { status: 403 },
  );
}
