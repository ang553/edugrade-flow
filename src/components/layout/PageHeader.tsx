import type { ReactNode } from "react";

export type PageHeaderProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({
  title,
  description,
  icon,
  badge,
  actions,
  className = "",
}: PageHeaderProps) {
  return (
    <header
      className={`flex flex-wrap items-center justify-between gap-3 ${className}`.trim()}
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon ? (
          <span
            aria-hidden="true"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-institutional-border bg-institutional-bg text-brand-deep"
          >
            {icon}
          </span>
        ) : null}

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-foreground lg:text-[26px]">
              {title}
            </h1>
            {badge}
          </div>
          {description ? (
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground sm:text-sm">
              {description}
            </p>
          ) : null}
        </div>
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}
