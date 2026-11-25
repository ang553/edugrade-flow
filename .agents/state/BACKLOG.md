# EduGrade Flow — Backlog de trabajo (NO AUTORIZA implementación sin aprobación de fase)

| ID | Etapa | Objetivo funcional | Estado | Gate / Evidencia actual |
|---|---|---|---|---|
| `SET-01` | Fase 0 | Instalar y verificar configuración Antigravity de dos roles | APROBADO EN MAIN | Integrado en `main` (`02223f8` / PR #1 `e1b8f79`) |
| `FIX-TS-01` | Fase 0 | Corregir errores `TS2322` en `revision/page.tsx` y `Button.tsx` | APROBADO EN MAIN | `lint`, `tsc`, `build` y validación manual completados (`dd0bea6` / `e1b8f79`) |
| `PLAN-01` | Fase 1 | Consolidar contrato funcional, contratos Excel y roadmap técnico en 5 etapas | GATE_TECNICO_APROBADO / PENDIENTE_VALIDACION_MANUAL | `docs/14` y `docs/15` creados; `docs/08`, `docs/13` y `README.md` actualizados en `docs/plan-real-01`; `lint` (`0`) y `tsc` (`0`) verificados por Orquestador |
| `DOM-01` | Etapa 1 | Motor puro de dominio, cálculo `V08`, escalas y validaciones `V01`–`V32` | NO AUTORIZADO | Requiere cierre de Fase 1 + aprobación `DT-04` |
| `DB-01` | Etapa 1 | Esquema relacional persistente, constraints `UNIQUE`/XOR y seed ficticio coherente | NO AUTORIZADO | Requiere aprobación `DT-01` |
| `CFG-01` | Etapa 1 | Configuración operativa de ventanas de captura por nivel y catálogos base (Secretaría) | NO AUTORIZADO | Depende de `DOM-01` y `DB-01` |
| `AUTH-01` | Etapa 2 | Autenticación por rol (`admin`/`teacher`) y guardias de autorización en servidor | NO AUTORIZADO | Requiere aprobación `DT-02` |
| `CAP-01` | Etapa 2 | Selector real de asignaciones docentes (ordinarias e Inglés por nivel) y tabla multi-escala | NO AUTORIZADO | Depende de Etapa 1 y `AUTH-01` |
| `CAP-02` | Etapa 2 | Pegado validado desde Excel (`V11`, `V12`) y guardado/envío transaccional en BD | NO AUTORIZADO | Depende de `CAP-01` |
| `REV-01` | Etapa 3 | Dashboard y bandeja de Secretaría conectados a entregas reales y validación en bloque elegible | NO AUTORIZADO | Depende de Etapa 2 |
| `REV-02` | Etapa 3 | Flujo `correction_requested` ↔ reenvío docente y bitácora `AuditException` (`V21`, `V22`) | NO AUTORIZADO | Depende de `REV-01` |
| `XLSX-01` | Etapa 4 | Validador pre-acta (`V23`, `V25`) y exportación real `.xlsx` de Acta por grupo/materia | NO AUTORIZADO | Requiere `DT-03` y confirmaciones Excel |
| `XLSX-02` | Etapa 4 | Validador pre-boleta (`V24`, `V26`) y exportación real `.xlsx` de Boleta individual | NO AUTORIZADO | Depende de `XLSX-01` y confirmaciones Excel |
| `QA-01` | Etapa 5 | Suite automatizada de integración y E2E del recorrido completo | NO AUTORIZADO | Requiere `DT-04` y Etapas 1–4 |
| `SEC-01` | Etapa 5 | Remediación de `npm audit`, revisión RBAC servidor y verificación cero-PII | NO AUTORIZADO | Requiere `DT-05` |
| `PORT-01` | Etapa 5 | Empaquetado reproducible en 1 comando y cierre de evidencia de portafolio | NO AUTORIZADO | Depende de `QA-01` y `SEC-01` |

**Nota:** ningún paquete de Etapas 1 a 5 puede iniciar implementación hasta que Usuario + ChatGPT aprueben Fase 1, las decisiones técnicas requeridas y autoricen explícitamente Fase 2.
