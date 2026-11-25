# EduGrade Flow — Estado verificado de trabajo

> Registro actualizado el `2026-11-24` tras completar y verificar independientemente **`CFG-01`** sobre el baseline `10f341c`.

- **Fase actual:** Etapa 1 completada técnicamente (`DOM-01` y `DB-01` integrados en `10f341c`; `CFG-01` en `VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL`). En espera de validación visual humana en `/demo/admin`, commit en `feat/fase2-datos-persistencia` y autorización de Etapa 2 (`AUTH-01` + `CAP-01`).
- **Baseline Git verificado:** Rama `feat/fase2-datos-persistencia` @ `10f341c` (`feat: implement academic domain and SQLite persistence`).
- **Árbol de trabajo actual (`CFG-01`, sin commits nuevos; control Git humano):**
  - Modificados: `package.json` (solo script `"db:init": "tsx src/db/init-local.ts"`, cero dependencias añadidas), `src/db/index.ts`, `src/app/demo/admin/page.tsx` y `.agents/state/{STATUS,BACKLOG,HANDOFF}.md`.
  - Nuevos: `src/db/admin-dashboard.ts`, `src/db/init-local.ts`, `src/db/__tests__/admin-dashboard.test.ts`.
  - Restricciones verificadas: `0` cambios en `package-lock.json`, `src/app/demo/maestro/**`, `src/app/demo/admin/revision/**`, `src/app/demo/admin/documentos/**`, `src/components/**`, `src/data/**`, `src/types/academic.ts`, `src/domain/**` y `drizzle/**`; `0` endpoints de escritura; `0` archivos `.db` versionados; `0` acceso a `excel_ejemplo/**` o `data/private/**`.
- **Capacidades VALIDADAS:**
  - **`DOM-01` + `DB-01` (`10f341c`):** motor académico puro (`21` tests) y persistencia SQLite + Drizzle con `14` tablas, triggers inter-tabla y seed 100 % ficticio (`6` suites).
  - **`CFG-01` (`VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO`):**
    - Consulta de servidor estrictamente de solo lectura (`getAdminDashboardData`) que detecta base no inicializada (`missing_file`, `missing_migrations`, `empty_catalog`) **sin crear carpetas ni insertar datos durante el renderizado**.
    - `/demo/admin` conectado en tiempo real a SQLite mediante `await connection()` de Next.js 16 (`ƒ Dynamic`), leyendo ciclo, trimestres, ventanas por nivel (`Bloqueada`, `Activa`, `Cerrada`), grupos, alumnos, maestros, materias, asignaciones docentes, entregas y avance real, e identificando explícitamente las pantallas destino que continúan en modo demostración.
    - Script CLI autónomo e idempotente `npm run db:init` (`src/db/init-local.ts`) para inicializar `data/local/edugrade.db` fuera de Git.
    - Gates reproducidos independientemente por el Orquestador: `npm run lint` (`exit 0`), `npx tsc --noEmit` (`exit 0`), `npm test` (`31/31 PASS` en `3` archivos, `0` regresiones) y `npm run build` (`exit 0`, `/demo/admin` dinámico `ƒ`, demás rutas estáticas `○`).

## Secciones simuladas y decisiones pendientes

- **Pantallas aún en modo demostración (identificadas explícitamente en `/demo/admin`):** `/demo/maestro` y `/demo/maestro/captura` (pendiente `AUTH-01` + `CAP-01`/`CAP-02`), `/demo/admin/revision` (pendiente `REV-01`/`REV-02`) y `/demo/admin/documentos` (pendiente `XLSX-01`/`XLSX-02`).
- **Escritura administrativa de ventanas/catálogos:** diferida hasta contar con autenticación y autorización en servidor (`AUTH-01` + `REV-01` / gestión administrativa protegida).
- **Decisiones pendientes antes de Etapa 2:** `DT-02` (autenticación y sesiones `admin`/`teacher`) y confirmación de negocio `#7` (persistencia de `draft` parcial docente).
