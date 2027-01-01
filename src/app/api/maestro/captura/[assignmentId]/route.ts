import { revalidatePath } from "next/cache";
import {
  getTeacherCaptureWorkspace,
  saveTeacherCaptureDraft,
  submitTeacherCapture,
  TeacherCaptureServiceError,
  type TeacherCaptureEntryInput,
} from "@/db";
import type { RawEvaluationDistributionInput } from "@/domain/academic";
import {
  getExistingRuntimeAuth,
  requireApiTeacher,
  verifyJsonMutationRequest,
} from "@/lib/auth";

type RouteContextParams = {
  params: Promise<{ assignmentId: string }>;
};

function safeRevalidateCapturePaths(assignmentId: string): void {
  try {
    revalidatePath("/maestro");
    revalidatePath(`/maestro/captura/${assignmentId}`);
    revalidatePath("/admin");
  } catch {
    // Entorno de prueba unitaria directa sin store de generación estática de Next.js
  }
}

function parseJsonObjectBody(
  raw: unknown,
): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  return raw as Record<string, unknown>;
}

function extractDistributionInput(
  raw: unknown,
): RawEvaluationDistributionInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  return raw as RawEvaluationDistributionInput;
}

export async function GET(
  request: Request,
  context: RouteContextParams,
): Promise<Response> {
  const guard = await requireApiTeacher(request);
  if (!guard.ok) {
    return guard.response;
  }

  const runtime = getExistingRuntimeAuth();
  if (!runtime) {
    return Response.json(
      {
        error: "Base de datos local no inicializada.",
        code: "DB_UNINITIALIZED",
      },
      { status: 503 },
    );
  }

  const { assignmentId } = await context.params;

  try {
    await runtime.ensureReady();
    const workspace = await getTeacherCaptureWorkspace(runtime.connection.db, {
      actorUserId: guard.session.user.id,
      assignmentId,
    });

    return Response.json({ workspace }, { status: 200 });
  } catch (error) {
    if (error instanceof TeacherCaptureServiceError) {
      return Response.json(
        {
          error: error.message,
          code: error.code,
          details: error.details ?? null,
        },
        { status: error.statusCode },
      );
    }

    return Response.json(
      {
        error: "Error interno al consultar el espacio de captura docente.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 },
    );
  }
}

export async function PUT(
  request: Request,
  context: RouteContextParams,
): Promise<Response> {
  const csrfRejection = verifyJsonMutationRequest(request);
  if (csrfRejection) {
    return csrfRejection;
  }

  const guard = await requireApiTeacher(request);
  if (!guard.ok) {
    return guard.response;
  }

  const runtime = getExistingRuntimeAuth();
  if (!runtime) {
    return Response.json(
      {
        error: "Base de datos local no inicializada.",
        code: "DB_UNINITIALIZED",
      },
      { status: 503 },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = parseJsonObjectBody(await request.json());
    if (!parsed) {
      throw new Error("Invalid JSON object");
    }
    body = parsed;
  } catch {
    return Response.json(
      {
        error: "El cuerpo de la solicitud debe ser un objeto JSON válido.",
        code: "INVALID_JSON",
      },
      { status: 400 },
    );
  }

  const { assignmentId } = await context.params;
  const distribution = extractDistributionInput(body.distribution);
  const entries = Array.isArray(body.entries)
    ? (body.entries as TeacherCaptureEntryInput[])
    : (null as unknown as TeacherCaptureEntryInput[]);

  try {
    await runtime.ensureReady();
    const workspace = await saveTeacherCaptureDraft(runtime.connection.db, {
      actorUserId: guard.session.user.id,
      assignmentId,
      distribution,
      entries,
    });

    safeRevalidateCapturePaths(assignmentId);

    return Response.json(
      {
        workspace,
        message: "Borrador guardado correctamente en la base de datos.",
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof TeacherCaptureServiceError) {
      return Response.json(
        {
          error: error.message,
          code: error.code,
          details: error.details ?? null,
        },
        { status: error.statusCode },
      );
    }

    return Response.json(
      {
        error: "Error interno al guardar el borrador de captura.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: RouteContextParams,
): Promise<Response> {
  const csrfRejection = verifyJsonMutationRequest(request);
  if (csrfRejection) {
    return csrfRejection;
  }

  const guard = await requireApiTeacher(request);
  if (!guard.ok) {
    return guard.response;
  }

  const runtime = getExistingRuntimeAuth();
  if (!runtime) {
    return Response.json(
      {
        error: "Base de datos local no inicializada.",
        code: "DB_UNINITIALIZED",
      },
      { status: 503 },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = parseJsonObjectBody(await request.json());
    if (!parsed) {
      throw new Error("Invalid JSON object");
    }
    body = parsed;
  } catch {
    return Response.json(
      {
        error: "El cuerpo de la solicitud debe ser un objeto JSON válido.",
        code: "INVALID_JSON",
      },
      { status: 400 },
    );
  }

  const { assignmentId } = await context.params;
  const distribution = extractDistributionInput(body.distribution);
  const entries = Array.isArray(body.entries)
    ? (body.entries as TeacherCaptureEntryInput[])
    : (null as unknown as TeacherCaptureEntryInput[]);
  const confirmedByTeacher = body.confirmedByTeacher === true;

  try {
    await runtime.ensureReady();
    const workspace = await submitTeacherCapture(runtime.connection.db, {
      actorUserId: guard.session.user.id,
      assignmentId,
      distribution,
      entries,
      confirmedByTeacher,
    });

    safeRevalidateCapturePaths(assignmentId);

    return Response.json(
      {
        workspace,
        message: "Captura enviada definitivamente a Secretaría Académica.",
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof TeacherCaptureServiceError) {
      return Response.json(
        {
          error: error.message,
          code: error.code,
          details: error.details ?? null,
        },
        { status: error.statusCode },
      );
    }

    return Response.json(
      {
        error: "Error interno al enviar la captura definitiva.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 },
    );
  }
}
