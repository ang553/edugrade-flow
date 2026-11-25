# 15. Roadmap técnico de implementación real y evidencia de portafolio

**Estado:** consolidado en Fase 1 (`PLAN-01`); listo para revisión y aprobación de decisiones técnicas previas a Fase 2.  
**Fecha de referencia:** 24 de noviembre de 2026.  
**Contrato base:** `docs/14-contrato-funcional-y-excel.md` (junto con `docs/03-requerimientos.md`, `docs/05-modelo-datos.md`, `docs/07-validaciones.md`, `docs/12-ai-ui-rules.md` y `docs/13-reglas-confirmadas-y-mapa-excel.md`).  
**Finalidad:** trazar el plan de ingeniería verificable en 5 etapas para transformar el MVP visual simulado en una aplicación real con persistencia, control de acceso, validaciones en servidor y exportación `.xlsx` fiel, manteniendo estricto cumplimiento de privacidad (100 % datos ficticios) y valor demostrable de portafolio.

---

## 1. Principio rector de ejecución

1. **Vertical Slice E2E antes que amplitud cosmética:** priorizar un recorrido funcional completo de punta a punta con un conjunto acotado y coherente de datos ficticios (configuración base → captura real → validación administrativa → descarga real de `.xlsx`) antes de construir pantallas secundarias de mantenimiento masivo.
2. **Cero sobreingeniería:** aprovechar la arquitectura monolítica modular de **Next.js 16 (App Router)** ya presente en el repositorio, manteniendo lógica pura de dominio desacoplada para compartir reglas exactas entre cliente, servidor y pruebas.
3. **Gobernanza estricta de decisiones:** ninguna librería nueva (ORM, base de datos, autenticación, motor Excel o runner de pruebas) se da por aprobada en este documento; se presentan opciones sobrias y criterios objetivos sujetos a decisión explícita de **Usuario + ChatGPT** antes de modificar `package.json`.
4. **Invariantes visuales y de privacidad:** conservar íntegramente el diseño sobrio, institucional y en español (`docs/12-ai-ui-rules.md`) y la prohibición absoluta de incorporar datos escolares reales o libros `.xlsx` privados.

---

## 2. Plan técnico en 5 etapas

---

### Etapa 1: Datos y persistencia

Establece los cimientos de integridad relacional, el motor puro de reglas académicas (`V01`–`V32`) y los datos semilla ficticios coherentes, eliminando las divergencias detectadas en `src/types/academic.ts` y `src/data/`.

#### Funcionalidades a implementar
* Motor puro de dominio en TypeScript (cálculo de `finalGrade`, validación de escalas `1–10` y `0–100`, detección de advertencias `scale_warning`, validador de bloques pegados desde Excel y evaluador de elegibilidad de documentos).
* Esquema relacional completo según la sección 3 de `docs/14-contrato-funcional-y-excel.md` (`User`, `SchoolCycle`, `Term`, `CaptureWindow`, `GradeScale`, `OfficialGroup`, `Student`, `Teacher`, `Subject`, `EnglishLevel`, `EnglishLevelEnrollment`, `TeacherAssignment`, `CaptureSubmission`, `GradeEntry`, `AuditException`, `GeneratedDocument`).
* Seed determinista y 100 % ficticio que corrija las inconsistencias actuales (sin mezclar niveles educativos en inglés y con sumas válidas en secundaria y preparatoria).
* Gestión administrativa mínima para Secretaría: consulta/edición de ventanas de captura por `ciclo + trimestre + nivel educativo` y consulta estructurada de catálogos y asignaciones docentes (`RF01`–`RF08`, `RF24`, `RF25`).

#### Dependencias
* Aprobación de **Decisión Técnica DT-01** (motor de base de datos y capa de acceso/ORM) y **DT-04** (runner de pruebas unitarias).
* Confirmación de negocio **#1** y **#3** de `docs/14` (o parametrización explícita en `GradeScale` para topes por criterio en secundaria y umbral de `scale_warning` en preparatoria).

