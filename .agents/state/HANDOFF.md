# EduGrade Flow — Handoff del cierre aceptado de REV-01

## Cierre vigente — aceptación y publicación autorizada, 2027-01-01

- **Aceptación humana reportada:** Ángel confirmó que Editar ventana lleva al formulario, el calendario abre al seleccionarlo y los cambios son claros. Revisó la vista ficticia del lote y aprobó la comprensión de colores/mensajes. Se cierra el pendiente visual, sin inventar cobertura E2E ni pruebas manuales adicionales.
- **Git:** rama `feature/rev-01-revision-administrativa`, baseline `77b3638`. El usuario autoriza commit y push de los 45 archivos de REV-01 inventariados en docs/17; no merge a main. Consultar `git log -1` y la referencia remota para el identificador final de publicación.
- **QA:** evidencia existente 157/157 pruebas en 14 suites, lint/TypeScript/build Webpack exit 0. Este cierre cambia solo documentación; no se repiten esos gates. Revisión del diff, archivos nuevos, privacidad y paquete de publicación.
- **Datos al iniciar este cierre:** 7 entregas/25 calificaciones, 5 validadas/2 enviadas; integridad ok/FK sin incidencias, consulta exclusivamente de lectura. Conservar el archivo existente sin preparación, migraciones ni escrituras académicas.
- **Publicado en el paquete:** consulta real A, validación individual B, lote transaccional C, ventanas ordinarias D y ajustes finales de presentación/foco/fechas UTC. Base, backups, credenciales, privados y HTML ficticio externo excluidos.
- **Límites y continuación:** no reaperturas/extensiones vencidas con auditoría, modelo semestral/matrícula histórica, REV-02 ni Excel real. Sin E2E de navegador; aceptación humana reportada y pruebas técnicas son evidencias distintas. El próximo bloque requiere definición/autorización; no implementarlo como parte del cierre.

## Registro anterior — ajustes finales, 2027-01-01

- **Baseline/Git:** `feature/rev-01-revision-administrativa` @ `77b3638`; trabajo A/B/C/D y documentación conservados. Sin staging, commit, push ni merge. Inventario y preparación documental del futuro commit en `docs/17-cierre-rev-01-y-paquete-commit.md`.
- **Último ajuste:** `AdminCaptureWindows.tsx` desplaza/enfoca región de edición después del montaje, identifica Edición en curso/nivel/periodo y respeta movimiento reducido. Nuevo `window-display.ts` muestra fechas españolas UTC sin fracciones; conserva input/payload con precisión original. Trece pruebas nuevas verifican formato, offsets/medianoche, roundtrip, calendario inválido y otra zona local. No hay meses fijos ni semestre inferido.
- **QA root final, exit 0:** lint global, TypeScript sin incremental, **157/157 tests en 14 suites sin SKIP/XFAIL** (TEMP/TMP de artefactos), build Webpack, diffcheck y revisión de nuevos/privacidad. Fuente funcional modificada únicamente en el editor y helper; servicios, reglas, esquema, dependencias y formatos de envío intactos.
- **Lote visual:** verde/amarillo/rojo/resumen/detalles ya implementados. Pendiente que el usuario los vea. Vista HTML aislada de 4 casos ficticios, desde componente real/CSS, entregada en chat fuera del repositorio; sin scripts ni conexión a la aplicación. No se crearon validaciones locales para capturas o ejemplos.
- **Base:** hashes de archivo y 13 tablas académicas idénticos al inicio; 7 entregas/25 notas, 5 validadas/2 enviadas, ventanas y validaciones manuales conservadas. Integridad ok/FK sin incidencias. No seed/reset/limpieza/preparación/migración sobre ella; fixtures exclusivamente temporales.
- **REV-01:** A bandeja/detalle; B validación individual; C lote elegible transaccional; D ventanas ordinarias existentes. Cierre técnico aprobado; A/B/C funcionales tienen reportes manuales previos. Aceptación visual de la presentación C y ajustes D pendiente. Sin E2E de foco/scroll/picker/cancelación/movimiento reducido ni auditoría/reapertura/REV-02/Excel/modelo semestral. La consulta histórica no equivale a matrícula versionada por semestre.
- **Primera acción humana:** en `http://localhost:3000/admin/ventanas`, Editar ventana donde se permita; comprobar foco/desplazamiento, contexto, lectura española UTC, cancelar y volver a abrir. No hace falta guardar. Abrir la vista ficticia entregada en chat para colores y detalles sin validar entregas locales. No iniciar otro bloque ni Git de escritura sin instrucción.

