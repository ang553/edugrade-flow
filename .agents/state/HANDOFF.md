# EduGrade Flow — Handoff de continuidad (Fase 1 → Revisión Usuario + ChatGPT)

- **Fecha:** 2026-11-24
- **Rama y commit base:** `docs/plan-real-01` @ `e1b8f79` (`Merge pull request #1 from ang553/chore/orquestador-antigravity-v1`)
- **Unidad completada:** `PLAN-01` (Fase 1: Contrato funcional, contratos Excel y roadmap técnico)
- **Estado de gate:** `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL` (sin commits ni cambios en `src/`).

## Cambios realizados en `PLAN-01`

1. **Nuevo `docs/14-contrato-funcional-y-excel.md`:** alcance estricto en 5 pasos; diagnóstico `src/` vs. contrato (5 divergencias estructurales/de fixtures identificadas); 16 entidades canónicas e invariantes (`TeacherAssignment` XOR, `EnglishLevelEnrollment` único por ciclo y mismo nivel educativo, `GradeEntry` único por `ciclo+trimestre+alumno+materia`, `officialGroupId` inmutable desde `Student`); reglas `V01`–`V32`; máquina de estados en 3 niveles; precondiciones bloqueantes y contratos autónomos `.xlsx` (`ActaPayload` y `BoletaPayload`, sin vínculos externos `[1]BD`/`[2]BD`); separación entre reglas cerradas y 8 decisiones de negocio/formato pendientes.
2. **Nuevo `docs/15-roadmap-implementacion-real.md`:** estrategia **Vertical Slice E2E** con datos 100 % ficticios; 5 etapas técnicas (1. Datos y persistencia, 2. Autenticación y captura real, 3. Revisión administrativa conectada, 4. Generación real de Excel, 5. Pruebas, seguridad y entrega) con paquetes `DOM-01` a `PORT-01`, dependencias, criterios verificables, pruebas positivas/negativas, riesgos y evidencia de portafolio; matriz de 5 decisiones técnicas (`DT-01` a `DT-05`) pendientes de aprobación.
3. **Actualizaciones mínimas de enlace/estado:** `docs/13-reglas-confirmadas-y-mapa-excel.md` (`+1/-1`), `docs/08-roadmap.md` (`+5/-11`, preservando fases históricas 1–17) y `README.md` (`+6/-1`), además de `.agents/state/{STATUS,BACKLOG,DECISIONS,HANDOFF}.md`.

## Evidencia de QA independiente (Orquestador)

| Verificación | Comando / inspección | Resultado observado | Estado |
|---|---|---|---|
| Aislamiento de alcance | `git status --short --branch`; `git diff --name-status HEAD` | `0` cambios en `src/**`, `package*.json`, `.gitignore`, `AGENTS.md` y `docs/01`–`07`, `09`–`12` | PASS |
| Privacidad y cero PII | Inspección completa de `docs/14`, `docs/15` y diffs; cero acceso a `excel_ejemplo/**` | Exclusivamente datos y ejemplos sintéticos; cero referencias privadas | PASS |
| Coherencia contractual | Contraste cruzado con `docs/03`, `05`, `07`, `12`, `13` y `src/` | Reglas confirmadas preservadas; discrepancias aisladas como decisiones pendientes | PASS |
| ESLint | `npm run lint` | `exit 0` (0 errores, 0 warnings) | PASS |
| TypeScript | `npx tsc --noEmit` | `exit 0` (0 errores) | PASS |
| Revisión humana | Aprobación de contrato, stack y reglas abiertas con Usuario + ChatGPT | Pendiente antes de iniciar Fase 2 | PENDIENTE_VALIDACION_MANUAL |

## Decisiones pendientes para desbloquear Fase 2

- **Técnicas (`docs/15` §4):** `DT-01` (BD + ORM, p. ej. SQLite vs. PostgreSQL + Prisma/Drizzle), `DT-02` (sesión `HttpOnly` propia vs. Auth.js), `DT-03` (librería `.xlsx` en Node.js como `exceljs`), `DT-04` (Vitest + Playwright), `DT-05` (momento de remediación de `npm audit`).
- **De negocio/Excel (`docs/14` §6.2):** `#1` topes por criterio y decimales en secundaria (`1–10`); `#2` redondeo y fórmula de `Calificación ordinaria`; `#3` umbral `scale_warning` vs. mínimo aprobatorio por nivel; `#4` docente firmante en Acta consolidada de Inglés; `#5` boletas parciales por trimestre; `#6` `Reporte de conducta` y obligatoriedad de `CURP`; `#7` persistencia de `draft` y edición directa en excepciones; `#8` diseño e impresión final de plantillas `.xlsx`.

## Primera acción concreta de continuación

Con Usuario + ChatGPT: revisar y aprobar `docs/14` y `docs/15`, realizar el commit humano en `docs/plan-real-01`, resolver al menos `DT-01`, `DT-04` y las confirmaciones `#1` y `#3` (o autorizar su parametrización explícita) y abrir Fase 2 en una rama de implementación para ejecutar el primer bloque recomendado: **`DOM-01` + `DB-01`**.

**No compartir en otros chats secretos, claves, PII ni archivos `.xlsx` reales.**
