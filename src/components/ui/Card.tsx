import type { HTMLAttributes, ReactNode } from "react";

export type CardProps = HTMLAttributes<HTMLDivElement> & {
  title?: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
};

export function Card({
  title,
  description,
  icon,
  actions,
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <section
      className={`rounded-lg border border-border bg-surface p-5 shadow-xs shadow-foreground/[0.04] ${className}`.trim()}
      {...props}
    >
      {(title || description || icon || actions) && (
        <header className="mb-3 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {icon ? (
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-institutional-border bg-institutional-bg text-brand-deep"
              >
                {icon}
              </span>
            ) : null}
            <div className="min-w-0">
              {title ? (
                <h3 className="text-base font-semibold text-foreground">
                  {title}
                </h3>
              ) : null}
              {description ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  {description}
                </p>
              ) : null}
            </div>
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </header>
      )}
      {children}
    </section>
  );
}
