"use client";

import { AlertTriangle } from "lucide-react";
import {
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from "react";

export type ConfirmationDialogTone = "danger" | "warning" | "info";

export type ConfirmationDialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description: ReactNode;
  icon?: ReactNode;
  tone?: ConfirmationDialogTone;
  disableClose?: boolean;
  children?: ReactNode;
  actions: ReactNode;
};

const iconBoxToneStyles: Record<ConfirmationDialogTone, string> = {
  danger: "border-danger-border bg-danger-bg text-danger-fg",
  warning: "border-warning-border bg-warning-bg text-warning-fg",
  info: "border-info-border bg-info-bg text-info-fg",
};

export function ConfirmationDialog({
  open,
  onClose,
  title,
  description,
  icon,
  tone = "danger",
  disableClose = false,
  children,
  actions,
}: ConfirmationDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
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

    const timer = window.setTimeout(() => {
      dialogRef.current?.focus();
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
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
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
        ref={dialogRef}
        tabIndex={-1}
        className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl focus:outline-none"
      >
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${iconBoxToneStyles[tone]}`}
          >
            {icon ?? <AlertTriangle className="h-5 w-5" />}
          </span>

          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="text-base font-bold leading-6 text-foreground"
            >
              {title}
            </h2>
            <div
              id={descriptionId}
              className="mt-1 text-xs leading-5 text-muted-foreground"
            >
              {description}
            </div>
          </div>
        </div>

        {children ? <div className="mt-4">{children}</div> : null}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
          {actions}
        </div>
      </div>
    </div>
  );
}
