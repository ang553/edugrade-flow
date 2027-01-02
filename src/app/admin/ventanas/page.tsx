import { CalendarClock } from "lucide-react";
import { connection } from "next/server";
import { AdminCaptureWindows } from "@/components/admin/AdminCaptureWindows";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { getAdminCaptureWindows } from "@/db/admin-capture-windows";
import { getExistingRuntimeAuth, requireAdmin } from "@/lib/auth";

export default async function AdminWindowsPage() {
  await connection();
  const session = await requireAdmin();
  const runtime = getExistingRuntimeAuth();
  let data = null;
  try { if (runtime) data = await getAdminCaptureWindows(runtime.connection.db, session.user.id); } catch { /* Render a safe unavailable state, without initializing data. */ }
  return <AppShell topbarTitle="Ventanas de captura" activeModule="Ventanas de captura" authUser={session.user}>
    <div className="space-y-4"><PageHeader title="Ventanas de captura" icon={<CalendarClock className="h-5 w-5" />} description="Disponibilidad docente por ciclo, trimestre y nivel educativo. Fechas expresadas en UTC." />
      {data ? <AdminCaptureWindows data={data} /> : <Alert variant="warning">No se pudo consultar la configuración actual. Recarga la página; no se crearán ventanas ni se preparará la base automáticamente.</Alert>}
    </div>
  </AppShell>;
}
