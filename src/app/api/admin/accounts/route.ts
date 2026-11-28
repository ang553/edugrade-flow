import {
  AccountServiceError,
  createTeacherAccount,
  getExistingRuntimeAuth,
  listTeacherAccounts,
  requireApiAdmin,
  verifyJsonMutationRequest,
} from "@/lib/auth";

export async function GET(request: Request): Promise<Response> {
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

  await runtime.ensureReady();
  const accounts = await listTeacherAccounts(
    runtime.connection.db,
    guard.session.user.id,
  );

  return Response.json({ accounts }, { status: 200 });
}

export async function POST(request: Request): Promise<Response> {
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
    const created = await createTeacherAccount(
      runtime.connection.db,
      guard.session.user.id,
      {
        fullName: typeof body.fullName === "string" ? body.fullName : "",
        email: typeof body.email === "string" ? body.email : "",
        password: typeof body.password === "string" ? body.password : "",
        role: typeof body.role === "string" ? body.role : undefined,
      },
    );

    return Response.json({ account: created }, { status: 201 });
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return Response.json(
      { error: "Error interno al crear la cuenta docente." },
      { status: 500 },
    );
  }
}

export async function DELETE(): Promise<Response> {
  return Response.json(
    {
      error:
        "El borrado irreversible de cuentas docentes está prohibido para preservar el historial académico.",
      code: "DELETE_USER_PROHIBITED",
    },
    { status: 403 },
  );
}
