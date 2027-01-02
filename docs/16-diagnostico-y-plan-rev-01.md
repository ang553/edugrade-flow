# 16. Diagnóstico y propuesta de REV-01

Fecha del diagnóstico: 2027-01-01. **Estado actualizado: REV-01 A/B/C/D cerrado con gate técnico y aceptación humana reportada.** Ángel completó la revisión pendiente del editor de ventanas y de colores/mensajes del lote en la vista ficticia. El usuario autoriza commit y push a la rama de REV-01, sin merge a main. No autoriza REV-02, Excel, migraciones locales ni cambios de cifras existentes. Se conserva Modern Academic. Los apartados del diagnóstico se mantienen como antecedente.

El cierre completo, los últimos ajustes de foco/lectura UTC y el inventario de publicación se registran en [docs/17-cierre-rev-01-y-paquete-commit.md](17-cierre-rev-01-y-paquete-commit.md). QA final: 157/157 pruebas en 14 suites, lint/TypeScript/build Webpack aprobados. La evidencia técnica se reutiliza porque el registro de aceptación solo modifica documentación. No se generaron nuevas validaciones locales para producir ejemplos. El modelo de semestres sigue sin implementar.

## Autorización posterior — presentación del lote y REV-01-D

El usuario reportó un lote de dos nuevas validaciones y una ya validada, persistente tras recargar. Autorizó mejorar solamente su presentación: resumen breve y detalle accesible; verde si todo está validado sin problemas, amarillo para exclusiones/conflictos y rojo para fallo técnico. El contrato y los resultados del lote se conservan.

Autorizó la gestión ordinaria de ventanas existentes según §4, con estado configurado, fechas y disponibilidad actual claramente separados, control de permisos/versiones y coherencia con captura docente. Las reaperturas con auditoría permanecen fuera del bloque. Mientras no se apruebe cómo extender una ventana ya vencida, el editor bloqueará activar o modificar sus fechas (incluido borrar el cierre para eludir el vencimiento); una ventana configurada activa y vencida solo podrá cerrarse conservando sus fechas. No se modifica el estado del trimestre, se crean ventanas ni se implementa AuditException. El tratamiento definitivo de extensiones vencidas queda pendiente de decisión e historial auditado.

Las escrituras de prueba se hacen exclusivamente en bases temporales ficticias. Se conservan A/B/C, su documentación y la base local con las validaciones manuales. Sin commit, push ni merge. Evidencia y aceptación manual de estos ajustes en STATUS/HANDOFF al cierre.

### Cierre técnico del ajuste C y REV-01-D

Resultado C con resumen, colores según situación y detalles desplegables; sin cambios de resultados o reglas de validación. Gestión D conectada en `/admin/ventanas`, con consulta y PATCH protegidos, fechas UTC estrictas, confirmación/versión/transacción y disponibilidad coherente entre lectores. Reutiliza el evaluador docente sin modificar sus reglas; las capturas enviadas siguen bloqueadas. Operaciones ordinarias y bloqueo conservador de vencimiento según el párrafo anterior. No existe reapertura auditada.

QA independiente: lint, TypeScript, **144/144 pruebas en 13 suites sin SKIP/XFAIL**, build Webpack, revisión del paquete y de privacidad aprobados. Colores/detalles comprobados mediante HTML SSR; validación visual e interactiva humana pendiente. Base local idéntica por hashes, 7 entregas/25 calificaciones y 5 validadas/2 enviadas. El alcance no incluye REV-02 ni Excel.

## Autorización posterior — REV-01-C

El usuario confirmó la validación manual persistente de Matemáticas 1A con sus calificaciones ficticias originales intactas y autorizó selección explícita en bandeja, revisión previa y validación por lote. Se reutilizan las reglas de B. Una selección mixta explica cada exclusión, valida únicamente las elegibles confirmadas y distingue resultados por entrega, sin éxito general cuando alguna no se valida. Un fallo técnico al guardar revierte todo el subconjunto elegible. Se comprueban nuevamente permisos, versiones y elegibilidad al confirmar; Inglés sigue siendo una entrega completa por nivel, independientemente del filtro de grupo oficial.

