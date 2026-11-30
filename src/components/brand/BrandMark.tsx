import { BRAND_CONFIG } from "@/config/brand";

type BrandMarkProps = {
  variant?: "onDark" | "onLight";
  size?: "sm" | "md" | "lg" | "xl";
  showText?: boolean;
  subtitle?: string;
  showInstitutionLabel?: boolean;
  className?: string;
};

const shieldDimensions: Record<NonNullable<BrandMarkProps["size"]>, string> = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
  xl: "h-14 w-14",
};

const titleSizes: Record<NonNullable<BrandMarkProps["size"]>, string> = {
  sm: "text-sm font-semibold tracking-tight",
  md: "text-base font-semibold tracking-tight",
  lg: "text-xl font-bold tracking-tight",
  xl: "text-2xl font-bold tracking-tight",
};

export function BrandMark({
  variant = "onDark",
  size = "md",
  showText = true,
  subtitle = BRAND_CONFIG.subtitle,
  showInstitutionLabel = false,
  className = "",
}: BrandMarkProps) {
  const isOnDark = variant === "onDark";

  return (
    <div className={`inline-flex items-center gap-3 ${className}`.trim()}>
      <svg
        viewBox="0 0 44 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${shieldDimensions[size]} shrink-0`}
        role={showText ? undefined : "img"}
        aria-label={showText ? undefined : BRAND_CONFIG.name}
        aria-hidden={showText ? true : undefined}
      >
        {/* Escudo académico neutral */}
        <path
          d="M22 2.5L6 8.2V21.8C6 32.5 12.8 41.6 22 45.5C31.2 41.6 38 32.5 38 21.8V8.2L22 2.5Z"
          fill="var(--background)"
          stroke="var(--brand-gold)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M22 6.2L9.5 10.7V21.6C9.5 30.3 14.9 37.9 22 41.4C29.1 37.9 34.5 30.3 34.5 21.6V10.7L22 6.2Z"
          fill="var(--brand-deep)"
          fillOpacity="0.06"
          stroke="var(--brand-deep)"
          strokeOpacity="0.18"
          strokeWidth="1"
        />
        {/* Libro abierto institucional */}
        <path
          d="M13.5 17.5C16.2 16.5 19.2 16.9 22 18.6C24.8 16.9 27.8 16.5 30.5 17.5V28.8C27.8 27.8 24.8 28.2 22 29.9C19.2 28.2 16.2 27.8 13.5 28.8V17.5Z"
          fill="var(--background)"
          stroke="var(--brand-deep)"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M22 18.6V29.9"
          stroke="var(--brand-deep)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Acento dorado superior */}
        <path
          d="M17.5 13.2L22 11L26.5 13.2L22 15.4L17.5 13.2Z"
          fill="var(--brand-gold)"
          stroke="var(--brand-deep)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>

      {showText ? (
        <div className="min-w-0 leading-tight">
          <p
            className={`${titleSizes[size]} truncate ${
              isOnDark ? "text-white" : "text-foreground"
            }`}
          >
            {BRAND_CONFIG.name}
          </p>
          {subtitle ? (
            <p
              className={`mt-0.5 truncate text-xs font-medium ${
                isOnDark ? "text-background/80" : "text-muted-foreground"
              }`}
            >
              {subtitle}
            </p>
          ) : null}
          {showInstitutionLabel ? (
            <p
              className={`mt-0.5 truncate text-[11px] uppercase tracking-wider ${
                isOnDark ? "text-brand-gold" : "text-brand-primary"
              }`}
            >
              {BRAND_CONFIG.institutionLabel}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

type SidebarWaveDecorationProps = {
  className?: string;
};

export function SidebarWaveDecoration({
  className = "",
}: SidebarWaveDecorationProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`.trim()}
    >
      <svg
        viewBox="0 0 240 88"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        className="block h-20 w-full"
      >
        <path
          d="M0 64C54 58 98 34 156 26C188 21.5 216 23 240 28V88H0V64Z"
          fill="var(--brand-primary)"
          fillOpacity="0.45"
        />
        <path
          d="M0 75C62 68 116 42 178 34C202 31 223 32 240 36V88H0V75Z"
          fill="var(--brand-primary-hover)"
          fillOpacity="0.7"
        />
        <path
          d="M0 70C58 63 110 38 172 29C198 25.2 221 26.5 240 30.5"
          stroke="var(--brand-gold)"
          strokeOpacity="0.75"
          strokeWidth="2.25"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
