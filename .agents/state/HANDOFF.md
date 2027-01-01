# EduGrade Flow — Handoff de captura y ajuste `CAP-UX-02`

## Continuidad actualizada — 2027-01-01

- **Rama:** `feature/cap-01-02-captura-real`; baseline revisado `53e031e`. El usuario autoriza revisar, crear commit y publicar esta rama; no autoriza merge ni `REV-01`.
- **Resultado del bloque:** se conserva la implementación previa de captura persistente y pegado directo. Se retiran botón/panel «Pegar desde Excel» y su estado exclusivo. Se mantiene «Validar errores» y se explica el botón existente para completar ceros en criterios de máximo cero, sin alterar su comportamiento.
- **Delegación y revisión:** un único implementador editó el componente y dos pruebas autorizadas; el orquestador inspeccionó el resultado, el trabajo previo, los archivos nuevos y reprodujo las comprobaciones completas. No se añadieron agentes QA ni validaciones visuales automatizadas.
- **QA del orquestador (todos `exit 0`):** `npm run lint`; `.\node_modules\.bin\tsc.cmd --noEmit --incremental false`; `npm test` con `TEMP`/`TMP` de esta sesión (**63/63 PASS en 7 suites, sin SKIP/XFAIL**); `npm run build -- --webpack`. Webpack evita el problema conocido de junctions de Turbopack; no se modificó `package.json` para cambiar el bundler predeterminado.
- **Datos conservados:** 5 docentes, 7 entregas y 25 calificaciones al revisar. No se ejecutaron migraciones, seed, reset, limpieza ni escrituras académicas sobre la base local; las bases usadas por tests son temporales. Las renovaciones del servidor de autenticación pueden cambiar el archivo SQLite sin modificar calificaciones.
- **Privacidad:** únicamente archivos fuente, pruebas ficticias, migración preexistente y documentación en el paquete de commit. Bases, backups, credenciales y archivos privados permanecen ignorados. Identidad de commit GitHub con correo `noreply`.
- **Aceptación manual previa reportada:** pegado por columnas, distribuciones 25/25/25/25, 0/50/0/50 y 20/30/30/20, máximos cero, borrador incompleto recuperado tras cerrar sesión, valor sobre el máximo rechazado y «Validar errores» con captura completa.
- **Estado:** `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL` de la presentación nueva. Commit/push autorizados; consultar el cierre de sesión y `git log -1` para el hash publicado.

### Pendientes importantes y primera acción

1. Abrir `http://localhost:3000/maestro` (servidor local existente con Webpack). Confirmar que no hay panel/botón «Pegar desde Excel», que `Ctrl + V` funciona sobre celdas y que la ayuda y botón de ceros conservan valores escritos.
2. Sigue pendiente E2E de navegador para pegado/botón de ceros, reintento de `POST` tras envío, concurrencia entre pestañas e integración de corrección/reenvío. Los tests de integración dependen parcialmente de ventanas semilla que vencen el 2027-03-31.
3. Secretaría consulta datos persistidos en dashboard, pero revisión/documentos siguen enlazados a `/demo`; no existe validación administrativa conectada de entregas ni exportación `.xlsx` real. No avanzar a `REV-01` sin autorización específica.

## Registro histórico — handoff del 2026-11-30