## Registro anterior — presentación C y REV-01-D

## Cierre técnico vigente — 2027-01-01

- **Git:** `feature/rev-01-revision-administrativa` @ `77b3638`; 41 pendientes (9 tracked modificados, 32 nuevos, incluido A/B/C/diagnóstico). Historia y trabajo previo conservados; sin staging, commit, push ni merge. C funcional probado por el usuario con 2 nuevas validadas y 1 ya validada persistentes; presentación nueva y D pendientes de aceptación humana.
- **Lote:** resumen primero, verde para todas validadas/ya validadas sin problemas, amarillo para exclusiones/conflictos, rojo para fallos técnicos; detalles/motivos desplegables accesibles. Solo cambia presentación, incluidos avisos 4xx frente a red/5xx; servicios/resultados/parsers de B/C intactos.
- **Ventanas:** `/admin/ventanas`, GET `/api/admin/ventanas`, PATCH `/api/admin/ventanas/[windowId]`, navegación real. Configurado vs efectivo, fechas UTC opcionales, calendario estricto, versiones, confirmación y permisos también dentro de transacción. Solo ventanas existentes, ciclo/trimestre activos: locked → active, fechas antes del vencimiento, active → closed con fechas originales. UPDATE condicionado a una ventana; no cambia otro nivel ni capturas/periodos.
- **Bloqueo conservador:** closed no se edita/reabre. Ventana vencida no puede activarse ni cambiar/extender/quitar fechas; active vencida solo puede cerrarse sin alterar sus fechas. No hay AuditException ni vía de elusión. Pendiente decidir cómo autorizar extensiones vencidas con motivo/historial; no implementarlo sin aprobación específica.
- **Lectores:** dashboard y portal comparten presentación sobre el evaluador docente existente; límites inclusivos de apertura/cierre, motivo temporal y estados configurados visibles. Captura habilitada cuenta canEditCapture; enviada/validada permanece bloqueada. B/C siguen validando administrativamente con ventana cerrada y trimestre activo. Refresco al navegar/recargar, revalidación al escribir; no live push.
- **QA root final, exit 0:** lint global; TypeScript sin incremental; **144/144 tests, 13 suites, sin SKIP/XFAIL** (TEMP/TMP de artefactos); build Webpack con tipos finales; ESLint selectivo tras último cambio de fixture; diffcheck y auditoría de nuevos/privacidad. Nuevos: 8 casos SSR/presentación, 21 dominio y 14 D persistido, con snapshots completos/reopen, aislamiento, permisos/API, fechas/vencimiento, concurrencia dos conexiones, trigger/API 500, guardado/envío docente y regresión B/C. Primera pasada corrigió tipo Date y setup ficticio; timeout de teardown resuelto sin omitir el fallo SQLite ni reducir aserciones, eliminando retención del error en matcher. Global reproducida aprobada.
- **Base local:** mismo hash de archivo y 13 tablas que baseline del bloque; 7 entregas/25 filas, 5 validadas/2 enviadas. Validaciones manuales y ventanas intactas; integridad ok y 0 incidencias FK. Ningún seed/reset/limpieza/migración/preparación ni escritura de ventanas/notas sobre ella. Fixtures exclusivamente temporales ficticios.
- **Archivos:** 11 nuevos (presentación/política/helpers/tests, servicio D, página/API y UI de ventanas); 6 fuentes ampliadas (UI lote, dashboard, portal lector, páginas admin/maestro y sidebar). No cambios de esquema/deps/Vitest config/motor de captura/DAL/auth/proxy ni pruebas existentes. Root actualiza STATUS/BACKLOG/DECISIONS y plan, preservando antecedentes.
- **HTTP local sin sesión:** servidor existente `http://localhost:3000` activo con Webpack. Página ventanas 307 a login; API GET/PATCH 401; método no soportado POST de consulta 405. Sin login automatizado ni escrituras locales.
- **Límites:** HTML SSR no equivale a revisión visual de navegador. Sin E2E de controles/confirmación ni carga, sin auditoría/reaperturas excepcionales, sin REV-02 ni Excel. No continuar ni hacer Git de escritura sin instrucción.
- **Revisión humana mínima:** entrar con Secretaría en `http://localhost:3000/admin/revision`, seleccionar 2 enviadas ficticias y 1 ya validada, revisar/confirmar y comprobar verde/resumen/detalles/estados tras recarga (guarda nuevas validaciones). En `http://localhost:3000/admin/ventanas`, verificar UTC, configurado vs disponible y bloqueo de Secundaria vencida. Preparatoria permite revisar y cancelar un ajuste futuro; si se confirma un cambio ordinario, comprobar persistencia y coherencia en dashboard/portal sin alterar el otro nivel. No cerrar por ensayo: la reapertura ordinaria está bloqueada.

