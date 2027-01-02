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

## Autorización y acuerdos de REV-01 — 2027-01-01

- **REV-01-A — APROBADA su implementación por el usuario:** bandeja y detalle administrativos conectados, exclusivamente de consulta; conservar guardias, filtros, Modern Academic, IDs separados, historial de docentes desactivados y detalle íntegro de Inglés con grupo oficial por alumno. No habilitar validación ni correcciones, ni modificar ventanas, REV-02, Excel o la base local. Sin commit, push ni merge en este bloque.
- **REV-LOTE-01 — APROBADA para una etapa posterior, sin autorizar implementarla ahora:** en lotes mixtos explicar las excluidas y validar solo las elegibles; un fallo técnico revierte ese subconjunto.
- **REV-MATRICULA-01 — APROBADA para una etapa posterior, sin autorizar mutaciones ahora:** si cambia la matrícula después del envío, bloquear la validación y explicar la discrepancia sin borrar ni reasignar alumnos.
- **REV-CONTEXTO-01 — APROBADA para la revisión ordinaria:** una entrega enviada con trimestre activo puede revisarse aunque la ventana docente esté cerrada; ello no autoriza excepciones sobre periodos cerrados.
- **REV-VENTANAS-01 — DIFERIDA por decisión explícita del usuario:** el tratamiento de reaperturas y fechas vencidas se resolverá antes del bloque D. Los acuerdos anteriores no autorizan implementar B, C o D.

## Autorización de REV-01-B — 2027-01-01

- **REV-01-A — ACEPTACIÓN VISUAL REPORTADA por el usuario:** bandeja y detalle claros al consultar una entrega enviada de Español 1A y una entrega existente de Inglés con alumnos de tres grupos oficiales. Esta aceptación corresponde a A, no a las nuevas acciones de B.
- **REV-01-B — APROBADA su implementación por instrucción explícita:** validación individual administrativa de entregas reales enviadas, con confirmación, permisos en servidor, comprobación académica y de matrícula dentro de una transacción, versión para conflictos, responsable y fecha inmutables ante repetición. Conservar cifras y datos originales del envío. Trimestre activo requerido; ventana docente cerrada permitida. Validar no significa aprobar académicamente la calificación.
- **Límites vigentes:** pruebas de escritura únicamente en bases temporales ficticias; conservar base local y cambios sin commit de A. Sin validación por lote, devolución/corrección, edición de ventanas, REV-02, Excel, migraciones locales ni operaciones Git de escritura. La aceptación manual de B sigue siendo humana y posterior al gate técnico.

## Autorización de REV-01-C — 2027-01-01

- **REV-01-B — ACEPTACIÓN MANUAL REPORTADA por el usuario:** validó la entrega ficticia de Matemáticas 1A, recargó y confirmó persistencia de estado validado y conservación de las calificaciones 85, 92 y 75. El baseline de C comprueba esa validación mediante lectura sin escrituras.
- **REV-01-C — APROBADA su implementación por instrucción explícita:** selección expresa de varias entregas en bandeja, revisión previa y confirmación; reutilización de reglas/permisos de B; clasificación de validadas, ya validadas, excluidas y conflictos. En selección mixta, explicar cada excluida y validar únicamente las elegibles confirmadas; fallo técnico revierte el subconjunto elegible completo. Comprobar de nuevo estado, permisos y elegibilidad en servidor y preservar Inglés por nivel indivisible, cifras y envío originales.
- **Límites vigentes de C:** conservar trabajo sin commit de A/B y la base local, incluida la validación manual. Pruebas de escritura solo en bases temporales ficticias; sin seed/reset/limpieza/migración local, sin ventanas, REV-02, Excel ni operaciones Git de escritura. La aceptación manual de C queda pendiente del usuario tras QA técnico.

## Autorización de ajuste visual de C y REV-01-D — 2027-01-01

- **REV-01-C — PRUEBA MANUAL REPORTADA:** el usuario confirmó dos entregas ficticias validadas y una ya validada, con resultado persistente después de recargar. El baseline de D conserva 7 entregas y 25 calificaciones (5 validadas, 2 enviadas).
- **Resultado de lote — AJUSTE DE PRESENTACIÓN APROBADO:** verde si todas las seleccionadas se validaron o ya estaban validadas y no hay problemas; amarillo para exclusiones/conflictos; rojo para fallo técnico que impida guardar. Resumen breve primero y detalle/motivos accesibles. No modificar reglas ni resultados persistidos del lote para cambiar su aspecto.
- **REV-01-D — IMPLEMENTACIÓN APROBADA:** gestión de ventanas existentes para Secundaria y Preparatoria en trimestre activo, conforme al alcance ordinario del plan: consultar estado configurado, fechas y disponibilidad efectiva; permisos/fechas/versiones en servidor, aislamiento por nivel y coherencia entre dashboard y portal docente. Conservar identidad de ventana y estado del trimestre. No se autoriza esquema nuevo ni reapertura excepcional.
- **Límite de auditoría — EXIGIDO POR EL USUARIO:** las reaperturas excepcionales requieren motivo e historial. La política de extensión de una ventana ya vencida sigue pendiente; no resolverla quitando o extendiendo fechas para evitar auditoría. Implementar bloqueo conservador de ese caso y documentar la decisión pendiente.
- **Conservación:** mantener A/B/C y documentación sin commit y la base local con las validaciones manuales. Pruebas de escritura únicamente temporales ficticias; sin seed/reset/limpieza/migración local, REV-02, Excel ni operaciones Git de escritura.

## Cierre UX de REV-01 — 2027-01-01

- **APROBADO por instrucción explícita:** hacer visible y enfocar el formulario al editar una ventana; lectura de fechas en español sin milisegundos innecesarios, manteniendo UTC y los valores guardados. Las fechas agosto–diciembre/enero–mayo son ejemplos, no reglas fijas ni origen del semestre cursado por un grupo.
- **Límites exigidos:** revisar el estado del resultado por lote sin validar nuevas entregas locales para una captura; conservar todo REV-01 y la base. Preparar/revisar el paquete de un futuro commit excluyendo datos privados, sin commit/push/merge. No se autoriza el modelo de semestres, REV-02 ni Excel. La propuesta académica anterior permanece como análisis, no como arquitectura institucional aprobada.

## Aceptación y publicación de REV-01 — 2027-01-01

- **ACEPTACIÓN VISUAL REPORTADA:** el usuario informa que Ángel completó la revisión pendiente del editor de ventanas (desplazamiento al formulario, calendario al seleccionarlo, cambios claros) y de la vista ficticia de resultados por lote (colores y mensajes entendibles). Se registra la aceptación de esos puntos, sin extenderla a pruebas no reportadas.
- **GIT — AUTORIZACIÓN EXPLÍCITA:** registrar aceptación, revisar diff completo y archivos nuevos, crear commit y subirlo a `feature/rev-01-revision-administrativa`. Excluir bases, backups, credenciales, privados y el HTML ficticio externo. Esta instrucción posterior sustituye la prohibición de commit/push de los bloques anteriores para este cierre solamente; no autoriza merge a main.
- **LÍMITES CONSERVADOS:** usar evidencia técnica existente y comprobar de nuevo solo lo justificado; conservar base y datos. Sin reset, limpieza, migraciones, implementación semestral, REV-02 ni Excel.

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
