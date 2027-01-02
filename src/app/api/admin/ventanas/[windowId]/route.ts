import { revalidatePath } from "next/cache";
import { AdminCaptureWindowError, updateAdminCaptureWindow } from "@/db/admin-capture-windows";
import { getExistingRuntimeAuth, requireApiAdmin, verifyJsonMutationRequest } from "@/lib/auth";

const headers = { "Cache-Control": "private, no-store" };
export async function PATCH(request: Request, context: { params: Promise<{ windowId: string }> }): Promise<Response> {
  const csrf = verifyJsonMutationRequest(request);
  if (csrf) return csrf;
  if (!request.headers.get("origin")) return Response.json({ error: "Se requiere el origen de la solicitud." }, { status: 403, headers });
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return Response.json({ error: "El cuerpo debe enviarse como application/json." }, { status: 415, headers });
  const guard = await requireApiAdmin(request);
  if (!guard.ok) return guard.response;
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "El cuerpo debe contener JSON válido." }, { status: 400, headers }); }
  const runtime = getExistingRuntimeAuth();
  if (!runtime) return Response.json({ error: "La base local no está disponible." }, { status: 503, headers });
  const { windowId } = await context.params;
  try {
    const result = await updateAdminCaptureWindow(runtime.connection.db, guard.session.user.id, windowId, body);
    try {
      for (const route of ["/admin", "/admin/ventanas", "/admin/revision", "/maestro"]) revalidatePath(route);
      revalidatePath("/maestro/captura/[assignmentId]", "page");
    } catch { /* Direct handler tests do not have Next's static-generation store. */ }
    return Response.json(result, { headers });
  } catch (error) {
    if (error instanceof AdminCaptureWindowError) return Response.json({ code: error.code, error: error.message, reasons: error.reasons }, { status: error.statusCode, headers });
    return Response.json({ code: "WINDOW_UPDATE_ERROR", error: "No se pudo confirmar el resultado. Actualiza las ventanas antes de volver a intentarlo." }, { status: 500, headers });
  }
}
