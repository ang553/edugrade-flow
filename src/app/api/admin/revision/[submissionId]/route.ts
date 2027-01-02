import { AdminReviewError, getAdminReviewDetail } from "@/db/admin-review";
import { getExistingRuntimeAuth, requireApiAdmin } from "@/lib/auth";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request, context: { params: Promise<{ submissionId: string }> }): Promise<Response> {
  const guard = await requireApiAdmin(request);
  if (!guard.ok) {
    guard.response.headers.set("Cache-Control", headers["Cache-Control"]);
    return guard.response;
  }
  const runtime = getExistingRuntimeAuth();
  if (!runtime) return Response.json({ error: "Base local no disponible.", code: "DB_UNINITIALIZED" }, { status: 503, headers });
  const { submissionId } = await context.params;
  try {
    return Response.json(await getAdminReviewDetail(runtime.connection.db, guard.session.user.id, submissionId), { headers });
  } catch (error) {
    if (error instanceof AdminReviewError) return Response.json({ error: error.message, code: error.code }, { status: error.statusCode, headers });
    return Response.json({ error: "No fue posible consultar el detalle de la entrega.", code: "INTERNAL_ERROR" }, { status: 500, headers });
  }
}