#### Tareas / paquetes agrupados
* **`DOM-01` — Motor puro de dominio y validaciones académicas:** tipos canónicos, cálculo `V08`, validadores de fila/entrega (`V04`–`V12`, `V30`–`V31`), validador de ventanas (`V01`–`V03`, `V28`–`V29`) y reglas de elegibilidad de documentos (`V23`–`V26`).
* **`DB-01` — Esquema persistente, constraints e inicialización ficticia (seed):** migración inicial con claves foráneas, índices `UNIQUE(cycleId, termId, studentId, subjectId)`, `UNIQUE(cycleId, studentId)` en inscripciones activas de inglés, invariante XOR de `TeacherAssignment` y script reproducible de seed ficticio.
* **`CFG-01` — Configuración operativa de ventanas y catálogos base (Secretaría):** lectura desde BD en paneles y control real de estado `locked | active | closed` y fechas por nivel educativo (`CaptureWindow`).

#### Criterios de aceptación verificables
* La base de datos rechaza por constraint cualquier intento de insertar dos `GradeEntry` para el mismo `(cycleId, termId, studentId, subjectId)` o inscribir un alumno en dos `EnglishLevel` activos del mismo ciclo.
* Ningún alumno de `preparatoria` puede quedar inscrito en un `EnglishLevel` de `secundaria` ni viceversa.
* El cambio de estado de una `CaptureWindow` realizado por Secretaría persiste tras reiniciar el servidor de desarrollo.

#### Pruebas necesarias (positivas y negativas)
* **Positivas:** cálculo exacto en secundaria (`1–10`) y preparatoria (`0–100`); ejecución idempotente del seed ficticio; apertura independiente de ventana para preparatoria manteniendo secundaria bloqueada.
* **Negativas:** rechazo de valores negativos (`V06`), texto no numérico (`V05`), suma `> 10` en secundaria o `> 100` en preparatoria (`V07`, `V30`), `TeacherAssignment` con ambos `officialGroupId` y `englishLevelId` nulos o ambos poblados, y duplicado en `GradeEntry` (`V13`, `V14`).

#### Riesgos y decisiones pendientes
* **Riesgo:** codificar reglas rígidas de secundaria antes de confirmar el desglose exacto de los 4 criterios para sumar `10`. *Mitigación:* parametrizar límites en `GradeScale` y funciones puras de `DOM-01`.
* **Pendientes:** `DT-01`, `DT-04` y confirmaciones de negocio `#1`, `#3`.

#### Evidencia para portafolio
* Diagrama entidad-relación verificable contra migraciones reales, módulo de reglas de negocio puras cubierto por pruebas unitarias y explicación técnica de cómo se modeló el caso transversal de Inglés por niveles sin perder el grupo oficial.

---

### Etapa 2: Autenticación y captura real

Sustituye el selector simulado `/demo` y la tabla fija de `/demo/maestro/captura` por sesiones reales por rol y captura conectada a base de datos para todas las asignaciones del docente.

#### Funcionalidades a implementar
* Inicio y cierre de sesión con credenciales locales ficticias para cuentas `admin` y `teacher`, protegiendo rutas y mutaciones en servidor.
* Panel del maestro alimentado desde `TeacherAssignment` reales del ciclo activo, mostrando estado real de cada entrega (`Pendiente`, `En borrador`, `Enviada`, `Corrección solicitada`, `Validada`) y estado de la `CaptureWindow` correspondiente a su nivel educativo.
* Pantalla de captura dinámica por asignación (`officialGroup` para materias ordinarias o `englishLevel` para Inglés), con aviso obligatorio de escala (`V32`), pegado desde Excel validado (`V11`, `V12`), confirmación explícita `scaleConfirmed` (`V31`) y guardado/envío transaccional en servidor (`CaptureSubmission` + `GradeEntry`).

