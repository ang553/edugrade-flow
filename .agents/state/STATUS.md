# EduGrade Flow — Estado verificado de trabajo

> Registro actualizado el `2026-11-25` tras completar y verificar independientemente **`AUTH-01`** sobre el baseline `4b6d234`.

- **Fase actual:** Etapa 1 integrada (`DOM-01`, `DB-01` en `10f341c`; `CFG-01` en `4b6d234`) y primera unidad de Etapa 2 (**`AUTH-01`**) en `VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL`. En espera de validación manual local (`/login`, `/admin`, `/admin/cuentas`, `/maestro`), commit humano en `feat/fase2-datos-persistencia` y autorización explícita antes de iniciar `CAP-01`.
- **Baseline Git verificado:** Rama `feat/fase2-datos-persistencia` @ `4b6d234` (`feat: connect admin dashboard to SQLite`).
- **Árbol de trabajo actual (`AUTH-01`, sin commits nuevos; control Git humano):**
  - Modificados: `package.json`, `package-lock.json` (`better-auth@^1.7.28` + script `"auth:init-admin"`), `.gitignore` (`!.env.example`), `src/db/{schema,relations}.ts`, `drizzle/meta/_journal.json`, `src/components/layout/{AppShell,Sidebar,Topbar}.tsx`, `src/app/{page,demo/page,demo/admin/page}.tsx` y `.agents/state/{DECISIONS,STATUS,BACKLOG,HANDOFF}.md`.
  - Nuevos: `.env.example`, `drizzle/0002_auth_tables_and_user_lifecycle.sql`, `drizzle/meta/0002_snapshot.json`, `src/db/init-admin.ts`, `src/lib/auth/{server,dal,account-service,teacher-portal,index}.ts`, `src/proxy.ts`, `src/app/api/auth/[...all]/route.ts`, `src/app/api/admin/accounts/**`, `src/app/api/maestro/assignments/route.ts`, `src/app/login/{page,LoginForm,actions}.tsx/.ts`, `src/app/admin/page.tsx`, `src/app/admin/cuentas/{page,actions}.tsx/.ts`, `src/components/admin/TeacherAccountsManager.tsx`, `src/app/maestro/page.tsx`, `src/auth/__tests__/auth-accounts.test.ts`.
  - Restricciones verificadas: `0` cambios en `src/domain/**`, `src/db/{seed,operations,admin-dashboard}.ts`, `drizzle/0000*`, `drizzle/0001*`, `src/app/demo/maestro/**`, `src/app/demo/admin/revision/**`, `src/app/demo/admin/documentos/**`; `0` contraseñas o secretos reales en código/seed; `0` archivos `.db` o `.env` locales rastreados.
- **Capacidades VALIDADAS:**
  - **`DOM-01` + `DB-01` + `CFG-01` (`10f341c`, `4b6d234`):** `31/31` pruebas previas intactas y en verde.
  - **`AUTH-01` (`VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO`):**
    - Better Auth (`1.7.28`) + adaptador Drizzle SQLite (`usePlural: true`) reutilizando la tabla `users` y añadiendo migración incremental `0002` (`accounts`, `sessions`, `verifications` + 6 columnas de ciclo de vida en `users`) que conserva el 100 % de los datos ficticios previos.
    - Registro público deshabilitado (`disableSignUp: true` + lista blanca *default-deny* en `/api/auth/[...all]/route.ts`), cookies `HttpOnly`/`SameSite=Lax`/`Path=/` (`Secure` en producción), `cookieCache.enabled = false` y verificación autoritativa en SQLite de sesión vigente + `isActive` + `!banned` + rol en páginas, Server Actions y Route Handlers, más `src/proxy.ts` (convención Next.js 16).
    - Gestión administrativa en `/admin/cuentas` y `/api/admin/accounts/**` con defensa CSRF (`Content-Type: application/json` + `Origin`): alta transaccional `1:1` (`users` + `accounts` + `teachers`), desactivación con revocación inmediata de sesiones (`DELETE FROM sessions`) sin cascada ni pérdida de calificaciones históricas, reactivación, restablecimiento de contraseña y prohibición de borrado irreversible.
    - Separación estricta entre rutas reales autenticadas (`/admin`, `/admin/cuentas`, `/maestro`, dinámicas `ƒ`) y presentación pública estática (`/`, `/demo/**`, prerenderizadas `○` sobre `@/data`, sin exponer SQLite).
    - Gates reproducidos independientemente por el Orquestador: `npm run lint` (`exit 0`), `npx tsc --noEmit` (`exit 0`), `npm test` (`43/43 PASS` en `4` archivos: `31` previas + `12` nuevas de `AUTH-01`, `0` SKIP/XFAIL), `npm run build` (`exit 0`) y `npm audit` (`0` vulnerabilidades introducidas por `better-auth`; total global baja de `19` a `18`).

## Secciones simuladas y decisiones pendientes

- **Pantallas aún pendientes de conexión funcional real:** captura tabular docente interactiva (`CAP-01`/`CAP-02`; `/maestro` es actualmente vista autenticada de solo lectura de perfil y asignaciones), bandeja de revisión administrativa (`REV-01`/`REV-02`) y exportación `.xlsx` de Actas y Boletas (`XLSX-01`/`XLSX-02`).
- **Decisiones pendientes para etapas siguientes:** confirmación de negocio `#7` (alcance de guardado parcial `draft` antes de `CAP-02`), `DT-03` (motor `.xlsx` antes de Etapa 4), `DT-04-E2E` y `DT-05` (Etapa 5).
