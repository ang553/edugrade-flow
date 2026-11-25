import { describe, expect, it } from "vitest";
import {
  buildGradeUniquenessKey,
  calculateFinalGrade,
  DEFAULT_GRADE_SCALES,
  detectDuplicateGradeEntries,
  evaluateCaptureWindowAccess,
  getGradeScaleConfig,
  getScaleBannerMessage,
  validateEnglishLevelEnrollment,
  validateGradeEntry,
  validateSubmissionEntries,
  validateTeacherAssignment,
} from "@/domain/academic";

describe("DOM-01 — Escalas configurables y avisos preventivos (V32)", () => {
  it("expone los presets canónicos por nivel educativo", () => {
    expect(DEFAULT_GRADE_SCALES.secundaria).toEqual({
      academicLevel: "secundaria",
      minGrade: 1,
      maxGrade: 10,
      decimalsAllowed: true,
      suspiciousLowThreshold: null,
    });

    expect(DEFAULT_GRADE_SCALES.preparatoria).toEqual({
      academicLevel: "preparatoria",
      minGrade: 0,
      maxGrade: 100,
      decimalsAllowed: true,
      suspiciousLowThreshold: 10,
    });
  });

  it("genera los mensajes preventivos exactos de V32 y soporta rangos personalizados", () => {
    expect(getScaleBannerMessage("secundaria")).toBe(
      "Recuerda capturar calificaciones en escala de 1 a 10 para secundaria.",
    );
    expect(getScaleBannerMessage("preparatoria")).toBe(
      "Recuerda capturar calificaciones en escala de 0 a 100 para preparatoria.",
    );
    expect(
      getScaleBannerMessage("preparatoria", { minGrade: 5, maxGrade: 100 }),
    ).toBe(
      "Recuerda capturar calificaciones en escala de 5 a 100 para preparatoria.",
    );
  });
});

describe("DOM-01 — Cálculo puro de calificación final (V08, V09)", () => {
  it("calcula exactamente en secundaria con decimales y en preparatoria en escala 0-100", () => {
    expect(
      calculateFinalGrade({
        participation: 2,
        project: 2.5,
        assignments: 2.5,
        exam: 2.5,
      }),
    ).toBe(9.5);

    expect(
      calculateFinalGrade({
        participation: 18,
        project: 21,
        assignments: 22,
        exam: 24,
      }),
    ).toBe(85);
  });

  it("normaliza ruido IEEE-754 sin inventar redondeo salvo estrategia explícita", () => {
    expect(
      calculateFinalGrade({
        participation: 2.1,
        project: 2.2,
        assignments: 0,
        exam: 0,
      }),
    ).toBe(4.3);

    expect(
      calculateFinalGrade({
        participation: 0.1,
        project: 0.2,
        assignments: 1.1,
        exam: 2.3,
      }),
    ).toBe(3.7);

    expect(
      calculateFinalGrade(
        {
          participation: 2.14,
          project: 2.14,
          assignments: 2.14,
          exam: 2.14,
        },
        { roundingStrategy: (v) => Math.round(v * 10) / 10 },
      ),
    ).toBe(8.6);
  });

  it("jamás suma inasistencias a finalGrade", () => {
    const withZeroAbsences = calculateFinalGrade({
      absences: 0,
      participation: 20,
      project: 25,
      assignments: 20,
      exam: 25,
    });
    const withManyAbsences = calculateFinalGrade({
      absences: 17,
      participation: 20,
      project: 25,
      assignments: 20,
      exam: 25,
    });

    expect(withZeroAbsences).toBe(90);
    expect(withManyAbsences).toBe(90);
  });
});

