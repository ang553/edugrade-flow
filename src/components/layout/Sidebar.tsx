import Link from "next/link";
import { Badge } from "@/components/ui/Badge";

export type AppModuleName =
  | "Dashboard"
  | "Cuentas docentes"
  | "Capturas"
  | "Actas"
  | "Boletas"
  | "Configuración";

type SidebarProps = {
  systemName: string;
  activeModule?: AppModuleName;
  authenticatedRole?: "admin" | "teacher";
};

const demoModules: readonly AppModuleName[] = [
  "Dashboard",
  "Capturas",
  "Actas",
  "Boletas",
  "Configuración",
];

const adminNavItems: ReadonlyArray<{
  label: AppModuleName;
  href: string;
}> = [
  { label: "Dashboard", href: "/admin" },
  { label: "Cuentas docentes", href: "/admin/cuentas" },
];

const teacherNavItems: ReadonlyArray<{
  label: AppModuleName;
  href: string;
}> = [{ label: "Capturas", href: "/maestro" }];

export function Sidebar({
  systemName,
  activeModule = "Dashboard",
  authenticatedRole,
}: SidebarProps) {
  const realNavItems =
    authenticatedRole === "admin"
      ? adminNavItems
      : authenticatedRole === "teacher"
        ? teacherNavItems
        : null;

  return (
    <aside className="hidden h-screen w-64 shrink-0 border-r border-slate-200 bg-white lg:flex lg:flex-col">
      <div className="border-b border-slate-200 px-5 py-4">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Sistema
        </p>
        <h1 className="mt-1 text-lg font-semibold text-slate-900">
          {systemName}
        </h1>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {realNavItems
          ? realNavItems.map((item) => {
              const isActive = item.label === activeModule;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors ${
                    isActive
                      ? "border border-blue-200 bg-blue-50 font-medium text-blue-700"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive ? <Badge tone="blue">Activo</Badge> : null}
                </Link>
              );
            })
          : demoModules.map((item) => {
              const isActive = item === activeModule;

              return (
                <button
                  key={item}
                  type="button"
                  className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors ${
                    isActive
                      ? "border border-blue-200 bg-blue-50 font-medium text-blue-700"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {item}
                  {isActive ? <Badge tone="blue">Activo</Badge> : null}
                </button>
              );
            })}
      </nav>
    </aside>
  );
}
