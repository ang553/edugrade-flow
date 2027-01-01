import { describe, expect, it } from "vitest";
import {
  applyDistributionToScale,
  applyExcelPastePatches,
  parseAndValidateAnchoredGridPaste,
  type CurrentStudentCaptureDraftRow,
} from "../index";

describe("CAP-UX — Pegado directo estilo Excel anclado en celdas de captura (Ctrl + V)", () => {
  const studentIds = ["stu_1", "stu_2", "stu_3", "stu_4"] as const;

  function buildInitialRows(): CurrentStudentCaptureDraftRow[] {
    return [
      {
        studentId: "stu_1",
        absences: "1",
        participation: "15",
        project: "20",
        assignments: "20",
        exam: "25",
        scaleConfirmed: false,
      },
      {
        studentId: "stu_2",
        absences: "0",
        participation: "2",
        project: "2",
        assignments: "2",
        exam: "2",
        scaleConfirmed: true, // Calificación baja 8 previamente confirmada
      },
      {
        studentId: "stu_3",
        absences: "2",
        participation: "",
        project: "",
        assignments: "",
        exam: "",
        scaleConfirmed: false,
      },
      {
        studentId: "stu_4",
        absences: "0",
        participation: "25",
        project: "25",
        assignments: "25",
        exam: "25",
        scaleConfirmed: false,
      },
    ];
  }

  it("1. distribuye pegado vertical (N × 1) desde la fila 1 o una fila intermedia conservando saltos intermedios vacíos sin tocar otras columnas ni filas", () => {
    const scale = applyDistributionToScale("preparatoria", {
      participation: 25,
      project: 25,
      assignments: 25,
      exam: 25,
    });
    const initialRows = buildInitialRows();
    const existingMap = Object.fromEntries(
      initialRows.map((r) => [r.studentId, r]),
    );

    // Copiar 3 celdas verticales en Excel (incluye \r\n final de Excel) sobre Participación de stu_1
    const verticalFromFirst = parseAndValidateAnchoredGridPaste({
      rawText: "10\r\n10\r\n8\r\n",
      anchorStudentId: "stu_1",
      anchorField: "participation",
      studentIds,
      scaleOrLevel: scale,
      existingRowsByStudentId: existingMap,
    });

    expect(verticalFromFirst.canApply).toBe(true);
    expect(verticalFromFirst.appliedRowsCount).toBe(3);
    expect(verticalFromFirst.appliedColsCount).toBe(1);
    expect(verticalFromFirst.appliedCellsCount).toBe(3);
    expect(verticalFromFirst.targetColumns).toEqual(["participation"]);
    expect(verticalFromFirst.targetStudentIds).toEqual([
      "stu_1",
      "stu_2",
      "stu_3",
    ]);

    const updated1 = applyExcelPastePatches(
      initialRows,
      verticalFromFirst.patches,
    );
    expect(updated1.map((r) => r.participation)).toEqual([
      "10",
      "10",
      "8",
      "25", // stu_4 intacto
    ]);
    // Columnas no tocadas permanecen intactas
    expect(updated1[0].absences).toBe("1");
    expect(updated1[0].project).toBe("20");
    expect(updated1[0].exam).toBe("25");
    // stu_2 fue modificado en un criterio -> reinicia scaleConfirmed = false
    expect(updated1[1].scaleConfirmed).toBe(false);

    // Pegado vertical empezando en fila intermedia (stu_2) con celda intermedia vacía ("20\r\n\r\n24\r\n")
    const verticalFromSecondWithBlank = parseAndValidateAnchoredGridPaste({
      rawText: "20\r\n\r\n24\r\n",
      anchorStudentId: "stu_2",
      anchorField: "exam",
      studentIds,
      scaleOrLevel: scale,
      existingRowsByStudentId: existingMap,
    });

    expect(verticalFromSecondWithBlank.canApply).toBe(true);
    expect(verticalFromSecondWithBlank.targetStudentIds).toEqual([
      "stu_2",
      "stu_3",
      "stu_4",
    ]);

    const updated2 = applyExcelPastePatches(
      initialRows,
      verticalFromSecondWithBlank.patches,
    );
    expect(updated2[0].exam).toBe("25"); // stu_1 intacto
    expect(updated2[1].exam).toBe("20");
    expect(updated2[2].exam).toBe(""); // celda vacía intermedia preservada sin correr filas
    expect(updated2[3].exam).toBe("24");
  });

  it("2. distribuye pegado horizontal (1 × M) desde una columna de criterio rellenando únicamente las columnas contiguas de ese alumno", () => {
    const scale = applyDistributionToScale("preparatoria", {
      participation: 20,
      project: 30,
      assignments: 20,
      exam: 30,
    });
    const initialRows = buildInitialRows();
    const existingMap = Object.fromEntries(
      initialRows.map((r) => [r.studentId, r]),
    );

    // Pegar 1 × 4 desde Participación del alumno 3 (stu_3)
    const horizontal = parseAndValidateAnchoredGridPaste({
      rawText: "18\t25\t20\t28\r\n",
      anchorStudentId: "stu_3",
      anchorField: "participation",
      studentIds,
      scaleOrLevel: scale,
      existingRowsByStudentId: existingMap,
    });

    expect(horizontal.canApply).toBe(true);
    expect(horizontal.appliedRowsCount).toBe(1);
    expect(horizontal.appliedColsCount).toBe(4);
    expect(horizontal.appliedCellsCount).toBe(4);
    expect(horizontal.targetColumns).toEqual([
      "participation",
      "project",
      "assignments",
      "exam",
    ]);
    expect(horizontal.rowValidations.stu_3.status).toBe("ready");
    expect(horizontal.rowValidations.stu_3.finalGrade).toBe(91);

    const updated = applyExcelPastePatches(initialRows, horizontal.patches);
    expect(updated[2]).toEqual({
      studentId: "stu_3",
      absences: "2", // intacto (no sumado a 91)
      participation: "18",
      project: "25",
      assignments: "20",
      exam: "28",
      scaleConfirmed: false,
    });
    // Otros alumnos intactos
    expect(updated[0]).toEqual(initialRows[0]);
    expect(updated[1]).toEqual(initialRows[1]);
    expect(updated[3]).toEqual(initialRows[3]);
  });

  it("3. distribuye pegado rectangular (N × M) recalculando finalGrade y conserva scaleConfirmed cuando únicamente se pega Inasistencias", () => {
    const scale = applyDistributionToScale("secundaria", {
      participation: 2,
      project: 2.5,
      assignments: 2.5,
      exam: 3,
    });
    const secRows: CurrentStudentCaptureDraftRow[] = [
      {
        studentId: "stu_1",
        absences: "0",
        participation: "",
        project: "",
        assignments: "",
        exam: "",
        scaleConfirmed: false,
      },
      {
        studentId: "stu_2",
        absences: "0",
        participation: "",
        project: "",
        assignments: "",
        exam: "",
        scaleConfirmed: false,
      },
      {
        studentId: "stu_3",
        absences: "1",
        participation: "2",
        project: "2",
        assignments: "2",
        exam: "2",
        scaleConfirmed: false,
      },
      {
        studentId: "stu_4",
        absences: "0",
        participation: "",
        project: "",
        assignments: "",
        exam: "",
        scaleConfirmed: false,
      },
    ];

    // Matriz 3 × 5 completa desde (stu_1, absences)
    const matrix3x5 = parseAndValidateAnchoredGridPaste({
      rawText:
        "0\t2\t2.5\t2.5\t3\r\n2\t1.5\t2\t2.5\t2.5\r\n1\t2\t2.5\t2\t2.5\r\n",
      anchorStudentId: "stu_1",
      anchorField: "absences",
      studentIds,
      scaleOrLevel: scale,
    });

    expect(matrix3x5.canApply).toBe(true);
    expect(matrix3x5.appliedRowsCount).toBe(3);
    expect(matrix3x5.appliedColsCount).toBe(5);
    expect(matrix3x5.appliedCellsCount).toBe(15);
    expect(matrix3x5.errorRowsCount).toBe(0);
    expect(matrix3x5.rowValidations.stu_1.finalGrade).toBe(10);
    expect(matrix3x5.rowValidations.stu_2.finalGrade).toBe(8.5);
    expect(matrix3x5.rowValidations.stu_3.finalGrade).toBe(9);

    const afterMatrix = applyExcelPastePatches(secRows, matrix3x5.patches);
    expect(afterMatrix[3]).toEqual(secRows[3]); // stu_4 intacto

    // Verificar preservación de scaleConfirmed al pegar SOLO en la columna Inasistencias
    const prepRows = buildInitialRows(); // stu_2 tiene scaleConfirmed: true con suma = 8
    const prepScale = applyDistributionToScale("preparatoria", {
      participation: 25,
      project: 25,
      assignments: 25,
      exam: 25,
    });

    const onlyAbsencesPaste = parseAndValidateAnchoredGridPaste({
      rawText: "3\r\n4\r\n",
      anchorStudentId: "stu_1",
      anchorField: "absences",
      studentIds,
      scaleOrLevel: prepScale,
      existingRowsByStudentId: Object.fromEntries(
        prepRows.map((r) => [r.studentId, r]),
      ),
    });

    expect(onlyAbsencesPaste.canApply).toBe(true);
    expect(onlyAbsencesPaste.rowValidations.stu_2.status).toBe("ready");
    expect(onlyAbsencesPaste.rowValidations.stu_2.scaleConfirmed).toBe(true);

    const afterAbsences = applyExcelPastePatches(
      prepRows,
      onlyAbsencesPaste.patches,
    );
    expect(afterAbsences[1].absences).toBe("4");
    expect(afterAbsences[1].scaleConfirmed).toBe(true);
  });

  it("4. bloquea sin truncar ni mutar el desbordamiento vertical de filas (V12) y el desbordamiento horizontal hacia Calificación final (V11)", () => {
    const scale = applyDistributionToScale("preparatoria", {
      participation: 25,
      project: 25,
      assignments: 25,
      exam: 25,
    });

    // V12: enfocando stu_3 (fila 3 de 4 -> solo quedan 2 filas), intentar pegar 3 filas verticales
    const overflowRows = parseAndValidateAnchoredGridPaste({
      rawText: "20\r\n22\r\n24\r\n",
      anchorStudentId: "stu_3",
      anchorField: "participation",
      studentIds,
      scaleOrLevel: scale,
    });

    expect(overflowRows.canApply).toBe(false);
    expect(overflowRows.appliedCount).toBe(0);
    expect(overflowRows.appliedCellsCount).toBe(0);
    expect(overflowRows.patches).toHaveLength(0);
    expect(overflowRows.issues.some((i) => i.code === "V12")).toBe(true);

    // V11: enfocando Trabajos (assignments -> solo quedan Trabajos y Examen = 2 columnas editables), intentar pegar 3 columnas
    const overflowColsFromAssignments = parseAndValidateAnchoredGridPaste({
      rawText: "20\t25\t95\r\n",
      anchorStudentId: "stu_1",
      anchorField: "assignments",
      studentIds,
      scaleOrLevel: scale,
    });

    expect(overflowColsFromAssignments.canApply).toBe(false);
    expect(overflowColsFromAssignments.appliedCellsCount).toBe(0);
    expect(overflowColsFromAssignments.patches).toHaveLength(0);
    expect(
      overflowColsFromAssignments.issues.some((i) => i.code === "V11"),
    ).toBe(true);
    expect(overflowColsFromAssignments.issues[0].message).toMatch(
      /Calificación final/i,
    );

    // V11: enfocando Examen (última columna editable = 1 disponible), intentar pegar 2 columnas
    const overflowColsFromExam = parseAndValidateAnchoredGridPaste({
      rawText: "25\t100",
      anchorStudentId: "stu_1",
      anchorField: "exam",
      studentIds,
      scaleOrLevel: scale,
    });

    expect(overflowColsFromExam.canApply).toBe(false);
    expect(overflowColsFromExam.patches).toHaveLength(0);
    expect(overflowColsFromExam.issues.some((i) => i.code === "V11")).toBe(
      true,
    );
  });

  it("5. respeta máximos configurados por criterio (incluido max = 0) y conserva literalmente valores inválidos ('N/A pendiente', '-3', '1.5') sin desbordar columna", () => {
    // Distribución personalizada: Participación máx. 15, Proyecto 35, Trabajos 20, Examen 30 (= 100)
    const customScale = applyDistributionToScale("preparatoria", {
      participation: 15,
      project: 35,
      assignments: 20,
      exam: 30,
    });

    const invalidMatrix = parseAndValidateAnchoredGridPaste({
      rawText:
        "1.5\t20\t30\t20\t25\r\n0\tN/A pendiente\t-3\t20\t25\r\n0\t15\t35\t20\t30\r\n",
      anchorStudentId: "stu_1",
      anchorField: "absences",
      studentIds,
      scaleOrLevel: customScale,
    });

    expect(invalidMatrix.canApply).toBe(true);
    expect(invalidMatrix.appliedRowsCount).toBe(3);
    expect(invalidMatrix.appliedColsCount).toBe(5);
    expect(invalidMatrix.errorRowsCount).toBe(2);

    // Valores preservados sin recorte silencioso ni separación por espacios internos
    expect(invalidMatrix.patches[0].values).toEqual({
      absences: "1.5",
      participation: "20", // supera máx. 15 -> se conserva "20" y marca V07
      project: "30",
      assignments: "20",
      exam: "25",
    });
    expect(invalidMatrix.patches[1].values).toEqual({
      absences: "0",
      participation: "N/A pendiente", // permanece en participation sin invadir project
      project: "-3",
      assignments: "20",
      exam: "25",
    });

    expect(invalidMatrix.rowValidations.stu_1.status).toBe("error");
    expect(
      invalidMatrix.rowValidations.stu_1.issues.some(
        (i) => i.code === "V07" && i.field === "participation",
      ),
    ).toBe(true);
    expect(invalidMatrix.rowValidations.stu_2.status).toBe("error");
    expect(invalidMatrix.rowValidations.stu_3.status).toBe("ready");
    expect(invalidMatrix.rowValidations.stu_3.finalGrade).toBe(100);

    // Distribución Examen 100 % (0 / 0 / 0 / 100): pegar 1 punto en un criterio con máximo 0 -> V07
    const exam100Scale = applyDistributionToScale("preparatoria", {
      participation: 0,
      project: 0,
      assignments: 0,
      exam: 100,
    });

    const zeroMaxViolation = parseAndValidateAnchoredGridPaste({
      rawText: "1\t0\t0\t90",
      anchorStudentId: "stu_1",
      anchorField: "participation",
      studentIds,
      scaleOrLevel: exam100Scale,
    });

    expect(zeroMaxViolation.canApply).toBe(true);
    expect(zeroMaxViolation.errorRowsCount).toBe(1);
    expect(zeroMaxViolation.patches[0].values.participation).toBe("1");
    expect(
      zeroMaxViolation.rowValidations.stu_1.issues.some(
        (i) => i.code === "V07" && i.field === "participation",
      ),
    ).toBe(true);
  });

  it("6. bloquea por completo el pegado cuando canEdit es false (V21) o cuando el rango toca un alumno con conflicto externo en lockedStudentIds (V14)", () => {
    const scale = applyDistributionToScale("preparatoria", {
      participation: 25,
      project: 25,
      assignments: 25,
      exam: 25,
    });

    // Captura bloqueada / enviada / cerrada (canEdit: false)
    const lockedCapture = parseAndValidateAnchoredGridPaste({
      rawText: "20\r\n22\r\n",
      anchorStudentId: "stu_1",
      anchorField: "exam",
      studentIds,
      scaleOrLevel: scale,
      canEdit: false,
    });

    expect(lockedCapture.canApply).toBe(false);
    expect(lockedCapture.appliedCellsCount).toBe(0);
    expect(lockedCapture.patches).toHaveLength(0);
    expect(lockedCapture.issues.some((i) => i.code === "V21")).toBe(true);

    // Alumno stu_3 bloqueado por externalConflict (V14)
    const lockedSet = new Set(["stu_3"]);

    // Rango de 3 filas desde stu_1 (stu_1, stu_2, stu_3) toca stu_3 -> bloqueado antes de mutar
    const hitsLockedStudent = parseAndValidateAnchoredGridPaste({
      rawText: "20\r\n22\r\n24\r\n",
      anchorStudentId: "stu_1",
      anchorField: "exam",
      studentIds,
      scaleOrLevel: scale,
      lockedStudentIds: lockedSet,
    });

    expect(hitsLockedStudent.canApply).toBe(false);
    expect(hitsLockedStudent.appliedCellsCount).toBe(0);
    expect(hitsLockedStudent.patches).toHaveLength(0);
    expect(hitsLockedStudent.issues.some((i) => i.code === "V14")).toBe(true);

    // Rango de 2 filas desde stu_1 (stu_1, stu_2) NO toca stu_3 -> permitido
    const avoidsLockedStudent = parseAndValidateAnchoredGridPaste({
      rawText: "20\r\n22\r\n",
      anchorStudentId: "stu_1",
      anchorField: "exam",
      studentIds,
      scaleOrLevel: scale,
      lockedStudentIds: lockedSet,
    });

    expect(avoidsLockedStudent.canApply).toBe(true);
    expect(avoidsLockedStudent.appliedCellsCount).toBe(2);
  });
});
