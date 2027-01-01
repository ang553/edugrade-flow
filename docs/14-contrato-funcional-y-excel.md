# 14. Contrato funcional consolidado y especificación de documentos Excel

**Estado:** consolidado en Fase 1 (`PLAN-01`), vigente como referencia operativa para implementación real.  
**Fecha de referencia:** 24 de noviembre de 2026.  
**Fuentes contrastadas:** `docs/03-requerimientos.md`, `docs/05-modelo-datos.md`, `docs/07-validaciones.md`, `docs/12-ai-ui-rules.md`, `docs/13-reglas-confirmadas-y-mapa-excel.md` e inspección directa de `src/`.  
**Finalidad:** unificar en un solo contrato verificable el alcance funcional, las brechas reales del código actual, el modelo relacional e invariantes de integridad, las reglas de validación/estados y los contratos de entrada/salida de los archivos `.xlsx` (**Acta** y **Boleta**), separando explícitamente los acuerdos cerrados de las decisiones de negocio aún pendientes.

---

## 1. Alcance estricto del producto

EduGrade Flow resuelve exclusivamente el flujo administrativo interno de captura, revisión y emisión de calificaciones escolares en cinco pasos:

1. **Configuración académica (Secretaría/Admin):** alta y control de ciclo escolar, trimestres, ventanas de captura por nivel educativo, grupos oficiales, alumnos, materias, maestros, niveles de inglés, inscripción de alumnos a niveles de inglés y asignaciones docentes.
2. **Captura docente (Maestro):** acceso exclusivo a sus asignaciones dentro de ventanas activas, captura en tabla o pegado por bloques desde Excel, confirmación de advertencias de escala cuando aplique y envío de la entrega.
3. **Cálculo, validación y persistencia (Sistema):** cálculo automático de calificación final, ejecución de validaciones de formato, rango/escala, completitud y unicidad en cliente y servidor, y almacenamiento trazable.
4. **Revisión y control administrativo (Secretaría/Admin):** consulta filtrable de entregas pendientes, con error, duplicadas o con advertencia de escala; solicitud de correcciones al maestro; gestión de excepciones autorizadas con bitácora; validación individual o masiva únicamente de entregas elegibles.
5. **Generación de documentos en Excel (Sistema / Secretaría):** exportación real en formato `.xlsx` del **Acta de calificaciones por grupo oficial y materia** y de la **Boleta individual por alumno**, bloqueada si existen registros pendientes, inválidos o no validados.

### Exclusiones explícitas de alcance

Quedan **fuera del producto** (prohibido añadirlos sin solicitud expresa):

* Pagos, colegiaturas o control financiero.
* Módulo independiente de pase de lista diario o retardos (únicamente el total numérico de **inasistencias** por captura/trimestre forma parte del alcance).
* Módulo disciplinario independiente (únicamente el campo de **reporte de conducta** requerido por la boleta forma parte del documento).
* Exportación en PDF, firma electrónica avanzada o envío automático por correo/mensajería.
* Integración directa con Google Forms, Google Sheets o plataformas externas.
* Uso de datos reales (nombres, CURP, correos, calificaciones o libros `.xlsx` originales de la institución) en código, fixtures, pruebas o repositorio público.

---

## 2. Diagnóstico verificado del repositorio (`src/` vs. contrato)

La inspección del código actual confirma que el repositorio contiene un **MVP visual simulado** de alta fidelidad estética, pero sin persistencia ni cumplimiento íntegro del modelo de dominio:

| Dimensión | Implementado en UI demo (`src/`) | Simulado en cliente | Faltante o divergente frente al contrato |
| :--- | :--- | :--- | :--- |
| **Arquitectura, acceso y QA** | App Next.js 16 + React 19 + TypeScript + Tailwind CSS 4; rutas `/`, `/demo`, `/demo/maestro`, `/demo/maestro/captura`, `/demo/admin`, `/demo/admin/revision`, `/demo/admin/documentos`; componentes sobrios en español (`AppShell`, `Card`, `Badge`, `Button`). | Selector libre de rol en `/demo` sin sesión ni control de acceso. | Cero backend/API, cero base de datos, cero autenticación/autorización por rol y cero pruebas automatizadas (`package.json` solo define `dev`, `build`, `start`, `lint`). |
| **Configuración académica** | Lectura estática de catálogos desde `src/data/*.ts`. | Ventanas de captura predefinidas en `src/data/capture-windows.ts` (`secundaria`: `Bloqueado`, `preparatoria`: `Activo`). | No existen pantallas ni endpoints para que Secretaría configure ciclos, trimestres, ventanas, grupos, alumnos, materias, niveles de inglés ni asignaciones (`RF01`–`RF08`, `RF24`, `RF25`). `CaptureWindow` omite `cycleId`, fechas (`V29`) y el estado `closed`. |
| **Modelo de asignaciones e inglés** | Tipos base en `src/types/academic.ts` (`OfficialGroup`, `Student`, `Teacher`, `Subject`, `EnglishLevel`, `EnglishLevelStudent`, `Term`, `GradeEntry`). | Arreglos estáticos en memoria. | **Divergencia 1:** `Teacher` usa arreglos planos (`subjectIds[]`, `officialGroupIds[]`, `englishLevelIds[]`) en lugar de la entidad relacional `TeacherAssignment`, impidiendo determinar con exactitud qué materia imparte cada maestro en cada grupo o nivel.<br>**Divergencia 2:** `src/data/english-levels.ts` inscribe a los alumnos `student_010`–`student_018` (que pertenecen a grupos de `preparatoria` en `src/data/students.ts`) dentro de `english_level_b`, declarado con `level: "secundaria"`. |
| **Captura del maestro y escalas** | Tabla interactiva en `/demo/maestro/captura` con pegado por filas/columnas, suma automática, limpieza y confirmación de escala baja. | Estado local efímero (`useState`: `captureByStudent`, `isCaptureLocked`, `scaleConfirmedByStudent`) que se pierde al recargar. | **Divergencia 3:** `/demo/maestro/captura` está fijada en código a `group_1a_prep` + `subject_math_prep` (escala `0–100`, advertencia `< 60`, truncado silencioso a `"100"` si el input supera `100`); no permite seleccionar asignación docente, capturar `secundaria` (`1–10`) ni capturar niveles de inglés.<br>**Divergencia 4:** `src/data/grades.ts` contiene en secundaria (`grade_001`–`grade_008`) criterios cercanos a `9.5` cuyo `finalGrade` es un promedio (`9.5`), contradiciendo `V08` (`finalGrade = participation + project + assignments + exam`) bajo escala `1–10`. |
| **Revisión administrativa** | Bandeja en `/demo/admin/revision` con búsqueda, filtros por nivel/grupo/maestro/materia/estado, selección múltiple, detalle de alumnos, validación y solicitud de corrección. | Construye filas ciclando `statusTemplates` sobre combinaciones de `gradeEntries`, inyecta valores fuera de rango sintéticos (`demoOutOfRangeByLevel`) y muta `useState` local. | No opera sobre entregas reales enviadas por maestros, no persiste cambios de estado, no devuelve realmente la captura a la bandeja del maestro ni registra bitácora de excepciones (`V21`, `V22`). Además, `canValidateStatus` permite validar filas en `"Revisar escala"` sin verificar confirmación real en servidor. |
| **Generación de Actas y Boletas** | Pantalla `/demo/admin/documentos` con filtros, contadores y modal/tarjeta de vista previa. | Marca IDs en `generatedIds` (`useState`) sin generar ni descargar binarios `.xlsx`. | **Divergencia 5:** agrupa documentos a razón de **1 Acta y 1 Boleta por grupo oficial** (`${group.id}__acta` / `${group.id}__boleta`) y trata `status === "completo"` como equivalente a `"validado"`. El contrato exige **1 Acta por `grupo oficial + materia + trimestre`** y **1 Boleta individual por `alumno`**, habilitadas exclusivamente cuando el 100 % de calificaciones requeridas están en estado `validated`. |

---

## 3. Modelo de entidades, relaciones e invariantes de integridad

### 3.1 Catálogo de entidades canónicas

