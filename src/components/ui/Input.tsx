"use client";

import { Eye, EyeOff } from "lucide-react";
import {
  type ComponentPropsWithRef,
  type ReactNode,
  useId,
  useState,
} from "react";

export type InputProps = Omit<ComponentPropsWithRef<"input">, "id"> & {
  id?: string;
  label?: ReactNode;
  helperText?: string;
  error?: string;
  leadingIcon?: ReactNode;
  enablePasswordToggle?: boolean;
  containerClassName?: string;
};

export function Input({
  id,
  label,
  helperText,
  error,
  leadingIcon,
  enablePasswordToggle = false,
  containerClassName = "",
  className = "",
  type = "text",
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = `${inputId}-helper`;
  const errorId = `${inputId}-error`;

  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const canTogglePassword = type === "password" && enablePasswordToggle;
  const resolvedType = canTogglePassword
    ? isPasswordVisible
      ? "text"
      : "password"
    : type;

  const hasError =
    Boolean(error) || ariaInvalid === true || ariaInvalid === "true";

  const describedByIds = [
    error ? errorId : null,
    helperText ? helperId : null,
    ariaDescribedBy ?? null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={`w-full ${containerClassName}`.trim()}>
      {label ? (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-foreground"
        >
          {label}
        </label>
      ) : null}

      <div className="relative flex items-center">
        {leadingIcon ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 inline-flex items-center text-muted-foreground"
          >
            {leadingIcon}
          </span>
        ) : null}

        <input
          id={inputId}
          type={resolvedType}
          aria-invalid={hasError || undefined}
          aria-describedby={describedByIds || undefined}
          className={`block h-10 w-full rounded-lg border bg-surface text-sm text-foreground transition-colors placeholder:text-placeholder focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:bg-neutral-bg disabled:text-muted-foreground ${
            leadingIcon ? "pl-10" : "pl-3.5"
          } ${canTogglePassword ? "pr-10" : "pr-3.5"} ${
            hasError
              ? "border-danger-border-strong focus-visible:border-danger-fg focus-visible:outline-danger-fg"
              : "border-border-strong hover:border-border-hover focus-visible:border-brand-primary focus-visible:outline-brand-primary"
          } ${className}`.trim()}
          {...rest}
        />

        {canTogglePassword ? (
          <button
            type="button"
            onClick={() => setIsPasswordVisible((prev) => !prev)}
            aria-label={
              isPasswordVisible ? "Ocultar contraseña" : "Mostrar contraseña"
            }
            aria-pressed={isPasswordVisible}
            className="absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-neutral-bg hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary"
          >
            {isPasswordVisible ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 text-xs font-medium text-danger-fg"
        >
          {error}
        </p>
      ) : null}

      {helperText ? (
        <p id={helperId} className="mt-1.5 text-xs text-muted-foreground">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
