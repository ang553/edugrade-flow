import { connection } from "next/server";
import { TeacherAccountsManager } from "@/components/admin/TeacherAccountsManager";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { MetricCard } from "@/components/ui/MetricCard";
import {
  getExistingRuntimeAuth,
  listTeacherAccounts,
  requireAdmin,
} from "@/lib/auth";

export default async function AdminTeacherAccountsPage() {
  await connection();
  const session = await requireAdmin();
  const runtime = getExistingRuntimeAuth();

  let accounts = [] as Awaited<ReturnType<typeof listTeacherAccounts>>;
  if (runtime) {
    await runtime.ensureReady();
    accounts = await listTeacherAccounts(
      runtime.connection.db,
      session.user.id,
    );
  }

  const totalAccounts = accounts.length;
  const activeAccounts = accounts.filter((a) => a.isActive).length;
  const inactiveAccounts = totalAccounts - activeAccounts;
  const pendingCredentials = accounts.filter((a) => !a.hasCredential).length;

  return (
    <AppShell
      topbarTitle="Cuentas docentes"
      topbarSubtitle="Administración institucional de acceso docente y resguardo de historial académico"
      activeModule="Cuentas docentes"
      authUser={session.user}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Ciclo de vida de cuentas docentes
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Secretaría controla altas, bajas lógicas por rotación de personal y
              restablecimiento de contraseñas sin afectar registros académicos.
            </p>
          </div>
          <Button href="/admin" variant="secondary">
            Volver al panel administrativo
          </Button>
        </div>

        <section className="grid gap-4 lg:grid-cols-4">
          <MetricCard
            title="Cuentas registradas"
            value={totalAccounts}
            helperText="Docentes en catálogo"
            status="completo"
          />
          <MetricCard
            title="Cuentas activas"
            value={activeAccounts}
            helperText="Con permiso de acceso"
            status="validado"
          />
          <MetricCard
            title="Cuentas desactivadas"
            value={inactiveAccounts}
            helperText="Acceso revocado; historial intacto"
            status={inactiveAccounts > 0 ? "pendiente" : "completo"}
          />
          <MetricCard
            title="Sin contraseña activa"
            value={pendingCredentials}
            helperText="Cuentas semilla por inicializar"
            status={pendingCredentials > 0 ? "pendiente" : "completo"}
          />
        </section>

        <TeacherAccountsManager accounts={accounts} />
      </div>
    </AppShell>
  );
}
