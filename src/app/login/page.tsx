import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getVerifiedSession } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  await connection();

  const existingSession = await getVerifiedSession();
  if (existingSession) {
    if (existingSession.user.role === "admin") {
      redirect("/admin");
    }
    redirect("/maestro");
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-slate-900">
      <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-6 py-10">
        <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
          <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-7 shadow-sm shadow-slate-900/5">
            <div>
              <Badge tone="blue">Acceso controlado</Badge>
              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
                EduGrade Flow
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-700">
                Plataforma interna para control académico de periodos, revisión
                administrativa y seguimiento de capturas de calificaciones.
              </p>

              <div className="mt-5 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs leading-5 text-slate-700">
                <p className="font-semibold text-slate-900">
                  Política de cuentas institucionales
                </p>
                <p className="mt-1">
                  El registro público se encuentra deshabilitado. Únicamente
                  Secretaría Académica puede dar de alta cuentas docentes,
                  desactivar accesos por rotación o restablecer contraseñas.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
              <Button href="/" variant="secondary">
                Volver al inicio
              </Button>
              <Button href="/demo" variant="ghost">
                Ver demostración pública
              </Button>
            </div>
          </section>

          <Card
            title="Iniciar sesión"
            description="Ingrese con su cuenta asignada por Secretaría Académica."
          >
            <LoginForm />
          </Card>
        </div>
      </main>
    </div>
  );
}
