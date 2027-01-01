# EduGrade Flow — Estado verificado de trabajo

## Actualización verificada — 2027-01-01 (`CAP-UX-02`)

- **Rama revisada:** `feature/cap-01-02-captura-real`; commit base `53e031e`. GitHub `origin/main` sigue en ese mismo commit y la rama de captura no existía en remoto al iniciar la revisión. El usuario autoriza explícitamente commit y push de este bloque, sin merge.
- **Resultado:** retirada la interfaz adicional «Pegar desde Excel» (botón, panel y estado exclusivo), conservados el pegado directo sobre celdas, sus validaciones y «Validar errores». Añadida explicación junto a «Completar con 0 criterios de 0 pts»: los máximos cero requieren ceros explícitos para calcular; el botón conserva valores escritos y completa solo celdas vacías de esos criterios.
- **Conservación:** los cambios anteriores de `CAP-01`/`CAP-02` y `CAP-UX` se incluyen en el paquete revisado; sin modificaciones nuevas de esquema, dependencias, permisos ni reglas académicas. Se versionan los archivos de migración `0003` preexistentes, pero no se ejecutan migraciones, seed, limpieza ni reset sobre la base local.
- **Datos locales observados:** `5` docentes, `7` entregas (`5 submitted`, `2 validated`) y `25` calificaciones. No se ejecutaron escrituras académicas en esta sesión; la última actualización académica observada precede al inicio de la revisión. El servidor activo puede renovar sesiones de autenticación, por lo que no se afirma inmutabilidad binaria del archivo SQLite.
- **Aceptación manual reportada por el usuario:** pegado directo por columnas; distribuciones `25/25/25/25`, `0/50/0/50` y `20/30/30/20`; criterios con máximo cero; guardado de borrador incompleto, cierre de sesión y recuperación; detección de valor sobre el máximo; confirmación de captura completa mediante «Validar errores». Esto no certifica todavía la presentación nueva de `CAP-UX-02`.
- **QA independiente del orquestador:** `npm run lint` (`exit 0`), `.\node_modules\.bin\tsc.cmd --noEmit --incremental false` (`exit 0`), `npm test` con `TEMP`/`TMP` dirigidos a la carpeta de artefactos de esta sesión (**`63/63 PASS`, `7` suites, `0` SKIP/XFAIL**, `exit 0`) y `npm run build -- --webpack` (`exit 0`). Se utiliza Webpack por el fallo conocido de junctions de Turbopack en este entorno; el build predeterminado no se reejecutó en esta sesión.
- **Cobertura revisada:** distribución por nivel; pegado vertical/horizontal/rectangular y desbordamientos `V11`/`V12`; máximo cero vacío frente a cero explícito en ambos niveles (caso añadido); borrador persistente y reingreso autenticado; confirmación de envío y bloqueo posterior de `PUT`; Secundaria `1–10` con decimales; Inglés multinivel, grupo oficial derivado en servidor y duplicados `V14`; autenticación, rol, CSRF, propietario de asignación y ventanas por estado/fechas.
- **Privacidad revisada:** selección explícita de archivos fuente, pruebas ficticias, migraciones y documentación; `.env.local`, bases/backups SQLite, `usuarios.md`, archivos privados y referencias UX permanecen excluidos. El fixture externo de rechazo usa `example.invalid`; sin valores de secretos configurados ni patrones de tokens/claves privadas en el paquete. La publicación usa identidad GitHub con correo `noreply` sin cambiar la configuración Git global/local.
- **Gate:** `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL` de la presentación nueva. Commit y push autorizados; el identificador publicado se entrega al cerrar la sesión.

### Límites y siguiente comprobación humana

- No hay E2E de navegador que pruebe el evento real de portapapeles, el clic de completar ceros o la presentación. Abrir `http://localhost:3000/maestro`, verificar ausencia del panel, pegado directo y que el botón de ceros preserve celdas ya escritas.
- La suite de captura comprueba el rechazo de `PUT` después del envío, pero no contiene una aserción separada para repetir `POST` tras enviar. No hay prueba de concurrencia entre pestañas ni integración completa de `correction_requested`/reenvío administrativo.
- Varias pruebas de integración usan la fecha actual con ventanas del seed hasta `2027-03-31`; sigue pendiente independizarlas del calendario. El motor puro sí prueba fechas explícitas.
- El dashboard administrativo consulta SQLite; sus enlaces de revisión y documentos apuntan a `/demo`. **Secretaría todavía no valida entregas reales desde un flujo conectado**. `REV-01`/`REV-02` y exportación `.xlsx` real siguen fuera de este bloque y requieren autorización específica.

