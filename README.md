# EduGrade Flow

Aplicación web con captura y revisión académica persistidas en SQLite. La generación de actas y boletas permanece en modo demo.

EduGrade Flow es un proyecto de portafolio basado en un flujo escolar real, donde la captura de calificaciones, la revisión administrativa y la generación de reportes se realizan de forma manual o repetitiva.

> Este repositorio usa únicamente datos ficticios o anonimizados. No contiene información real de alumnos, maestros, formularios, calificaciones ni archivos internos de ninguna institución.

**REV-01** conecta bandeja/detalle, validación individual y por lote, y gestión ordinaria de ventanas existentes. Incluye guardias administrativas, control de versiones y pruebas con bases temporales ficticias. El cierre técnico, la aceptación humana reportada y el inventario de publicación están en [docs/17-cierre-rev-01-y-paquete-commit.md](docs/17-cierre-rev-01-y-paquete-commit.md).

El usuario reportó la aceptación visual del resultado por lote y del editor de ventanas, completando el cierre de REV-01. El modelo de semestres e historial, las correcciones de REV-02, las reaperturas auditadas y la exportación Excel real no están implementados. Las fechas son configurables; los ejemplos de meses no determinan el semestre cursado por un grupo. Las descripciones antiguas de la demo que siguen se conservan como contexto del proyecto.

---

## Descripción

EduGrade Flow propone un sistema web con dos roles principales:

* **Maestro:** captura calificaciones, pega datos desde Excel, revisa errores y envía la captura.
* **Secretaría/Admin:** revisa capturas, filtra pendientes, solicita correcciones, valida información y genera documentos en demo.

El objetivo del proyecto es demostrar un flujo funcional de extremo a extremo:

```text
Maestro captura calificaciones
↓
Sistema valida datos y escalas
↓
Secretaría revisa capturas
↓
Secretaría valida o solicita corrección
↓
Sistema genera actas y boletas en demo
```

---

## Problema

En el flujo manual, los maestros capturan calificaciones en formularios o archivos separados. Posteriormente, el área administrativa debe revisar respuestas, detectar errores, validar información y preparar actas o boletas en Excel.

Este proceso puede generar:

* Captura repetitiva.
* Errores de escala o suma.
* Duplicados.
* Alumnos pendientes de calificación.
* Revisión administrativa lenta.
* Dificultad para saber qué capturas ya están listas.
* Generación manual de documentos.

---

## Solución propuesta

EduGrade Flow centraliza el proceso en una aplicación web con captura en tabla, validaciones automáticas y revisión administrativa.

### Panel del maestro

Permite:

* Ver el ciclo escolar y trimestre activo.
* Identificar si la ventana de captura está activa o bloqueada por nivel educativo.
* Capturar calificaciones por alumno.
* Pegar datos desde Excel.
* Calcular automáticamente la calificación final.
* Limpiar una fila o toda la tabla.
* Detectar errores o posibles problemas de escala.
* Confirmar calificaciones con escala sospechosa.
* Guardar y enviar la captura en modo demo.

### Panel de secretaría/admin

Permite:

* Ver resumen operativo de capturas.
* Revisar capturas por grupo, materia y maestro.
* Filtrar por estado, nivel, grupo, maestro o materia.
* Buscar capturas rápidamente.
* Validar capturas individualmente o en bloque.
* Solicitar correcciones.
* Ver detalle de alumnos incluidos en una captura.
* Generar actas y boletas en modo demo.
* Consultar vista previa de documentos simulados.

---

## Funcionalidades implementadas en el MVP

* Landing page del proyecto.
* Selección de rol.
* Panel de maestro.
* Panel de secretaría/admin.
* Control visual de ventana de captura por nivel educativo.
* Captura de calificaciones en tabla.
* Pegado de datos desde Excel.
* Cálculo automático de calificación final.
* Limpieza por fila.
* Limpieza de tabla completa.
* Validación de pendientes.
* Validación de errores.
* Confirmación de escala por parte del maestro.
* Guardado y envío simulado de captura.
* Revisión administrativa masiva.
* Filtros y búsqueda en capturas.
* Selección múltiple de capturas.
* Validación individual y masiva.
* Solicitud de corrección individual y masiva.
* Estado “Corrección solicitada”.
* Detalle de captura seleccionada.
* Lista de alumnos incluidos en la captura.
* Validación de escala por nivel educativo:

  * Secundaria: 1 a 10.
  * Preparatoria: 0 a 100.
* Pantalla de actas y boletas.
* Vista previa simulada de documentos.
* Generación demo de documentos.

---

## Capturas del MVP

Las capturas principales del flujo se encuentran en:

```text
screenshots/demo/
```

| Pantalla                | Archivo                                            |
| ----------------------- | -------------------------------------------------- |
| Landing page            | `screenshots/demo/01-landing.png`                  |
| Selección de rol        | `screenshots/demo/02-seleccion-rol.png`            |
| Panel del maestro       | `screenshots/demo/03-panel-maestro.png`            |
| Captura del maestro     | `screenshots/demo/04-captura-maestro.png`          |
| Panel administrativo    | `screenshots/demo/05-panel-admin.png`              |
| Revisión administrativa | `screenshots/demo/06-revision-admin.png`           |
| Actas y boletas         | `screenshots/demo/07-documentos-actas-boletas.png` |

---

## Rutas principales