Conservar A/B, su documentación y la base local, incluida la validación manual; no usarla para escrituras de prueba. Las pruebas usan bases temporales ficticias. Se mantienen fuera ventanas, devolución/REV-02 y Excel. Sin commit, push ni merge. Evidencia de ejecución y pasos manuales de C en STATUS/HANDOFF al cierre.

### Cierre técnico de REV-01-C

Implementados selección de hasta 50 entregas completas, preview de consulta y confirmación transaccional del subconjunto revisado; reglas B compartidas, resultados por entrega y reversión atómica ante fallo. Gates independientes: lint/TypeScript, 101 pruebas en 10 suites sin SKIP/XFAIL, build Webpack y revisión del paquete aprobados. La base local y la validación manual B conservan hashes del inicio de C (7 entregas/25 calificaciones). C queda pendiente de aceptación manual; D, REV-02 y Excel siguen fuera de alcance.

## Autorización posterior — REV-01-B

El usuario reportó aceptación visual de A al revisar Español 1A e Inglés con alumnos de tres grupos oficiales, y autorizó validar individualmente entregas enviadas. El servidor debe comprobar de nuevo matrícula, distribución, criterios, escala, advertencias confirmadas y final persistido coherente dentro de una transacción que actualice cabecera y todas las filas, conserve cifras y envío original, y registre responsable/fecha. Debe detectar versión obsoleta, repetición y concurrencia sin sobrescribir la primera validación.

La revisión ordinaria requiere trimestre activo, aunque la ventana docente esté cerrada. Una discrepancia con la matrícula activa actual bloquea la operación sin borrar ni reasignar filas. No existe snapshot histórico de matrícula: detectar cambios intermedios que luego se revirtieron queda fuera del esquema actual. Validación administrativa no equivale a nota aprobatoria. Continúan excluidos lote, devolución, ventanas, REV-02 y Excel; escrituras de prueba solo en bases temporales ficticias. Sin commit, push ni merge. La evidencia final y la aceptación manual de B se registran en STATUS/HANDOFF.

## Autorización posterior del usuario — REV-01-A

El usuario aprobó la división del plan y autorizó **exclusivamente REV-01-A**, bandeja/detalle de consulta. Deben distinguirse enviada, borrador y asignación sin entrega; conservar IDs separados, Inglés íntegro con grupos oficiales e historial de docentes desactivados. No se habilitan acciones de validación o corrección. Se conservan los cambios del diagnóstico y la base local, sin commit, push ni merge.

Para etapas posteriores aprobó la política de lote mixto con rollback del subconjunto elegible, el bloqueo por cambio de matrícula sin borrar/reasignar alumnos y la revisión de entregas enviadas con trimestre activo aunque cierre la ventana docente. Reaperturas/fechas vencidas quedan para el bloque de ventanas. **No autorizó implementar B, C o D.** El texto de diagnóstico siguiente se conserva como antecedente; evidencia y estado de ejecución se registran en STATUS/HANDOFF.

### Cierre técnico de REV-01-A

Implementadas bandeja y detalle de lectura, GETs protegidos para admin y navegación Modern Academic. Se conservan estados/IDs distintos, distribución y cifras guardadas, nulos, Inglés íntegro e historial desactivado. No hay botones de validación/corrección ni cambios de estados, ventanas o esquema. Dos archivos existentes de navegación modificados y diez nuevos de servicio/DTO/UI/API/tests; detalle exacto en STATUS/HANDOFF.

QA independiente: ESLint y TypeScript exit 0; `npm test` con TEMP/TMP de artefactos, **72/72 PASS en 8 suites, sin SKIP/XFAIL**; `npm run build -- --webpack` exit 0. Las nueve pruebas nuevas usan bases ficticias temporales, reloj controlado, `query_only` y fingerprints de todas las tablas. HTTP local sin sesión: páginas 307 a login, API GET 401/private-no-store, API POST 405. No se automatizó login ni aceptación visual.

