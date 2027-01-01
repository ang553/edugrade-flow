import { describe, expect, it } from "vitest";
import {
  applyDistributionToScale,
  applyExcelPastePatches,
  getDefaultDistributionSuggestion,
  parseAndValidateExcelPaste,
  validateEvaluationDistribution,
  validateGradeEntry,
  type CurrentStudentCaptureDraftRow,
} from "../index";

describe("CAP-01 / CAP-02 — Distribución configurable de puntos y pegado desde Excel", () => {
  it("1. acepta distribuciones válidas en preparatoria (0/0/0/100, 0/50/50/0, 20/30/20/30) y rechaza sumas != 100, vacíos, negativos y textos", () => {
    const exam100 = validateEvaluationDistribution(
      { participation: 0, project: 0, assignments: 0, exam: 100 },
      "preparatoria",
    );
    expect(exam100.isValid).toBe(true);
    expect(exam100.totalMax).toBe(100);
    expect(exam100.expectedMax).toBe(100);
    expect(exam100.normalizedDistribution).toEqual({
      participation: 0,
      project: 0,
      assignments: 0,
      exam: 100,
    });

    const halfAndHalf = validateEvaluationDistribution(
      { participation: "0", project: "50", assignments: "50", exam: "0" },
      "preparatoria",
    );
    expect(halfAndHalf.isValid).toBe(true);
    expect(halfAndHalf.totalMax).toBe(100);

    const mixedPrep = validateEvaluationDistribution(
      { participation: 20, project: 30, assignments: 20, exam: 30 },
      "preparatoria",
    );
    expect(mixedPrep.isValid).toBe(true);
    expect(mixedPrep.totalMax).toBe(100);

    // Sumas distintas de 100 (95, 105 y 10 de secundaria por error) -> V09
    for (const badDist of [
      { participation: 20, project: 25, assignments: 25, exam: 25 }, // 95
      { participation: 25, project: 30, assignments: 25, exam: 25 }, // 105
      { participation: 2.5, project: 2.5, assignments: 2.5, exam: 2.5 }, // 10
    ]) {
      const result = validateEvaluationDistribution(badDist, "preparatoria");
      expect(result.isValid).toBe(false);
      expect(result.normalizedDistribution).toBeNull();
      expect(result.issues.some((i) => i.code === "V09")).toBe(true);
    }

    // Negativo -> V06
    const negResult = validateEvaluationDistribution(
      { participation: -10, project: 40, assignments: 40, exam: 30 },
      "preparatoria",
    );
    expect(negResult.isValid).toBe(false);
    expect(negResult.issues.some((i) => i.code === "V06")).toBe(true);
    expect(negResult.fieldErrors.participation).toBeDefined();

    // No numérico ("10a", "N/A", NaN) -> V05
    const nonNumericResult = validateEvaluationDistribution(
      { participation: "10a", project: "N/A", assignments: NaN, exam: 30 },
      "preparatoria",
    );
    expect(nonNumericResult.isValid).toBe(false);
    expect(
      nonNumericResult.issues.filter((i) => i.code === "V05"),
    ).toHaveLength(3);

    // Vacío / faltante -> V04
    const emptyResult = validateEvaluationDistribution(
      { participation: "", project: 30, assignments: 30 },
      "preparatoria",
    );
    expect(emptyResult.isValid).toBe(false);
    expect(emptyResult.issues.filter((i) => i.code === "V04")).toHaveLength(2);
    expect(emptyResult.fieldErrors.participation).toBeDefined();
    expect(emptyResult.fieldErrors.exam).toBeDefined();
  });

  it("2. acepta distribuciones válidas en secundaria (0/0/0/10, 2/2.5/2.5/3, decimales IEEE-754) y rechaza sumas != 10", () => {
    const exam10 = validateEvaluationDistribution(
      { participation: 0, project: 0, assignments: 0, exam: 10 },
      "secundaria",
    );
    expect(exam10.isValid).toBe(true);
    expect(exam10.totalMax).toBe(10);

    const decimalSec = validateEvaluationDistribution(
      { participation: 2, project: 2.5, assignments: 2.5, exam: 3 },
      "secundaria",
    );
    expect(decimalSec.isValid).toBe(true);
    expect(decimalSec.totalMax).toBe(10);

    const decimalAltSec = validateEvaluationDistribution(
      { participation: "1.5", project: "3.5", assignments: "2.5", exam: "2.5" },
      "secundaria",
    );
    expect(decimalAltSec.isValid).toBe(true);
    expect(decimalAltSec.totalMax).toBe(10);

    // Normalización IEEE-754 exacta (0.1 + 0.2 + 4.7 + 5 = 10) sin redondear decimales legítimos
    const floatSec = validateEvaluationDistribution(
      { participation: 0.1, project: 0.2, assignments: 4.7, exam: 5 },
      "secundaria",
    );
    expect(floatSec.isValid).toBe(true);
    expect(floatSec.totalMax).toBe(10);

    // Rechaza sumas != 10
    const badSecSum = validateEvaluationDistribution(
      { participation: 2, project: 2, assignments: 2, exam: 3 },
      "secundaria",
    );
    expect(badSecSum.isValid).toBe(false);
    expect(badSecSum.totalMax).toBe(9);
    expect(badSecSum.issues.some((i) => i.code === "V09")).toBe(true);

    // Sugerencias iniciales editables neutrales
    expect(getDefaultDistributionSuggestion("secundaria")).toEqual({
      participation: 2.5,
      project: 2.5,
      assignments: 2.5,
      exam: 2.5,
    });
    expect(getDefaultDistributionSuggestion("preparatoria")).toEqual({
      participation: 25,
      project: 25,
      assignments: 25,
      exam: 25,
    });
  });

  it("3. valida puntajes por alumno contra maxCriterionScores (incluido max = 0), excluye absences de la suma y respeta escalas 1–10 / 0–100 (V07, V08, V30, V31)", () => {
    // Preparatoria con Examen = 100 y demás criterios en 0
    const prepExamOnlyScale = applyDistributionToScale("preparatoria", {
      participation: 0,
      project: 0,
      assignments: 0,
      exam: 100,
    });

    // Puntaje válido con criterios de máx 0 capturados en 0 e inasistencias = 7 (jamás sumadas)
    const validExamOnly = validateGradeEntry(
      {
        absences: 7,
        participation: 0,
        project: 0,
        assignments: 0,
        exam: 92,
      },
      prepExamOnlyScale,
    );
    expect(validExamOnly.status).toBe("ready");
    expect(validExamOnly.finalGrade).toBe(92);
    expect(validExamOnly.normalizedValues.absences).toBe(7);

    // Exceder un criterio cuyo máximo es 0 (0.5 > 0 o 1 > 0) -> error V07
    for (const invalidZeroCriterionScore of [0.5, 1]) {
      const exceededZeroCriterion = validateGradeEntry(
        {
          absences: 0,
          participation: invalidZeroCriterionScore,
          project: 0,
          assignments: 0,
          exam: 80,
        },
        prepExamOnlyScale,
      );
      expect(exceededZeroCriterion.status).toBe("error");
      expect(exceededZeroCriterion.canSubmit).toBe(false);
      expect(
        exceededZeroCriterion.issues.some(
          (i) => i.code === "V07" && i.field === "participation",
        ),
      ).toBe(true);
    }

    // Preparatoria calificación baja <= 10 (ej. 8) -> scale_warning (V31) hasta scaleConfirmed = true
    const lowPrepUnconfirmed = validateGradeEntry(
      {
        absences: 2,
        participation: 0,
        project: 0,
        assignments: 0,
        exam: 8,
        scaleConfirmed: false,
      },
      prepExamOnlyScale,
    );
    expect(lowPrepUnconfirmed.status).toBe("scale_warning");
    expect(lowPrepUnconfirmed.canSubmit).toBe(false);
    expect(lowPrepUnconfirmed.finalGrade).toBe(8);
    expect(
      lowPrepUnconfirmed.issues.some(
        (i) => i.code === "V31" && i.severity === "warning",
      ),
    ).toBe(true);

    const lowPrepConfirmed = validateGradeEntry(
      {
        absences: 2,
        participation: 0,
        project: 0,
        assignments: 0,
        exam: 8,
        scaleConfirmed: true,
      },
      prepExamOnlyScale,
    );
    expect(lowPrepConfirmed.status).toBe("ready");
    expect(lowPrepConfirmed.canSubmit).toBe(true);
    expect(lowPrepConfirmed.finalGrade).toBe(8);

    // Secundaria: rechaza < 1 (0.5 -> V30) y > 10 (85 -> V30/V31)
    const secScale = applyDistributionToScale("secundaria", {
      participation: 2,
      project: 2.5,
      assignments: 2.5,
      exam: 3,
    });

    const belowMinSec = validateGradeEntry(
      {
        absences: 0,
        participation: 0,
        project: 0,
        assignments: 0,
        exam: 0.5,
      },
      secScale,
    );
    expect(belowMinSec.status).toBe("error");
    expect(belowMinSec.issues.some((i) => i.code === "V30")).toBe(true);

    const wrongScaleSec85 = validateGradeEntry(
      {
        absences: 0,
        participation: 20,
        project: 20,
        assignments: 20,
        exam: 25,
      },
      "secundaria",
    );
    expect(wrongScaleSec85.status).toBe("error");
    expect(wrongScaleSec85.issues.some((i) => i.code === "V30")).toBe(true);
    expect(wrongScaleSec85.issues.some((i) => i.code === "V31")).toBe(true);
  });

  it("exige ceros explícitos en todos los criterios con máximo 0 para calcular la calificación en ambos niveles", () => {
    for (const scenario of [
      {
        level: "secundaria" as const,
        half: 5,
        project: 4.5,
        exam: 4,
        expectedGrade: 8.5,
      },
      {
        level: "preparatoria" as const,
        half: 50,
        project: 45,
        exam: 40,
        expectedGrade: 85,
      },
    ]) {
      const scale = applyDistributionToScale(scenario.level, {
        participation: 0,
        project: scenario.half,
        assignments: 0,
        exam: scenario.half,
      });
      const input = {
        absences: 0,
        participation: "",
        project: scenario.project,
        assignments: "",
        exam: scenario.exam,
      };

      const blankZeroCriteria = validateGradeEntry(input, scale);
      expect(blankZeroCriteria.status).toBe("pending");
      expect(blankZeroCriteria.finalGrade).toBeNull();
      expect(blankZeroCriteria.canSubmit).toBe(false);
      expect(blankZeroCriteria.normalizedValues.participation).toBeNull();
      expect(blankZeroCriteria.normalizedValues.assignments).toBeNull();

      const oneZeroStillMissing = validateGradeEntry(
        { ...input, participation: 0 },
        scale,
      );
      expect(oneZeroStillMissing.status).toBe("pending");
      expect(oneZeroStillMissing.finalGrade).toBeNull();
      expect(oneZeroStillMissing.canSubmit).toBe(false);

      const explicitZeros = validateGradeEntry(
        { ...input, participation: 0, assignments: 0 },
        scale,
      );
      expect(explicitZeros.status).toBe("ready");
      expect(explicitZeros.finalGrade).toBe(scenario.expectedGrade);
      expect(explicitZeros.canSubmit).toBe(true);
    }
  });

  it("4. parsea y aplica pegado TSV de 5 columnas, 4 columnas y 1 columna ignorando saltos finales vacíos y conservando celdas vacías intermedias", () => {
    const scale = applyDistributionToScale("preparatoria", {
      participation: 20,
      project: 30,
      assignments: 20,
      exam: 30,
    });
    const studentIds = ["stu_1", "stu_2", "stu_3"];

    // 5 columnas (all_columns) con saltos finales estilo Excel (\r\n\r\n)
    const allCols = parseAndValidateExcelPaste({
      rawText: "0\t18\t28\t19\t27\r\n2\t20\t\t20\t25\r\n\r\n",
      target: "all_columns",
      studentIds,
      scaleOrLevel: scale,
    });

    expect(allCols.canApply).toBe(true);
    expect(allCols.appliedCount).toBe(2);
    expect(allCols.errorRowsCount).toBe(0);
    expect(allCols.partialRowCountWarning).toContain("2 de 3");
    expect(allCols.rowValidations.stu_1.status).toBe("ready");
    expect(allCols.rowValidations.stu_1.finalGrade).toBe(92);
    // stu_2 tenía celda vacía intermedia en project -> queda pending sin correr columnas
    expect(allCols.patches[1].values).toEqual({
      absences: "2",
      participation: "20",
      project: "",
      assignments: "20",
      exam: "25",
    });
    expect(allCols.rowValidations.stu_2.status).toBe("pending");

    // 4 columnas (criteria_only) respetando inasistencias existentes
    const existingRows: CurrentStudentCaptureDraftRow[] = [
      {
        studentId: "stu_1",
        absences: "3",
        participation: "",
        project: "",
        assignments: "",
        exam: "",
        scaleConfirmed: true,
      },
      {
        studentId: "stu_2",
        absences: "1",
        participation: "",
        project: "",
        assignments: "",
        exam: "",
        scaleConfirmed: false,
      },
      {
        studentId: "stu_3",
        absences: "0",
        participation: "10",
        project: "10",
        assignments: "10",
        exam: "10",
        scaleConfirmed: false,
      },
    ];

    const criteriaPaste = parseAndValidateExcelPaste({
      rawText: "15\t25\t18\t28\n10\t20\t15\t25\n",
      target: "criteria_only",
      studentIds,
      scaleOrLevel: scale,
      existingRowsByStudentId: Object.fromEntries(
        existingRows.map((r) => [r.studentId, r]),
      ),
    });
    expect(criteriaPaste.canApply).toBe(true);
    expect(criteriaPaste.appliedCount).toBe(2);

    const patchedRows = applyExcelPastePatches(
      existingRows,
      criteriaPaste.patches,
    );
    expect(patchedRows[0].absences).toBe("3");
    expect(patchedRows[0].exam).toBe("28");
    // Al pegar sobre stu_1 se reinicia scaleConfirmed = false
    expect(patchedRows[0].scaleConfirmed).toBe(false);
    // stu_3 (no incluido en las 2 filas pegadas) conserva intactos sus datos previos
    expect(patchedRows[2].exam).toBe("10");

    // 1 columna individual (exam)
    const singleCol = parseAndValidateExcelPaste({
      rawText: "29\n24\n30\n",
      target: "exam",
      studentIds,
      scaleOrLevel: scale,
    });
    expect(singleCol.canApply).toBe(true);
    expect(singleCol.appliedCount).toBe(3);
    expect(singleCol.partialRowCountWarning).toBeNull();
    expect(singleCol.patches.map((p) => p.values.exam)).toEqual([
      "29",
      "24",
      "30",
    ]);
  });

  it("5. rechaza exceso de filas (V12) y exceso de columnas (V11) sin truncar, y preserva valores inválidos ('N/A', '-5', '120', '1.5') para marcaje explícito", () => {
    const scale = applyDistributionToScale("preparatoria", {
      participation: 25,
      project: 25,
      assignments: 25,
      exam: 25,
    });
    const studentIds = ["stu_1", "stu_2", "stu_3"];

    // V12: 4 filas pegadas para solo 3 alumnos -> bloqueado sin truncar
    const excessRows = parseAndValidateExcelPaste({
      rawText: "20\n21\n22\n23\n",
      target: "exam",
      studentIds,
      scaleOrLevel: scale,
    });
    expect(excessRows.canApply).toBe(false);
    expect(excessRows.appliedCount).toBe(0);
    expect(excessRows.patches).toHaveLength(0);
    expect(excessRows.issues.some((i) => i.code === "V12")).toBe(true);

    // V11: múltiples columnas pegadas en modo de 1 sola columna -> bloqueado sin mutar
    const multiInSingle = parseAndValidateExcelPaste({
      rawText: "20\t22\n18\t24\n",
      target: "participation",
      studentIds,
      scaleOrLevel: scale,
    });
    expect(multiInSingle.canApply).toBe(false);
    expect(multiInSingle.appliedCount).toBe(0);
    expect(multiInSingle.issues.some((i) => i.code === "V11")).toBe(true);

    // V11: 5 columnas pegadas cuando el modo elegido es criteria_only (4 columnas) -> bloqueado
    const fiveInFour = parseAndValidateExcelPaste({
      rawText: "0\t20\t20\t20\t20\n",
      target: "criteria_only",
      studentIds,
      scaleOrLevel: scale,
    });
    expect(fiveInFour.canApply).toBe(false);
    expect(fiveInFour.appliedCount).toBe(0);
    expect(fiveInFour.issues.some((i) => i.code === "V11")).toBe(true);

    // V11 en celdas: conserva íntegros "N/A", "-5", "120" y "1.5" (inasistencias decimales) sin recortar
    const dirtyCells = parseAndValidateExcelPaste({
      rawText: "1.5\t20\t20\t20\t20\n0\tN/A\t-5\t20\t120\n0\t20\t20\t20\t20",
      target: "all_columns",
      studentIds,
      scaleOrLevel: scale,
    });
    expect(dirtyCells.canApply).toBe(true);
    expect(dirtyCells.appliedCount).toBe(3);
    expect(dirtyCells.errorRowsCount).toBe(2);
    expect(dirtyCells.issues.some((i) => i.code === "V11")).toBe(true);

    // Verificar preservación literal sin recorte silencioso
    expect(dirtyCells.patches[0].values.absences).toBe("1.5");
    expect(dirtyCells.patches[1].values.participation).toBe("N/A");
    expect(dirtyCells.patches[1].values.project).toBe("-5");
    expect(dirtyCells.patches[1].values.exam).toBe("120");

    expect(dirtyCells.rowValidations.stu_1.status).toBe("error");
    expect(dirtyCells.rowValidations.stu_2.status).toBe("error");
    expect(dirtyCells.rowValidations.stu_3.status).toBe("ready");
    expect(dirtyCells.cellIssues.length).toBeGreaterThanOrEqual(4);
  });
});