describe("DOM-01 — Validación numérica, obligatorios y escalas (V04-V10, V30, V31)", () => {
  it("marca como pending (V10) cuando falta cualquier criterio sin coercionar vacíos a 0", () => {
    const emptyResult = validateGradeEntry(
      {
        absences: "0",
        participation: "",
        project: "   ",
        assignments: null,
        exam: undefined,
      },
      "secundaria",
    );

    expect(emptyResult.status).toBe("pending");
    expect(emptyResult.canSubmit).toBe(false);
    expect(emptyResult.finalGrade).toBeNull();
    expect(emptyResult.normalizedValues.participation).toBeNull();
    expect(emptyResult.issues.every((i) => i.code === "V10")).toBe(true);

    // Incluso en preparatoria donde 0 es válido, criterios en blanco nunca se convierten en 0
    const partialPrep = validateGradeEntry(
      {
        absences: 2,
        participation: 20,
        project: 25,
        assignments: 20,
        exam: "",
      },
      "preparatoria",
    );

    expect(partialPrep.status).toBe("pending");
    expect(partialPrep.finalGrade).toBeNull();
    expect(partialPrep.canSubmit).toBe(false);
  });

  it("valida metadatos requeridos con código V04 al exigir registro completo", () => {
    const result = validateGradeEntry(
      {
        cycleId: "cycle_fic_2025_2026",
        termId: "",
        studentId: "stu_fic_01",
        officialGroupId: null,
        subjectId: "sub_fic_math",
        teacherId: undefined,
        absences: 0,
        participation: 2,
        project: 3,
        assignments: 2,
        exam: 2,
      },
      "secundaria",
      { requireMetadata: true },
    );

    expect(result.status).toBe("error");
    expect(result.canSubmit).toBe(false);
    const v04Fields = result.issues
      .filter((i) => i.code === "V04")
      .map((i) => i.field);
    expect(v04Fields).toEqual(["termId", "officialGroupId", "teacherId"]);
  });

  it("rechaza valores no numéricos (V05) sin truncar textos como '8a' ni convertir 'N/A'", () => {
    for (const badValue of ["N/A", "pendiente", "8a", NaN, Infinity, -Infinity]) {
      const res = validateGradeEntry(
        {
          absences: 0,
          participation: badValue,
          project: 2,
          assignments: 2,
          exam: 2,
        },
        "secundaria",
      );

      expect(res.status).toBe("error");
      expect(res.canSubmit).toBe(false);
      expect(res.finalGrade).toBeNull();
      expect(res.issues.some((i) => i.code === "V05" && i.field === "participation")).toBe(true);
    }

    const badAbsences = validateGradeEntry(
      {
        absences: "N/A",
        participation: 20,
        project: 20,
        assignments: 20,
        exam: 20,
      },
      "preparatoria",
    );
    expect(badAbsences.status).toBe("error");
    expect(badAbsences.issues.some((i) => i.code === "V05" && i.field === "absences")).toBe(true);
  });

  it("rechaza valores negativos (V06) y decimales en inasistencias (V05)", () => {
    const negativeCriterion = validateGradeEntry(
      {
        absences: 0,
        participation: -1,
        project: 3,
        assignments: 3,
        exam: 3,
      },
      "secundaria",
    );
    expect(negativeCriterion.status).toBe("error");
    expect(negativeCriterion.issues.some((i) => i.code === "V06" && i.field === "participation")).toBe(true);

    const negativeAbsences = validateGradeEntry(
      {
        absences: "-2",
        participation: 20,
        project: 20,
        assignments: 20,
        exam: 20,
      },
      "preparatoria",
    );
    expect(negativeAbsences.status).toBe("error");
    expect(negativeAbsences.issues.some((i) => i.code === "V06" && i.field === "absences")).toBe(true);

    const decimalAbsences = validateGradeEntry(
      {
        absences: 1.5,
        participation: 20,
        project: 20,
        assignments: 20,
        exam: 20,
      },
      "preparatoria",
    );
    expect(decimalAbsences.status).toBe("error");
    expect(decimalAbsences.issues.some((i) => i.code === "V05" && i.field === "absences")).toBe(true);
  });

  it("valida límites de escala en secundaria (< 1 y > 10 con sugerencia V31) y preparatoria (> 100)", () => {
    const secZero = validateGradeEntry(
      { absences: 0, participation: 0, project: 0, assignments: 0, exam: 0 },
      "secundaria",
    );
    expect(secZero.status).toBe("error");
    expect(secZero.finalGrade).toBe(0);
    expect(secZero.issues.some((i) => i.code === "V30")).toBe(true);

    const secHalf = validateGradeEntry(
      { absences: 0, participation: 0.2, project: 0.1, assignments: 0.1, exam: 0.1 },
      "secundaria",
    );
    expect(secHalf.status).toBe("error");
    expect(secHalf.finalGrade).toBe(0.5);
    expect(secHalf.issues.some((i) => i.code === "V30")).toBe(true);

    const sec85 = validateGradeEntry(
      { absences: 1, participation: 20, project: 20, assignments: 20, exam: 25 },
      "secundaria",
    );
    expect(sec85.status).toBe("error");
    expect(sec85.canSubmit).toBe(false);
    expect(sec85.finalGrade).toBe(85);
    expect(sec85.issues.some((i) => i.code === "V07")).toBe(true);
    expect(sec85.issues.some((i) => i.code === "V30" && i.message.includes("8.5"))).toBe(true);

    const prep105 = validateGradeEntry(
      { absences: 0, participation: 20, project: 30, assignments: 25, exam: 30 },
      "preparatoria",
    );
    expect(prep105.status).toBe("error");
    expect(prep105.canSubmit).toBe(false);
    expect(prep105.finalGrade).toBe(105);
    expect(prep105.issues.some((i) => i.code === "V07")).toBe(true);
    expect(prep105.issues.some((i) => i.code === "V30")).toBe(true);
  });

  it("soporta decimalsAllowed: false, maxCriterionScores y discrepancia V09", () => {
    const integerOnlyScale = getGradeScaleConfig("secundaria", {
      decimalsAllowed: false,
      maxCriterionScores: {
        participation: 1,
        project: 3,
        assignments: 3,
        exam: 3,
      },
    });

    const withDecimals = validateGradeEntry(
      { absences: 0, participation: 1, project: 2.5, assignments: 3, exam: 3 },
      integerOnlyScale,
    );
    expect(withDecimals.status).toBe("error");
    expect(withDecimals.issues.some((i) => i.code === "V05" && i.field === "project")).toBe(true);

    const exceedsCriterionCap = validateGradeEntry(
      { absences: 0, participation: 2, project: 3, assignments: 2, exam: 2 },
      integerOnlyScale,
    );
    expect(exceedsCriterionCap.status).toBe("error");
    expect(
      exceedsCriterionCap.issues.some((i) => i.code === "V07" && i.field === "participation"),
    ).toBe(true);

    const wrongRecordedSum = validateGradeEntry(
      {
        absences: 0,
        participation: 1,
        project: 3,
        assignments: 3,
        exam: 2,
        recordedFinalGrade: 10,
      },
      integerOnlyScale,
    );
    expect(wrongRecordedSum.status).toBe("error");
    expect(wrongRecordedSum.issues.some((i) => i.code === "V09")).toBe(true);
  });

  it("gestiona scale_warning (V31) en preparatoria con umbral por defecto (10) y personalizado (59)", () => {
    const unconfirmed8 = validateGradeEntry(
      {
        absences: 0,
        participation: 2,
        project: 2,
        assignments: 2,
        exam: 2,
        scaleConfirmed: false,
      },
      "preparatoria",
    );

    expect(unconfirmed8.status).toBe("scale_warning");
    expect(unconfirmed8.canSubmit).toBe(false);
    expect(unconfirmed8.finalGrade).toBe(8);
    expect(
      unconfirmed8.issues.some(
        (i) =>
          i.code === "V31" &&
          i.severity === "warning" &&
          i.message.includes("80"),
      ),
    ).toBe(true);

    const confirmed8 = validateGradeEntry(
      {
        absences: 0,
        participation: 2,
        project: 2,
        assignments: 2,
        exam: 2,
        scaleConfirmed: true,
      },
      "preparatoria",
    );

    expect(confirmed8.status).toBe("ready");
    expect(confirmed8.canSubmit).toBe(true);
    expect(confirmed8.finalGrade).toBe(8);
    expect(
      confirmed8.issues.some((i) => i.code === "V31" && i.severity === "info"),
    ).toBe(true);

    // Umbral personalizado p. ej. 59
    const customPrepScale = getGradeScaleConfig("preparatoria", {
      suspiciousLowThreshold: 59,
    });

    const unconfirmed55 = validateGradeEntry(
      {
        absences: 1,
        participation: 10,
        project: 15,
        assignments: 15,
        exam: 15,
      },
      customPrepScale,
    );
    expect(unconfirmed55.status).toBe("scale_warning");
    expect(unconfirmed55.canSubmit).toBe(false);

    const confirmed55 = validateGradeEntry(
      {
        absences: 1,
        participation: 10,
        project: 15,
        assignments: 15,
        exam: 15,
        scaleConfirmed: true,
      },
      customPrepScale,
    );
    expect(confirmed55.status).toBe("ready");
    expect(confirmed55.canSubmit).toBe(true);

    const aboveCustomThreshold = validateGradeEntry(
      {
        absences: 1,
        participation: 15,
        project: 15,
        assignments: 15,
        exam: 15,
      },
      customPrepScale,
    );
    expect(aboveCustomThreshold.status).toBe("ready");
    expect(aboveCustomThreshold.canSubmit).toBe(true);
  });

  it("valida lotes de entrega completos (validateSubmissionEntries) bloqueando pendientes, errores, duplicados y advertencias sin confirmar", () => {
    const expectedStudents = ["stu_fic_01", "stu_fic_02", "stu_fic_03"];

    const blockedBatch = validateSubmissionEntries(
      [
        {
          studentId: "stu_fic_01",
          absences: 0,
          participation: 20,
          project: 25,
          assignments: 20,
          exam: 20,
        },
        {
          studentId: "stu_fic_02",
          absences: 0,
          participation: 2,
          project: 2,
          assignments: 2,
          exam: 2,
          scaleConfirmed: false,
        },
      ],
      expectedStudents,
      { scale: "preparatoria" },
    );

    expect(blockedBatch.canSubmit).toBe(false);
    expect(blockedBatch.nextSubmissionStatus).toBeNull();
    expect(blockedBatch.missingStudentIds).toEqual(["stu_fic_03"]);
    expect(blockedBatch.unconfirmedScaleWarningStudentIds).toEqual([
      "stu_fic_02",
    ]);

    const readyBatch = validateSubmissionEntries(
      [
        {
          studentId: "stu_fic_01",
          absences: 0,
          participation: 20,
          project: 25,
          assignments: 20,
          exam: 20,
        },
        {
          studentId: "stu_fic_02",
          absences: 0,
          participation: 2,
          project: 2,
          assignments: 2,
          exam: 2,
          scaleConfirmed: true,
        },
        {
          studentId: "stu_fic_03",
          absences: 1,
          participation: 25,
          project: 25,
          assignments: 25,
          exam: 25,
        },
      ],
      expectedStudents,
      { scale: "preparatoria" },
    );

    expect(readyBatch.canSubmit).toBe(true);
    expect(readyBatch.nextSubmissionStatus).toBe("submitted");
    expect(readyBatch.issues).toHaveLength(0);
  });
});