Conservación comprobada al cierre: SHA-256 de la base local y hash de sus 13 tablas académicas iguales al inicio, 7 entregas y 25 calificaciones. No seed/migraciones/preparación sobre ella ni operaciones Git de escritura. Revisión manual pendiente en `http://localhost:3000/admin/revision`, con ejemplos ficticios `subm_t2_math_group_1a_prep` y `subm_t2_eng_prep_a`; este último conserva 5 filas de 3 grupos oficiales. Detenerse tras A, sin commit/push/merge ni implementación de B/C/D.

## 1. Baseline comprobado y operaciones realizadas

- Inicio: `feature/cap-01-02-captura-real` en `288e190`, sin archivos modificados, staged ni sin seguimiento.
- GitHub confirma PR #3 integrado, con commit de merge `77b3638aa826b3ce1a95941dbfde3cc464d25406`; contiene `288e190` y su árbol coincide con la captura publicada.
- Por autorización del usuario: `git fetch origin main`, `git switch main`, `git merge --ff-only origin/main`, `git switch -c feature/rev-01-revision-administrativa`. Cada paso verificó su salida. `main` local y `origin/main` quedaron en `77b3638`.
- Rama nueva local: `feature/rev-01-revision-administrativa`, desde `77b3638`. Sin commit ni push de este diagnóstico.
- La base ignorada existente se abrió exclusivamente con SQLite `readOnly: true` y `PRAGMA query_only=ON`; no se ejecutaron migraciones, seed, scripts de preparación ni peticiones de mutación a la app.
- Datos agregados: 7 entregas, 25 calificaciones; 5 `submitted` con 15 filas y 2 `validated` con 10 filas. Las 5 enviadas cumplen la comprobación pura de distribución y completitud en memoria, sin discrepancia de grupo oficial detectada. **No se validó administrativamente ninguna entrega.** Las 2 previamente `validated` tampoco prueban que exista el flujo administrativo.
- Integridad de lectura: `PRAGMA quick_check = ok`; `foreign_key_check` sin incidencias. Los resultados de esta sesión no sustituyen una suite de REV-01.
- Conservación final comprobada: hash SHA-256 del archivo SQLite y hash de las 13 tablas académicas idénticos al inicio; siguen las 7 entregas y 25 calificaciones. Solo cambió documentación de este diagnóstico.

## 2. Historia frente a implementación actual

`docs/14` §2 describe el MVP inspeccionado en PLAN-01 y conserva afirmaciones históricas como ausencia de backend/BD/auth. Esas afirmaciones ya no describen `77b3638`. Sus contratos de entidades/estados y reglas confirmadas sí siguen siendo relevantes. `docs/15` conserva un roadmap de noviembre de 2026: mezcla requisitos de REV-01 con correcciones/excepciones de REV-02 y contiene decisiones técnicas que ya fueron aprobadas después. El backlog y STATUS/HANDOFF también incluyen registros históricos; esta propuesta no transforma sus tareas antiguas en funciones implementadas.