| Entidad | Propósito operativo | Campos clave y tipos lógicos |
| :--- | :--- | :--- |
| **`User`** | Identidad autenticada del sistema. | `id`, `name`, `email` (único, ficticio en entornos no productivos), `passwordHash`, `role: "admin" \| "teacher"`, `isActive`, `createdAt`. |
| **`SchoolCycle`** | Ciclo lectivo contenedor de catálogos y capturas. | `id`, `name` (ej. `"2025-2026"`), `startYear`, `endYear`, `isActive`. |
| **`Term`** | Trimestre de evaluación dentro de un ciclo. | `id`, `cycleId`, `name` (`"I Trimestre"`, `"II Trimestre"`, `"III Trimestre"`), `order: 1 \| 2 \| 3`, `status: "locked" \| "active" \| "closed"`. |
| **`CaptureWindow`** | Control de apertura/cierre de captura por nivel educativo (`RF24`, `RF25`). | `id`, `cycleId`, `termId`, `academicLevel: "secundaria" \| "preparatoria"`, `status: "locked" \| "active" \| "closed"`, `opensAt: datetime \| null`, `closesAt: datetime \| null`. |
| **`GradeScale`** | Regla de rango numérico por nivel educativo (`RF26`, `V30`). | `id`, `academicLevel` (único), `minGrade` (`1` sec / `0` prep), `maxGrade` (`10` sec / `100` prep), `decimalsAllowed: boolean`, `suspiciousLowThreshold: number \| null`. |
| **`OfficialGroup`** | Grupo escolar oficial de adscripción del alumno (`RF01`). | `id`, `cycleId`, `name` (ej. `"3A"`), `level: "secundaria" \| "preparatoria"`, `isActive`. |
| **`Student`** | Alumno inscrito en un grupo oficial (`RF02`). | `id`, `cycleId`, `officialGroupId` (FK obligatoria), `listNumber: number`, `fullName`, `curp: string \| null`, `isActive`. |
| **`Teacher`** | Perfil académico del docente vinculado a un `User` (`RF03`). | `id`, `userId` (FK única a `User` con `role = "teacher"`), `fullName`, `isActive`. |
| **`Subject`** | Asignatura curricular por nivel educativo (`RF04`, `RF05`). | `id`, `name`, `level: "secundaria" \| "preparatoria"`, `isEnglish: boolean`, `sortOrder: number`, `isActive`. |
| **`EnglishLevel`** | Agrupación transversal de captura para Inglés (`RF05`). | `id`, `cycleId`, `name` (ej. `"Nivel 4"`), `level: "secundaria" \| "preparatoria"`, `isActive`. |
| **`EnglishLevelEnrollment`** | Inscripción fija anual de alumno en un nivel de inglés (`RF06`, `RB06`). | `id`, `cycleId`, `englishLevelId`, `studentId`, `isActive`. |
| **`TeacherAssignment`** | Unidad autorizada de captura para un maestro en un ciclo. | `id`, `cycleId`, `teacherId`, `subjectId`, `officialGroupId: string \| null`, `englishLevelId: string \| null`, `isActive`. |
| **`CaptureSubmission`** | Lote/entrega operativa de una asignación en un trimestre (incluye la distribución máxima de puntos por criterio decidida por el maestro para esa asignación y trimestre). | `id`, `cycleId`, `termId`, `assignmentId`, `status: "pending" \| "draft" \| "submitted" \| "correction_requested" \| "validated"`, `participationMax: number \| null`, `projectMax: number \| null`, `assignmentsMax: number \| null`, `examMax: number \| null`, `submittedAt`, `submittedBy`, `validatedAt`, `validatedBy`, `reviewNotes`, `updatedAt`. |
| **`GradeEntry`** | Calificación individual de un alumno en materia y trimestre (`RF15`). | `id`, `submissionId`, `cycleId`, `termId`, `studentId`, `officialGroupId`, `subjectId`, `teacherId`, `englishLevelId: string \| null`, `absences: number`, `participation: number`, `project: number`, `assignments: number`, `exam: number`, `finalGrade: number`, `scaleConfirmed: boolean`, `status: "pending" \| "scale_warning" \| "error" \| "duplicate" \| "ready" \| "validated" \| "corrected"`, `capturedAt`, `updatedAt`. |
| **`AuditException`** | Bitácora obligatoria de correcciones y excepciones administrativas (`V21`, `V22`). | `id`, `targetType: "submission" \| "grade_entry" \| "capture_window"`, `targetId`, `performedBy` (`User.id` admin), `performedAt`, `reason`, `previousStateJson`, `nextStateJson`. |
| **`GeneratedDocument`** | Registro auditable de exportación `.xlsx` generada. | `id`, `type: "acta" \| "boleta"`, `cycleId`, `termId: string \| null`, `officialGroupId`, `subjectId: string \| null`, `studentId: string \| null`, `fileName`, `generatedBy`, `generatedAt`. |

### 3.2 Relaciones estructurales

```text
SchoolCycle 1 ── N Term
SchoolCycle 1 ── N CaptureWindow (única por cycleId + termId + academicLevel)
SchoolCycle 1 ── N OfficialGroup 1 ── N Student
SchoolCycle 1 ── N EnglishLevel 1 ── N EnglishLevelEnrollment N ── 1 Student
User (teacher) 1 ── 1 Teacher 1 ── N TeacherAssignment
Subject 1 ── N TeacherAssignment
TeacherAssignment 1 ── N CaptureSubmission (1 por termId) 1 ── N GradeEntry
User (admin) 1 ── N AuditException
User (admin) 1 ── N GeneratedDocument
```

### 3.3 Invariantes estrictos de integridad

1. **Regla XOR en `TeacherAssignment`:**
   * Si `Subject.isEnglish === false` (materia ordinaria): `officialGroupId IS NOT NULL` y `englishLevelId IS NULL`; además `Subject.level === OfficialGroup.level`.
   * Si `Subject.isEnglish === true` (inglés por niveles): `englishLevelId IS NOT NULL` y `officialGroupId IS NULL`; además `Subject.level === EnglishLevel.level`.
   * Solo puede existir **una asignación activa** por `(cycleId, subjectId, officialGroupId)` o `(cycleId, subjectId, englishLevelId)`.
2. **Coherencia de nivel e inscripción única en Inglés (`V15`, `RB06`):**
   * En `EnglishLevelEnrollment`, restricción `UNIQUE(cycleId, studentId)` sobre registros activos: un alumno no puede pertenecer a más de un nivel de inglés en el mismo ciclo escolar.
   * `Student.officialGroup.level` debe ser idéntico a `EnglishLevel.level` (prohibido mezclar alumnos de secundaria y preparatoria en un mismo `EnglishLevel`).