describe("DOM-01 — Ventanas de captura y permisos temporales (V01-V03, V21, V28, V29)", () => {
  const baseTerm = {
    id: "term_fic_t2",
    cycleId: "cycle_fic_2025_2026",
    status: "active" as const,
  };

  const activePrepWindow = {
    id: "win_fic_prep_t2",
    cycleId: "cycle_fic_2025_2026",
    termId: "term_fic_t2",
    academicLevel: "preparatoria" as const,
    status: "active" as const,
    opensAt: "2026-01-10T00:00:00.000Z",
    closesAt: "2026-01-25T23:59:59.000Z",
  };

  it("permite captura cuando el trimestre y la ventana están activos y dentro del rango de fechas", () => {
    const access = evaluateCaptureWindowAccess({
      term: baseTerm,
      captureWindow: activePrepWindow,
      academicLevel: "preparatoria",
      now: "2026-01-15T12:00:00.000Z",
      submissionStatus: "draft",
    });

    expect(access.canCapture).toBe(true);
    expect(access.reasonCode).toBeNull();
  });

  it("bloquea cuando el trimestre o la ventana están en locked (V01/V03/V28)", () => {
    const lockedTermAccess = evaluateCaptureWindowAccess({
      term: { ...baseTerm, status: "locked" },
      captureWindow: activePrepWindow,
      academicLevel: "preparatoria",
      now: "2026-01-15T12:00:00.000Z",
    });

    expect(lockedTermAccess.canCapture).toBe(false);
    expect(lockedTermAccess.issues.some((i) => i.code === "V01")).toBe(true);
    expect(lockedTermAccess.issues.some((i) => i.code === "V03")).toBe(true);

    const lockedWindowAccess = evaluateCaptureWindowAccess({
      term: baseTerm,
      captureWindow: {
        ...activePrepWindow,
        academicLevel: "secundaria",
        status: "locked",
      },
      academicLevel: "secundaria",
      now: "2026-01-15T12:00:00.000Z",
    });

    expect(lockedWindowAccess.canCapture).toBe(false);
    expect(lockedWindowAccess.reasonCode).toBe("V28");
  });

  it("valida rango de fechas opensAt y closesAt con mensajes exactos de V29", () => {
    const beforeOpen = evaluateCaptureWindowAccess({
      term: baseTerm,
      captureWindow: activePrepWindow,
      academicLevel: "preparatoria",
      now: "2026-01-09T23:59:59.000Z",
    });

    expect(beforeOpen.canCapture).toBe(false);
    expect(beforeOpen.reasonCode).toBe("V29");
    expect(beforeOpen.message).toBe("La captura aún no está disponible");

    const afterClose = evaluateCaptureWindowAccess({
      term: baseTerm,
      captureWindow: activePrepWindow,
      academicLevel: "preparatoria",
      now: "2026-01-26T00:00:01.000Z",
    });

    expect(afterClose.canCapture).toBe(false);
    expect(afterClose.reasonCode).toBe("V29");
    expect(afterClose.message).toBe("La captura ya fue cerrada");
  });

  it("bloquea ventanas/trimestres cerrados salvo correction_requested o hasAdminException", () => {
    const closedWindow = { ...activePrepWindow, status: "closed" as const };

    const blocked = evaluateCaptureWindowAccess({
      term: { ...baseTerm, status: "closed" },
      captureWindow: closedWindow,
      academicLevel: "preparatoria",
      now: "2026-02-01T10:00:00.000Z",
      submissionStatus: "pending",
    });
    expect(blocked.canCapture).toBe(false);
    expect(blocked.issues.some((i) => i.code === "V02")).toBe(true);
    expect(blocked.issues.some((i) => i.code === "V28")).toBe(true);

    const reopenedForCorrection = evaluateCaptureWindowAccess({
      term: { ...baseTerm, status: "closed" },
      captureWindow: closedWindow,
      academicLevel: "preparatoria",
      now: "2026-02-01T10:00:00.000Z",
      submissionStatus: "correction_requested",
    });
    expect(reopenedForCorrection.canCapture).toBe(true);

    const reopenedByAdmin = evaluateCaptureWindowAccess({
      term: { ...baseTerm, status: "closed" },
      captureWindow: closedWindow,
      academicLevel: "preparatoria",
      now: "2026-02-01T10:00:00.000Z",
      submissionStatus: "validated",
      hasAdminException: true,
    });
    expect(reopenedByAdmin.canCapture).toBe(true);
  });

  it("bloquea edición libre docente cuando la entrega ya está en submitted o validated (V21)", () => {
    const submittedAccess = evaluateCaptureWindowAccess({
      term: baseTerm,
      captureWindow: activePrepWindow,
      academicLevel: "preparatoria",
      now: "2026-01-15T12:00:00.000Z",
      submissionStatus: "submitted",
      hasAdminException: false,
    });

    expect(submittedAccess.canCapture).toBe(false);
    expect(submittedAccess.reasonCode).toBe("V21");
  });
});