| Área | Evidencia actual | Falta para REV-01 |
|---|---|---|
| `/admin` | `requireAdmin`, render dinámico y `getAdminDashboardData`; catálogos activos, trimestre de referencia, ventanas, pendientes por asignación, enviadas/validadas y filas con error/duplicado desde SQLite | Acceso a revisión real, detalle y acciones; no es todavía una bandeja administrativa |
| Seguimiento | `AdminDeliveriesTracker`: alcance de trimestre o ventanas activas, filtros por nivel, grupo/nivel, materia, maestro y búsqueda sobre datos persistidos | Filtrar por IDs estables, ciclo/trimestre explícitos para revisión, enlazar a una entrega y seleccionar elegibles |
| Identificadores | `allTermRows.id` identifica la **asignación**; `persistedSubmissionsSummary.id` sí identifica `CaptureSubmission` | Exponer `assignmentId` y `submissionId` separados, nullable cuando no hay entrega. No tratar el ID de una fila del dashboard como ID de entrega |
| Cuentas | `/admin/cuentas` y API de cuentas son reales, con sesión/rol y persistencia | Reutilizar las guardias; la existencia de estos endpoints no implica que haya endpoints de revisión |
| Captura docente | `teacher-capture.ts`, GET/PUT/POST por asignación, distribución persistida, borradores, envío transaccional, confirmación de escala y bloqueo docente | Lectura y validación con autoridad administrativa propia; no suplantar a un docente ni relajar `requireTeacher` |
| Revisión demo | `/demo/admin/revision` importa `@/data`, crea `statusTemplates`, genera detalles/errores sintéticos y cambia `useState` al validar o pedir corrección | Ruta conectada, consultas y mutaciones servidor. No reutilizar la elegibilidad permisiva de la demo (`Revisar escala`/`Validada`) |
| Navegación | Dashboard enlaza a «Revisión (Demo)» y «Actas y boletas (Demo)»; sidebar administrativo solo tiene Dashboard/Cuentas | Incorporar Revisión real manteniendo explícita la demo de documentos |
| Ventanas | Tabla, fechas y restricciones docentes existen; el dashboard solo muestra estado/fechas | Edición autenticada y coherencia entre estado configurado y disponibilidad efectiva por fechas |
| Auditoría/documentos | Esquema no tiene `AuditException` ni `GeneratedDocument`; no hay servicio administrativo de validación | Excepciones y exportación quedan fuera de REV-01 ordinario |

Limitaciones concretas del dashboard que deben considerarse:

1. `orderedPathsForLevels` toma el estado almacenado; el docente sí evalúa estado y fechas con `evaluateCaptureWindowAccess`. Una ventana almacenada `active` vencida puede seguir pareciendo activa a Secretaría.
2. El porcentaje de captura cuenta filas con final no nula y determinados estados; **100 % no acredita elegibilidad**. No revalida máximos, suma, escala confirmada ni correspondencia del final persistido.
3. El resumen depende de asignaciones/docentes activos. Una cuenta desactivada puede ocultar una entrega existente; la bandeja debe partir de entregas persistidas y conservar su historial visible.
4. No hay cálculo administrativo conectado de riesgo académico V20, completitud curricular/documental V23–V26 ni exportación real. No presentar contadores de `validated` como disponibilidad automática de Actas/Boletas.

## 3. Alcance propuesto y contrato de validación

REV-01 ordinario: consultar, revisar y pasar una entrega **`submitted → validated`**, individualmente o por lote, con sus filas elegibles en `validated`. Registrar `validatedAt`, `validatedBy` y `updatedAt` en la entrega; actualizar estado/fecha de filas. Los campos necesarios ya existen: **no se prevé migración ni dependencia nueva** para ese alcance.

No incluir: devolución al maestro, edición de notas o cifras, `corrected`, reapertura de entregas validadas, excepciones de cierre, cambios a `Term.status`, exportación ni motor Excel. Una validación administrativa no significa que la calificación sea aprobatoria: una nota baja técnicamente válida y confirmada puede validarse.

Flujo propuesto:

1. Envío docente existente persiste `CaptureSubmission` y sus filas. La bandeja consulta esa entrega por su ID y muestra estado real, fecha y motivo de inelegibilidad cuando corresponda.
2. Detalle autorizado para admin muestra asignación, nivel educativo, grupo o nivel de Inglés, distribución, criterios, faltas, suma, final persistido, confirmación de escala y grupo oficial por alumno.
3. Un evaluador de elegibilidad administrativo reutiliza las validaciones puras de distribución/fila/entrega; `validateSubmissionEntries` actualmente devuelve elegibilidad de **envío**, no implementa aprobación administrativa. Añadir la precondición de estado `submitted` y el contexto administrativo.
4. Recalcular desde criterios usando la distribución **persistida de esa entrega**, sin imponer la sugerencia actual. Comprobar 100 % de alumnos esperados, sin vacíos, filas extrañas, errores, duplicados ni advertencias sin confirmar; validar relaciones, grupo oficial, escala y coincidencia del final almacenado. No corregir números ni limpiar filas automáticamente.
5. Para Inglés, mostrar el grupo oficial en cada fila y mantener la entrega indivisible por asignación/nivel. Filtrar por grupo oficial no autoriza validar solo esa fracción del nivel.
6. Servidor exige admin activo mediante `requireApiAdmin`, CSRF/JSON con `verifyJsonMutationRequest` y comprobación de actor también en el servicio. El cliente solo envía IDs y versión esperada; no decide `validatedBy`, calificaciones ni elegibilidad.
7. Releer y comprobar versión/estado/datos dentro de la transacción. Cambiar cabecera y filas conjuntamente, preservar números, asignaciones, autores originales y fechas de envío. Ante fallo, rollback. Tras éxito, refrescar revisión, dashboard y panel docente.