#### Dependencias
* `DOM-01`, `DB-01` y `CFG-01` aprobados.
* Aprobación de **Decisión Técnica DT-02** (estrategia de autenticación y sesión).
* Confirmación de negocio **#7** (alcance de guardado parcial en `draft`).

#### Tareas / paquetes agrupados
* **`AUTH-01` — Autenticación por rol y guardias de autorización en servidor:** login en español, sesión segura HTTP-only, protección de rutas `/maestro/**` y `/admin/**` (conservando o redirigiendo limpiamente la demo según se acuerde) y helpers de verificación de rol y propiedad de `TeacherAssignment`.
* **`CAP-01` — Selector real de asignaciones y tabla de captura multi-escala:** carga dinámica de alumnos activos del grupo oficial o del nivel de inglés; soporte completo de secundaria (`1–10`) y preparatoria (`0–100`) sin truncados silenciosos; nota informativa cuando la asignación es Inglés por nivel (`RB04`).
* **`CAP-02` — Pegado validado desde Excel y envío transaccional:** parser estricto de bloques/columnas pegadas (`V11`, `V12`), persistencia transaccional que deriva `officialGroupId` desde `Student` en el servidor y bloquea edición posterior al pasar a `submitted`.

#### Criterios de aceptación verificables
* Un maestro autenticado solo visualiza y puede mutar sus propias `TeacherAssignment`; cualquier petición forjada hacia otra asignación devuelve `403`.
* Si la `CaptureWindow` de secundaria está `locked` o `closed`, tanto la UI como el servidor rechazan el guardado/envío de asignaciones de secundaria (`V01`–`V03`, `V28`), mientras que preparatoria `active` sí permite capturar.
* Al enviar una captura de `EnglishLevel`, cada `GradeEntry` queda almacenado con el `officialGroupId` real de su alumno y con `englishLevelId` poblado.

#### Pruebas necesarias (positivas y negativas)
* **Positivas:** login como `teacher`, captura completa de materia ordinaria en preparatoria y de nivel de inglés en secundaria, confirmación de `scale_warning`, envío exitoso y persistencia verificada tras recargar sesión.
* **Negativas:** intento de envío con alumnos en `pending`, con celdas no numéricas pegadas desde Excel, con filas pegadas excedentes (`V12`), con `scale_warning` sin `scaleConfirmed`, intento de re-editar una entrega ya `submitted`, e intento de acceso cruzado entre docentes o sin sesión (`401`/`403`).

#### Riesgos y decisiones pendientes
* **Riesgo:** desalineación entre el orden visual de alumnos en Excel del maestro y el orden en pantalla al pegar. *Mitigación:* orden determinista por `listNumber` / `fullName` visible en tabla y resumen previo/inmediato de filas afectadas al pegar.
* **Pendientes:** `DT-02` y confirmación `#7`.

#### Evidencia para portafolio
* Comparativa directa entre captura repetitiva en formularios individuales vs. pegado tabular validado con doble barrera cliente/servidor y control real de permisos por asignación y ventana educativa.

---

### Etapa 3: Revisión administrativa conectada

Conecta el panel y la bandeja de Secretaría a las entregas reales persistidas, habilitando el ciclo cerrado de revisión, devolución para corrección, validación y excepciones auditadas.

#### Funcionalidades a implementar
* Dashboard administrativo con indicadores reales calculados desde base de datos: grupos y alumnos activos, entregas pendientes por maestro/materia/nivel de inglés (`V16`–`V19`), capturas con error o advertencia de escala, alumnos en riesgo (`V20`) y disponibilidad real de Actas y Boletas.
* Bandeja de revisión administrativa conectada a `CaptureSubmission` y `GradeEntry` reales (eliminando `statusTemplates`), con filtros por ciclo, trimestre, nivel educativo, grupo oficial, nivel de inglés, maestro, materia y estado.
* Acciones administrativas persistentes: validación individual y validación masiva restringida estrictamente a entregas elegibles (`submitted` sin errores ni pendientes), solicitud de corrección (`submitted → correction_requested` con motivo obligatorio visible para el maestro) y flujo de excepción sobre trimestres cerrados o entregas validadas registrando `AuditException` (`RF09`, `RB02`, `V21`, `V22`).