## Registro anterior — REV-01-C (validación por lote)

## Cierre técnico vigente — REV-01-C, 2027-01-01

- **Git:** `feature/rev-01-revision-administrativa` @ `77b3638`; 27 pendientes (6 tracked modificados y 21 nuevos, incluyendo A/B/diagnóstico). Sin staging, commit, push, merge ni cambio de rama. B probado manualmente según usuario y validación Matemáticas 1A preservada; C espera aceptación humana.
- **Resultado:** selección explícita de hasta 50 entregas en bandeja, global aunque cambien filtros, con contador de ocultas; sin entrega no seleccionable. Revisión completa/confirmación con categorías y motivos. Inglés por submissionId, siempre todo el nivel. Cancelación invalida preview pendiente y doble confirmación bloqueada; error de red ambiguo exige actualizar. Reporte persiste tras refresco y retira solo validadas/ya validadas.
- **Backend:** POSTs `/api/admin/revision/validar-lote/preview` y `/validar-lote`. Reutiliza helpersB para actor, contexto/reglas y transición. Preview SELECT-only de doble pasada; confirmación revalida admin/versiones/reglas/matrícula dentro de UNA transacción para el subconjunto elegible explícitamente confirmado. No se añaden excluidas que pasen a ser elegibles. Cabeceras+filas cambian juntas, conservando cifras/envío/capturedAt; repetición no-op mantiene autor/fecha.
- **Resultados:** validadas ahora, ya validadas, excluidas, conflictos y revertidas, sin éxito general en mixtos. Fallo técnico revierte todas las nuevas validaciones, incluso primera antes de fallar segunda; API 500 incluye reporte seguro. Conflicto de bloqueo antes de persistir 409 pide revisar; versiones obsoletas quedan fuera mientras otras vigentes pueden validarse. Se conserva historial previamente validado ante errores de lectura.
- **QA root final, exit 0:** lint global; TypeScript sin incremental; **101/101 tests en 10 suites, 0 SKIP/XFAIL**, TEMP/TMP de artefactos; build Webpack y tipos finales; ESLint del servicio tras últimos mensajes/clasificación; diffcheck y revisión de nuevos/privacidad. Typecheck temprano corrigió arrays any a Context[]. Quince tests C cubren snapshots completos/reapertura/métricas/docente, query_only, mixtos/ninguna, límites/dedup/payload/permisos/API, roster/versión/no autoampliación, repetición con otro actor/fecha, Inglés, concurrencia solapada y rollback real segunda/primera con API 500.
- **HTTP real sin sesión:** ambos POST 401 y GET 405 en rutas nuevas del servidor existente `http://localhost:3000` (Webpack). Sin login visual automatizado ni escritura académica local.
- **Base:** mismo hash del archivo y 13 tablas académicas que baseline C. 7 entregas/25 filas, 4 enviadas/3 validadas; Matemáticas 1A sigue validada con 85/92/75. quick_check=ok y 0 incidencias FK. No seed/reset/limpieza/preparación/migración local. Solo bases temporales ficticias para escrituras de prueba.
- **Archivos C:** nuevos `src/db/admin-validation-batch.ts`, `src/domain/academic/admin-validation-batch.ts`, dos rutasPOST, `AdminBatchValidation.tsx` y `admin-validation-batch.test.ts`; ampliados únicamente `admin-validation.ts` e Inbox. Cinco docs actualizados por root, historiaA/B conservada. Esquema/auth/captura/métricas/deps/demo intactos.
- **Límites:** sin E2E/aceptación visual de selección, cancelación, diálogo y refresco ni prueba de carga; concurrencia de dos conexiones comprobada. Sin snapshot histórico de matrícula ni live push. Ventanas/D, devolución/REV-02 y Excel NO implementados. No avanzar ni hacer Git de escritura sin instrucción.
- **Primera acción humana:** Secretaría entra en `http://localhost:3000/admin/revision` (login manual). Con Estado: Todos selecciona 2 enviadas ficticias y Matemáticas 1A ya validada; cambia filtro y verifica contador de ocultas, abre Revisar selección. Comprueba 2 elegibles+1 ya validada; confirma 2. Revisa reporte parcial, recarga y comprueba estados/cifras y autoría/fecha original de Matemáticas 1A. La confirmación sí cambia las dos entregas ficticias elegibles de forma persistente. No inventar errores ni preparar la base con scripts para probar exclusiones: ya se probaron en temporales.

