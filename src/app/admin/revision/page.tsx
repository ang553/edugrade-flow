import { ClipboardCheck } from "lucide-react";
import { connection } from "next/server";
import { AdminReviewInbox } from "@/components/admin/AdminReviewInbox";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { getAdminReviewInbox } from "@/db/admin-review";
import type { AdminReviewFilters } from "@/domain/academic/admin-review";
import { getExistingRuntimeAuth, requireAdmin } from "@/lib/auth";

export default async function AdminRevisionPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const session = await requireAdmin();
  const runtime = getExistingRuntimeAuth();
  const params = await searchParams;
  const initialFilters: AdminReviewFilters = {};
  for (const key of ["cycleId", "termId", "academicLevel", "officialGroupId", "englishLevelId", "teacherId", "subjectId", "status", "search"] as const) {
    if (typeof params[key] === "string") initialFilters[key] = params[key];
  }
  const data = runtime ? await getAdminReviewInbox(runtime.connection.db, session.user.id, { cycleId: "all", termId: "all" }) : null;
  return <AppShell topbarTitle="Revisión académica" activeModule="Revisión académica" authUser={session.user}>
    <div className="space-y-4">
      <PageHeader icon={<ClipboardCheck className="h-5 w-5" />} title="Revisión académica" description="Bandeja de entregas docentes y consulta de calificaciones registradas." />
      {data ? <AdminReviewInbox key={JSON.stringify(initialFilters)} data={data} initialFilters={initialFilters} /> : <Alert variant="warning" title="Base local no disponible">No se encuentra una base inicializada para consultar las entregas.</Alert>}
    </div>
  </AppShell>;
}
