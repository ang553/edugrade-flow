import { ChevronDown } from "lucide-react";
import { type ComponentPropsWithRef, type ReactNode, useId } from "react";

export type SelectOption = {
  value: string;
  label: string;
};

export type SelectProps = Omit<
  ComponentPropsWithRef<"select">,
  "id" | "size"
> & {
  id?: string;
  label?: ReactNode;
  labelClassName?: string;
  options?: readonly SelectOption[];
  helperText?: string;
  error?: string;
  size?: "sm" | "md";
  containerClassName?: string;
};

export function Select({
  id,
  label,
  labelClassName = "mb-1 block text-xs font-semibold text-muted-foreground",
  options,
  helperText,
  error,
  size = "sm",
  containerClassName = "",
  className = "",
  children,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const helperId = `${selectId}-helper`;
  const errorId = `${selectId}-error`;

  const hasError =
    Boolean(error) || ariaInvalid === true || ariaInvalid === "true";

  const describedByIds = [
    error ? errorId : null,
    helperText ? helperId : null,
    ariaDescribedBy ?? null,
  ]
    .filter(Boolean)
    .join(" ");

  const heightClass = size === "md" ? "h-10" : "h-9";

  return (
    <div className={`w-full ${containerClassName}`.trim()}>
      {label ? (
        <label htmlFor={selectId} className={labelClassName}>
          {label}
        </label>
      ) : null}

      <div className="relative flex items-center">
        <select
          id={selectId}
          aria-invalid={hasError || undefined}
          aria-describedby={describedByIds || undefined}
          className={`block ${heightClass} w-full appearance-none rounded-lg border bg-surface pl-3 pr-8 text-sm text-foreground transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:bg-neutral-bg disabled:text-muted-foreground ${
            hasError
              ? "border-danger-border-strong focus-visible:border-danger-fg focus-visible:outline-danger-fg"
              : "border-border-strong hover:border-border-hover focus-visible:border-brand-primary focus-visible:outline-brand-primary"
          } ${className}`.trim()}
          {...rest}
        >
          {options
            ? options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))
            : children}
        </select>

        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 h-4 w-4 text-muted-foreground"
        />
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="mt-1 text-xs font-medium text-danger-fg"
        >
          {error}
        </p>
      ) : null}

      {helperText ? (
        <p id={helperId} className="mt-1 text-xs text-muted-foreground">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