## Registro anterior — REV-01-B (validación individual)

## Cierre técnico vigente — REV-01-B, 2027-01-01

- **Git:** `feature/rev-01-revision-administrativa` @ `77b3638`, 21 archivos pendientes (6 tracked modificados y 15 nuevos). A/diagnóstico conservados; sin staging, commit, push ni merge. Aceptación visual de A reportada por el usuario; B pendiente de aceptación humana.
- **Resultado:** detalle enviado con confirmación y `POST /api/admin/revision/[submissionId]/validar`. Admin activo/origen/JSON/payload en servidor y actor revalidado dentro de transacción write. Relee contexto, matrícula íntegra, metadatos, distribución, criterios/faltas, escala/confirmaciones y final guardado; cabecera y todas las filas se validan juntas, sin cambiar cifras/envío/capturedAt. Responsable/fecha originales se conservan ante repetición no-op.
- **Conflictos:** versión de contexto/filas independiente de ventanas, doble preview para detalle coherente; 409 pide actualizar y 422 explica inelegibilidad. Matrícula/grupo distintos se explican con conteos sin borrar/reasignar. Trimestre y ciclo activos requeridos; ventana docente cerrada permitida. Inglés siempre íntegro, incluido grupo oficial por fila.
- **Vistas:** bandeja/dashboard/panel docente leen la transición persistida al refrescar/navegar, sin live push. Dashboard mantiene filtros de activos; historia desactivada permanece en bandeja/detalle. Sin devolución, lote, edición de ventanas, REV-02 ni Excel.
- **QA root, exit 0:** lint global; TypeScript sin incremental; **86/86 tests, 9 suites, 0 SKIP/XFAIL** con TEMP/TMP de artefactos; build Webpack (incluye tipos finales); ESLint del servicio tras mensajes finales; diffcheck y revisión de nuevos. B añade14 tests con22 variantes inválidas, snapshots de conservación, persistencia al reabrir, roles/API, prep/sec/Inglés, lectura concurrente, repetición con otro actor/fecha, dos conexiones reales y rollback por trigger real. Escrituras solo en bases temporales ficticias.
- **Archivos B:** nuevos servicio `src/db/admin-validation.ts`, ruta POST `/validar`, `AdminValidateSubmissionButton.tsx`, `admin-validation.test.ts`; ampliados `admin-review.ts`, `AdminReviewDetail.tsx` y página detalle. Docs estado/decisiones/plan actualizados por root. Esquema/auth/captura/métricas/deps/demo sin cambios.
- **Base local:** hash del archivo idéntico al inicio de B; 7 entregas/25 filas, 5 submitted/2 validated. `quick_check=ok` y 0 incidencias FK al cierre. Sin operaciones de preparación, migración, limpieza o escritura académica. No se validó ninguna entrega local con herramientas.
- **Servidor local existente activo:** `http://localhost:3000`, Webpack. HTTP sin sesión: detalle 307 hacia login, GET de consulta 401/no-store, POST de validación 401 y método GET sobre `/validar` 405. No hubo login automatizado ni validación visual. No fue necesario reiniciar o iniciar otro servidor.
- **Límites:** no E2E ni aceptación de la interacción B; handlers autenticados probados en SQLite temporal. No hay snapshot histórico de matrícula; solo comparación contra lista actual. No avanzar a C/D/REV-02/Excel ni Git de escritura.
- **Primera acción concreta (UNA entrega ficticia):** entrar manualmente con Secretaría en `http://localhost:3000/login`; abrir `http://localhost:3000/admin/revision/subm_t2_math_group_1a_prep` (3 filas, enviada). Revisar cifras y distribución, pulsar Validar entrega y confirmar una vez; verificar badge/responsable/fecha y cifras; recargar bandeja/dashboard. La confirmación cambiará esa entrega ficticia de forma persistente. Si no es elegible, leer el motivo y detenerse sin corregir datos a mano.