describe("DOM-01 — Unicidad de calificaciones, niveles de Inglés y asignaciones XOR (V13-V15)", () => {
  it("detecta duplicados ordinarios (V13) y de Inglés entre distintos niveles (V14)", () => {
    const key = buildGradeUniquenessKey({
      cycleId: "cycle_fic_2025_2026",
      termId: "term_fic_t2",
      studentId: "stu_fic_01",
      subjectId: "sub_fic_eng_sec",
    });
    expect(key).toBe(
      "cycle_fic_2025_2026::term_fic_t2::stu_fic_01::sub_fic_eng_sec",
    );

    const report = detectDuplicateGradeEntries([
      {
        id: "ge_fic_1",
        cycleId: "cycle_fic_2025_2026",
        termId: "term_fic_t2",
        studentId: "stu_fic_01",
        subjectId: "sub_fic_math_sec",
        englishLevelId: null,
      },
      {
        id: "ge_fic_2",
        cycleId: "cycle_fic_2025_2026",
        termId: "term_fic_t2",
        studentId: "stu_fic_01",
        subjectId: "sub_fic_math_sec",
        englishLevelId: null,
      },
      {
        id: "ge_fic_3",
        cycleId: "cycle_fic_2025_2026",
        termId: "term_fic_t2",
        studentId: "stu_fic_02",
        subjectId: "sub_fic_eng_sec",
        englishLevelId: "eng_lvl_fic_2",
        isEnglish: true,
      },
      {
        id: "ge_fic_4",
        cycleId: "cycle_fic_2025_2026",
        termId: "term_fic_t2",
        studentId: "stu_fic_02",
        subjectId: "sub_fic_eng_sec",
        englishLevelId: "eng_lvl_fic_4",
        isEnglish: true,
      },
    ]);

    expect(report.hasDuplicates).toBe(true);
    expect(report.duplicateKeys).toHaveLength(2);
    expect(report.collidingIndices).toEqual([0, 1, 2, 3]);
    expect(report.collidingEntryIds).toEqual([
      "ge_fic_1",
      "ge_fic_2",
      "ge_fic_3",
      "ge_fic_4",
    ]);

    const mathCollision = report.collisions.find(
      (c) => c.subjectId === "sub_fic_math_sec",
    );
    expect(mathCollision?.code).toBe("V13");

    const englishCollision = report.collisions.find(
      (c) => c.subjectId === "sub_fic_eng_sec",
    );
    expect(englishCollision?.code).toBe("V14");
    expect(englishCollision?.hasCrossEnglishLevelCollision).toBe(true);
  });

  it("rechaza mezcla de niveles educativos y doble inscripción anual en EnglishLevelEnrollment (V15)", () => {
    const secEnglishLevel = {
      id: "eng_lvl_fic_sec_b",
      cycleId: "cycle_fic_2025_2026",
      level: "secundaria" as const,
    };

    const mixedLevelResult = validateEnglishLevelEnrollment({
      enrollment: {
        id: "enr_fic_1",
        cycleId: "cycle_fic_2025_2026",
        englishLevelId: "eng_lvl_fic_sec_b",
        studentId: "stu_fic_prep_10",
        isActive: true,
      },
      studentGroupLevel: "preparatoria",
      studentCycleId: "cycle_fic_2025_2026",
      englishLevel: secEnglishLevel,
      existingActiveEnrollments: [],
    });

    expect(mixedLevelResult.isValid).toBe(false);
    expect(
      mixedLevelResult.issues.some((i) => i.code === "ENGLISH_LEVEL_MISMATCH"),
    ).toBe(true);

    const duplicateEnrollmentResult = validateEnglishLevelEnrollment({
      enrollment: {
        id: "enr_fic_2",
        cycleId: "cycle_fic_2025_2026",
        englishLevelId: "eng_lvl_fic_sec_b",
        studentId: "stu_fic_sec_01",
        isActive: true,
      },
      studentGroupLevel: "secundaria",
      studentCycleId: "cycle_fic_2025_2026",
      englishLevel: secEnglishLevel,
      existingActiveEnrollments: [
        {
          id: "enr_fic_existing",
          cycleId: "cycle_fic_2025_2026",
          englishLevelId: "eng_lvl_fic_sec_a",
          studentId: "stu_fic_sec_01",
          isActive: true,
        },
      ],
    });

    expect(duplicateEnrollmentResult.isValid).toBe(false);
    expect(
      duplicateEnrollmentResult.issues.some((i) => i.code === "V15"),
    ).toBe(true);

    const validEnrollment = validateEnglishLevelEnrollment({
      enrollment: {
        id: "enr_fic_3",
        cycleId: "cycle_fic_2025_2026",
        englishLevelId: "eng_lvl_fic_sec_b",
        studentId: "stu_fic_sec_02",
        isActive: true,
      },
      studentGroupLevel: "secundaria",
      studentCycleId: "cycle_fic_2025_2026",
      englishLevel: secEnglishLevel,
      existingActiveEnrollments: [],
    });

    expect(validEnrollment.isValid).toBe(true);
  });

  it("impone la regla XOR, coherencia de nivel y unicidad activa en TeacherAssignment", () => {
    const ordinarySubject = {
      id: "sub_fic_hist_sec",
      level: "secundaria" as const,
      isEnglish: false,
    };
    const englishSubject = {
      id: "sub_fic_eng_prep",
      level: "preparatoria" as const,
      isEnglish: true,
    };
    const secGroup = {
      id: "grp_fic_2a_sec",
      cycleId: "cycle_fic_2025_2026",
      level: "secundaria" as const,
    };
    const prepGroup = {
      id: "grp_fic_1a_prep",
      cycleId: "cycle_fic_2025_2026",
      level: "preparatoria" as const,
    };
    const prepEnglishLevel = {
      id: "eng_lvl_fic_prep_3",
      cycleId: "cycle_fic_2025_2026",
      level: "preparatoria" as const,
    };

    // Violación XOR: materia ordinaria con englishLevelId
    const xorOrdinaryFail = validateTeacherAssignment({
      assignment: {
        cycleId: "cycle_fic_2025_2026",
        teacherId: "tch_fic_01",
        subjectId: ordinarySubject.id,
        officialGroupId: secGroup.id,
        englishLevelId: prepEnglishLevel.id,
      },
      subject: ordinarySubject,
      officialGroup: secGroup,
      englishLevel: prepEnglishLevel,
    });
    expect(xorOrdinaryFail.isValid).toBe(false);
    expect(
      xorOrdinaryFail.issues.some((i) => i.code === "ASSIGNMENT_XOR_VIOLATION"),
    ).toBe(true);

    // Violación XOR: Inglés asignado a grupo oficial en vez de nivel de inglés
    const xorEnglishFail = validateTeacherAssignment({
      assignment: {
        cycleId: "cycle_fic_2025_2026",
        teacherId: "tch_fic_02",
        subjectId: englishSubject.id,
        officialGroupId: prepGroup.id,
        englishLevelId: null,
      },
      subject: englishSubject,
      officialGroup: prepGroup,
    });
    expect(xorEnglishFail.isValid).toBe(false);
    expect(
      xorEnglishFail.issues.some((i) => i.code === "ASSIGNMENT_XOR_VIOLATION"),
    ).toBe(true);

    // Violación de nivel educativo: materia secundaria en grupo preparatoria
    const levelMismatchFail = validateTeacherAssignment({
      assignment: {
        cycleId: "cycle_fic_2025_2026",
        teacherId: "tch_fic_01",
        subjectId: ordinarySubject.id,
        officialGroupId: prepGroup.id,
        englishLevelId: null,
      },
      subject: ordinarySubject,
      officialGroup: prepGroup,
    });
    expect(levelMismatchFail.isValid).toBe(false);
    expect(
      levelMismatchFail.issues.some(
        (i) => i.code === "ASSIGNMENT_LEVEL_MISMATCH",
      ),
    ).toBe(true);

    // Duplicado activo para la misma tupla (cycleId, subjectId, englishLevelId)
    const duplicateEnglishAssignment = validateTeacherAssignment({
      assignment: {
        id: "asg_fic_new",
        cycleId: "cycle_fic_2025_2026",
        teacherId: "tch_fic_03",
        subjectId: englishSubject.id,
        officialGroupId: null,
        englishLevelId: prepEnglishLevel.id,
        isActive: true,
      },
      subject: englishSubject,
      englishLevel: prepEnglishLevel,
      existingActiveAssignments: [
        {
          id: "asg_fic_existing",
          cycleId: "cycle_fic_2025_2026",
          teacherId: "tch_fic_02",
          subjectId: englishSubject.id,
          officialGroupId: null,
          englishLevelId: prepEnglishLevel.id,
          isActive: true,
        },
      ],
    });
    expect(duplicateEnglishAssignment.isValid).toBe(false);
    expect(
      duplicateEnglishAssignment.issues.some(
        (i) => i.code === "ASSIGNMENT_DUPLICATE",
      ),
    ).toBe(true);

    // Asignaciones válidas (ordinaria e Inglés)
    const validOrdinary = validateTeacherAssignment({
      assignment: {
        id: "asg_fic_ord_ok",
        cycleId: "cycle_fic_2025_2026",
        teacherId: "tch_fic_01",
        subjectId: ordinarySubject.id,
        officialGroupId: secGroup.id,
        englishLevelId: null,
      },
      subject: ordinarySubject,
      officialGroup: secGroup,
    });
    expect(validOrdinary.isValid).toBe(true);

    const validEnglish = validateTeacherAssignment({
      assignment: {
        id: "asg_fic_eng_ok",
        cycleId: "cycle_fic_2025_2026",
        teacherId: "tch_fic_02",
        subjectId: englishSubject.id,
        officialGroupId: null,
        englishLevelId: prepEnglishLevel.id,
      },
      subject: englishSubject,
      englishLevel: prepEnglishLevel,
    });
    expect(validEnglish.isValid).toBe(true);
  });
});
