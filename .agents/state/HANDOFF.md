# EduGrade Flow — Handoff de continuidad (`CFG-01` → Revisión Usuario + ChatGPT)

- **Fecha:** 2026-11-24
- **Rama y commit base:** `feat/fase2-datos-persistencia` @ `10f341c` (`feat: implement academic domain and SQLite persistence`)
- **Unidad completada:** `CFG-01` (Conexión de solo lectura del panel administrativo `/demo/admin` con SQLite)
- **Estado de gate:** `VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL` (sin commits ni cambios en pantallas ajenas).

## Cambios realizados en `CFG-01`

1. **`src/db/admin-dashboard.ts` (nuevo) + `src/db/index.ts`:**
   - Función de servidor de solo lectura `getAdminDashboardData()` sobre `src/db/`: comprueba existencia y tamaño del archivo SQLite **antes** de abrir conexión (`missing_file`, `missing_migrations`, `empty_catalog`), sin crear carpetas/archivos `.db` ni insertar datos durante el renderizado, cerrando siempre la conexión en `finally`.
   - Cuando está inicializada (`status: "ready"`), lee desde SQLite: ciclo activo, trimestres, ventanas `capture_windows` por nivel educativo (`Bloqueada`, `Activa`, `Cerrada` + fechas), conteos reales de grupos, alumnos, maestros, materias y asignaciones activas, métricas del trimestre (`pendingAssignmentsCount`, `submittedSubmissionsCount`, `validatedSubmissionsCount`, `errorGradeEntriesCount`, `duplicateGradeEntriesCount`), filas de `CaptureStatusTable` para niveles con ventana activa y resumen de entregas registradas en SQLite.
2. **`src/app/demo/admin/page.tsx` (modificado):**
   - Elimina por completo `@/data`, usa `await connection()` (`next/server`, ruta dinámica `ƒ` en Next.js 16), reutiliza `AppShell`, `Card`, `Badge`, `Button`, `MetricCard`, `StatusBadge` y `CaptureStatusTable`, muestra pantalla institucional de configuración (`npm run db:init`) si la BD no existe, e identifica con badges claros qué módulos siguen en modo demostración (`/demo/maestro/captura`, `/demo/admin/revision`, `/demo/admin/documentos`).
3. **`src/db/init-local.ts` (nuevo) + `package.json` (`"db:init"`):**
   - CLI explícito e idempotente (`npm run db:init`) para migrar y sembrar `data/local/edugrade.db` (protegido por `.gitignore`), jamás invocado en render.
4. **`src/db/__tests__/admin-dashboard.test.ts` (nuevo):**
   - `4` suites de integración sobre SQLite real en disco verificando estados no inicializados sin efectos secundarios, exactitud de métricas/ventanas del seed, estabilidad en recargas y reflejo inmediato tras mutaciones controladas en SQLite.

## Evidencia de QA independiente (Orquestador)

| Verificación | Comando / inspección | Resultado observado | Estado |
|---|---|---|---|
| ESLint | `npm run lint` | `exit 0` (0 errores, 0 warnings) | PASS |
| TypeScript | `npx tsc --noEmit` | `exit 0` (0 errores; `TS2322` detectado en revisión y corregido antes de aprobar) | PASS |
| Vitest (regresión + `CFG-01`) | `npm test` | `exit 0` — `3` archivos, `31/31` tests PASS (`27` previos intactos + `4` nuevos de `CFG-01`), `0` SKIP/XFAIL | PASS |
| Build Next.js 16.2.9 | `npm run build` | `exit 0` — `/demo/admin` marcado `ƒ (Dynamic)` y las 7 rutas restantes intactas (`○ Static`) | PASS |
| Aislamiento e higiene Git | `git status --short --branch` | `0` dependencias nuevas, `0` cambios en captura/revisión/documentos, `0` archivos `.db` rastreados | PASS |
| Validación visual humana | Prueba manual de `/demo/admin` antes y después de `npm run db:init` | Pendiente de confirmación por el usuario | PENDIENTE_VALIDACION_MANUAL |

## Decisiones pendientes y primera acción concreta de continuación

- **Pendientes antes de Etapa 2:** aprobar **`DT-02`** (autenticación por rol `admin`/`teacher`: sesión `HttpOnly` firmada minimalista vs. Auth.js) y confirmación **`#7`** (alcance de guardado parcial `draft` del maestro).
- **Primera acción concreta de continuación:** probar visualmente `/demo/admin` (con BD ausente → `npm run db:init` → recarga), realizar el commit humano de `CFG-01` en `feat/fase2-datos-persistencia` y acordar con ChatGPT `DT-02` + `#7` para autorizar **`AUTH-01`** (inicio de Etapa 2).

**No compartir en otros chats secretos, claves, PII ni archivos `.xlsx` reales.**