## Registro anterior — REV-01-A (consulta administrativa)

## Cierre técnico vigente — 2027-01-01

- **Baseline:** rama `feature/rev-01-revision-administrativa`, HEAD `77b3638`. Documentación del diagnóstico conservada y ampliada; sin staging, commit, push ni merge.
- **Resultado:** bandeja `/admin/revision`, detalle por ID de entrega y API GET de consulta. Filtros de ciclo/trimestre/nivel/grupo/Inglés/docente/materia/estado/búsqueda; IDs separados y etiquetas de sin entrega/borrador/enviada. Distribución y calificaciones guardadas sin recálculo; Inglés completo con grupo oficial por fila. Historial visible aunque se desactiven docente/cuenta/asignación.
- **Acceso y alcance:** admin requerido en páginas, API y servicio; respuestas API private/no-store; ninguna acción de validación/corrección y ningún método mutante. Dashboard/sidebar enlazan a consulta; Excel sigue Demo. Captura, guardias existentes, esquema, ventanas y dependencias intactos.
- **QA independiente (todos exit 0):** lint; TypeScript sin incremental; 72/72 tests en 8 suites, sin SKIP/XFAIL, TEMP/TMP fuera de ruta sandbox con `#`; build Webpack. Nueve pruebas nuevas verifican lectura bajo query_only/fingerprints, roles/API/filtros, Inglés, historia inactiva, Secundaria con ventana cerrada y nulos/archivo ausente.
- **HTTP real sin sesión:** páginas 307 hacia login; GETs API 401/no-store; POSTs API 405. Sin login automatizado ni inspección visual en navegador.
- **Base conservada:** archivo y 13 tablas académicas con hashes iguales al inicio; 7 entregas/25 calificaciones, integridad ok/FK sin incidencias. Solo hubo preparación/escrituras de fixtures en bases temporales.
- **Gate:** IMPLEMENTADO / VALIDADO_INTEGRACION_REAL de lectura / GATE_TECNICO_APROBADO / PENDIENTE_VALIDACION_MANUAL. B/C/D, REV-02 y Excel NO implementados ni autorizados por esta entrega.
- **Primera acción:** Secretaría inicia sesión en `http://localhost:3000/login` y entra en `/admin/revision`. Consultar `/admin/revision/subm_t2_math_group_1a_prep` y `/admin/revision/subm_t2_eng_prep_a`; verificar filtros, IDs separados, 5 filas/3 grupos en Inglés y ausencia de botones de escritura. No desactivar cuentas locales para probar historia; ya se comprobó en fixtures.
- **Pendientes:** aceptación visual humana; E2E de interacción; aprobación explícita antes de B/C/D. Acuerdos futuros aprobados y límites están en DECISIONS y docs/16.