No utilizar el permiso docente `canCapture` para aprobar: una entrega `submitted` está bloqueada para el maestro por diseño. Cerrar la **ventana de captura** no debería impedir revisar una entrega enviada con el **trimestre activo**; modificar un trimestre `closed` sí requiere el tratamiento excepcional que se propone excluir hasta REV-02.

Recomendación para repeticiones: responder «ya validada» sin escribir otra vez ni reemplazar `validatedBy`/`validatedAt`. Una entrega modificada desde que se abrió el detalle debe devolver conflicto y exigir actualización.

Recomendación para lote mixto: excluir explícitamente cada ID no elegible con su motivo; validar el subconjunto elegible en una sola transacción. Un error técnico revierte ese subconjunto completo. Mostrar resultados diferenciados de validadas, ya validadas, excluidas y conflictos; nunca éxito genérico para elementos omitidos. No validar todas las coincidencias de un filtro sin selección y confirmación explícitas.

## 4. Ventanas: alcance y dependencia de excepciones

El backlog asigna a REV-01 edición controlada de `CaptureWindow`, aunque el roadmap original la situaba en CFG-01. En el diagnóstico original esa edición no estaba implementada; su implementación ordinaria posterior se registra en el cierre D de este documento y en STATUS/HANDOFF. `db:prepare-capture` es un script de preparación con migraciones/seed y **no sirve como acción administrativa**.

Propuesta ordinaria: editar únicamente ventanas existentes de un trimestre activo, conservando `(cycleId, termId, academicLevel)`, con transiciones documentadas `locked → active` y `active → closed`, y fechas válidas coherentes. Mantener fechas opcionales según el contrato existente; mostrar zona horaria y convertir a ISO/UTC de forma explícita. Validar cronología, rol, contexto, versión anterior y efecto sobre captura docente en servidor.

Excluir `closed → active`, modificaciones sobre trimestre cerrado y cualquier vía de reapertura excepcional hasta disponer de motivo y `AuditException`. Falta acordar el caso de extender una fecha ya vencida aunque el estado siga `active` o `locked`: recomendación conservadora, no permitir una reapertura efectiva por cambio de fecha sin auditoría. Esa decisión afecta el bloque de ventanas, no la consulta ni la validación ordinaria.

Datos locales observados, sin modificarlos: trimestre activo; Secundaria `locked` con fin `2026-02-15T23:59:59Z`; Preparatoria `active`, hasta `2027-01-14T15:14:51.275Z`. No extender vigencias ni abrir Secundaria mediante seed/migraciones para realizar esta etapa. Las pruebas de transiciones usarán otras bases ficticias temporales cuando se autorice implementar.

## 5. Bloques verificables propuestos

Todos esperan aprobación del plan; cada uno pasa revisión independiente del orquestador y aceptación visual humana. Un único implementador, sin QA adicional de navegador. Conservar `AppShell`, tokens, `PageHeader`, `FilterBar`, `Select`, `.edu-table`, `Badge`/`StatusBadge`, `SideDrawer`, `Alert` y `ConfirmationDialog`; no trasladar estilos antiguos de la demo.

