import type { GradeStatus } from "@/types/academic";
import { Badge } from "./Badge";

export type StatusBadgeValue =
  | GradeStatus
  | "en progreso"
  | "enviada por revisar"
  | "bloqueado"
  | "bloqueada"
  | "cerrada"
  | "cerrado"
  | "activa"
  | "activo"
  | "desactivada"
  | "desactivado"
  | "Completo"
  | "Validado"
  | "Validada"
  | "Activa"
  | "Activo"
  | "Pendiente"
  | "Con error"
  | "Duplicado"
  | "Duplicada"
  | "En progreso"
  | "Enviada por revisar"
  | "Bloqueado"
  | "Bloqueada"
  | "Cerrada"
  | "Cerrado"
  | "Desactivada"
  | "Desactivado";

type StatusBadgeProps = {
  status: StatusBadgeValue;
  dot?: boolean;
  className?: string;
};

export function StatusBadge({
  status,
  dot = true,
  className,
}: StatusBadgeProps) {
  const normalizedStatus = status.trim().toLowerCase();

  if (
    normalizedStatus === "completo" ||
    normalizedStatus === "validado" ||
    normalizedStatus === "validada" ||
    normalizedStatus === "activa" ||
    normalizedStatus === "activo"
  ) {
    return (
      <Badge tone="success" dot={dot} className={className}>
        {status}
      </Badge>
    );
  }

  if (normalizedStatus === "pendiente") {
    return (
      <Badge tone="warning" dot={dot} className={className}>
        {status}
      </Badge>
    );
  }

  if (normalizedStatus === "con error") {
    return (
      <Badge tone="danger" dot={dot} className={className}>
        {status}
      </Badge>
    );
  }

  if (normalizedStatus === "duplicado" || normalizedStatus === "duplicada") {
    return (
      <Badge tone="orange" dot={dot} className={className}>
        {status}
      </Badge>
    );
  }

  if (
    normalizedStatus === "en progreso" ||
    normalizedStatus === "enviada por revisar"
  ) {
    return (
      <Badge tone="info" dot={dot} className={className}>
        {status}
      </Badge>
    );
  }

  return (
    <Badge tone="neutral" dot={dot} className={className}>
      {status}
    </Badge>
  );
}