## Registro anterior — diagnóstico REV-01

## Continuidad vigente — 2027-01-01

- **Alcance autorizado:** diagnóstico/plan, actualización segura de main y rama nueva; todavía sin implementación funcional.
- **Git:** inicio limpio en `288e190`; PR #3 y merge `77b3638aa826b3ce1a95941dbfde3cc464d25406` comprobados en GitHub. `main` local actualizado con `--ff-only`; rama local nueva `feature/rev-01-revision-administrativa` desde `77b3638`. Sin reset, limpieza, commit ni push del diagnóstico.
- **Entrega:** `docs/16-diagnostico-y-plan-rev-01.md`, propuesta pendiente de aprobación. Bloques A consulta/detalle, B validación individual, C lote, D ventanas ordinarias. Aprobación separada de excepciones, REV-02 y Excel.
- **Estado real:** dashboard/cuentas y captura ya usan SQLite; revisión aún es `/demo` con estados sintéticos y mutaciones en memoria. La validación administrativa conectada no existe. `validatedAt`/`validatedBy` y estados necesarios sí existen para validación ordinaria; `AuditException` no existe.
- **Conservación:** diagnóstico de SQLite exclusivamente `readOnly`/`query_only`, 7 entregas y 25 filas. Cinco enviadas cumplen comprobación pura en memoria, sin aprobarlas ni alterar datos. Sin migraciones, seed ni scripts de preparación.
- **Verificación final de conservación:** SHA-256 del archivo SQLite y hash de las 13 tablas académicas idénticos al inicio.
- **Puntos de diseño a cerrar:** lote mixto/atomicidad, cierre de trimestre frente a cierre de ventana, cambios de matrícula tras envío y fechas vencidas/reapertura. No reutilizar `canCapture` docente como permiso para aprobar; no suplantar al docente para cargar el detalle administrativo.
- **Pendientes posponibles:** V20 sin umbral confirmado, `corrected`/correcciones auditadas de REV-02 y decisiones de Excel. El plan conserva Modern Academic y reutiliza los componentes aprobados.
- **QA de esta sesión:** inspección de Git/código/contratos, integridad y validación pura sobre lectura SQLite. Las 63 pruebas/build corresponden al cierre anterior y no se reejecutaron. Los únicos cambios nuevos son documentación.
- **Primera acción concreta:** usuario revisa el plan. Tras aprobación de implementación, preparar brief de REV-01-A para el único implementador; antes de B/C/D cerrar las decisiones aplicables. No continuar por cuenta propia a REV-02 o generación Excel.

## Registro anterior — captura y ajuste `CAP-UX-02`

## Continuidad actualizada — 2027-01-01

