import type { HTMLAttributes, ReactNode } from "react";

export type BadgeSemanticTone =
  | "success"
  | "warning"
  | "danger"
  | "neutral"
  | "info";

export type BadgeAliasTone =
  | "green"
  | "amber"
  | "red"
  | "slate"
  | "blue"
  | "orange";

export type BadgeTone = BadgeSemanticTone | BadgeAliasTone;

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
  dot?: boolean;
  icon?: ReactNode;
};

const toneStyles: Record<BadgeTone, string> = {
  // Tonos semánticos Modern Academic (WCAG AA)
  success: "border-success-border bg-success-bg text-success-fg",
  warning: "border-warning-border bg-warning-bg text-warning-fg",
  danger: "border-danger-border bg-danger-bg text-danger-fg",
  neutral: "border-neutral-border bg-neutral-bg text-neutral-fg",
  info: "border-info-border bg-info-bg text-info-fg",

  // Alias retrocompatibles mapeados a la paleta Modern Academic
  green: "border-success-border bg-success-bg text-success-fg",
  amber: "border-warning-border bg-warning-bg text-warning-fg",
  red: "border-danger-border bg-danger-bg text-danger-fg",
  slate: "border-neutral-border bg-neutral-bg text-neutral-fg",
  blue: "border-info-border bg-info-bg text-info-fg",
  orange: "border-orange-border bg-orange-bg text-orange-fg",
};

const dotStyles: Record<BadgeTone, string> = {
  success: "bg-success-fg",
  warning: "bg-warning-fg",
  danger: "bg-danger-fg",
  neutral: "bg-neutral-fg",
  info: "bg-info-fg",
  green: "bg-success-fg",
  amber: "bg-warning-fg",
  red: "bg-danger-fg",
  slate: "bg-neutral-fg",
  blue: "bg-info-fg",
  orange: "bg-orange-fg",
};

export function Badge({
  tone = "neutral",
  dot = false,
  icon,
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-0.5 text-xs font-medium leading-5 ${toneStyles[tone]} ${className}`.trim()}
      {...props}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotStyles[tone]}`}
        />
      ) : null}
      {icon ? (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
}
