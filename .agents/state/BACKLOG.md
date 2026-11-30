# EduGrade Flow — Backlog de trabajo (NO AUTORIZA implementación fuera del bloque aprobado)

| ID | Etapa | Objetivo funcional | Estado | Gate / Evidencia actual |
|---|---|---|---|---|
| `SET-01` | Fase 0 | Instalar y verificar configuración Antigravity de dos roles | APROBADO EN MAIN | Integrado en `main` (`02223f8` / PR #1 `e1b8f79`) |
| `FIX-TS-01` | Fase 0 | Corregir errores `TS2322` en `revision/page.tsx` y `Button.tsx` | APROBADO EN MAIN | `lint`, `tsc`, `build` y validación manual completados (`dd0bea6` / `e1b8f79`) |
| `PLAN-01` | Fase 1 | Consolidar contrato funcional, contratos Excel y roadmap técnico en 5 etapas | APROBADO E INTEGRADO | Integrado en commit `510d850` (`docs/14` y `docs/15`) |
| `DOM-01` | Etapa 1 | Motor puro de dominio, cálculo `V08`, escalas, ventanas y unicidad | APROBADO E INTEGRADO | Integrado en `10f341c`; `21/21` tests unitarios en Vitest (`exit 0`) |
| `DB-01` | Etapa 1 | Esquema relacional SQLite + Drizzle, migraciones, triggers de integridad y seed ficticio | APROBADO E INTEGRADO | Integrado en `10f341c`; `14` tablas + `6/6` suites de persistencia real (`exit 0`) |
| `CFG-01` | Etapa 1 | Conectar panel administrativo con SQLite en modo solo lectura | APROBADO E INTEGRADO | Integrado en `4b6d234`; protegido bajo sesión real en `/admin` (`AUTH-01`) |
| `AUTH-01` | Etapa 2 | Autenticación real por rol (`admin`/`teacher`), gestión de cuentas docentes por Secretaría y guardias de autorización en servidor | INTEGRADO EN RAMA (`0efddb2`) | `better-auth@1.7.28` + Drizzle SQLite (`0002`), `/login`, `/admin`, `/admin/cuentas`, `/maestro`, `src/proxy.ts`, `43/43` tests base (`exit 0`) |
| `UX-00` | Rediseño UX/UI | Auditoría técnica/visual, validación WCAG AA y plan de `UX-01`/`UX-02` | APROBADO | Decisiones `DT-UX-01` confirmadas por el usuario (`2026-11-29`) |
| `UX-01` | Rediseño UX/UI | Fundamentos visuales **Modern Academic**, tokens centralizados, identidad neutral, componentes base y `AppShell` por rol | APROBADO VISUALMENTE POR USUARIO | `globals.css`, `BrandMark`, `Button`, `Badge`, `StatusBadge`, `Card`, `Input`, `Alert`, `PageHeader`, `AppShell`/`Sidebar`/`Topbar`; `lint`, `tsc`, `43/43` tests y `build` (`exit 0`) |
| `UX-02` | Rediseño UX/UI | Rediseño de alta fidelidad de `/login` (primer piloto visual) conservando `AUTH-01` intacto | APROBADO VISUALMENTE POR USUARIO | `src/app/login/{page,LoginForm}.tsx` (`actions.ts` intacto); validado y aprobado por el usuario |
| `UX-03` | Rediseño UX/UI | Rediseño arquitectónico y de densidad de Dashboard administrativo (`/admin`) con selector `Todo el trimestre` / `Ventanas activas` (`allTermRows`) | APROBADO VISUALMENTE POR USUARIO | `src/db/admin-dashboard.ts` (`allTermRows` solo lectura), `src/app/admin/page.tsx`, `AdminDeliveriesTracker`, `MetricCard`, `Select`, `FilterBar`, `EmptyState`; `46/46` tests; aprobado por el usuario |
| `UX-04` | Rediseño UX/UI | Rediseño de Cuentas docentes (`/admin/cuentas`) con `SideDrawer` derecho y `ConfirmationDialog` | APROBADO VISUALMENTE POR USUARIO | `src/app/admin/cuentas/page.tsx`, `TeacherAccountsManager`, `SideDrawer`, `ConfirmationDialog` (`actions.ts` intacto); aprobado por el usuario |
| `UX-05` | Rediseño UX/UI | Rediseño de Panel docente (`/maestro`, escenarios con y sin asignaciones) | APROBADO VISUALMENTE POR USUARIO | `src/app/maestro/page.tsx`, `TeacherAssignmentsPanel` (`src/lib/auth/**` intacto); aprobado visualmente en ambos escenarios por el usuario |
| `UX-06` | Rediseño UX/UI | Validación integral y cierre del rediseño UX/UI de `AUTH-01` | COMPLETADO / GATE_TECNICO_APROBADO | Auditoría integral vs `0efddb2`, cero regresiones/PII, docs sincronizadas y pasada única `lint` + `tsc` + **`46/46` tests** + `build` (`exit 0`); pendiente commit humano |
| `CAP-01` | Etapa 2 | Selector real de asignaciones docentes (ordinarias e Inglés por nivel) y tabla multi-escala | NO AUTORIZADO | Depende de commit/integración de `feature/ux-ui-redesign` y autorización explícita |
| `CAP-02` | Etapa 2 | Pegado validado desde Excel (`V11`, `V12`) y guardado/envío transaccional en BD | NO AUTORIZADO | Depende de `CAP-01` |
| `REV-01` | Etapa 3 | Dashboard y bandeja de Secretaría conectados a entregas reales y validación en bloque elegible | NO AUTORIZADO | Depende de Etapa 2 (incluirá edición controlada de `CaptureWindow` con autenticación) |
| `REV-02` | Etapa 3 | Flujo `correction_requested` ↔ reenvío docente y bitácora `AuditException` (`V21`, `V22`) | NO AUTORIZADO | Depende de `REV-01` (añadirá entidad `AuditException`) |
| `XLSX-01` | Etapa 4 | Validador pre-acta (`V23`, `V25`) y exportación real `.xlsx` de Acta por grupo/materia | NO AUTORIZADO | Requiere `DT-03` y confirmaciones Excel (añadirá `GeneratedDocument`) |
| `XLSX-02` | Etapa 4 | Validador pre-boleta (`V24`, `V26`) y exportación real `.xlsx` de Boleta individual | NO AUTORIZADO | Depende de `XLSX-01` y confirmaciones Excel |
| `QA-01` | Etapa 5 | Suite automatizada de integración y E2E del recorrido completo | NO AUTORIZADO | Requiere `DT-04-E2E` y Etapas 1–4 |
| `SEC-01` | Etapa 5 | Remediación de `npm audit`, revisión RBAC servidor y verificación cero-PII | NO AUTORIZADO | Requiere `DT-05` |
| `PORT-01` | Etapa 5 | Empaquetado reproducible en 1 comando y cierre de evidencia de portafolio | NO AUTORIZADO | Depende de `QA-01` y `SEC-01` |

**Nota:** El ciclo `UX-00`–`UX-06` sobre `AUTH-01` queda cerrado técnicamente y con aprobación visual de `UX-01`–`UX-05` por el usuario en `feature/ux-ui-redesign`, listo para commit humano e inicio planificado de `CAP-01`/`CAP-02` cuando Usuario + ChatGPT lo autoricen.