- **Rama:** `feature/cap-01-02-captura-real`; baseline revisado `53e031e`. El usuario autoriza revisar, crear commit y publicar esta rama; no autoriza merge ni `REV-01`.
- **Resultado del bloque:** se conserva la implementación previa de captura persistente y pegado directo. Se retiran botón/panel «Pegar desde Excel» y su estado exclusivo. Se mantiene «Validar errores» y se explica el botón existente para completar ceros en criterios de máximo cero, sin alterar su comportamiento.
- **Delegación y revisión:** un único implementador editó el componente y dos pruebas autorizadas; el orquestador inspeccionó el resultado, el trabajo previo, los archivos nuevos y reprodujo las comprobaciones completas. No se añadieron agentes QA ni validaciones visuales automatizadas.
- **QA del orquestador (todos `exit 0`):** `npm run lint`; `.\node_modules\.bin\tsc.cmd --noEmit --incremental false`; `npm test` con `TEMP`/`TMP` de esta sesión (**63/63 PASS en 7 suites, sin SKIP/XFAIL**); `npm run build -- --webpack`. Webpack evita el problema conocido de junctions de Turbopack; no se modificó `package.json` para cambiar el bundler predeterminado.
- **Datos conservados:** 5 docentes, 7 entregas y 25 calificaciones al revisar. No se ejecutaron migraciones, seed, reset, limpieza ni escrituras académicas sobre la base local; las bases usadas por tests son temporales. Las renovaciones del servidor de autenticación pueden cambiar el archivo SQLite sin modificar calificaciones.
- **Privacidad:** únicamente archivos fuente, pruebas ficticias, migración preexistente y documentación en el paquete de commit. Bases, backups, credenciales y archivos privados permanecen ignorados. Identidad de commit GitHub con correo `noreply`.
- **Aceptación manual previa reportada:** pegado por columnas, distribuciones 25/25/25/25, 0/50/0/50 y 20/30/30/20, máximos cero, borrador incompleto recuperado tras cerrar sesión, valor sobre el máximo rechazado y «Validar errores» con captura completa.
- **Estado:** `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL` de la presentación nueva. Commit/push autorizados; consultar el cierre de sesión y `git log -1` para el hash publicado.

### Pendientes importantes y primera acción

1. Abrir `http://localhost:3000/maestro` (servidor local existente con Webpack). Confirmar que no hay panel/botón «Pegar desde Excel», que `Ctrl + V` funciona sobre celdas y que la ayuda y botón de ceros conservan valores escritos.
2. Sigue pendiente E2E de navegador para pegado/botón de ceros, reintento de `POST` tras envío, concurrencia entre pestañas e integración de corrección/reenvío. Los tests de integración dependen parcialmente de ventanas semilla que vencen el 2027-03-31.
3. Secretaría consulta datos persistidos en dashboard, pero revisión/documentos siguen enlazados a `/demo`; no existe validación administrativa conectada de entregas ni exportación `.xlsx` real. No avanzar a `REV-01` sin autorización específica.

## Registro histórico — handoff del 2026-11-30

