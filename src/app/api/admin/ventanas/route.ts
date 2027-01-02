import { AdminCaptureWindowError, getAdminCaptureWindows } from "@/db/admin-capture-windows";
import { getExistingRuntimeAuth, requireApiAdmin } from "@/lib/auth";

const headers = { "Cache-Control": "private, no-store" };
export async function GET(request: Request): Promise<Response> {
  const guard = await requireApiAdmin(request);
  if (!guard.ok) return guard.response;
  const runtime = getExistingRuntimeAuth();
  if (!runtime) return Response.json({ error: "La base local no está disponible." }, { status: 503, headers });
  try { return Response.json(await getAdminCaptureWindows(runtime.connection.db, guard.session.user.id), { headers }); }
  catch (error) {
    if (error instanceof AdminCaptureWindowError) return Response.json({ code: error.code, error: error.message }, { status: error.statusCode, headers });
    return Response.json({ error: "No se pudo consultar la configuración de ventanas. No se crearán datos automáticamente." }, { status: 503, headers });
  }
}