3. **Unicidad absoluta de calificación (`RB03`, `V13`, `V14`):**
   * En `GradeEntry`, restricción `UNIQUE(cycleId, termId, studentId, subjectId)` a nivel de base de datos.
   * Garantiza una única calificación por alumno, materia, trimestre y ciclo escolar, incluso si la materia es Inglés y se intenta evaluar desde niveles distintos.
4. **Inmutabilidad del grupo oficial en reportes (`RB04`, `RB05`, `V25`, `V26`):**
   * `GradeEntry.officialGroupId` se deriva **siempre** de `Student.officialGroupId` en el servidor al crear/guardar el registro; jamás lo envía libremente el cliente.
   * `GradeEntry.englishLevelId` conserva trazabilidad operativa de en qué nivel se capturó Inglés, pero el **Acta** agrupa a los alumnos por su `OfficialGroup` y la **Boleta** muestra la asignatura exactamente como `"Inglés"` (sin imprimir el nivel).

---

## 4. Reglas operativas consolidadas

### 4.1 Configuración y ventanas de captura (`V01`–`V03`, `V28`, `V29`)

* Secretaría controla independientemente el estado de cada `CaptureWindow` para la combinación `cycleId + termId + academicLevel`. Secundaria y preparatoria pueden abrirse y cerrarse en fechas distintas (`RF24`, `RF25`).
* Un maestro puede editar y enviar una `CaptureSubmission` **únicamente** cuando se cumplen simultáneamente:
  1. El usuario autenticado es el `teacherId` titular de `TeacherAssignment` (`isActive = true`).
  2. La `CaptureWindow` del nivel educativo correspondiente está en `status = "active"` y, si existen `opensAt`/`closesAt`, la fecha/hora del servidor está dentro del rango permitido (`V29`), **o bien** existe una reapertura puntual a `correction_requested` autorizada por Secretaría (`RF09`, `V21`).
  3. La entrega está en estado editable (`pending`, `draft` o `correction_requested`).

### 4.2 Captura en tabla, distribución de puntos, pegado desde Excel y cálculo (`RF10`–`RF14`, `V04`–`V12`)

* **Criterios fijos MVP (`RB08`):** `absences`, `participation`, `project`, `assignments`, `exam` y `finalGrade`.
* **Distribución máxima de puntos por criterio decidida por el maestro (`RULE-CAP-01`, confirmada el 30 de noviembre de 2026):**
  * Cada maestro configura libremente el puntaje máximo (`>= 0`, admitiendo `0`) de `participation`, `project`, `assignments` y `exam` por cada combinación `(assignmentId, termId)`, sin topes fijos institucionales por criterio y sin afectar otras materias, grupos ni trimestres.
  * La suma exacta de los cuatro máximos debe coincidir con el tope de la escala del nivel educativo: **`10` puntos en `secundaria`** y **`100` puntos en `preparatoria`** (ej. en preparatoria: `0/0/0/100`, `0/50/50/0` o `20/30/20/30`; en secundaria: `0/0/0/10` o `2/2.5/2.5/3`).
  * Los puntos obtenidos por cada alumno en un criterio no pueden superar el máximo configurado para ese criterio (`0 <= puntaje <= criterioMáx`, `V07`).
  * No se aplican redondeos inventados ni mínimos aprobatorios no confirmados.
  * Un criterio con máximo `0` requiere un `0` explícito en la fila para calcular la calificación; vacío conserva el estado pendiente. El botón «Completar con 0 criterios de 0 pts» rellena únicamente las celdas vacías de esos criterios, sin sobrescribir valores existentes.
* **Interacción de pegado docente (`CAP-UX-02`, autorizada el 1 de enero de 2027):** el usuario pega directamente sobre la celda inicial con `Ctrl + V` en rangos verticales, horizontales o rectangulares. Se retiran el botón y panel «Pegar desde Excel», conservando «Validar errores» y las validaciones `V11`/`V12`; la calificación final permanece calculada y no admite pegado.
* **Fórmula obligatoria (`V08`, `V09`):**
  ```text
  finalGrade = participation + project + assignments + exam
  ```
  `absences` debe ser numérico entero `>= 0` y **nunca se suma** a `finalGrade`. El maestro no edita `finalGrade` manualmente.
