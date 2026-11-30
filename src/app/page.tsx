import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 text-slate-900">
      <main className="mx-auto w-full max-w-6xl px-6 py-10 lg:px-10 lg:py-12">
        <section className="rounded-xl border border-slate-200 bg-white p-7 shadow-sm shadow-slate-900/5 lg:p-10">
          <div className="max-w-3xl">
            <Badge tone="blue">Proyecto de portafolio</Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 lg:text-4xl">
              EduGrade Flow
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-700 lg:text-lg">
              Sistema web institucional para capturar, validar, revisar y generar
              actas y boletas escolares en Excel.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button href="/login">Iniciar sesión</Button>
              <Button href="/demo" variant="secondary">
                Ver demo pública
              </Button>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-2">
          <Card
            title="Problema actual"
            description="Situaciones del flujo manual que se buscan resolver."
          >
            <ul className="space-y-2 text-sm text-slate-700">
              <li>Captura repetitiva por formularios aislados.</li>
              <li>Revisión manual de respuestas por grupo y nivel.</li>
              <li>Riesgo de registros duplicados o fuera de escala.</li>
              <li>Armado manual de actas y boletas en hojas de cálculo.</li>
            </ul>
          </Card>

          <Card
            title="Solución propuesta"
            description="Enfoque funcional para el flujo administrativo escolar."
          >
            <ul className="space-y-2 text-sm text-slate-700">
              <li>Acceso autenticado con cuentas docentes administradas por Secretaría.</li>
              <li>Control independiente de ventanas de captura por nivel educativo.</li>
              <li>Validación automática de escalas (1–10 en secundaria y 0–100 en preparatoria).</li>
              <li>Revisión administrativa centralizada y resguardo histórico ante rotación docente.</li>
              <li>Generación controlada de actas y boletas en Excel.</li>
            </ul>
          </Card>
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-3">
          <Card
            title="Módulos principales"
            description="Bloques principales del sistema."
          >
            <ul className="space-y-2 text-sm text-slate-700">
              <li>Panel administrativo de Secretaría.</li>
              <li>Gestión de cuentas docentes.</li>
              <li>Captura tabular del maestro.</li>
              <li>Revisión y validación académica.</li>
              <li>Actas y boletas en Excel.</li>
            </ul>
          </Card>

          <Card
            title="Flujo simplificado"
            description="Secuencia operativa del sistema."
          >
            <ol className="space-y-2 text-sm text-slate-700">
              <li>1. Secretaría configura ciclo, ventanas y cuentas docentes.</li>
              <li>2. Maestro inicia sesión y captura calificaciones.</li>
              <li>3. Sistema valida escalas, sumas y duplicados.</li>
              <li>4. Secretaría revisa pendientes y valida entregas.</li>
              <li>5. Sistema genera actas por grupo y boletas por alumno.</li>
            </ol>
          </Card>

          <Card
            title="Beneficios esperados"
            description="Impacto funcional del flujo digital."
          >
            <ul className="space-y-2 text-sm text-slate-700">
              <li>Menos captura repetitiva.</li>
              <li>Detección inmediata de errores de escala.</li>
              <li>Trazabilidad histórica ante rotación de maestros.</li>
              <li>Mayor rapidez para emitir actas y boletas.</li>
              <li>Información escolar consistente y estructurada.</li>
            </ul>
          </Card>
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-[2fr_1fr]">
          <Card
            title="Estado del proyecto"
            description="Avance verificado del sistema."
          >
            <ul className="space-y-2 text-sm text-slate-700">
              <li>Motor de validaciones académicas y persistencia SQLite implementados.</li>
              <li>Autenticación real y gestión de cuentas docentes activas (/login, /admin, /maestro).</li>
              <li>Recorrido público de portafolio conservado en modo demostración (/demo).</li>
              <li>Siguiente fase: captura docente persistida, revisión y exportación .xlsx.</li>
            </ul>
          </Card>

          <Card
            title="Aviso de datos ficticios"
            description="Protección estricta de información."
          >
            <p className="text-sm leading-6 text-slate-700">
              Este repositorio utiliza exclusivamente datos sintéticos y ficticios.
              No contiene nombres, CURP, correos ni calificaciones reales de ninguna
              institución, alumnado o personal docente.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="green">Datos ficticios</Badge>
              <Badge tone="slate">Uso demostrativo</Badge>
            </div>
          </Card>
        </section>
      </main>
    </div>
  );
}
