# EduGrade Flow — Registro de decisiones

Registra **solo decisiones aprobadas**, con fecha, motivo y alcance. No convertir propuestas ni suposiciones en decisiones.

| ID | Decisión | Aprobación / evidencia | Estado |
|---|---|---|---|
| GOV-01 | Gobernanza Antigravity V1 de dos roles (`edugrade-orchestrator` + `edugrade-implementer`), QA adversarial independiente y control Git humano, inspirada en TrackFlow V2.1 sin copiar contratos privados | Integrada en `main` mediante commit `02223f8` y PR #1 (`e1b8f79`); validada en Fase 0 | APROBADA |
| GOV-02 | Metodología de implementación y validación UX/UI: Antigravity ejecuta implementación técnica, revisión independiente de código, verificación de requisitos funcionales, `ESLint`/`TypeScript`/tests/`build` (sin reejecuciones redundantes) y documentación; la validación visual e interactiva en navegador es realizada manualmente por el usuario con apoyo de un consultor UX/UI externo (sin subagentes de navegador por defecto, sin instancias auxiliares para capturas ni logins automatizados visuales; entrega de URL local + checklist breve y detención por bloque) | Instrucción explícita aprobada por el usuario tras cierre técnico de `UX-03` (`2026-11-29`) | APROBADA |
| SCOPE-01 | Alcance estricto en 5 pasos (configuración académica, captura docente, cálculo/validación/guardado, revisión/corrección/validación administrativa y exportación `.xlsx` de Acta y Boleta), sin módulos escolares ajenos y con 100 % datos ficticios en repo público | Consolidado en `docs/13-reglas-confirmadas-y-mapa-excel.md` (`33840a4`) y `docs/14-contrato-funcional-y-excel.md` (`510d850`) | APROBADA |
| DT-01 | Persistencia local en **SQLite** con **Drizzle ORM** (`drizzle-orm` + `@libsql/client` + `drizzle-kit`), migraciones SQL reproducibles y protección en `.gitignore` | Autorizada explícitamente para Fase 2 / Bloque 1 (`2026-11-24`) en rama `feat/fase2-datos-persistencia` | APROBADA |
| DT-02 | Autenticación real y gestión de sesiones por rol (`admin` / `teacher`) con **Better Auth** (`better-auth@^1.7.28`), adaptador Drizzle para SQLite (`usePlural: true` reutilizando `users`), credenciales `emailAndPassword` (`disableSignUp: true`), sesiones persistentes en SQLite sin `cookieCache` para revocación inmediata, plugin `admin` acotado y sincronización transaccional `1:1` entre `users` y `teachers` sin borrado en cascada de historial académico | Autorizada explícitamente por Usuario + ChatGPT para `AUTH-01` (`2026-11-25`) en rama `feat/fase2-datos-persistencia`; compatibilidad verificada con Next.js `16.2.9`, Node `24.14.0`, Drizzle `0.45.4` y `0` vulnerabilidades introducidas en `npm audit` | APROBADA |
| DT-04-UNIT | Runner de pruebas unitarias y de persistencia: **Vitest** (`^4.1.12`, compatible con Node 24 y `@types/node@^20`) | Autorizada explícitamente para Fase 2 / Bloque 1 (`2026-11-24`); la herramienta E2E (p. ej. Playwright) permanece pendiente | APROBADA (ALCANCE UNIT/DB) |
| DT-UX-01 | Rediseño incremental **Modern Academic** sobre rama `feature/ux-ui-redesign` (`0efddb2`): tokens centralizados en Tailwind v4 (`#03483F`, `#006B60`, `#DDB84D`, `#FAF7F1`, `#FFFFFF`, `#182B32`), iconografía **`lucide-react`**, navegación lateral activa **Opción A** (pastilla `#DDB84D` con texto/icono `#182B32`, contraste `7.72:1` WCAG AAA), marca institucional neutral desacoplada (`EduGrade Flow`) y exclusión de `/UX_REFERENCE/` en `.gitignore` | Autorizada explícitamente por el usuario tras revisión de `UX-00` (`2026-11-29`) | APROBADA |
| DT-UX-02 | Ampliación de solo lectura de `AdminDashboardReadyData` en `src/db/admin-dashboard.ts` añadiendo `allTermRows` (`AdminDashboardTermRow[]` con `windowStatus` y `windowStatusLabel`) sin alterar `captureRows`, esquema SQLite, migraciones ni reglas académicas, para habilitar el selector de alcance `"Todo el trimestre"` (vista predeterminada) / `"Ventanas activas"` en `/admin` | Autorizada explícitamente por el usuario durante el cierre de `UX-03` (`2026-11-29`); cubierta por `3` nuevos tests en `admin-dashboard.test.ts` (`46/46` total) | APROBADA |
| RULE-CAP-01 | Distribución máxima de puntos por criterio decidida libremente por cada maestro entre `Participación`, `Proyecto`, `Trabajos` y `Examen` (`>= 0`, sin topes fijos institucionales por criterio), asociada a `(assignmentId, termId)` en `capture_submissions`, exigiendo suma exacta `10` en `secundaria` y `100` en `preparatoria`, validando `0 <= puntaje <= máximo del criterio`, sin sumar `inasistencias` y sin inventar redondeos ni mínimos aprobatorios | Confirmada y autorizada explícitamente por Usuario + ChatGPT en el bloque `CAP-01 + CAP-02` (`2026-11-30`) sobre rama `feature/cap-01-02-captura-real` | APROBADA |
| RULE-CAP-02 | Persistencia de borradores parciales docentes (`status = "draft"`) en SQLite (`capture_submissions` + `grade_entries`) recuperables tras cerrar sesión, diferenciada del envío definitivo transaccional (`status = "submitted"`) que exige confirmación explícita del maestro, 100 % de alumnos completos/validados, vigencia activa de ventana también por fechas (`opensAt`/`closesAt`, `V29`) y bloqueo inmediato de edición posterior (`V21`) | Confirmada y autorizada explícitamente por Usuario + ChatGPT en el bloque `CAP-01 + CAP-02` (`2026-11-30`) sobre rama `feature/cap-01-02-captura-real` | APROBADA |