* **Pegado desde Excel (`V11`, `V12`):**
  * Soporta pegado tabular respetando el orden de columnas de captura (`inasistencias`, `participacion`, `proyecto`, `trabajos`, `examen`) o pegado sobre una columna específica siguiendo el orden de lista de alumnos activos de la asignación.
  * **Prohibido ocultar o truncar silenciosamente errores:** si una celda contiene texto no numérico (`"N/A"`, `"pendiente"`), negativos (`< 0`) o valores que provoquen una suma superior al máximo de la escala, el sistema debe conservar la evidencia visual en la celda/fila y marcar estado de **Error crítico** (`V05`, `V06`, `V07`, `V11`).
  * Si el bloque pegado contiene más filas que alumnos activos en la tabla (`V12`), el sistema debe mostrar advertencia explícita indicando cuántas filas excedentes no se aplicaron o rechazar el pegado antes de mutar datos, sin recortar en silencio.

### 4.3 Escalas por nivel educativo y severidades (`RF26`–`RF28`, `V30`–`V32`)

Toda validación de escala se ejecuta en **cliente** (respuesta inmediata en tabla) y obligatoriamente en **servidor** (antes de persistir o cambiar a `submitted`/`validated`):

| Nivel educativo | Rango válido de `finalGrade` | Aviso informativo previo (`V32`) | Advertencia confirmable (`V31`) | Error crítico bloqueante (`V30`) |
| :--- | :--- | :--- | :--- | :--- |
| **Secundaria** | `1` a `10` | Visible antes de la tabla: *"Recuerda capturar calificaciones en escala de 1 a 10 para secundaria."* (No bloquea). | No aplica por escala alta; si algún criterio falta → `pending`. | Criterio `< 0` o no numérico; `finalGrade < 1` o `finalGrade > 10` (ej. capturar `85` en vez de `8.5`). Bloquea envío. |
| **Preparatoria** | `0` a `100` | Visible antes de la tabla: *"Recuerda capturar calificaciones en escala de 0 a 100 para preparatoria."* (No bloquea). | `finalGrade` dentro de `[0, 100]` pero por debajo del umbral de sospecha de escala equivocada (ej. `8` cuando se quiso capturar `80`). Pasa a `scale_warning` y exige marca explícita `scaleConfirmed = true` del maestro para permitir envío. | Criterio `< 0` o no numérico; `finalGrade < 0` o `finalGrade > 100` (ej. suma `105`). Bloquea envío. |

### 4.4 Máquina de estados operativa

#### A. Ventana de captura (`CaptureWindow.status`)
* `locked` → `active` (Secretaría habilita captura del nivel en el trimestre).
* `active` → `closed` (Secretaría cierra captura ordinaria).
* `closed` → `active` (reapertura excepcional por Secretaría con registro obligatorio en `AuditException`).

#### B. Entrega / lote docente (`CaptureSubmission.status`)
* `pending` → `draft`: el maestro guarda avance parcial e incompleto en SQLite junto con la distribución de puntos de la asignación y trimestre, recuperable tras cerrar sesión sin equivaler al envío definitivo (`RULE-CAP-02`).
* `pending` | `draft` | `correction_requested` → `submitted`: el maestro envía la captura completa. **Precondición servidor:** 100 % de alumnos activos de la asignación tienen fila sin `pending`, sin `error`, sin `duplicate`, y toda fila en `scale_warning` cuenta con `scaleConfirmed = true`. Al pasar a `submitted`, queda bloqueada para edición libre del maestro.
* `submitted` → `correction_requested`: Secretaría detecta inconsistencia u observación y devuelve el lote con `reviewNotes` obligatorias; habilita nueva edición acotada a esa entrega.
* `submitted` → `validated`: Secretaría aprueba la entrega (individual o masivamente). Todas sus `GradeEntry` elegibles pasan a `validated`.
* `validated` → `correction_requested` (o corrección directa de excepción): permitido **únicamente** a Secretaría (`RF09`, `RB02`, `V21`), exigiendo motivo y generando registro inmutable en `AuditException` (`V22`).

#### C. Fila de calificación (`GradeEntry.status`)
* `pending`: faltan uno o más criterios obligatorios (`V04`, `V10`).
* `error`: formato inválido, valor negativo o `finalGrade` fuera del rango del nivel educativo (`V05`–`V07`, `V30`).
* `duplicate`: colisión detectada contra otra captura existente para `(cycleId, termId, studentId, subjectId)` (`V13`, `V14`).
* `scale_warning`: suma dentro de rango en preparatoria pero sujeta a confirmación explícita de escala (`scaleConfirmed = false`, `V31`).
* `ready`: criterios completos, dentro de escala (o con `scaleConfirmed = true`) y lista en lote `draft`/`submitted` pendiente de revisión administrativa.
* `validated`: revisada y aprobada por Secretaría; única fuente válida para Actas y Boletas (junto con `corrected` validado).
* `corrected`: modificada mediante excepción administrativa registrada en `AuditException` (`V22`) y validada para documentos.

### 4.5 Condiciones previas bloqueantes para generar documentos (`RB09`, `V23`–`V27`)

Ningún endpoint ni acción de interfaz puede emitir un archivo `.xlsx` si falla cualquiera de estas verificaciones en servidor:

