import Link from "next/link";
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

type ButtonBaseProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  className?: string;
  children: ReactNode;
};

type ButtonAsButtonProps = ButtonBaseProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type ButtonAsLinkProps = ButtonBaseProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string;
  };

export type ButtonProps = ButtonAsButtonProps | ButtonAsLinkProps;

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "border border-transparent bg-brand-primary text-white shadow-xs hover:bg-brand-primary-hover focus-visible:outline-brand-primary",
  secondary:
    "border border-border-strong bg-surface text-foreground hover:border-brand-primary/40 hover:bg-surface-subtle focus-visible:outline-brand-primary",
  ghost:
    "border border-transparent bg-transparent text-foreground hover:bg-surface-warm-hover/80 focus-visible:outline-brand-primary",
  danger:
    "border border-danger-border-strong bg-surface text-danger-fg hover:border-danger-border-hover hover:bg-danger-bg focus-visible:outline-danger-fg",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-sm gap-2",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-11 px-5 text-sm gap-2.5",
};

export function Button({
  variant = "primary",
  size = "sm",
  leadingIcon,
  trailingIcon,
  className = "",
  ...props
}: ButtonProps) {
  const buttonClassName = `inline-flex items-center justify-center rounded-lg font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${sizeStyles[size]} ${variantStyles[variant]} ${className}`.trim();

  const renderContent = (label: ReactNode) => (
    <>
      {leadingIcon ? (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {leadingIcon}
        </span>
      ) : null}
      <span>{label}</span>
      {trailingIcon ? (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {trailingIcon}
        </span>
      ) : null}
    </>
  );

  if (props.href !== undefined) {
    const { href, children, ...rest } = props;

    return (
      <Link href={href} className={buttonClassName} {...rest}>
        {renderContent(children)}
      </Link>
    );
  }

  const { type = "button", children, ...rest } = props;

  return (
    <button type={type} className={buttonClassName} {...rest}>
      {renderContent(children)}
    </button>
  );
}
