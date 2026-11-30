"use client";

import { GraduationCap, LogOut, Menu } from "lucide-react";
import { logoutAction } from "@/app/login/actions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export type TopbarAuthUser = {
  name: string;
  email: string;
  role: "admin" | "teacher";
};

export type TopbarProps = {
  title: string;
  subtitle?: string;
  periodLabel?: string;
  roleLabel?: string;
  authUser?: TopbarAuthUser;
  isMobileMenuOpen?: boolean;
  onOpenMobileMenu?: () => void;
};

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "EG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function Topbar({
  title,
  subtitle,
  periodLabel,
  roleLabel = "Secretaría Académica",
  authUser,
  isMobileMenuOpen = false,
  onOpenMobileMenu,
}: TopbarProps) {
  const resolvedRoleLabel = authUser
    ? authUser.role === "admin"
      ? "Secretaría Académica"
      : "Maestro"
    : roleLabel;

  const primaryContextText = periodLabel ?? title;
  const secondaryContextText = periodLabel ? subtitle ?? title : subtitle;

  return (
    <header className="sticky top-0 z-20 min-h-16 border-b border-border bg-surface px-6 py-2.5 lg:px-8">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-4">
        {/* Contexto académico e interruptor móvil */}
        <div className="flex min-w-0 items-center gap-3">
          {onOpenMobileMenu ? (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Abrir menú de navegación"
              aria-expanded={isMobileMenuOpen}
              aria-controls="edugrade-mobile-sidebar"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : null}

          <span
            aria-hidden="true"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-institutional-border bg-institutional-bg text-brand-deep sm:inline-flex"
          >
            <GraduationCap className="h-[18px] w-[18px]" />
          </span>

          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-foreground sm:text-[15px]">
              {primaryContextText}
            </h2>
            {secondaryContextText ? (
              <p className="truncate text-xs text-muted-foreground">
                {secondaryContextText}
              </p>
            ) : null}
          </div>
        </div>

        {/* Cuenta autenticada o estado de demostración (sin campana de notificaciones) */}
        {authUser ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-institutional-border bg-institutional-bg text-xs font-semibold text-brand-deep"
              >
                {getInitials(authUser.name)}
              </span>
              <div className="hidden text-left sm:block">
                <p className="text-sm font-semibold leading-tight text-foreground">
                  {authUser.name}
                </p>
                <p className="mt-0.5 text-xs leading-tight text-muted-foreground">
                  {resolvedRoleLabel}
                </p>
              </div>
            </div>

            <div
              className="hidden h-6 w-px bg-border sm:block"
              aria-hidden="true"
            />

            <form action={logoutAction}>
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                leadingIcon={<LogOut className="h-4 w-4" />}
              >
                Cerrar sesión
              </Button>
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral" dot>
              Modo demostración
            </Badge>
            <Badge tone="info" className="hidden sm:inline-flex">
              {resolvedRoleLabel}
            </Badge>
            <Button href="/demo" variant="secondary" size="sm">
              Cambiar vista demo
            </Button>
            <Button href="/login" variant="ghost" size="sm">
              Iniciar sesión
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