- **Fecha:** 2026-11-30
- **Rama y commit base:** `feature/cap-01-02-captura-real` @ `53e031e` (`main` actualizado con PR #2 Modern Academic)
- **Unidades completadas técnicamente:** `CAP-01` (Selección real de asignaciones, distribución de puntos por criterio y captura multi-escala) + `CAP-02` (Pegado validado desde Excel `V11`/`V12`, borradores persistentes y envío transaccional con confirmación y bloqueo).
- **Decisiones registradas:** `RULE-CAP-01` y `RULE-CAP-02` añadidas a `.agents/state/DECISIONS.md` y sincronizadas en `docs/14-contrato-funcional-y-excel.md` y `docs/07-validaciones.md`.
- **Estado de gate:** `IMPLEMENTADO` / `VALIDADO_INTEGRACION_REAL` / `GATE_TECNICO_APROBADO` / `PENDIENTE_VALIDACION_MANUAL` (sin `git add`, `commit`, `push` ni `merge`).

## Resumen técnico de `CAP-01` + `CAP-02`

1. **Distribución configurable por criterio (`RULE-CAP-01`):**
   - `src/domain/academic/distribution.ts` valida que los 4 máximos (`participation`, `project`, `assignments`, `exam`) sean `>= 0` (permitiendo `0`) y sumen exactamente `10` (`secundaria`) o `100` (`preparatoria`), sin topes institucionales fijos ni redondeos inventados.
   - `drizzle/0003_capture_distribution_and_drafts.sql` añade `participation_max`, `project_max`, `assignments_max`, `exam_max` y `updated_at` en `capture_submissions` (`UNIQUE(term_id, assignment_id)`), ejecuta backfill compatible y crea 4 triggers SQLite (`DISTRIBUTION_SUM_MISMATCH`, `CRITERION_MAX_EXCEEDED`).
2. **Pegado Excel, borradores y envíos transaccionales (`RULE-CAP-02`):**
   - `src/domain/academic/excel-paste.ts` soporta 5 columnas, 4 criterios o 1 columna; bloquea sin truncar exceso de filas (`V12`) o columnas (`V11`) y conserva literalmente valores inválidos (`"N/A"`, `"-5"`, `"120"`) para corrección explícita.
   - `src/db/teacher-capture.ts` y `/api/maestro/captura/[assignmentId]` (`GET`, `PUT`, `POST`) blindan sesión, rol `teacher`, CSRF, propiedad de asignación (`403 FORBIDDEN_ASSIGNMENT_OWNER`), vigencia de ventana por estado y fechas (`V28`, `V29`), derivación de `officialGroupId` en servidor (`RB04`), prevención de duplicados (`V13`/`V14`), guardado parcial en `draft` recuperable tras cerrar sesión, confirmación explícita (`confirmedByTeacher`) y bloqueo posterior al envío (`V21`).
3. **Interfaz Modern Academic (`/maestro` y `/maestro/captura/[assignmentId]`):**
   - Reutiliza `AppShell`, `PageHeader`, `Card`, `Alert`, `Badge`, `StatusBadge`, `Button`, `Select`, `ConfirmationDialog` y `.edu-table`, con avisos `V32`, nota de Inglés por niveles y placeholders dinámicos por nivel educativo.
   - Escenario local preparado con `npm run db:prepare-capture` conservando los `5` docentes, `4` entregas y `16` calificaciones previas en `data/local/edugrade.db`.

## Evidencia final de QA independiente del Orquestador

| Verificación | Comando / inspección | Resultado observado | Estado |
|---|---|---|---|
| Archivos protegidos / Demo | `git diff 53e031e -- src/app/demo src/proxy.ts src/lib/auth/{server,dal,account-service}.ts` | `0` diferencias | PASS |
| Tokens visuales UI | Escaneo hex en `src/components/maestro/*.tsx` y `src/app/maestro/**/*.tsx` | `0` hex arbitrarios | PASS |
| ESLint | `npm run lint` | `exit 0` (`0` errores, `0` warnings) | PASS |
| TypeScript | `npx tsc --noEmit` | `exit 0` (tipado estricto limpio) | PASS |
| Vitest | `npm test` | `exit 0` — `6` suites, **`56/56` tests PASS** (`0` SKIP/XFAIL) | PASS |
| Build producción | `npm run build` | `exit 0` — `/demo/**` estáticas (`○`); `/maestro/captura/[assignmentId]` y `/api/maestro/captura/[assignmentId]` dinámicas (`ƒ`) | PASS |

## Riesgos y decisiones abiertas para siguientes bloques

- Si el servidor `npm run dev` estaba corriendo antes del `build`/migración, conviene reiniciarlo (`Ctrl+C` → `npm run dev`) antes de la prueba manual en navegador.
- Siguen pendientes para `REV-02` / `XLSX-01`–`XLSX-02` las confirmaciones `#2`–`#6`, `#7` (alcance de edición directa `corrected`) y `#8` en `.agents/state/DECISIONS.md`.

## Primera acción concreta de continuación

1. **Validación manual humana (`GOV-02`):** Probar en `http://localhost:3000/maestro` la selección de asignaciones, distribución de criterios, pegado desde Excel, guardado/recuperación de borrador tras cerrar sesión y envío definitivo bloqueado.
2. **Tras aprobación humana:** Ejecutar commit en `feature/cap-01-02-captura-real` y solicitar autorización explícita para iniciar `REV-01` (no continuar automáticamente).