#### Dependencias
* Etapa 1 y Etapa 2 completadas.
* Confirmaciones de negocio **#3** (umbral `V20` de bajo promedio) y **#7** (alcance de corrección directa en excepción vs. reapertura al docente).

#### Tareas / paquetes agrupados
* **`REV-01` — Dashboard operativo y bandeja de revisión sobre datos reales:** consultas agregadas reales, filtros combinados, vista de detalle alumno por alumno con desglose de criterios y validación individual/en lote en servidor.
* **`REV-02` — Flujo de corrección solicitada y bitácora de excepciones (`AuditException`):** devolución con observaciones al docente, reenvío docente verificable y autorización administrativa en cierres/registros validados con trazabilidad obligatoria (`quién`, `cuándo`, `motivo`, `estado previo/nuevo`).

#### Criterios de aceptación verificables
* Una captura enviada por un maestro aparece inmediatamente en la bandeja de Secretaría con sus cifras reales; si Secretaría solicita corrección, el maestro vuelve a ver habilitada esa entrega con la nota administrativa, corrige y reenvía.
* La acción de validación masiva procesa únicamente entregas elegibles y rechaza o excluye explícitamente aquellas en `pending`, `correction_requested` o con errores.
* Toda modificación administrativa sobre un periodo `closed` o registro `validated` exige motivo no vacío y crea una fila verificable en `AuditException`.

#### Pruebas necesarias (positivas y negativas)
* **Positivas:** ciclo completo `submitted → correction_requested → submitted → validated`; validación en bloque de múltiples entregas completas; registro y lectura de `AuditException`.
* **Negativas:** intento de un usuario `teacher` de invocar endpoints de validación o excepción (`403`); intento de validar una entrega incompleta; intento de ejecutar excepción administrativa sin motivo (`400`).

#### Riesgos y decisiones pendientes
* **Riesgo:** confusión operativa en Inglés cuando Secretaría filtra por `OfficialGroup` vs. por `EnglishLevel`. *Mitigación:* distinguir claramente en UI la vista de **entregas por asignación** (donde Inglés aparece por nivel) y el **estado de completitud por grupo oficial** (previo al Acta).
* **Pendientes:** confirmaciones `#3` y `#7`.

#### Evidencia para portafolio
* Demostración de flujo colaborativo auditable Maestro ↔ Secretaría con máquina de estados real y trazabilidad administrativa (`AuditException`).

---

### Etapa 4: Generación real de Excel

Implementa el validador pre-documento en servidor (`V23`–`V27`) y la exportación real de archivos `.xlsx` autónomos para Actas y Boletas conforme a los contratos de `docs/14-contrato-funcional-y-excel.md`.

#### Funcionalidades a implementar
* Servicio de verificación pre-documento en servidor que comprueba cobertura al 100 % de registros `validated`/`corrected`, ausencia de errores/duplicados y consolidación transversal de Inglés por `OfficialGroup`.
* Generador en servidor de **Acta por grupo oficial y materia (`.xlsx`)** con encabezados institucionales, las 8 columnas reglamentarias, fórmula `AVERAGE` local con valor cacheado y firmas, registrando cada emisión en `GeneratedDocument`.
* Generador en servidor de **Boleta individual por alumno (`.xlsx`)** con asignaturas del grupo oficial (`Inglés` como materia ordinaria sin nivel), columnas de `I`, `II`, `III` trimestre, `Calificación ordinaria`, `Faltas`, promedios, conducta y firmas.
* Actualización de la pantalla administrativa de documentos a la granularidad real (**Actas por grupo + materia + trimestre** y **Boletas individuales por alumno**) con indicadores exactos de qué materia o alumno bloquea un documento pendiente y descarga real del binario `.xlsx`.

