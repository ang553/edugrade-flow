import { ClipboardCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AdminReviewDetail } from "@/components/admin/AdminReviewDetail";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { AdminReviewError, getAdminReviewDetail } from "@/db/admin-review";
import { getExistingRuntimeAuth, requireAdmin } from "@/lib/auth";

export default async function AdminRevisionDetailPage({ params }: { params: Promise<{ submissionId: string }> }) {
  await connection();
  const session = await requireAdmin();
  const runtime = getExistingRuntimeAuth();
  if (!runtime) notFound();
  const { submissionId } = await params;
  let data;
  let changed = false;
  try {
    data = await getAdminReviewDetail(runtime.connection.db, session.user.id, submissionId);
  } catch (error) {
    if (error instanceof AdminReviewError && error.statusCode === 404) notFound();
    if (error instanceof AdminReviewError && error.statusCode === 409) changed = true;
    else throw error;
  }
  return <AppShell topbarTitle="Detalle de entrega" activeModule="Revisión académica" authUser={session.user}>
    <div className="space-y-4">
      <PageHeader icon={<ClipboardCheck className="h-5 w-5" />} title="Detalle de entrega" description="Consulta de la entrega docente completa, sin edición." />
      {changed || !data ? <Alert variant="warning" title="La entrega cambió durante la consulta"><p>Actualiza el detalle antes de revisarla o validarla.</p><Button href={`/admin/revision/${encodeURIComponent(submissionId)}`} variant="secondary" size="sm">Actualizar detalle</Button></Alert> : <AdminReviewDetail data={data} />}
    </div>
  </AppShell>;
}
