import { logoutAction } from "@/app/login/actions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export type TopbarAuthUser = {
  name: string;
  email: string;
  role: "admin" | "teacher";
};

type TopbarProps = {
  title: string;
  subtitle?: string;
  roleLabel?: string;
  authUser?: TopbarAuthUser;
};

export function Topbar({
  title,
  subtitle,
  roleLabel = "Secretaría / Admin",
  authUser,
}: TopbarProps) {
  const resolvedRoleLabel = authUser
    ? authUser.role === "admin"
      ? "Secretaría / Admin"
      : "Maestro"
    : roleLabel;

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-8 py-4 backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Vista actual
          </p>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">{title}</h2>
          {subtitle ? (
            <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
          ) : null}
        </div>

        {authUser ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-slate-900">
                {authUser.name}
              </p>
              <p className="text-xs text-slate-500">{authUser.email}</p>
            </div>
            <Badge tone="blue">{resolvedRoleLabel}</Badge>
            <form action={logoutAction}>
              <Button type="submit" variant="secondary">
                Cerrar sesión
              </Button>
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="slate">Modo demostración</Badge>
            <Badge tone="blue">{resolvedRoleLabel}</Badge>
            <Button href="/demo" variant="secondary">
              Cambiar vista demo
            </Button>
            <Button href="/login" variant="ghost">
              Iniciar sesión
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
