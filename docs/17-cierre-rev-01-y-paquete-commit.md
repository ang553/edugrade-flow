# 17. Cierre aceptado de REV-01 y paquete de publicación

Fecha: 2027-01-01. Rama `feature/rev-01-revision-administrativa`, baseline `77b3638`. El usuario autorizó registrar la aceptación humana, crear el commit y subirlo a esa rama. Se conservaron A/B/C/D, sus datos y antecedentes. No se autoriza merge a main. El identificador definitivo y la referencia publicada se verifican en Git al concluir el push.

## Resultado y aceptación

| Bloque | Función real | Evidencia / aceptación |
|---|---|---|
| A | Bandeja y detalle con entregas persistidas, filtros, IDs separados e Inglés completo | QA técnico y revisión visual reportada por el usuario |
| B | Validación individual con permisos, reglas académicas, versión y transacción | QA y prueba manual de persistencia reportada |
| C | Selección explícita; validar el subconjunto elegible confirmado, exclusiones/conflictos y rollback | Flujo funcional probado manualmente; Ángel revisó la vista ficticia y confirmó colores/mensajes entendibles |
| D | Consulta/edición ordinaria de ventanas existentes, aislamiento por nivel y disponibilidad temporal coherente | QA técnico aprobado; Ángel confirmó acceso al formulario, calendario al seleccionarlo y cambios claros |

Último ajuste: Editar ventana lleva al formulario montado, enfoca su región y muestra Edición en curso con contexto. Respeta movimiento reducido. La lectura de fechas usa español y UTC explícito sin fracciones; inputs y payload mantienen la precisión original. Las fechas se configuran: los ejemplos de meses no determinan semestres cursados.

La aceptación humana anterior fue reportada expresamente por el usuario al solicitar este cierre. No se extiende a pruebas manuales no mencionadas, ni equivale a E2E automatizado. La vista HTML ficticia permanece externa y excluida del commit; no se validaron entregas locales para producirla.

## Verificación final

- `npm run lint`: exit 0.
- `.\node_modules\.bin\tsc.cmd --noEmit --incremental false`: exit 0.
- `npm test`: **157/157 PASS en 14 suites**, sin SKIP/XFAIL, exit 0. Bases temporales ficticias; TEMP/TMP de la sesión.
- `npm run build -- --webpack`: exit 0, incluidos tipos y rutas dinámicas.
- `git diff --check` y revisión de archivos nuevos: sin whitespace final ni conflictos.
- 13 pruebas nuevas de lectura española, offsets/medianoche UTC, precisión/roundtrip, null, calendario inválido y zona local distinta.
- Presentación C verificada mediante HTML SSR y vista aislada de 4 escenarios ficticios con el componente real y CSS del proyecto. La vista no contiene scripts ni conexión a la aplicación, no está dentro del repositorio y no forma parte del commit.
- Foco/scroll/picker/cancelación/movimiento reducido no tienen E2E. Se registra únicamente la aceptación manual reportada del formulario/calendario y la claridad de los cambios; no se afirma prueba manual adicional de movimiento reducido.
- En el cierre técnico anterior se comprobó igualdad del hash del archivo y de las 13 tablas académicas. Al iniciar este cierre autorizado se volvió a consultar, sin escrituras: **7 entregas, 25 calificaciones, 5 validadas y 2 enviadas**. Integridad ok, 0 incidencias FK. La conservación de este encargo se compara con el archivo existente a su inicio.
- No seed, reset, limpieza, preparación ni migraciones sobre la base local. No se validaron nuevas entregas para capturas o ejemplos.

La diferencia de puntuación entre versiones ICU se resolvió ensamblando formatToParts; no se modificaron instantes, conversiones de entrada ni reglas de validación.

Para registrar la aceptación y publicar solo cambia documentación. Se reutilizan los gates técnicos existentes y se comprueban diff completo, archivos nuevos, privacidad, inventario y estado de la base; no se repiten suite, lint, TypeScript ni build sin cambios funcionales que lo justifiquen.

## Guía de revisión visual entregada y aceptación recibida

Ángel completó la revisión pendiente y el usuario la aceptó en su instrucción de cierre. La siguiente guía se conserva como referencia, no como gate humano todavía pendiente.

1. Secretaría abre `http://localhost:3000/admin/ventanas`, pulsa Editar ventana donde la política lo permita y comprueba desplazamiento, foco/contexto y fechas españolas UTC.
2. Escribe en un control sin confirmar: el foco no debe volver al encabezado. Cancela y vuelve a editar; no debe abrirse el calendario automáticamente. Con movimiento reducido, el desplazamiento debe ser inmediato.
3. Abre la vista HTML ficticia entregada en chat: comprueba verde «2 validadas · 1 ya validada», verde de ya validadas, amarillo de revisión y rojo de fallo técnico; despliega los motivos. Esta vista no representa acciones ejecutadas.
4. No hace falta guardar ventanas ni validar entregas de la aplicación para revisar estos ajustes visuales.

## Límites vigentes

