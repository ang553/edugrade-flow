# EduGrade Flow — Registro de decisiones

Registra **solo decisiones aprobadas**, con fecha, motivo y alcance. No convertir propuestas ni suposiciones en decisiones.

| ID | Decisión | Aprobación / evidencia | Estado |
|---|---|---|---|
| GOV-01 | Gobernanza Antigravity V1 de dos roles (`edugrade-orchestrator` + `edugrade-implementer`), QA adversarial independiente y control Git humano, inspirada en TrackFlow V2.1 sin copiar contratos privados | Integrada en `main` mediante commit `02223f8` y PR #1 (`e1b8f79`); validada en Fase 0 | APROBADA |
| SCOPE-01 | Alcance estricto en 5 pasos (configuración académica, captura docente, cálculo/validación/guardado, revisión/corrección/validación administrativa y exportación `.xlsx` de Acta y Boleta), sin módulos escolares ajenos y con 100 % datos ficticios en repo público | Consolidado en `docs/13-reglas-confirmadas-y-mapa-excel.md` (`33840a4` en `main`) e instrucción explícita de Fase 1 | APROBADA |

## Decisiones técnicas pendientes (requieren aprobación de Usuario + ChatGPT antes de Fase 2)

Detalle completo y opciones evaluadas en `docs/15-roadmap-implementacion-real.md` (§4):

- **`DT-01`:** Base de datos y ORM / capa de acceso a datos (p. ej. SQLite local vs. PostgreSQL + Prisma/Drizzle).
- **`DT-02`:** Método de autenticación y sesiones por rol (`admin` / `teacher`).
- **`DT-03`:** Librería de generación de archivos `.xlsx` en servidor sin vínculos externos.
- **`DT-04`:** Runner de pruebas unitarias/integración y E2E (p. ej. Vitest + Playwright).
- **`DT-05`:** Estrategia y momento de remediación de vulnerabilidades heredadas en `npm audit`.

## Confirmaciones de negocio y formato pendientes

Detalle completo en `docs/14-contrato-funcional-y-excel.md` (§6.2):

1. Tope de puntos por criterio y uso de decimales en Secundaria (`1–10`) bajo suma `V08`.
2. Reglas exactas de redondeo, decimales y fórmula de `Calificación ordinaria` en Acta y Boleta.
3. Separación entre umbral de advertencia `scale_warning` en Preparatoria (`<= 10` vs. `< 60`) y umbral mínimo aprobatorio por nivel (`70` en boleta de referencia vs. secundaria/preparatoria).
4. Docente titular/firmante en el encabezado del Acta de Inglés cuando los alumnos del grupo oficial cursan distintos niveles con diferentes maestros.
5. Emisión de Boletas parciales en trimestres intermedios (`I` y `II` Trimestre) con trimestres futuros vacíos vs. solo al cierre anual.
6. Origen/captura de `Reporte de conducta` y obligatoriedad de `CURP` en Boleta (sin crear módulo disciplinario aparte).
7. Persistencia de `borrador` parcial del maestro en BD y alcance de edición directa administrativa en excepciones (`corrected`) además de `correction_requested`.
8. Confirmación de diseño definitivo de plantillas `.xlsx`, escalamiento dinámico de filas e impresión.

Agregar un ADR únicamente tras una aprobación explícita.