1. **Para generar Acta (`cycleId + termId + officialGroupId + subjectId`):**
   * Existen y están activos el ciclo, trimestre, grupo oficial y materia (del mismo nivel educativo que el grupo).
   * El grupo oficial tiene al menos 1 alumno activo.
   * **Cobertura 100 % validada (`V23`):** todos los alumnos activos de `OfficialGroup` poseen exactamente un `GradeEntry` para `(cycleId, termId, subjectId)` con estado `validated` o `corrected`.
   * **Consolidación transversal de Inglés (`V25`):** si `Subject.isEnglish === true`, el servidor reúne las calificaciones `validated`/`corrected` de todos los alumnos activos de ese `OfficialGroup` sin importar en qué `EnglishLevel` hayan sido capturadas; si un solo alumno del grupo oficial aún tiene su nivel de inglés en `pending`, `submitted` (sin validar), `correction_requested`, `error` o sin inscripción, **el Acta del grupo oficial se bloquea indicando el detalle faltante**.
2. **Para generar Boleta individual (`cycleId + studentId [+ corte trimestral]`):**
   * Existen el ciclo, el alumno y su `OfficialGroup`.
   * Se determinan todas las materias activas curriculares correspondientes a su grupo oficial (materias ordinarias asignadas al grupo + `Inglés`).
   * **Cobertura 100 % validada (`V24`, `V26`):** para cada trimestre exigido por el corte de emisión, el alumno posee calificación `validated` o `corrected` en el 100 % de sus materias, con cero materias pendientes, cero errores críticos y cero duplicados.

---

## 5. Contratos de documentos Excel (`.xlsx`)

### 5.1 Reglas de seguridad, privacidad y autonomía técnica

Basado en `docs/13-reglas-confirmadas-y-mapa-excel.md`:

* **Prohibición absoluta:** jamás incorporar al repositorio el archivo privado de referencia ni reutilizar hojas con rangos con nombre externos (`[1]BD`, `[2]BD`).
* **Generación autónoma:** el servidor construye cada `.xlsx` desde cero (o sobre una plantilla institucional limpia, 100 % ficticia y libre de vínculos externos versionada en el proyecto) inyectando datos validados desde la base de datos.
* **Fórmulas seguras:** cuando el formato incluya fórmulas de hoja de cálculo (como `AVERAGE` para promedios), el generador debe escribir únicamente fórmulas locales a la misma hoja y almacenar también el valor cacheado calculado en servidor para que visores sin recálculo muestren el resultado exacto.

### 5.2 Contrato de salida 1: Acta por grupo oficial y materia (`.xlsx`)

* **Granularidad:** 1 archivo `.xlsx` (1 hoja `ACTA`) por combinación `cycleId + termId + officialGroupId + subjectId` (`RF20`, `RF22`).
* **Parámetros de entrada (`ActaRequest`):**
  ```ts
  type ActaRequest = {
    cycleId: string;
    termId: string;
    officialGroupId: string;
    subjectId: string;
  };
  ```
* **Contrato de datos (`ActaPayload`):**
  ```ts
  type ActaStudentRow = {
    listNumber: number;        // 1..N en orden oficial de lista
    studentId: string;
    studentFullName: string;   // Apellidos / nombre completo (ficticio en demo/portafolio)
    absences: number;          // Entero >= 0
    participation: number;
    project: number;
    assignments: number;
    exam: number;
    finalGrade: number;        // Calculado y validado en escala del nivel
  };

  type ActaPayload = {
    documentTitle: "Reporte de calificaciones";
    institutionName: string;   // Nombre institucional (ficticio en repositorio público)
    cycleName: string;         // Ej. "2025-2026"
    termName: string;          // Ej. "II Trimestre"
    academicLevel: "secundaria" | "preparatoria";
    officialGroupName: string; // Ej. "3A"
    subjectName: string;       // Si isEnglish=true, siempre "Inglés" (nunca "Nivel X")
    teacherFullName: string;   // Titular de la asignación (ver decisión pendiente #4 en Inglés multinivel)
    issuedAtIsoDate: string;   // YYYY-MM-DD (sin depender exclusivamente de volátil TODAY() sin cache)
    rows: ActaStudentRow[];    // 100 % de alumnos activos del grupo oficial
    groupAverage: number;      // Promedio de finalGrade de las filas activas
    signatures: {
      principalLabel: "Dirección";
      teacherLabel: "Firma del Maestro(a)";
    };
  };
  ```
* **Estructura de hoja observada (`ACTA`):**
  1. **Encabezado institucional y metadatos:** título `Reporte de calificaciones`, nombre del plantel, `Maestro`, `Materia`, `Grupo` (grupo oficial), `Periodo` (trimestre), `Ciclo escolar` y `Fecha`.
  2. **Tabla principal (8 columnas exactas en orden):**
     `| # | Alumno | Inasistencias | Participación | Proyecto | Trabajos | Examen | Calificación |`
  3. **Resumen inferior:** celda de **Promedio** de la columna `Calificación` (`AVERAGE` sobre el rango dinámico `H<filaInicio>:H<filaFin>`).
  4. **Pie de firmas:** líneas y etiquetas para **Dirección** y **Maestro**.