- Solo ventanas existentes y operaciones ordinarias en contexto activo. Closed no se edita/reabre; vencimiento no se elude extendiendo o quitando fechas. Una active vencida solo puede cerrarse conservando fechas.
- Reaperturas/extensiones vencidas requieren decisión y auditoría pendientes. No existe AuditException conectado.
- B/C permiten validar administrativamente una entrega enviada con trimestre activo aunque cierre la ventana docente. Validar no determina que sus notas sean aprobatorias.
- El resumen del lote es feedback de pantalla; los estados sí persisten. No es una bitácora histórica de operaciones de lote ni actualización en vivo.
- Se mantiene el modelo legado de tres periodos compartidos por ciclo. Semestres, matrícula histórica versionada y continuidad/promoción no están implementados ni autorizados por el cierre UX.
- REV-02 y exportación Excel real no implementados; Documentos permanece Demo.

## Inventario explícito autorizado para commit

**45 archivos**: únicamente fuentes, pruebas ficticias y documentación. Incluye el trabajo A/B/C/D y el diagnóstico que ya estaban sin commit, no solo el último ajuste.

- `.agents/state/BACKLOG.md`
- `.agents/state/DECISIONS.md`
- `.agents/state/HANDOFF.md`
- `.agents/state/STATUS.md`
- `README.md`
- `docs/16-diagnostico-y-plan-rev-01.md`
- `docs/17-cierre-rev-01-y-paquete-commit.md`
- `src/app/admin/page.tsx`
- `src/app/admin/revision/[submissionId]/not-found.tsx`
- `src/app/admin/revision/[submissionId]/page.tsx`
- `src/app/admin/revision/page.tsx`
- `src/app/admin/ventanas/page.tsx`
- `src/app/api/admin/revision/[submissionId]/route.ts`
- `src/app/api/admin/revision/[submissionId]/validar/route.ts`
- `src/app/api/admin/revision/route.ts`
- `src/app/api/admin/revision/validar-lote/preview/route.ts`
- `src/app/api/admin/revision/validar-lote/route.ts`
- `src/app/api/admin/ventanas/[windowId]/route.ts`
- `src/app/api/admin/ventanas/route.ts`
- `src/app/maestro/page.tsx`
- `src/components/admin/AdminBatchValidation.tsx`
- `src/components/admin/AdminCaptureWindows.tsx`
- `src/components/admin/AdminReviewDetail.tsx`
- `src/components/admin/AdminReviewInbox.tsx`
- `src/components/admin/AdminValidateSubmissionButton.tsx`
- `src/components/layout/Sidebar.tsx`
- `src/db/__tests__/admin-capture-windows.test.ts`
- `src/db/__tests__/admin-review.test.ts`
- `src/db/__tests__/admin-validation-batch.test.ts`
- `src/db/__tests__/admin-validation.test.ts`
- `src/db/admin-capture-windows.ts`
- `src/db/admin-dashboard.ts`
- `src/db/admin-review.ts`
- `src/db/admin-validation-batch.ts`
- `src/db/admin-validation.ts`
- `src/domain/academic/__tests__/admin-batch-result-presentation.test.ts`
- `src/domain/academic/__tests__/admin-capture-windows.test.ts`
- `src/domain/academic/__tests__/window-display.test.ts`
- `src/domain/academic/admin-batch-result-presentation.ts`
- `src/domain/academic/admin-capture-windows.ts`
- `src/domain/academic/admin-review.ts`
- `src/domain/academic/admin-validation-batch.ts`
- `src/domain/academic/window-display.ts`
- `src/domain/academic/window-presentation.ts`
- `src/lib/auth/teacher-portal.ts`

## Exclusión y revisión de privacidad

No incluir bases SQLite ni WAL/journal, backups, `.env.local`, credenciales configuradas, `usuarios.md`, referencias privadas/Excel, `data/local/`, `data/private/`, `screenshots/private/`, `UX_REFERENCE/`, dependencias, cachés o artefactos de build.

Los patrones de ignore protegen datos locales, backups, entornos y referencias privadas. Se revisó el diff y cada ruta candidata, incluyendo archivos sin seguimiento, con comparación de secretos configurados sin mostrarlos. Las credenciales constantes de tests son explícitamente ficticias y no habilitan la base local.

La vista HTML de prueba se entrega fuera del repositorio; no añadirla ni copiar datos locales para reproducirla. El staging del cierre se limita a este inventario explícito, tras revisar estado/diff; no añadir indiscriminadamente el directorio. La verificación final del commit y de la rama remota confirma el paquete publicado.

## Descripción del commit de cierre

Título sugerido: `feat: conectar revisión administrativa y ventanas de captura`.

Conecta bandeja/detalle reales, validación individual y por lote con controles transaccionales y gestión ordinaria de ventanas. Unifica disponibilidad temporal y mejora el acceso al editor y la lectura UTC sin modificar cifras originales. Verificado con 157 pruebas, lint, TypeScript y build; aceptación humana reportada y registrada.

La autorización de commit/push procede de la instrucción explícita del usuario posterior a la aceptación visual. El cierre no incluye merge a main, semestres, REV-02 ni Excel.
