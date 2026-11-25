# EduGrade Flow — Estado verificado de trabajo

> Registro actualizado el `2026-11-24` tras completar y verificar independientemente `PLAN-01` (Fase 1).

- **Fase actual:** Fase 1 completada técnicamente (`PLAN-01`: `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL`). En espera de revisión y aprobación de Usuario + ChatGPT sobre decisiones técnicas (`DT-01` a `DT-05`), confirmaciones de negocio/Excel (`#1` a `#8`) y autorización formal de Fase 2.
- **Baseline Git verificado:** Rama `docs/plan-real-01` @ `e1b8f79` (`Merge pull request #1 from ang553/chore/orquestador-antigravity-v1`, con Fase 0 + `33840a4` integrados en `main`).
- **Árbol de trabajo actual (sin commits nuevos; control Git humano):**
  - Nuevos: `docs/14-contrato-funcional-y-excel.md`, `docs/15-roadmap-implementacion-real.md`.
  - Modificados documentales: `README.md`, `docs/08-roadmap.md`, `docs/13-reglas-confirmadas-y-mapa-excel.md`.
  - Estado del orquestador: `.agents/state/STATUS.md`, `.agents/state/BACKLOG.md`, `.agents/state/DECISIONS.md`, `.agents/state/HANDOFF.md`.
  - Restricción verificada: `0` cambios en `src/**`, `package*.json`, `.gitignore`, `AGENTS.md`, `CLAUDE.md` y documentos históricos `docs/01`–`07`, `09`–`12`; `0` lecturas o usos de `excel_ejemplo/**`.
- **Capacidades VALIDADAS:**
  - **Fase 0 aprobada e integrada en `main` (`e1b8f79`):** gobernanza Antigravity V1 (`GOV-01`), saneamiento `FIX-TS-01` (`lint`, `tsc`, `build`), validación manual y consolidación inicial `docs/13`.
  - **Fase 1 (`PLAN-01` — `GATE_TECNICO_APROBADO`):**
    - Delegación acotada a `edugrade-implementer` (`449639db-1808-4892-b595-9065d547cab4`) + inspección adversarial línea por línea por el Orquestador.
    - Contrato funcional consolidado y contratos autónomos `.xlsx` (`Acta` y `Boleta`) en `docs/14-contrato-funcional-y-excel.md`, incluyendo diagnóstico exacto de las 5 divergencias de `src/`.
    - Roadmap técnico en 5 etapas y corte vertical E2E en `docs/15-roadmap-implementacion-real.md` con paquetes `DOM-01` a `PORT-01`.
    - Chequeos reproducidos independientemente por el Orquestador: `npm run lint` (`exit 0`) y `npx tsc --noEmit` (`exit 0`).
- **Capacidades NO implementadas todavía (reservadas para Fase 2+):**
  - Motor puro de dominio y suite automatizada de pruebas (`0` archivos de test).
  - Base de datos persistente, autenticación/autorización por rol, pantallas de configuración de Secretaría, conexión E2E Maestro ↔ Secretaría y exportación real `.xlsx`.

## Problemas, brechas de código y riesgos pendientes

- **Divergencias heredadas en `src/` documentadas para corregir en Fase 2:** `Teacher` sin `TeacherAssignment` relacional; `english_level_b` mezclando secundaria y preparatoria en fixtures; `grades.ts` promediando criterios en secundaria frente a suma `V08`; `/demo/maestro/captura` fijada a `1A Preparatoria` con truncado silencioso a `100`; `/demo/admin/documentos` agrupando por grupo en lugar de Acta por `grupo + materia + trimestre` y Boleta por `alumno`.
- **Decisiones pendientes antes de Fase 2:** stack técnico (`DT-01` BD/ORM, `DT-02` Auth, `DT-03` librería `.xlsx`, `DT-04` test runner, `DT-05` remediación `npm audit`) y confirmaciones académicas/Excel (`#1` a `#8` en `docs/14` §6.2).
- **Seguridad e higiene Git:** `17` vulnerabilidades heredadas en `npm audit` pendientes de `DT-05`; `.gitignore` protege `*.xlsx` (no tocar ni versionar archivos privados de `excel_ejemplo/`).
