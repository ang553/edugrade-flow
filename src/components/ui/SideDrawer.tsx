"use client";

import { X } from "lucide-react";
import {
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from "react";

export type SideDrawerProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: ReactNode;
  showGoldRule?: boolean;
  footer?: ReactNode;
  disableClose?: boolean;
  children: ReactNode;
};

export function SideDrawer({
  open,
  onClose,
  title,
  description,
  icon,
  showGoldRule = true,
  footer,
  disableClose = false,
  children,
}: SideDrawerProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);

  useEffect(() => {
    onCloseRef.current = onClose;
    disableCloseRef.current = disableClose;
  }, [onClose, disableClose]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !disableCloseRef.current) {
        onCloseRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    // Enfocar el primer control interactivo del cuerpo (o el contenedor) una sola vez al abrir
    const timer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const firstInput = panel.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])',
      );
      if (firstInput) {
        firstInput.focus();
      } else {
        panel.focus();
      }
    }, 10);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        aria-hidden="true"
        onClick={() => {
          if (!disableClose) {
            onClose();
          }
        }}
        className="fixed inset-0 bg-foreground/45 backdrop-blur-[1px]"
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative z-10 flex h-full w-full max-w-[460px] flex-col border-l border-border bg-surface shadow-2xl focus:outline-none"
      >
        <header className="border-b border-border px-6 py-5">
          <div className="flex items-start justify-between gap-3">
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
                <h2
                  id={titleId}
                  className="text-xl font-bold leading-tight text-foreground"
                >
                  {title}
                </h2>
                {description ? (
                  <p
                    id={descriptionId}
                    className="mt-1 text-xs leading-5 text-muted-foreground"
                  >
                    {description}
                  </p>
                ) : null}
                {showGoldRule ? (
                  <div
                    aria-hidden="true"
                    className="mt-3 h-0.5 w-10 rounded-full bg-brand-gold"
                  />
                ) : null}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={disableClose}
              aria-label="Cerrar panel"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-neutral-bg hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer ? (
          <footer className="border-t border-border bg-surface px-6 py-4">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
