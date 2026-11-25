# EduGrade Flow — Handoff de continuidad (Fase 2 / Bloque 1 → Revisión Usuario + ChatGPT)

- **Fecha:** 2026-11-24
- **Rama y commit base:** `feat/fase2-datos-persistencia` @ `510d850` (`docs: define functional contract and implementation roadmap`)
- **Unidades completadas:** `DOM-01` (Motor académico puro) + `DB-01` (Persistencia SQLite con Drizzle ORM)
- **Estado de gate:** `VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL` (sin commits ni cambios en UI existente).

## Cambios realizados

1. **`DOM-01` (`src/domain/academic/**`, `vitest.config.mts`):**
   - Funciones puras en TypeScript para cálculo `V08`/`V09` (`participation + project + assignments + exam`, sin sumar `absences` y limpiando precisión IEEE-754), validación de criterios y metadatos (`V04`–`V10`), escalas `secundaria` (`1–10`) y `preparatoria` (`0–100`) con parámetros configurables (`decimalsAllowed`, `suspiciousLowThreshold`, `maxCriterionScores`, `roundingStrategy`), severidades y confirmación `scaleConfirmed` (`V30`, `V31`), banners `V32`, validación de lote `validateSubmissionEntries`, reglas de ventanas (`V01`–`V03`, `V21`, `V28`, `V29`) y unicidad/integridad (`V13`–`V15` y regla XOR de `TeacherAssignment`).
2. **`DB-01` (`src/db/**`, `drizzle/**`, `drizzle.config.ts`, `.gitignore`, `package.json`):**
   - Esquema SQLite en Drizzle con **14 tablas** (`users`, `school_cycles`, `terms`, `capture_windows`, `grade_scales`, `official_groups`, `students`, `teachers`, `subjects`, `english_levels`, `english_level_enrollments`, `teacher_assignments`, `capture_submissions`, `grade_entries`), claves foráneas `ON DELETE restrict` (`PRAGMA foreign_keys = ON`), `UNIQUE(cycle_id, term_id, student_id, subject_id)` e índices parciales únicos activos.
   - Migraciones reproducibles `0000_initial_schema.sql` y `0001_academic_integrity_triggers.sql` (`6` triggers `BEFORE INSERT/UPDATE` que bloquean en motor SQLite mezclas `secundaria`/`preparatoria` en Inglés, violaciones XOR/nivel en asignaciones y alteraciones de `official_group_id` respecto al alumno).
   - Operaciones `enrollStudentInEnglishLevel`, `createValidatedTeacherAssignment`, `saveValidatedGradeEntry` (deriva `officialGroupId` desde `Student` en servidor) y `seedDatabase` 100 % ficticio e idempotente corrigiendo las divergencias heredadas de `src/data/`.
   - Entidades diferidas explícitamente para sus bloques: `AuditException` (`REV-02`) y `GeneratedDocument` (`XLSX-01`/`02`).

## Evidencia de QA independiente (Orquestador)

| Verificación | Comando / inspección | Resultado observado | Estado |
|---|---|---|---|
| ESLint | `npm run lint` | `exit 0` (0 errores, 0 warnings) | PASS |
| TypeScript | `npx tsc --noEmit` | `exit 0` (0 errores) | PASS |
| Vitest (`DOM-01` + `DB-01`) | `npm test` | `exit 0` — `2` archivos, `27/27` tests PASS (`21` dominio + `6` SQLite en disco), `0` SKIP/XFAIL | PASS |
| Build producción Next.js 16 | `npm run build` | `exit 0` — Turbopack compilado y `10/10` rutas generadas | PASS |
| Higiene Git y `.gitignore` | `git status --short --branch`; `git check-ignore` | `0` cambios en `src/app/**`, `src/components/**`, `src/data/**`; `.db`/`.sqlite*`/`data/local/` ignorados; `0` PII | PASS |
| Revisión humana | Validación funcional y commit por Usuario + ChatGPT | Pendiente para cerrar Bloque 1 | PENDIENTE_VALIDACION_MANUAL |

## Problemas heredados distinguidos del bloque

- `npm audit --omit=dev`: `0` vulnerabilidades en `drizzle-orm` y `@libsql/client`; persisten las `4` vulnerabilidades heredadas de `sharp` (Next.js). Con `devDependencies` aparecen `18` (`17` heredadas + `1` moderada de CLI en `drizzle-kit`/`@esbuild-kit`), reservadas para `DT-05` (`SEC-01`).
- Las rutas `/demo/**` aún consumen `src/data/*.ts` estático (no modificado por restricción expresa del bloque).

## Decisiones pendientes y primera acción concreta de continuación

- **Pendientes para siguientes bloques:** `DT-02` (estrategia de sesión/autenticación `admin`/`teacher` antes de `AUTH-01`), confirmación `#7` (alcance de guardado parcial `draft`) y confirmaciones `#1`–`#3` si se desean ajustar los presets configurables de `GradeScale`.
- **Primera acción concreta de continuación:** revisar este handoff con Usuario + ChatGPT, realizar el commit humano en `feat/fase2-datos-persistencia` y autorizar **Fase 2 / Bloque 2**: **`CFG-01`** (lectura y control persistente de `CaptureWindow` y catálogos base en Secretaría para cerrar Etapa 1) — o, tras aprobar `DT-02`, abrir el corte vertical de Etapa 2 (`AUTH-01` + `CAP-01`).

**No compartir en otros chats secretos, claves, PII ni archivos `.xlsx` reales.**
