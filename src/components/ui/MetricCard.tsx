import type { ReactNode } from "react";
import { Card } from "./Card";
import { StatusBadge } from "./StatusBadge";

export type MetricCardStatus =
  | "completo"
  | "validado"
  | "pendiente"
  | "con error"
  | "duplicado"
  | "en progreso"
  | "bloqueado";

export type MetricCardTone =
  | "warning"
  | "info"
  | "danger"
  | "success"
  | "neutral";

export type MetricCardProps = {
  title: string;
  value: string | number;
  helperText?: string;
  status?: MetricCardStatus;
  tone?: MetricCardTone;
  icon?: ReactNode;
  className?: string;
};

const cardToneStyles: Record<MetricCardTone, string> = {
  warning: "border-warning-border bg-kpi-warning-surface",
  info: "border-info-border bg-kpi-info-surface",
  danger: "border-danger-border bg-kpi-danger-surface",
  success: "border-success-border bg-kpi-success-surface",
  neutral: "border-border bg-surface",
};

const iconBoxToneStyles: Record<MetricCardTone, string> = {
  warning: "border-warning-border bg-warning-bg text-warning-fg",
  info: "border-info-border bg-info-bg text-info-fg",
  danger: "border-danger-border bg-danger-bg text-danger-fg",
  success: "border-success-border bg-success-bg text-success-fg",
  neutral: "border-neutral-border bg-neutral-bg text-neutral-fg",
};

export function MetricCard({
  title,
  value,
  helperText,
  status,
  tone,
  icon,
  className = "",
}: MetricCardProps) {
  if (icon !== undefined || tone !== undefined) {
    const resolvedTone = tone ?? "neutral";

    return (
      <section
        className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 shadow-xs shadow-foreground/[0.03] ${cardToneStyles[resolvedTone]} ${className}`.trim()}
      >
        {icon ? (
          <span
            aria-hidden="true"
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${iconBoxToneStyles[resolvedTone]}`}
          >
            {icon}
          </span>
        ) : null}

        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold leading-4 text-foreground/85">
            {title}
          </p>
          <p className="mt-0.5 text-2xl font-bold leading-none tracking-tight text-foreground">
            {value}
          </p>
          {helperText || status ? (
            <div className="mt-1 flex items-center justify-between gap-2">
              {helperText ? (
                <p
                  title={helperText}
                  className="truncate text-[11px] leading-4 text-muted-foreground"
                >
                  {helperText}
                </p>
              ) : (
                <span />
              )}
              {status ? <StatusBadge status={status} /> : null}
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <Card className={`p-4 ${className}`.trim()}>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{helperText}</p>
        {status ? <StatusBadge status={status} /> : null}
      </div>
    </Card>
  );
}