## Registro histórico — cierre técnico del 2026-11-30

> Registro actualizado el `2026-11-30` tras completar e inspeccionar independientemente **`CAP-01` + `CAP-02` (Captura docente real y persistente en SQLite)** sobre `feature/cap-01-02-captura-real` @ `53e031e`.

- **Fase actual:** Etapa 1 (`DOM-01`, `DB-01`, `CFG-01`), `AUTH-01`, rediseño **Modern Academic** (`UX-00`–`UX-06`, integrado en `main` `53e031e`) y bloques **`CAP-01` + `CAP-02`** completados técnicamente bajo `GOV-01` y `GOV-02`:
  - **`CAP-01` (Selección de asignaciones reales, distribución de criterios y tabla multi-escala):** `IMPLEMENTADO` / `VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL`.
  - **`CAP-02` (Pegado validado desde Excel, borradores persistentes y envío transaccional con confirmación y bloqueo):** `IMPLEMENTADO` / `VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL`.
- **Baseline Git verificado:** Rama `feature/cap-01-02-captura-real` creada desde `main` @ `53e031e` (`Merge pull request #2 from ang553/feature/ux-ui-redesign`). `main` permanece intacta. Cero operaciones Git de escritura (`add`, `commit`, `push`, `merge`).
- **Migración y compatibilidad SQLite verificadas (`0003_capture_distribution_and_drafts`):**
  - Migración aditiva sobre `capture_submissions` (`participation_max`, `project_max`, `assignments_max`, `exam_max`, `updated_at`), backfill seguro para entregas existentes (`2/2.5/2.5/3` en secundaria y `25/25/25/25` en preparatoria) y 4 triggers SQLite (`trg_capture_submissions_dist_bi/bu`, `trg_grade_entries_dist_bi/bu`).
  - Aplicada de forma no destructiva sobre `data/local/edugrade.db` mediante `npm run db:prepare-capture`, conservando intactos los `5` docentes, las `4` entregas previas (`2 submitted`, `2 validated`) y las `16` calificaciones existentes, y actualizando las fechas ficticias de `win_t2_prep` (`ACTIVA` vigente) sin desactivar `V29` en producción.
- **Árbol de trabajo en `feature/cap-01-02-captura-real` (control Git humano):**
  - Modificados: `package.json` (solo script `db:prepare-capture`, `0` dependencias nuevas), `drizzle/meta/_journal.json`, `src/domain/academic/{types,validations,index}.ts`, `src/db/{schema,operations,seed,index}.ts`, `src/lib/auth/teacher-portal.ts`, `src/app/maestro/page.tsx`, `src/components/maestro/TeacherAssignmentsPanel.tsx`, `docs/{07-validaciones,14-contrato-funcional-y-excel}.md` y `.agents/state/{DECISIONS,STATUS,BACKLOG,HANDOFF}.md`.
  - Nuevos: `drizzle/0003_capture_distribution_and_drafts.sql`, `drizzle/meta/0003_snapshot.json`, `src/domain/academic/{distribution,excel-paste}.ts`, `src/db/{teacher-capture,prepare-capture-scenario}.ts`, `src/app/api/maestro/captura/[assignmentId]/route.ts`, `src/app/maestro/captura/[assignmentId]/page.tsx`, `src/components/maestro/TeacherCaptureWorkspace.tsx`, `src/domain/academic/__tests__/distribution-and-paste.test.ts` y `src/db/__tests__/teacher-capture.test.ts`.
  - Restricciones verificadas contra `53e031e`: `0` cambios en `src/app/demo/**`, `src/proxy.ts`, `src/lib/auth/{server,dal,account-service}.ts`; `0` colores hexadecimales arbitrarios en componentes `.tsx`; `0` datos personales reales.
- **Evidencia de gates técnicos independientes del Orquestador:**
  - `npm run lint` (`exit 0`), `npx tsc --noEmit` (`exit 0`), `npm test` (**`56/56 PASS`** en `6` suites, `0` SKIP/XFAIL) y `npm run build` (`exit 0`).

## Siguientes bloques pendientes de autorización

- **Validación manual humana (`GOV-02`):** Prueba visual e interactiva en navegador local (`http://localhost:3000/maestro`) por el usuario y decisión de commit en `feature/cap-01-02-captura-real`.
- **Etapa 3 — Revisión administrativa conectada (`REV-01` y `REV-02`):** Sujeta a validación manual de `CAP-01`/`CAP-02` y autorización explícita de Usuario + ChatGPT.
