import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-zinc-50 text-slate-900">
      <main className="mx-auto w-full max-w-5xl px-6 py-10 lg:px-10 lg:py-12">
        <section className="rounded-xl border border-slate-200 bg-white p-7 shadow-sm shadow-slate-900/5 lg:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="slate">Modo demostración pública</Badge>
            <Badge tone="green">Datos estáticos ficticios</Badge>
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 lg:text-4xl">
            Recorrido demostrativo de pantallas
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-700">
            Estas vistas públicas muestran la interfaz con datos sintéticos en
            memoria para revisión de portafolio. No consultan datos persistidos
            ni otorgan permisos reales en el sistema.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button href="/login">Ir a inicio de sesión real</Button>
            <Button href="/" variant="secondary">
              Volver a portada
            </Button>
          </div>
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-2">
          <Card
            title="Vista demo: Secretaría / Admin"
            description="Demostración estática del tablero de control operativo."
          >
            <ul className="space-y-2 text-sm text-slate-700">
              <li>Consultar ventanas de captura simuladas.</li>
              <li>Explorar indicadores con datos estáticos en memoria.</li>
              <li>Recorrer pantallas de revisión y documentos demo.</li>
            </ul>
            <div className="mt-5">
              <Button href="/demo/admin" variant="secondary">
                Abrir demo administrativa
              </Button>
            </div>
          </Card>

          <Card
            title="Vista demo: Maestro"
            description="Demostración estática de captura y validaciones locales."
          >
            <ul className="space-y-2 text-sm text-slate-700">
              <li>Ver resumen simulado de materias.</li>
              <li>Probar tabla interactiva de captura en memoria.</li>
              <li>Revisar validaciones de escala y pegado desde Excel.</li>
            </ul>
            <div className="mt-5">
              <Button href="/demo/maestro" variant="secondary">
                Abrir demo del maestro
              </Button>
            </div>
          </Card>
        </section>
      </main>
    </div>
  );
}
