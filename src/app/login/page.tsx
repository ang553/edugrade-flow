import { ArrowLeft, ExternalLink, Lock } from "lucide-react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BrandMark } from "@/components/brand/BrandMark";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { BRAND_CONFIG } from "@/config/brand";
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
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      {/* Cinta institucional curva — esquina superior izquierda */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 -left-2 z-0 h-44 w-72 select-none sm:h-52 sm:w-88"
      >
        <svg
          viewBox="0 0 360 220"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          <path
            d="M0 0H268C202 36 108 98 0 184V0Z"
            fill="var(--brand-gold)"
          />
          <path
            d="M0 0H236C174 34 92 92 0 166V0Z"
            fill="var(--brand-deep)"
          />
        </svg>
      </div>

      {/* Cinta institucional curva — esquina inferior derecha */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-2 -bottom-2 z-0 h-48 w-80 select-none sm:h-56 sm:w-96"
      >
        <svg
          viewBox="0 0 380 230"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          <path
            d="M380 230H88C164 192 268 124 380 26V230Z"
            fill="var(--brand-gold)"
          />
          <path
            d="M380 230H124C194 194 284 132 380 48V230Z"
            fill="var(--brand-deep)"
          />
        </svg>
      </div>

      {/* Silueta lineal discreta de libros académicos — esquina inferior izquierda */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 left-6 z-0 hidden select-none opacity-[0.06] sm:block"
      >
        <svg
          viewBox="0 0 140 110"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-24 w-32"
        >
          <path
            d="M14 38L72 16L126 36L68 58L14 38Z"
            stroke="var(--foreground)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M14 38V56L68 76L126 54V36"
            stroke="var(--foreground)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M18 68V86L72 104L122 84V66"
            stroke="var(--foreground)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M24 47L68 64M28 77L72 93"
            stroke="var(--foreground)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Contenedor central de acceso */}
      <main className="relative z-10 mx-auto flex min-h-screen w-full max-w-[980px] flex-col justify-center px-5 py-10 sm:px-6">
        <div className="grid items-stretch gap-6 lg:grid-cols-[1.08fr_1fr]">
          {/* Tarjeta izquierda: Identidad y política institucional */}
          <section className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
            <div>
              {/* Cabecera verde profundo con onda y filete dorado */}
              <div className="relative bg-brand-deep px-7 pt-7 pb-11 text-white">
                <div className="relative z-10 flex items-center gap-4">
                  <BrandMark variant="onDark" size="xl" showText={false} />
                  <div
                    aria-hidden="true"
                    className="h-12 w-px shrink-0 bg-brand-gold/55"
                  />
                  <div className="min-w-0">
                    <h1 className="truncate text-2xl font-bold tracking-tight text-white lg:text-[28px]">
                      {BRAND_CONFIG.name}
                    </h1>
                    <p className="mt-0.5 truncate text-sm font-medium text-white/85">
                      {BRAND_CONFIG.subtitle}
                    </p>
                  </div>
                </div>

                {/* Transición curva hacia la superficie clara con filete dorado */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 -bottom-px overflow-hidden leading-none"
                >
                  <svg
                    viewBox="0 0 500 40"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    preserveAspectRatio="none"
                    className="block h-8 w-full"
                  >
                    <path
                      d="M0 24C135 42 295 0 500 18V40H0V24Z"
                      fill="var(--brand-gold)"
                    />
                    <path
                      d="M0 28C140 44 298 6 500 24V40H0V28Z"
                      fill="var(--surface)"
                    />
                  </svg>
                </div>
              </div>

              {/* Cuerpo informativo */}
              <div className="px-7 pt-5 pb-6">
                <span className="inline-flex items-center gap-2 rounded-full border border-brand-primary/20 bg-brand-primary/10 px-3 py-1 text-xs font-semibold text-brand-deep">
                  <Lock className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                  <span>Acceso institucional</span>
                </span>

                <p className="mt-4 text-[15px] leading-relaxed text-foreground">
                  Plataforma interna para el control académico de periodos,
                  revisión administrativa y seguimiento de capturas de
                  calificaciones.
                </p>

                <Alert
                  variant="institutional"
                  title="Política de cuentas institucionales"
                  className="mt-5"
                >
                  El registro público se encuentra deshabilitado. Únicamente
                  Secretaría Académica puede dar de alta cuentas docentes,
                  desactivar accesos por rotación o restablecer contraseñas.
                </Alert>
              </div>
            </div>

            {/* Pie de tarjeta con navegación auxiliar */}
            <div className="mx-7 mb-6 flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
              <Button
                href="/"
                variant="secondary"
                size="sm"
                leadingIcon={<ArrowLeft className="h-4 w-4" />}
                className="whitespace-nowrap border-institutional-border hover:border-brand-gold"
              >
                Volver al inicio
              </Button>

              <span
                aria-hidden="true"
                className="hidden h-5 w-px bg-border sm:block"
              />

              <Button
                href="/demo"
                variant="ghost"
                size="sm"
                leadingIcon={
                  <ExternalLink className="h-4 w-4 text-brand-primary" />
                }
                className="px-2.5! whitespace-nowrap text-brand-deep"
              >
                Ver demostración pública
              </Button>
            </div>
          </section>

          {/* Tarjeta derecha: Formulario de acceso */}
          <section className="flex flex-col justify-center rounded-2xl border border-border bg-surface p-7 shadow-sm lg:p-9">
            <h2 className="text-[28px] font-bold tracking-tight text-brand-deep lg:text-[32px]">
              Iniciar sesión
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Ingrese con su cuenta asignada por Secretaría Académica.
            </p>

            <div className="mt-6">
              <LoginForm />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
