import { revalidatePath } from "next/cache";
import { AdminValidationError, validateAdminSubmission } from "@/db/admin-validation";
import { getExistingRuntimeAuth, requireApiAdmin, verifyJsonMutationRequest } from "@/lib/auth";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request, context: { params: Promise<{ submissionId: string }> }): Promise<Response> {
  const csrf = verifyJsonMutationRequest(request);
  if (csrf) return csrf;
  if (!request.headers.get("origin")) return Response.json({ code: "CSRF_ORIGIN_REQUIRED", error: "Se requiere el origen de la solicitud." }, { status: 403, headers });
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return Response.json({ code: "UNSUPPORTED_MEDIA_TYPE", error: "El cuerpo debe enviarse como application/json." }, { status: 415, headers });
  const guard = await requireApiAdmin(request);
  if (!guard.ok) return guard.response;
  let body: { expectedVersion: string; confirmed: true };
  try {
    const raw: unknown = await request.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error();
    const value = raw as Record<string, unknown>;
    if (Object.keys(value).length !== 2 || !Object.hasOwn(value, "expectedVersion") || !Object.hasOwn(value, "confirmed") || value.confirmed !== true || typeof value.expectedVersion !== "string" || !/^[a-f0-9]{64}$/.test(value.expectedVersion)) throw new Error();
    body = { expectedVersion: value.expectedVersion, confirmed: true };
  } catch {
    return Response.json({ code: "INVALID_REQUEST", error: "Indica únicamente la versión del detalle y la confirmación explícita de validación." }, { status: 400, headers });
  }
  const runtime = getExistingRuntimeAuth();
  if (!runtime) return Response.json({ code: "DB_UNINITIALIZED", error: "La base local no está disponible." }, { status: 503, headers });
  const { submissionId } = await context.params;
  try {
    const result = await validateAdminSubmission(runtime.connection.db, { actorUserId: guard.session.user.id, submissionId, ...body });
    // Dynamic readers still return current data when invoked outside Next's cache context.
    try {
      for (const route of ["/admin", "/admin/revision", `/admin/revision/${submissionId}`, "/maestro"]) revalidatePath(route);
      revalidatePath("/maestro/captura/[assignmentId]", "page");
    } catch { /* Direct route-handler integration tests have no static-generation store. */ }
    return Response.json(result, { headers });
  } catch (error) {
    if (error instanceof AdminValidationError) return Response.json({ code: error.code, error: error.message, reasons: error.reasons }, { status: error.statusCode, headers });
    return Response.json({ code: "VALIDATION_ERROR", error: "No se pudo completar la validación. Actualiza el detalle antes de volver a intentar." }, { status: 500, headers });
  }
}
