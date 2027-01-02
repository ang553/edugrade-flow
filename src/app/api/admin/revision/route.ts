import { AdminReviewError, getAdminReviewInbox } from "@/db/admin-review";
import type { AdminReviewFilters } from "@/domain/academic/admin-review";
import { getExistingRuntimeAuth, requireApiAdmin } from "@/lib/auth";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request): Promise<Response> {
  const guard = await requireApiAdmin(request);
  if (!guard.ok) {
    guard.response.headers.set("Cache-Control", headers["Cache-Control"]);
    return guard.response;
  }
  const runtime = getExistingRuntimeAuth();
  if (!runtime) return Response.json({ error: "Base local no disponible.", code: "DB_UNINITIALIZED" }, { status: 503, headers });
  const params = new URL(request.url).searchParams;
  const filters: AdminReviewFilters = {};
  for (const key of ["cycleId", "termId", "academicLevel", "officialGroupId", "englishLevelId", "teacherId", "subjectId", "status", "search"] as const) {
    const value = params.get(key);
    if (value !== null && value !== "") filters[key] = value;
  }
  try {
    return Response.json(await getAdminReviewInbox(runtime.connection.db, guard.session.user.id, filters), { headers });
  } catch (error) {
    if (error instanceof AdminReviewError) return Response.json({ error: error.message, code: error.code }, { status: error.statusCode, headers });
    return Response.json({ error: "No fue posible consultar la bandeja de entregas.", code: "INTERNAL_ERROR" }, { status: 500, headers });
  }
}
