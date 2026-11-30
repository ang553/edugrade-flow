type ProgressBarProps = {
  value: number;
  variant?:
    | "Completo"
    | "En progreso"
    | "Pendiente"
    | "Con error"
    | "Duplicado";
};

const variantStyles: Record<NonNullable<ProgressBarProps["variant"]>, string> =
  {
    Completo: "bg-progress-complete",
    "En progreso": "bg-progress-in-progress",
    Pendiente: "bg-progress-pending",
    "Con error": "bg-progress-error",
    Duplicado: "bg-progress-duplicate",
  };

export function ProgressBar({
  value,
  variant = "En progreso",
}: ProgressBarProps) {
  const safeValue = Math.max(0, Math.min(100, value));

  return (
    <div
      className="h-2 w-full rounded-full bg-border"
      role="progressbar"
      aria-valuenow={safeValue}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-all ${variantStyles[variant]}`}
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}