* **Convención de nombre de archivo:**
  `acta_<ciclo>_<trimestre>_<nivel>_<grupo>_<materia>.xlsx` en minúsculas ASCII sin acentos ni espacios (ej. `acta_2025-2026_t2_sec_3a_ingles.xlsx`).
* **Validaciones bloqueantes previas:** `V23`, `V25`, `V27` (ver sección 4.5).

### 5.3 Contrato de salida 2: Boleta individual por alumno (`.xlsx`)

* **Granularidad:** 1 archivo `.xlsx` (1 hoja `BOLETA`) por `cycleId + studentId` (`RF21`, `RF22`).
* **Parámetros de entrada (`BoletaRequest`):**
  ```ts
  type BoletaRequest = {
    cycleId: string;
    studentId: string;
    upToTermOrder?: 1 | 2 | 3; // Según regla de corte confirmada (ver decisión pendiente #5)
  };
  ```
* **Contrato de datos (`BoletaPayload`):**
  ```ts
  type BoletaSubjectRow = {
    subjectId: string;
    subjectName: string;          // "Inglés" aparece como materia ordinaria sin nivel (RB05, V26)
    term1Grade: number | null;
    term2Grade: number | null;
    term3Grade: number | null;
    ordinaryGrade: number | null; // Promedio/calificación ordinaria de la asignatura
    term1Absences: number | null;
    term2Absences: number | null;
    term3Absences: number | null;
  };

  type BoletaPayload = {
    documentTitle: "Boleta interna";
    institutionName: string;
    cycleName: string;
    issuedAtIsoDate: string;
    student: {
      id: string;
      fullName: string;
      curp: string | null;        // Ficticia en demo/portafolio; opcionalidad sujeta a decisión #6
      officialGroupName: string;
      academicLevel: "secundaria" | "preparatoria";
    };
    subjects: BoletaSubjectRow[]; // Todas las materias curriculares activas del grupo oficial
    averages: {
      term1Average: number | null;
      term2Average: number | null;
      term3Average: number | null;
      ordinaryGeneralAverage: number | null;
      totalAbsencesTerm1: number | null;
      totalAbsencesTerm2: number | null;
      totalAbsencesTerm3: number | null;
    };
    conductReport: string | null; // Campo documental (sin módulo disciplinario separado)
    minimumPassingNote: string | null; // Leyenda institucional según nivel (ver decisión #3)
    signatures: {
      principalLabel: "Dirección";
      guardianLabel: "Nombre y firma del Padre o Tutor";
    };
  };
  ```
* **Estructura de hoja observada (`BOLETA`):**
  1. **Encabezado:** título `Boleta interna`, datos generales del `Alumno`, `CURP` (si aplica), `Grupo` (oficial), `Ciclo escolar` y `Fecha`.
  2. **Matriz de asignaturas:** columna `Asignatura` (con `Inglés` integrado como materia normal), bloques de `I`, `II` y `III` trimestre para calificaciones, columna `Calificación ordinaria`, y columnas de `Faltas` por `I`, `II` y `III` trimestre.
  3. **Fila de promedios:** promedios verticales por trimestre y promedio ordinario general.
  4. **Secciones inferiores:** bloque de `Reporte de conducta`, nota de calificación mínima aprobatoria (cuando corresponda al nivel) y espacios de firma de **Dirección** y **Padre o Tutor**.
* **Convención de nombre de archivo:**
  `boleta_<ciclo>_<nivel>_<grupo>_<identificador_alumno>.xlsx` sanitizado (ej. `boleta_2025-2026_sec_3a_alumno-01.xlsx`).
* **Validaciones bloqueantes previas:** `V24`, `V26`, `V27` (ver sección 4.5).

---

## 6. Reglas confirmadas vs. Decisiones de negocio y formato pendientes

### 6.1 Resumen de reglas cerradas (no negociables en implementación)

* Cinco pasos exclusivos del flujo; dos roles activos (`admin` y `teacher`).
* Ventanas de captura independientes por `ciclo + trimestre + nivel educativo` (`secundaria` y `preparatoria`).
* Escalas validadas en cliente y servidor: `secundaria` (`1–10`) y `preparatoria` (`0–100`).
* Criterios fijos MVP: `finalGrade = participation + project + assignments + exam`; `absences` no suma.
* Distribución máxima de puntos por criterio (`participation`, `project`, `assignments`, `exam`) decidida libremente por cada maestro por `(assignmentId, termId)`, sin topes fijos institucionales por criterio (`>= 0`), con suma obligatoria de `10` en `secundaria` y `100` en `preparatoria`, y validación `0 <= puntaje <= máximo del criterio` sin redondeos inventados.
* Persistencia real de borradores parciales (`draft`) en SQLite recuperables tras cerrar sesión, separada del envío definitivo transaccional (`submitted`) con confirmación explícita y bloqueo posterior de edición.
* Unicidad estricta por `cycleId + termId + studentId + subjectId`.
* Inglés capturado por `EnglishLevel` del mismo nivel educativo, reportado por `OfficialGroup` en Acta y mostrado como `"Inglés"` en Boleta.
* Salidas exclusivas `.xlsx` autónomas sin vínculos externos y generadas solo sobre datos `validated`/`corrected`.