#### Dependencias
* Etapas 1, 2 y 3 completadas.
* Aprobación de **Decisión Técnica DT-03** (librería de generación `.xlsx` en servidor).
* Confirmaciones de negocio **#2**, **#4**, **#5**, **#6** y **#8** de `docs/14`.

#### Tareas / paquetes agrupados
* **`XLSX-01` — Validador pre-acta y exportación real de Acta `.xlsx` por grupo/materia:** consolidación de materias ordinarias e Inglés por `OfficialGroup`, construcción de libro `.xlsx` autónomo, descarga HTTP con `Content-Disposition` determinista y registro en `GeneratedDocument`.
* **`XLSX-02` — Validador pre-boleta y exportación real de Boleta individual `.xlsx`:** armado de matriz curricular trimestral por alumno, transformación de Inglés a materia ordinaria (`V26`), descarga `.xlsx` y pantalla administrativa actualizada por granularidad real.

#### Criterios de aceptación verificables
* Al descargar un Acta o Boleta generada, el archivo `.xlsx` abre limpiamente sin alertas de vínculos externos (`[1]BD`/`[2]BD` inexistentes), contiene exactamente los alumnos/materias validados y respeta las columnas y encabezados del contrato.
* En el Acta de `Inglés` de un grupo oficial (ej. `3A Secundaria`), aparecen todos los alumnos activos de `3A Secundaria` con las calificaciones que obtuvieron en sus respectivos niveles (`Nivel A`, `Nivel B`, etc.).
* En la Boleta de cualquier alumno, la fila de idioma figura únicamente como `"Inglés"` sin mencionar el nivel cursado.
* Si falta validar siquiera 1 alumno del grupo en esa materia (o 1 materia del alumno para la boleta), el endpoint rechaza la generación (`409`/`422`) detallando el faltante exacto.

#### Pruebas necesarias (positivas y negativas)
* **Positivas:** generación e inspección programática del binario `.xlsx` de un Acta ordinaria, un Acta de Inglés consolidada desde múltiples niveles y una Boleta individual; verificación de celdas de encabezado, filas, promedios, nombres de archivo y ausencia de referencias externas.
* **Negativas:** bloqueo de Acta cuando una captura está solo en `submitted` (no `validated`) o cuando un alumno del grupo oficial tiene pendiente su nivel de inglés; bloqueo de Boleta cuando existe una materia sin validar o con error; rechazo de descarga para usuarios no autenticados o con rol `teacher`.

#### Riesgos y decisiones pendientes
* **Riesgo:** diferencias de paginación o redondeo respecto al formato físico esperado por Secretaría. *Mitigación:* validar un archivo `.xlsx` generado con datos 100 % ficticios junto con el usuario antes de cerrar la etapa.
* **Pendientes:** `DT-03` y confirmaciones `#2`, `#4`, `#5`, `#6`, `#8`.

#### Evidencia para portafolio
* Archivos `.xlsx` de ejemplo generados automáticamente con datos ficticios, pruebas automatizadas que inspeccionan celdas/fórmulas del libro exportado y comparativa del proceso manual vs. generación en un clic.

---

### Etapa 5: Pruebas, seguridad y entrega

Cierra la calidad integral del sistema, sanea vulnerabilidades de dependencias, verifica controles de seguridad/privacidad y consolida la narrativa y evidencias verificables de portafolio.

#### Funcionalidades a implementar
* Suite automatizada completa: pruebas unitarias de dominio, pruebas de integración de endpoints/acciones y flujo E2E de navegador cubriendo la ruta crítica completa.
* Saneamiento de dependencias (`npm audit`), revisión de cabeceras/sesiones, validación de entradas en servidor y auditoría automatizada de ausencia de PII/archivos sensibles en el historial y árbol del repositorio.
* Documentación final de entrega: guía reproducible de levantamiento local en 1 comando (migración + seed ficticio + credenciales de prueba), actualización de `README.md` y actualización de `docs/09-caso-estudio.md` (cuando se autorice) con métricas reales medidas sobre el sistema construido.

