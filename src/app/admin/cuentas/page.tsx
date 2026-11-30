import { connection } from "next/server";
import { TeacherAccountsManager } from "@/components/admin/TeacherAccountsManager";
import { AppShell } from "@/components/layout/AppShell";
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
      periodLabel="Administración institucional · Acceso docente"
      activeModule="Cuentas docentes"
      authUser={session.user}
    >
      <TeacherAccountsManager
        accounts={accounts}
        metrics={{
          totalAccounts,
          activeAccounts,
          inactiveAccounts,
          pendingCredentials,
        }}
      />
    </AppShell>
  );
}