### 6.2 Decisiones abiertas que requieren confirmación (Usuario + Institución)

Los siguientes ocho puntos **no deben inventarse ni asumirse silenciosamente en código definitivo**; cualquier parámetro provisional deberá aislarse en configuración explícita hasta su confirmación:

| # | Tema pendiente | Discrepancia / contexto verificado | Impacto técnico |
| :---: | :--- | :--- | :--- |
| **1** | **[RESUELTA EN `RULE-CAP-01`] Distribución máxima por criterio en Secundaria (`1–10`) y Preparatoria (`0–100`)** | Confirmado el `2026-11-30`: no existen topes fijos institucionales por criterio; cada maestro decide el máximo (`>= 0`) de Participación, Proyecto, Trabajos y Examen por `(assignmentId, termId)` sumando exactamente `10` en secundaria y `100` en preparatoria (con decimales permitidos y sin redondeos inventados). | Implementado en `DOM-01` (`distribution.ts`), migración `0003` y `CAP-01`/`CAP-02`. |
| **2** | **Redondeo, decimales y fórmula de `Calificación ordinaria`** | La plantilla de referencia contiene fórmulas de promedio, pero no está documentado cuántos decimales se muestran ni la regla de redondeo (truncado, redondeo comercial `.5` hacia arriba o condicional a aprobación) para promedios de Acta, trimestres de Boleta y `Calificación ordinaria`. | Motor de cálculo y fórmulas/formatos numéricos en `.xlsx`. |
| **3** | **Umbral de advertencia de escala en Preparatoria y mínimo aprobatorio por nivel** | `V31` ejemplifica advertencia cuando se captura `8` en lugar de `80` (típico `<= 10`), mientras `/demo/maestro/captura` advierte en `< 60`; por otro lado, `V20` y la boleta de referencia mencionan `70` como mínimo aprobatorio. Debe separarse y confirmarse: (a) umbral de **posible error de escala** (`scale_warning`) y (b) umbral **aprobatorio institucional** para secundaria (`6` vs `7`) y preparatoria (`60` vs `70`), así como si la leyenda `"La calificación mínima aprobatoria es 70"` cambia en secundaria. | Validación `V31`, reporte de riesgo `V20` y pie de Boleta `.xlsx`. |
| **4** | **Docente titular/firmante en el Acta de Inglés consolidada** | Un `OfficialGroup` (ej. `3A Secundaria`) reúne alumnos inscritos en distintos `EnglishLevel` impartidos potencialmente por maestros diferentes, pero el encabezado y pie del Acta tienen un campo `Maestro` y una línea de firma docente. Definir si aparece coordinación de inglés, lista de docentes participantes o titular designado. | `ActaPayload.teacherFullName` y bloque de firma en `XLSX-01`. |
| **5** | **Emisión de Boleta en trimestres intermedios (`I` o `II` Trimestre)** | Confirmar si Secretaría emite boletas parciales tras validar el `I` o `II` Trimestre dejando en blanco los trimestres futuros aún `locked`, o si la Boleta solo se emite al cierre de los tres trimestres. | Precondición `V24` y columnas `null`/vacías en `XLSX-02`. |
| **6** | **Origen de `Reporte de conducta` y obligatoriedad de `CURP` en Boleta** | Sin crear un módulo independiente de disciplina, confirmar si `Reporte de conducta` es texto breve opcional capturado por Secretaría/titular o espacio en blanco para llenado físico, y si `CURP` es obligatoria u opcional para desbloquear `V24`. | Modelo `Student`, formulario administrativo y `BoletaPayload`. |
| **7** | **Alcance de edición directa administrativa en excepciones (`corrected`)** | *(Borrador parcial docente `draft` en SQLite confirmado e implementado en `RULE-CAP-02` el `2026-11-30`).* Permanece por confirmar para `REV-02` si Secretaría, además de devolver a `correction_requested`, puede editar directamente una cifra en excepción (`corrected`) dejando `AuditException`. | Flujo de excepciones (`REV-02`). |
| **8** | **Diseño definitivo de plantillas `.xlsx` e impresión** | Confirmar si el libro inspeccionado en `docs/13` representa el diseño definitivo de Secretaría, cómo debe escalar el número de filas cuando un grupo tiene más o menos de 34 alumnos y los ajustes de página (Carta/Oficio, orientación, márgenes). | Maquetación de hojas en `XLSX-01` y `XLSX-02`. |
