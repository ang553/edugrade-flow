import { revalidatePath } from "next/cache";
import { validateAdminSubmissionBatch } from "@/db/admin-validation-batch";
import { AdminValidationError } from "@/db/admin-validation";
import { getExistingRuntimeAuth, requireApiAdmin, verifyJsonMutationRequest } from "@/lib/auth";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request): Promise<Response> {
  const csrf = verifyJsonMutationRequest(request);
  if (csrf) return csrf;
  if (!request.headers.get("origin")) return Response.json({ error: "Se requiere el origen de la solicitud." }, { status: 403, headers });
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return Response.json({ error: "El cuerpo debe enviarse como application/json." }, { status: 415, headers });
  const guard = await requireApiAdmin(request);
  if (!guard.ok) return guard.response;
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ code: "INVALID_REQUEST", error: "El cuerpo de la solicitud no es JSON válido." }, { status: 400, headers }); }
  const runtime = getExistingRuntimeAuth();
  if (!runtime) return Response.json({ error: "La base local no está disponible." }, { status: 503, headers });
  try {
    const result = await validateAdminSubmissionBatch(runtime.connection.db, guard.session.user.id, body);
    try {
      for (const route of ["/admin", "/admin/revision", "/maestro"]) revalidatePath(route);
      for (const entry of result.entries) revalidatePath(`/admin/revision/${encodeURIComponent(entry.submissionId)}`);
      revalidatePath("/maestro/captura/[assignmentId]", "page");
    } catch { /* Direct integration calls do not have Next's static-generation store. */ }
    return Response.json(result, { status: result.outcome === "rolled_back" ? 500 : result.outcome === "conflict" ? 409 : 200, headers });
  } catch (error) {
    if (error instanceof AdminValidationError) return Response.json({ code: error.code, error: error.message }, { status: error.statusCode, headers });
    return Response.json({ code: "BATCH_ERROR", error: "No se pudo confirmar el resultado. Actualiza la bandeja y revisa nuevamente el lote antes de intentar otra vez." }, { status: 500, headers });
  }
}