```text
/                         Landing page pública
/login                    Inicio de sesión institucional por rol (AUTH-01)
/admin                    Dashboard operativo de Secretaría conectado a SQLite (CFG-01 / UX-03)
/admin/cuentas            Directorio y gestión de cuentas docentes por Secretaría (AUTH-01 / UX-04)
/maestro                  Portal docente autenticado con asignaciones reales (AUTH-01 / UX-05)
/demo                     Selección de rol (simulador público sin sesión)
/demo/maestro             Panel del maestro (demo)
/demo/maestro/captura     Simulador interactivo de captura de calificaciones (demo)
/demo/admin               Panel administrativo (demo)
/demo/admin/revision      Simulador de revisión administrativa (demo)
/demo/admin/documentos    Vista previa simulada de actas y boletas (demo)
```

---

## Tecnologías utilizadas

* Next.js 16 (App Router) + React 19
* TypeScript (modo estricto)
* Tailwind CSS v4 + Design System **Modern Academic** (`lucide-react` + `Geist`)
* SQLite local + Drizzle ORM (`@libsql/client`, migraciones SQL y triggers de integridad)
* Better Auth (`better-auth`, sesiones persistentes en servidor y control de acceso `admin` / `teacher`)
* Vitest (pruebas unitarias, de persistencia y de integración de autenticación/permisos)
* 100 % datos ficticios y marca institucional neutral desacoplada (`EduGrade Flow`)

---

## Estructura del proyecto

```text
edugrade-flow/
│
├── docs/
│   ├── 01-problema.md
│   ├── 02-flujo-actual.md
│   ├── 03-requerimientos.md
│   ├── 04-flujo-propuesto.md
│   ├── 05-modelo-datos.md
│   ├── 06-pantallas.md
│   ├── 07-validaciones.md
│   ├── 08-roadmap.md
│   ├── 09-caso-estudio.md
│   ├── 10-diseno-ui.md
│   ├── 11-design-system.md
│   ├── 12-ai-ui-rules.md
│   ├── 13-reglas-confirmadas-y-mapa-excel.md
│   ├── 14-contrato-funcional-y-excel.md
│   └── 15-roadmap-implementacion-real.md
│
├── screenshots/
│   ├── demo/
│   ├── flujo-actual/
│   └── prototipo/
│
├── src/
│   ├── app/
│   ├── components/
│   ├── data/
│   └── types/
│
├── public/
├── package.json
└── README.md
```

---

## Cómo ejecutar el proyecto

Instalar dependencias:

```bash
npm install
```

Ejecutar en modo desarrollo:

```bash
npm run dev
```

Abrir en el navegador:

```text
http://localhost:3000
```

---

## Estado actual del proyecto

```text
Etapa 1 + AUTH-01 + Rediseño UX/UI Modern Academic implementados y validados.
```

El repositorio combina dos capas claramente diferenciadas:

1. **Módulos reales conectados a SQLite y autenticación (`AUTH-01` + `UX-01` a `UX-06`):**
   * Motor puro de dominio académico y validaciones (`src/domain/academic/`).
   * Esquema relacional SQLite (`14` tablas + migraciones `0000`–`0002`), triggers de integridad y semilla ficticia reproducible (`npm run db:init` y `npm run auth:init-admin`).
   * Inicio de sesión por rol (`/login`), revocación inmediata de sesiones y protección de rutas (`src/proxy.ts` + guardias en servidor).
   * Dashboard operativo de Secretaría (`/admin`) con indicadores trimestrales y selector de alcance (`Todo el trimestre` / `Ventanas activas`), directorio y ciclo de vida de cuentas docentes (`/admin/cuentas`) y portal docente autenticado (`/maestro`) con escenarios con y sin asignaciones.
2. **Demostración pública interactiva (`/demo/**`):**
   * Conserva el recorrido simulado en memoria de captura, revisión y vista previa documental con datos ficticios para inspección sin credenciales.

Contrato funcional, contratos Excel y roadmap técnico en 5 etapas documentados en [`docs/14-contrato-funcional-y-excel.md`](./docs/14-contrato-funcional-y-excel.md) y [`docs/15-roadmap-implementacion-real.md`](./docs/15-roadmap-implementacion-real.md).

---

## Alcance pendiente (no habilitado aún en rutas productivas)

* Captura transaccional docente en base de datos y pegado validado desde Excel (`CAP-01` y `CAP-02`).
* Flujo real de revisión administrativa, solicitud de correcciones y bitácora de excepciones (`REV-01` y `REV-02`).
* Generación y descarga real de archivos `.xlsx` de Actas y Boletas (`XLSX-01` y `XLSX-02`).
* Suite automatizada E2E de navegador (`QA-01`).

---

## Próximos bloques del roadmap

* Implementar selector real de asignaciones docentes y tabla multi-escala conectada a SQLite (`CAP-01`).
* Implementar pegado validado desde Excel (`V11`, `V12`) y guardado/envío transaccional (`CAP-02`).
* Conectar revisión administrativa, correcciones y bitácora `AuditException` (`REV-01`, `REV-02`).
* Incorporar validadores pre-documento y exportación `.xlsx` real de Actas y Boletas (`XLSX-01`, `XLSX-02`).

---

## Protección de datos

Este proyecto no debe incluir información real o sensible.

No se debe subir al repositorio:

* Archivos Excel reales.
* Formularios reales.
* Links reales de captura.
* Nombres reales de alumnos.
* CURP reales.
* Calificaciones reales.
* Capturas con datos personales.
* Formatos internos sin anonimizar.

Los datos usados en la demo son ficticios.

---

## Objetivo de portafolio

Este proyecto busca demostrar habilidades de:

* Levantamiento de requerimientos.
* Análisis de procesos.
* Modelado de datos.
* Diseño de flujos.
* Diseño de interfaces.
* Desarrollo web con React y Next.js.
* Validación de reglas de negocio.
* Manejo de estados de captura.
* Simulación de procesos administrativos.
* Protección de datos sensibles.