| Bloque | Resultado y archivos previstos (sujetos al brief final) | Gate positivo/negativo |
|---|---|---|
| **REV-01-A — Bandeja y detalle de solo lectura** | Nuevo servicio `src/db/admin-review.ts`, evaluador `src/domain/academic/admin-review.ts`, páginas `src/app/admin/revision/page.tsx` y `src/app/admin/revision/[submissionId]/page.tsx`, componentes de bandeja/detalle. Ajustar enlaces de dashboard/sidebar y DTO para separar IDs. Filtros por ciclo, trimestre, nivel, grupo oficial, nivel Inglés, maestro, materia y estado; ninguna mutación | Una enviada aparece con cifras y distribución reales; borrador/no enviada no se puede validar; filtros no inventan filas; detalle de Inglés mantiene grupos oficiales y lote completo; historial visible aunque se desactive un docente; 401/403/404 correctos; cero escrituras al consultar |
| **REV-01-B — Validación individual** | Servicio transaccional administrativo y `POST /api/admin/revision/[submissionId]/validar`; conectar botón, confirmación y mensajes de conflicto del detalle. Guardias existentes sin cambios | `submitted` completa cambia cabecera y todas sus filas, conservando cifras; actor/fecha en servidor y persistencia tras reabrir conexión. Rechazar pendientes, texto/rango/suma inválidos, final inconsistente, advertencia no confirmada, IDs ajenos, periodo cerrado y versión obsoleta; rollback sin filas a medias; repetición sin reescribir historial |
| **REV-01-C — Validación por lote** | `POST /api/admin/revision/validar-lote`, mismo evaluador/servicio de transición y UI de selección con resumen explícito. Límites de tamaño y deduplicación de IDs | Lote de varias elegibles confirmado persiste; lote mixto devuelve motivo por excluida y solo cambia elegibles; error técnico revierte el subconjunto; doble clic/peticiones concurrentes no duplican ni alteran autor original; nadie con rol teacher puede invocarlo |
| **REV-01-D — Ventanas ordinarias y coherencia del dashboard** | Servicio/API de edición de ventanas, control discreto en UI aprobada y ajuste de estado efectivo por fechas en dashboard. Sin nuevo esquema, cierre de trimestre ni excepciones | Abrir/cerrar ventana del nivel elegido no modifica el otro nivel; fechas persisten y guardias docentes reaccionan inmediatamente. Rechazar fechas inválidas/invertidas, actor no admin, cambios de identidad de ventana, contexto cerrado, versión obsoleta y reaperturas que requieren auditoría |

Dependencias: A → B → C. D requiere resolver su política de vencimiento/reapertura y puede desarrollarse después de A sin bloquear B/C. No crear un quinto bloque de cambios funcionales fuera del alcance para «cerrar» Excel o REV-02.

## 6. Decisiones y bloqueos reales

**Antes de mutaciones, aprobar estas recomendaciones operativas:**

- Política de lote mixto y rollback descrita en §3; el contrato permite rechazar o excluir, pero no elige una de las dos.
- Alcance ordinario sobre trimestre activo, con revisión permitida aunque la ventana docente cierre, y rechazo de excepciones. Si se exige validar/modificar periodos cerrados en REV-01, la ausencia de `AuditException` bloquea ese alcance y requiere autorización adicional de esquema/auditoría.
- Cambios de matrícula/grupo después del envío: propuesta, comparar con la lista activa actual conforme al contrato de captura y rechazar inconsistencias sin borrar/reasignar filas; no existe snapshot histórico de matrícula en `CaptureSubmission`. Una política basada en matrícula histórica requeriría diseño/datos adicionales.
- Para D, decidir el tratamiento de fechas vencidas y los límites de reapertura. No implementar un editor genérico que evite V21/V22.

**Posponibles sin bloquear el núcleo de REV-01:**

