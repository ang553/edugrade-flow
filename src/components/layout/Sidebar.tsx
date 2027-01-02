"use client";

import {
  ClipboardCheck,
  CalendarClock,
  ClipboardList,
  Compass,
  FileSpreadsheet,
  FileText,
  Home,
  LogOut,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/login/actions";
import {
  BrandMark,
  SidebarWaveDecoration,
} from "@/components/brand/BrandMark";

export type AppModuleName =
  | "Dashboard"
  | "Revisión académica"
  | "Ventanas de captura"
  | "Cuentas docentes"
  | "Capturas"
  | "Actas"
  | "Boletas"
  | "Configuración";

export type SidebarProps = {
  systemName?: string;
  activeModule?: AppModuleName;
  authenticatedRole?: "admin" | "teacher";
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
};

type NavItem = {
  label: string;
  href: string;
  icon: ReactNode;
  moduleMatch?: AppModuleName;
  exactPaths?: readonly string[];
};

const iconClass = "h-[18px] w-[18px] shrink-0";

const adminNavItems: readonly NavItem[] = [
  {
    label: "Dashboard",
    href: "/admin",
    moduleMatch: "Dashboard",
    exactPaths: ["/admin"],
    icon: <Home className={iconClass} aria-hidden="true" />,
  },
  {
    label: "Revisión académica",
    href: "/admin/revision",
    moduleMatch: "Revisión académica",
    exactPaths: ["/admin/revision"],
    icon: <ClipboardCheck className={iconClass} aria-hidden="true" />,
  },
  {
    label: "Ventanas de captura",
    href: "/admin/ventanas",
    moduleMatch: "Ventanas de captura",
    exactPaths: ["/admin/ventanas"],
    icon: <CalendarClock className={iconClass} aria-hidden="true" />,
  },
  {
    label: "Cuentas docentes",
    href: "/admin/cuentas",
    moduleMatch: "Cuentas docentes",
    exactPaths: ["/admin/cuentas"],
    icon: <Users className={iconClass} aria-hidden="true" />,
  },
];

const teacherNavItems: readonly NavItem[] = [
  {
    label: "Capturas",
    href: "/maestro",
    moduleMatch: "Capturas",
    exactPaths: ["/maestro"],
    icon: <ClipboardList className={iconClass} aria-hidden="true" />,
  },
];

const demoNavItems: readonly NavItem[] = [
  {
    label: "Dashboard",
    href: "/demo/admin",
    moduleMatch: "Dashboard",
    exactPaths: ["/demo/admin"],
    icon: <Home className={iconClass} aria-hidden="true" />,
  },
  {
    label: "Revisión académica",
    href: "/demo/admin/revision",
    exactPaths: ["/demo/admin/revision"],
    icon: <ClipboardCheck className={iconClass} aria-hidden="true" />,
  },
  {
    label: "Capturas",
    href: "/demo/maestro/captura",
    moduleMatch: "Capturas",
    exactPaths: ["/demo/maestro", "/demo/maestro/captura"],
    icon: <FileSpreadsheet className={iconClass} aria-hidden="true" />,
  },
  {
    label: "Actas y boletas",
    href: "/demo/admin/documentos",
    moduleMatch: "Actas",
    exactPaths: ["/demo/admin/documentos"],
    icon: <FileText className={iconClass} aria-hidden="true" />,
  },
  {
    label: "Selector demo",
    href: "/demo",
    exactPaths: ["/demo"],
    icon: <Compass className={iconClass} aria-hidden="true" />,
  },
];

function resolveIsItemActive(
  item: NavItem,
  pathname: string | null,
  activeModule: AppModuleName | undefined,
  allItems: readonly NavItem[],
): boolean {
  if (pathname) {
    const matchedByPath = allItems.find((candidate) =>
      candidate.exactPaths?.includes(pathname),
    );
    if (matchedByPath) {
      return matchedByPath.href === item.href;
    }
  }

  return Boolean(activeModule && item.moduleMatch === activeModule);
}

function SidebarContent({
  activeModule = "Dashboard",
  authenticatedRole,
  onCloseMobile,
}: Omit<SidebarProps, "systemName" | "isMobileOpen">) {
  const pathname = usePathname();

  const items =
    authenticatedRole === "admin"
      ? adminNavItems
      : authenticatedRole === "teacher"
        ? teacherNavItems
        : demoNavItems;

  return (
    <div className="relative flex h-full w-60 flex-col bg-brand-deep text-white">
      {/* Encabezado institucional neutral */}
      <div className="flex items-center justify-between gap-2 border-b border-white/15 px-5 py-4">
        <BrandMark variant="onDark" size="md" />
        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Cerrar menú de navegación"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-gold lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Navegación principal */}
      <nav
        aria-label="Navegación principal"
        className="relative z-10 flex-1 space-y-1 overflow-y-auto px-3 py-4"
      >
        {!authenticatedRole ? (
          <div className="mb-2.5 flex items-center justify-between px-3 py-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-background/70">
              Recorrido público
            </span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-brand-gold">
              Modo demo
            </span>
          </div>
        ) : null}

        {items.map((item) => {
          const isActive = resolveIsItemActive(
            item,
            pathname,
            activeModule,
            items,
          );

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              aria-current={isActive ? "page" : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold ${
                isActive
                  ? "bg-brand-gold font-semibold text-foreground shadow-xs"
                  : "font-medium text-white/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span
                className={isActive ? "text-foreground" : "text-background/85"}
              >
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Pie de barra lateral con acción de cierre de sesión y onda institucional */}
      <div className="relative mt-auto pt-4">
        {authenticatedRole ? (
          <div className="relative z-10 border-t border-white/15 px-3 py-3">
            <form action={logoutAction}>
              <button
                type="submit"
                className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold"
              >
                <LogOut className={iconClass} aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            </form>
          </div>
        ) : null}

        <SidebarWaveDecoration className="-mt-2" />
      </div>
    </div>
  );
}

export function Sidebar({
  activeModule = "Dashboard",
  authenticatedRole,
  isMobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      {/* Escritorio (>= 1024px) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col">
        <SidebarContent
          activeModule={activeModule}
          authenticatedRole={authenticatedRole}
        />
      </aside>

      {/* Móvil / tableta (< 1024px) */}
      {isMobileOpen ? (
        <div
          id="edugrade-mobile-sidebar"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
          className="fixed inset-0 z-40 flex lg:hidden"
        >
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-foreground/50 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 flex h-full w-60 max-w-[82vw] flex-col shadow-xl">
            <SidebarContent
              activeModule={activeModule}
              authenticatedRole={authenticatedRole}
              onCloseMobile={onCloseMobile}
            />
          </aside>
        </div>
      ) : null}
    </>
  );
}