#### Dependencias
* Etapas 1 a 4 completadas.
* Aprobación de **Decisiones Técnicas DT-04** (herramienta E2E) y **DT-05** (actualización de paquetes para remediación de `npm audit`).

#### Tareas / paquetes agrupados
* **`QA-01` — Suite E2E e integración del flujo crítico:** pruebas automatizadas de extremo a extremo (configuración → captura → corrección → validación → descarga `.xlsx`) y casos borde negativos.
* **`SEC-01` — Endurecimiento de seguridad, `npm audit` y verificación cero-PII:** actualización controlada de dependencias vulnerables, revisión de controles RBAC en todas las rutas de mutación/descarga y chequeo documental/código de datos ficticios.
* **`PORT-01` — Empaquetado reproducible de demo real y evidencia de portafolio:** capturas actualizadas del flujo real, instrucciones de evaluación rápida y cierre documental de métricas operativas verificadas.

#### Criterios de aceptación verificables
* `npm run lint`, `npx tsc --noEmit`, `npm run build` y la suite completa de pruebas unitarias/integración/E2E finalizan con exit code `0` sin `SKIP` ni `XFAIL` ocultos.
* `npm audit` sin vulnerabilidades altas/críticas abiertas (o documentadas y mitigadas si dependieran de upstream aprobado).
* Un evaluador externo puede clonar el repositorio, ejecutar la inicialización local con datos ficticios y reproducir en menos de 5 minutos la captura, validación y apertura de un Acta y Boleta `.xlsx` reales.

#### Pruebas necesarias (positivas y negativas)
* **Positivas:** corrida limpia en frío sobre base de datos nueva (migración + seed + build de producción + E2E completo).
* **Negativas:** escaneo de patrones sensibles/vínculos externos en artefactos generados y pruebas de regresión de autorización en todos los endpoints.

#### Riesgos y decisiones pendientes
* **Riesgo:** actualizaciones mayores al resolver `npm audit` que introduzcan cambios incompatibles en Next.js 16 / ESLint. *Mitigación:* ejecutar `SEC-01` en rama dedicada verificando `build`, `lint`, `tsc` y suite de pruebas.
* **Pendientes:** `DT-04` y `DT-05`.

#### Evidencia para portafolio
* Pipeline verificable de calidad, reporte técnico de arquitectura y caso de estudio respaldado por software funcional real y archivos `.xlsx` descargables.

---

## 3. Recorrido E2E prioritario (Vertical Slice) y primer bloque recomendado

### 3.1 Ruta crítica mínima priorizada

Antes de construir pantallas secundarias de administración de catálogos completos, se priorizará este hilo conductor mínimo con datos 100 % ficticios:

```text
Seed ficticio coherente (Ciclo 2025-2026, II Trimestre activo, 1 grupo Secundaria, 1 grupo Preparatoria, 1 Nivel de Inglés)
  ↓
Login real como Maestro → Selección de asignación → Captura / Pegado validado → Envío persistido en BD
  ↓
Login real como Secretaría → Revisión de la entrega real → Validación administrativa persistida
  ↓
Descarga real de Acta (.xlsx) por grupo oficial y materia (ordinaria e Inglés consolidado)
```

Una vez verificado este corte vertical, se completan en iteraciones cortas el bucle de `correccion_solicitada` + `AuditException`, la exportación de `Boleta` individual y las pantallas complementarias de configuración.

### 3.2 Primer bloque recomendado para iniciar Fase 2

Tras la aprobación de este plan y de las decisiones técnicas iniciales (`DT-01` y `DT-04`), se recomienda delegar como **primer bloque de implementación**:

