# EduGrade Flow — Handoff de continuidad (`AUTH-01` → Revisión Usuario + ChatGPT)

- **Fecha:** 2026-11-25
- **Rama y commit base:** `feat/fase2-datos-persistencia` @ `4b6d234` (`feat: connect admin dashboard to SQLite`)
- **Unidad completada:** `AUTH-01` (Autenticación real y gestión de cuentas docentes por Secretaría)
- **Decisión registrada:** `DT-02` aprobada en `.agents/state/DECISIONS.md` (`better-auth@^1.7.28` + adaptador Drizzle SQLite + credenciales + plugin `admin` restringido).
- **Estado de gate:** `VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL` (sin commits ni cambios fuera de alcance).

## Resumen de cambios verificados en `AUTH-01`

1. **Esquema Drizzle y migración incremental (`src/db/{schema,relations}.ts`, `drizzle/0002_auth_tables_and_user_lifecycle.sql`):**
   - Extiende `users` sin recrearla (`email_verified`, `image`, `banned`, `ban_reason`, `ban_expires`, `updated_at`) y crea `accounts`, `sessions` y `verifications` con `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT`. Conserva el 100 % de catálogos, entregas y calificaciones existentes.
2. **Motor de autenticación, DAL y ciclo de vida docente (`src/lib/auth/**`, `src/db/init-admin.ts`):**
   - Better Auth con `drizzleAdapter(..., { provider: "sqlite", usePlural: true })`, `disableSignUp: true`, `deleteUser.enabled: false`, `cookieCache.enabled: false`, cookies `HttpOnly` / `SameSite=Lax` / `Path=/` (`Secure` en producción) y `BETTER_AUTH_SECRET` obligatorio (`>= 32` chars) en producción (secreto efímero criptográfico en memoria en dev/test si no está configurado).
   - CLI `npm run auth:init-admin` para crear/actualizar la cuenta `admin` inicial desde variables de entorno o prompt oculto TTY sin imprimir secretos.
   - Operaciones atómicas en SQLite (`listTeacherAccounts`, `createTeacherAccount`, `setTeacherAccountActiveStatus`, `resetTeacherPassword`): vinculación `1:1` `users` ↔ `teachers`, revocación inmediata (`DELETE FROM sessions`) al desactivar o restablecer contraseña y prohibición absoluta de borrado irreversible.
3. **Protección de rutas, endpoints y separación del modo demo (`src/proxy.ts`, `src/app/**`, `src/components/**`):**
   - `src/proxy.ts` (Next.js 16) redirige `/admin/:path*` y `/maestro/:path*` sin cookie a `/login`; guardias DAL verifican sesión, `isActive`, `!banned` y rol directamente en SQLite en páginas (`/admin`, `/admin/cuentas`, `/maestro`), Server Actions y Route Handlers.
   - `/api/auth/[...all]/route.ts` aplica lista blanca *default-deny* bloqueando `/sign-up*`, `/delete-user*`, `/update-user*`, `/change-email*`, `/admin/remove-user`, `/admin/set-role`, `/admin/impersonate*` y mutaciones directas fuera de `/api/admin/accounts/**` (protegidos además con validación CSRF de `Content-Type: application/json` + `Origin`).
   - `/` y `/demo/**` quedan estáticos (`○`) usando solo `@/data` en memoria, sin acceso a SQLite ni permisos reales.

## Evidencia de QA independiente (Orquestador)

| Verificación | Comando / inspección | Resultado observado | Estado |
|---|---|---|---|
| ESLint | `npm run lint` | `exit 0` (0 errores, 0 warnings) | PASS |
| TypeScript | `npx tsc --noEmit` | `exit 0` (compilación estricta limpia) | PASS |
| Vitest (`DOM-01` + `DB-01` + `CFG-01` + `AUTH-01`) | `npm test` | `exit 0` — `4` archivos, `43/43` tests PASS (`31` previos + `12` casos obligatorios de `AUTH-01`), `0` SKIP/XFAIL | PASS |
| Build Next.js 16.2.9 | `npm run build` | `exit 0` — `/` y `/demo/**` estáticos (`○`); `/login`, `/admin`, `/admin/cuentas`, `/maestro` y `/api/**` dinámicos (`ƒ`); `Proxy` activo | PASS |
| Seguridad de dependencias | `npm audit --json` | `0` vulnerabilidades en `better-auth` y sus dependencias (total heredado baja de `19` a `18` al resolver `zod`) | PASS |
| Higiene Git y secretos | `git status --short --branch` / `git check-ignore` | `.env`, `.env.local` y `data/local/*.db` ignorados; `0` secretos o datos reales en código | PASS |
| Validación visual humana | Prueba manual de login, gestión de cuentas, desactivación y acceso docente | Pendiente de confirmación por el usuario | PENDIENTE_VALIDACION_MANUAL |

## Decisiones pendientes y primera acción concreta de continuación

- **Pendientes antes de `CAP-01` / `CAP-02`:** validación manual local de `AUTH-01`, commit humano en `feat/fase2-datos-persistencia`, confirmación de negocio **`#7`** (alcance de guardado parcial `draft` docente) y autorización explícita de Usuario + ChatGPT para iniciar **`CAP-01`**.
- **Primera acción concreta de continuación:** inicializar `.env.local`, ejecutar `npm run db:init` y `npm run auth:init-admin`, probar en `http://localhost:3000/login` el ciclo Secretaría (`/admin/cuentas`) ↔ Maestro (`/maestro`), realizar el commit humano de `AUTH-01` y solicitar autorización para **`CAP-01`**.

**No compartir en otros chats secretos, contraseñas, PII ni archivos `.xlsx` reales.**
