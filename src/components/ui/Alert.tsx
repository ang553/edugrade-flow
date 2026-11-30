import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";

export type AlertVariant =
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "institutional";

export type AlertProps = HTMLAttributes<HTMLDivElement> & {
  variant?: AlertVariant;
  title?: string;
  icon?: ReactNode;
  children: ReactNode;
};

const variantContainerStyles: Record<AlertVariant, string> = {
  info: "border-info-border bg-info-bg text-info-fg",
  success: "border-success-border bg-success-bg text-success-fg",
  warning: "border-warning-border bg-warning-bg text-warning-fg",
  danger: "border-danger-border bg-danger-bg text-danger-fg",
  institutional:
    "border-institutional-border bg-institutional-bg text-institutional-fg",
};

const variantIconStyles: Record<AlertVariant, string> = {
  info: "text-info-fg",
  success: "text-success-fg",
  warning: "text-warning-fg",
  danger: "text-danger-fg",
  institutional: "text-warning-fg",
};

const variantTitleStyles: Record<AlertVariant, string> = {
  info: "text-info-fg",
  success: "text-success-fg",
  warning: "text-warning-fg",
  danger: "text-danger-fg",
  institutional: "text-brand-deep",
};

function DefaultAlertIcon({ variant }: { variant: AlertVariant }) {
  const iconClass = "h-4 w-4 shrink-0";
  if (variant === "success") {
    return <CheckCircle2 className={iconClass} aria-hidden="true" />;
  }
  if (variant === "warning") {
    return <AlertTriangle className={iconClass} aria-hidden="true" />;
  }
  if (variant === "danger") {
    return <AlertCircle className={iconClass} aria-hidden="true" />;
  }
  return <Info className={iconClass} aria-hidden="true" />;
}

export function Alert({
  variant = "info",
  title,
  icon,
  className = "",
  role,
  children,
  ...props
}: AlertProps) {
  const resolvedRole =
    role ??
    (variant === "danger" || variant === "warning"
      ? "alert"
      : variant === "institutional"
        ? "note"
        : "status");

  return (
    <div
      role={resolvedRole}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${variantContainerStyles[variant]} ${className}`.trim()}
      {...props}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 inline-flex shrink-0 items-center ${variantIconStyles[variant]}`}
      >
        {icon ?? <DefaultAlertIcon variant={variant} />}
      </span>

      <div className="min-w-0 flex-1">
        {title ? (
          <p className={`font-semibold leading-5 ${variantTitleStyles[variant]}`}>
            {title}
          </p>
        ) : null}
        <div
          className={`${title ? "mt-1" : ""} text-xs leading-5 ${
            variant === "institutional"
              ? "text-muted-foreground"
              : "text-current"
          }`.trim()}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