- **Fecha:** 2026-11-30
- **Rama y commit base:** `feature/cap-01-02-captura-real` @ `53e031e` (`main` actualizado con PR #2 Modern Academic)
- **Unidades completadas técnicamente:** `CAP-01` (Selección real de asignaciones, distribución de puntos por criterio y captura multi-escala) + `CAP-02` (Pegado validado desde Excel `V11`/`V12`, borradores persistentes y envío transaccional con confirmación y bloqueo).
- **Decisiones registradas:** `RULE-CAP-01` y `RULE-CAP-02` añadidas a `.agents/state/DECISIONS.md` y sincronizadas en `docs/14-contrato-funcional-y-excel.md` y `docs/07-validaciones.md`.
- **Estado de gate:** `IMPLEMENTADO` / `VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL` (sin `git add`, `commit`, `push` ni `merge`).

## Resumen técnico de `CAP-01` + `CAP-02`

1. **Distribución configurable por criterio (`RULE-CAP-01`):**
   - `src/domain/academic/distribution.ts` valida que los 4 máximos (`participation`, `project`, `assignments`, `exam`) sean `>= 0` (permitiendo `0`) y sumen exactamente `10` (`secundaria`) o `100` (`preparatoria`), sin topes institucionales fijos ni redondeos inventados.
   - `drizzle/0003_capture_distribution_and_drafts.sql` añade `participation_max`, `project_max`, `assignments_max`, `exam_max` y `updated_at` en `capture_submissions` (`UNIQUE(term_id, assignment_id)`), ejecuta backfill compatible y crea 4 triggers SQLite (`DISTRIBUTION_SUM_MISMATCH`, `CRITERION_MAX_EXCEEDED`).
2. **Pegado Excel, borradores y envíos transaccionales (`RULE-CAP-02`):**
   - `src/domain/academic/excel-paste.ts` soporta 5 columnas, 4 criterios o 1 columna; bloquea sin truncar exceso de filas (`V12`) o columnas (`V11`) y conserva literalmente valores inválidos (`"N/A"`, `"-5"`, `"120"`) para corrección explícita.
   - `src/db/teacher-capture.ts` y `/api/maestro/captura/[assignmentId]` (`GET`, `PUT`, `POST`) blindan sesión, rol `teacher`, CSRF, propiedad de asignación (`403 FORBIDDEN_ASSIGNMENT_OWNER`), vigencia de ventana por estado y fechas (`V28`, `V29`), derivación de `officialGroupId` en servidor (`RB04`), prevención de duplicados (`V13`/`V14`), guardado parcial en `draft` recuperable tras cerrar sesión, confirmación explícita (`confirmedByTeacher`) y bloqueo posterior al envío (`V21`).
3. **Interfaz Modern Academic (`/maestro` y `/maestro/captura/[assignmentId]`):**
   - Reutiliza `AppShell`, `PageHeader`, `Card`, `Alert`, `Badge`, `StatusBadge`, `Button`, `Select`, `ConfirmationDialog` y `.edu-table`, con avisos `V32`, nota de Inglés por niveles y placeholders dinámicos por nivel educativo.
   - Escenario local preparado con `npm run db:prepare-capture` conservando los `5` docentes, `4` entregas y `16` calificaciones previas en `data/local/edugrade.db`.

## Evidencia final de QA independiente del Orquestador

| Verificación | Comando / inspección | Resultado observado | Estado |
|---|---|---|---|
| Archivos protegidos / Demo | `git diff 53e031e -- src/app/demo src/proxy.ts src/lib/auth/{server,dal,account-service}.ts` | `0` diferencias | PASS |
| Tokens visuales UI | Escaneo hex en `src/components/maestro/*.tsx` y `src/app/maestro/**/*.tsx` | `0` hex arbitrarios | PASS |
| ESLint | `npm run lint` | `exit 0` (`0` errores, `0` warnings) | PASS |
| TypeScript | `npx tsc --noEmit` | `exit 0` (tipado estricto limpio) | PASS |
| Vitest | `npm test` | `exit 0` — `6` suites, **`56/56` tests PASS** (`0` SKIP/XFAIL) | PASS |
| Build producción | `npm run build` | `exit 0` — `/demo/**` estáticas (`○`); `/maestro/captura/[assignmentId]` y `/api/maestro/captura/[assignmentId]` dinámicas (`ƒ`) | PASS |

## Riesgos y decisiones abiertas para siguientes bloques

- Si el servidor `npm run dev` estaba corriendo antes del `build`/migración, conviene reiniciarlo (`Ctrl+C` → `npm run dev`) antes de la prueba manual en navegador.
- Siguen pendientes para `REV-02` / `XLSX-01`–`XLSX-02` las confirmaciones `#2`–`#6`, `#7` (alcance de edición directa `corrected`) y `#8` en `.agents/state/DECISIONS.md`.

## Primera acción concreta de continuación

1. **Validación manual humana (`GOV-02`):** Probar en `http://localhost:3000/maestro` la selección de asignaciones, distribución de criterios, pegado desde Excel, guardado/recuperación de borrador tras cerrar sesión y envío definitivo bloqueado.
2. **Tras aprobación humana:** Ejecutar commit en `feature/cap-01-02-captura-real` y solicitar autorización explícita para iniciar `REV-01` (no continuar automáticamente).