## Ajuste de captura autorizado el 2027-01-01

- **CAP-UX-02 — APROBADA por instrucción explícita del usuario:** retirar el botón y panel «Pegar desde Excel», conservar el pegado directo sobre celdas y «Validar errores», y explicar junto al botón existente cómo completar con cero los criterios cuyo máximo sea cero. No cambia reglas académicas, esquema, permisos ni persistencia. El usuario autoriza revisar, crear el commit y publicar la rama actual en GitHub si pasan los controles, conservando cambios y datos locales y excluyendo información privada. Esta autorización no incluye merge ni implementación de `REV-01`/`REV-02`.

## Decisiones técnicas pendientes (requieren aprobación de Usuario + ChatGPT antes de sus bloques)

Detalle de opciones en `docs/15-roadmap-implementacion-real.md` (§4):

- **`DT-03`:** Librería de generación de archivos `.xlsx` en servidor sin vínculos externos — bloqueante antes de `XLSX-01` (Etapa 4).
- **`DT-04-E2E`:** Selección de herramienta de pruebas E2E en navegador (p. ej. Playwright) — bloqueante antes de `QA-01` (Etapa 5).
- **`DT-05`:** Estrategia y momento de remediación de vulnerabilidades heredadas en `npm audit`.

## Confirmaciones de negocio y formato pendientes

Detalle completo en `docs/14-contrato-funcional-y-excel.md` (§6.2). En `DOM-01`/`DB-01` se aislaron como parámetros configurables sin inventar reglas definitivas:

1. *(Resuelta en `RULE-CAP-01`, `2026-11-30`):* Distribución máxima por criterio configurable por el maestro (`>= 0`) asociada a `(assignmentId, termId)` con suma `10` (`secundaria`) y `100` (`preparatoria`), decimales permitidos y sin redondeos inventados.
2. Reglas exactas de redondeo, decimales y fórmula de `Calificación ordinaria` en Acta y Boleta (parametrizado vía `roundingStrategy` opcional).
3. Separación entre umbral de advertencia `scale_warning` en Preparatoria (`suspiciousLowThreshold` configurable en `GradeScale`) y umbral mínimo aprobatorio por nivel.
4. Docente titular/firmante en el encabezado del Acta de Inglés cuando los alumnos del grupo oficial cursan distintos niveles con diferentes maestros.
5. Emisión de Boletas parciales en trimestres intermedios (`I` y `II` Trimestre) con trimestres futuros vacíos vs. solo al cierre anual.
6. Origen/captura de `Reporte de conducta` y obligatoriedad de `CURP` en Boleta (sin crear módulo disciplinario aparte).
7. *(Persistencia de `borrador` docente resuelta en `RULE-CAP-02`, `2026-11-30`).* Permanece pendiente para `REV-02` el alcance de edición directa administrativa en excepciones (`corrected`) además de `correction_requested`.
8. Confirmación de diseño definitivo de plantillas `.xlsx`, escalamiento dinámico de filas e impresión.

Agregar un ADR únicamente tras una aprobación explícita.