1. **`DOM-01` (Motor puro de dominio + pruebas unitarias):** no requiere acoplarse aún a vistas; codifica en funciones puras verificables todas las reglas `V01`–`V32` y contratos de `ActaPayload`/`BoletaPayload`.
2. **`DB-01` (Esquema relacional + constraints + seed ficticio corregido):** materializa la persistencia real corrigiendo de raíz las cinco divergencias de datos diagnosticadas en `docs/14-contrato-funcional-y-excel.md`.

---

## 4. Decisiones técnicas pendientes de aprobación (Usuario + ChatGPT)

Ninguna de las siguientes herramientas se instalará ni asumirá como definitiva hasta contar con aprobación explícita:

| ID | Área técnica | Opciones sobrias evaluadas para Next.js 16 | Criterio de selección recomendado | Estado |
| :---: | :--- | :--- | :--- | :---: |
| **`DT-01`** | **Base de datos y ORM / acceso a datos** | **Opción A:** SQLite local (`better-sqlite3` / LibSQL) + **Prisma** o **Drizzle ORM**.<br>**Opción B:** PostgreSQL (Docker/gestionado) + **Prisma** o **Drizzle ORM**. | Para portafolio reproducible en 1 comando y piloto local, SQLite + ORM tipado con migraciones SQL explícitas minimiza fricción operativa manteniendo constraints `UNIQUE`/`FOREIGN KEY` reales y portabilidad futura a PostgreSQL. | `PENDIENTE DE APROBACIÓN` |
| **`DT-02`** | **Autenticación y sesiones por rol** | **Opción A:** Sesión propia minimalista con cookies `HttpOnly` firmadas (Web Crypto / `jose`) + hash de contraseñas (`scrypt`/`argon2`) contra tabla `User`.<br>**Opción B:** **Auth.js (NextAuth v5)** con proveedor `Credentials`. | El sistema solo tiene 2 roles internos (`admin`, `teacher`) sin OAuth social; una sesión `HttpOnly` firmada y auditable evita complejidad y dependencias innecesarias en Next.js 16. | `PENDIENTE DE APROBACIÓN` |
| **`DT-03`** | **Generación de archivos `.xlsx` en servidor** | **Opción A:** **`exceljs`** en Route Handler de Node.js (soporta anchos de columna, bordes, fuentes, celdas combinadas, configuración de página y fórmulas `AVERAGE` con resultado cacheado).<br>**Opción B:** Plantilla `.xlsx` limpia manipulada con generador OpenXML ligero. | Acta y Boleta exigen formato institucional imprimible, bordes, firmas y fórmulas básicas sin vínculos externos; debe revisarse estado de mantenimiento y salida de `npm audit` del paquete elegido antes de instalarlo. | `PENDIENTE DE APROBACIÓN` |
| **`DT-04`** | **Runner de pruebas unitarias, integración y E2E** | **Opción A:** **Vitest** (unitarias/integración en TypeScript) + **Playwright** (E2E en navegador real y verificación de descarga `.xlsx`).<br>**Opción B:** Runner nativo `node --test` + **Playwright**. | Vitest ofrece ejecución rápida con soporte directo de alias `@/*` de TypeScript; Playwright permite probar pegado tabular y descarga real de binarios `.xlsx`. | `PENDIENTE DE APROBACIÓN` |
| **`DT-05`** | **Estrategia de remediación de `npm audit`** | **Opción A:** Actualizar parches/menores compatibles de `next` (`16.2.x`), `eslint-config-next` y dependencias transitivas en una unidad dedicada verificando `build` + `lint` + `tsc`.<br>**Opción B:** Diferir actualización hasta cerrar Etapa 4 y ejecutarla dentro de `SEC-01`. | Revisar severidad y alcance real de los avisos actuales para decidir si conviene sanear antes de añadir paquetes nuevos en Fase 2 o en `SEC-01`. | `PENDIENTE DE APROBACIÓN` |
