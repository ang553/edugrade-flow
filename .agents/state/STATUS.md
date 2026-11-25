# EduGrade Flow — Estado verificado de trabajo

> Registro actualizado el `2026-11-24` tras completar y verificar independientemente **Fase 2 / Bloque 1** (`DOM-01` + `DB-01`).

- **Fase actual:** Fase 2 / Bloque 1 completado técnicamente (`DOM-01` y `DB-01`: `VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL`). En espera de revisión humana, commit en `feat/fase2-datos-persistencia` y autorización del siguiente bloque (`CFG-01` o Etapa 2).
- **Baseline Git verificado:** Rama `feat/fase2-datos-persistencia` @ `510d850` (`docs: define functional contract and implementation roadmap`).
- **Árbol de trabajo actual (sin commits nuevos; control Git humano):**
  - Modificados: `.gitignore`, `package.json`, `package-lock.json` y `.agents/state/{STATUS,BACKLOG,DECISIONS,HANDOFF}.md`.
  - Nuevos (`DOM-01`): `vitest.config.mts`, `src/domain/academic/{types,scales,calculations,validations,capture-windows,uniqueness,index}.ts`, `src/domain/academic/__tests__/academic-engine.test.ts`.
  - Nuevos (`DB-01`): `drizzle.config.ts`, `drizzle/0000_initial_schema.sql`, `drizzle/0001_academic_integrity_triggers.sql`, `drizzle/meta/{0000_snapshot.json,0001_snapshot.json,_journal.json}`, `src/db/{schema,relations,client,migrate,operations,seed,index}.ts`, `src/db/__tests__/persistence.test.ts`.
  - Restricciones verificadas: `0` cambios en frontend existente (`src/app/**`, `src/components/**`, `src/data/**`, `src/types/academic.ts`), `AGENTS.md`, `CLAUDE.md` y `docs/**`; `0` archivos `.db` versionados; `0` lecturas o usos de `excel_ejemplo/**` o `data/private/**`.
- **Capacidades VALIDADAS:**
  - **Fase 0 y Fase 1 integradas en Git (`e1b8f79`, `510d850`):** gobernanza Antigravity V1, saneamiento TypeScript, contrato funcional/Excel (`docs/14`) y roadmap técnico (`docs/15`).
  - **`DOM-01` (`VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO`):** motor puro de dominio con cálculo exacto `V08`/`V09` (limpieza IEEE-754 sin sumar `absences`), validación de escalas `secundaria` (`1–10`) y `preparatoria` (`0–100`) con parámetros configurables (`decimalsAllowed`, `suspiciousLowThreshold`, `maxCriterionScores`, `roundingStrategy`), severidades `error`/`warning`/`info`, banners `V32`, evaluación de ventanas `V01`–`V03`/`V21`/`V28`/`V29`, detección de duplicados `V13`/`V14` e invariantes de Inglés `V15` y asignaciones XOR (`21/21` tests unitarios en Vitest).
  - **`DB-01` (`VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO`):** persistencia real SQLite (`@libsql/client` + `drizzle-orm`) con `14` tablas canónicas, `FOREIGN KEY ... ON DELETE restrict` (`PRAGMA foreign_keys = ON`), constraints `CHECK`/`UNIQUE` (incluyendo `UNIQUE(cycle_id, term_id, student_id, subject_id)` e índices parciales activos), `6` triggers SQLite `BEFORE INSERT/UPDATE` inter-tabla, seed 100 % ficticio e idempotente sin las divergencias heredadas de `src/data/`, persistencia comprobada tras cerrar y reabrir conexión a disco y protección `.gitignore` verificada con `git check-ignore` (`6/6` suites de persistencia en Vitest).
  - **Gates independientes reproducidos por el Orquestador:** `npm run lint` (`exit 0`), `npx tsc --noEmit` (`exit 0`), `npm test` (`27/27 PASS`, `exit 0`) y `npm run build` (`Next.js 16.2.9` Turbopack, `10/10` rutas, `exit 0`).
- **Capacidades pendientes para bloques siguientes:**
  - Entidades diferidas para sus respectivos bloques: `AuditException` (`REV-02`) y `GeneratedDocument` (`XLSX-01`/`XLSX-02`).
  - Conexión de pantallas existentes a SQLite (`CFG-01`, `CAP-01`, `CAP-02`, `REV-01`, `REV-02`), autenticación real por rol (`AUTH-01`) y exportación real `.xlsx` (`XLSX-01`, `XLSX-02`).

## Problemas heredados y decisiones abiertas

- **Frontend demo desconectado por restricción de alcance:** `/demo/**` continúa leyendo `src/data/*.ts` en memoria hasta ejecutar los paquetes de conexión (`CFG-01` / Etapa 2).
- **Seguridad `npm audit` (pendiente de `DT-05` / `SEC-01`):** `drizzle-orm` y `@libsql/client` introdujeron `0` vulnerabilidades de producción (`npm audit --omit=dev` muestra únicamente las `4` heredadas de `sharp`/Next.js); el total con `devDependencies` es `18` (`17` heredadas + `1` moderada transitiva de desarrollo en `drizzle-kit`/`@esbuild-kit`).
- **Decisiones pendientes:** técnicas `DT-02` (Auth), `DT-03` (librería `.xlsx`), `DT-04-E2E`, `DT-05` (`npm audit`), y confirmaciones académicas/Excel `#1` a `#8` (`docs/14` §6.2).
