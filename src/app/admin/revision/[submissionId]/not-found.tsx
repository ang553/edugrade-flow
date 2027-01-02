import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

export default function ReviewSubmissionNotFound() {
  return <main className="mx-auto max-w-3xl p-6"><Card><EmptyState title="Entrega no encontrada" description="El identificador no corresponde a una entrega disponible para consulta." action={<Button href="/admin/revision" variant="secondary">Volver a la bandeja</Button>} /></Card></main>;
}
