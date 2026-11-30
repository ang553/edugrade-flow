import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

export type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
};

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-background/60 px-6 ${
        compact ? "py-6" : "py-9"
      } text-center ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-institutional-border bg-institutional-bg text-brand-deep"
      >
        {icon ?? <Inbox className="h-5 w-5" />}
      </span>

      <h4 className="mt-3 text-sm font-semibold text-foreground">{title}</h4>

      {description ? (
        <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
          {description}
        </p>
      ) : null}

      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