- Confirmación #3 de `docs/14`: separar `suspiciousLowThreshold` (configuración existente de V31) del umbral aprobatorio/riesgo V20. Mantener la escala configurada y su confirmación actual; posponer V20 si no se aprueba el umbral. No inventar `70` ni usar la advertencia de escala como reprobación.
- Confirmación #7 de edición directa `corrected`: pertenece a REV-02. Borradores ya están resueltos por RULE-CAP-02.
- Confirmaciones #2, #4, #5, #6 y #8 (redondeos de documentos, firmante de Inglés, corte de boleta, conducta/CURP y plantillas) y DT-03 de librería Excel: corresponden a XLSX-01/02.
- DT-04-E2E: no impide unitarias/integración con Vitest ya aprobado; seleccionar herramienta antes de añadir dependencias o automatización de navegador. GOV-02 mantiene validación visual humana.
- DT-05 de remediación global de dependencias: fuera del bloque salvo vulnerabilidad concreta que impida operar con seguridad; no instalar/actualizar paquetes durante este diagnóstico.

## 7. QA futuro y riesgos de conservación

- Archivos de pruebas previstos: `src/domain/academic/__tests__/admin-review.test.ts` (elegibilidad), `src/db/__tests__/admin-review.test.ts` (consulta, servicios y API) y `src/db/__tests__/admin-capture-windows.test.ts` (bloque D), más regresión de las suites existentes afectadas. Sin E2E ni dependencias nuevas por defecto.
- Probar en bases temporales ficticias, con reloj controlado y hash/conteos de la base local preservados. No usar `data/local/edugrade.db` como fixture ni ejecutar scripts de preparación para abrir ventanas.
- Reproducir regresiones de captura: borrador/reingreso, bloqueo post-envío, ambos niveles, máximo cero, Inglés transversal, grupo oficial derivado, duplicados y advertencias confirmadas. Mantener las guardias de cuentas desactivadas.
- Nuevas negativas administrativas: 401, teacher 403, CSRF/origen/JSON, IDs inexistentes/repetidos, entrega sin alumnos o incompleta, fuera de contexto, datos manipulados, matrícula cambiante, falta de distribución legacy, inconsistencia de final, confirmación de escala, lote vacío/mixto, repetición y concurrencia.
- Verificar transacción de cabecera/filas y rollback mediante fallo controlado; números y autoría de envío permanecen idénticos. No ocultar datos por desactivar cuentas ni marcar la fracción de un nivel de Inglés como entrega completa.
- Ventanas: límites exactos de fecha, zona horaria, persistencia, separación Secundaria/Preparatoria, rechazo de reaperturas y alineación dashboard/docente. No confundir ventana cerrada con trimestre cerrado.
- Revalidar servidor al confirmar, no confiar en etiquetas `Completo`, porcentaje 100, selección cliente o una consulta previa. Los registros legacy sin distribución válida se muestran con bloqueo y diagnóstico; no aplicar backfill automático.
- Al implementar: lint, TypeScript, suite pertinente/completa según riesgo, build Webpack y diff/privacidad. No introducir nuevas librerías. Las pruebas existentes que dependen de fechas semilla hasta 2027-03-31 necesitan estabilizar reloj antes de que venzan.
- Evidencia anterior: 63/63 en 7 suites, lint/TypeScript/build Webpack aprobados en el cierre de CAP. No se reejecutaron aquí: el diagnóstico no cambió código funcional y evita ejecutar migraciones/seed internos de las suites.

## 8. Primera acción tras aprobación

Preparar el brief de REV-01-A con el alcance y archivos exactos, pruebas de lectura/permisos y exclusión explícita de mutaciones. Antes de B/C, cerrar las decisiones operativas de §6. Antes de D, cerrar la política de ventanas. No avanzar automáticamente a REV-02 ni Excel.

Fuentes principales inspeccionadas: `AGENTS.md`; `.agents/state/{STATUS,HANDOFF,BACKLOG,DECISIONS}.md`; skill de orquestación; `docs/03`, `05`, `07`, `12`, `14` y `15`; `src/db/{admin-dashboard,teacher-capture,schema,relations}.ts`; `src/domain/academic/{validations,distribution,capture-windows}.ts`; `src/lib/auth/dal.ts`; páginas administrativas, componentes de seguimiento, sidebar y revisión demo; pruebas existentes de dashboard, captura, dominio y autenticación.
