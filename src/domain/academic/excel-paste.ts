import { resolveGradeScale } from "./scales";
import type {
  AcademicLevel,
  GradeCaptureFieldKey,
  GradeScaleConfig,
  RawNumericInput,
  ValidationIssue,
} from "./types";
import {
  CRITERIA_LABELS,
  validateGradeEntry,
  type GradeEntryValidationInput,
  type GradeEntryValidationResult,
} from "./validations";

export type ExcelPasteTarget =
  | "all_columns"
  | "criteria_only"
  | GradeCaptureFieldKey;

export const ALL_CAPTURE_COLUMNS: readonly GradeCaptureFieldKey[] = [
  "absences",
  "participation",
  "project",
  "assignments",
  "exam",
];

export const CRITERIA_ONLY_COLUMNS: readonly GradeCaptureFieldKey[] = [
  "participation",
  "project",
  "assignments",
  "exam",
];

export const CAPTURE_COLUMN_LABELS: Readonly<
  Record<GradeCaptureFieldKey, string>
> = {
  absences: "Inasistencias",
  ...CRITERIA_LABELS,
};

export const EXCEL_PASTE_TARGET_LABELS: Readonly<
  Record<ExcelPasteTarget, string>
> = {
  all_columns:
    "Todas las columnas (Inasistencias, Participación, Proyecto, Trabajos, Examen)",
  criteria_only:
    "Los 4 criterios (Participación, Proyecto, Trabajos, Examen)",
  absences: "Solo Inasistencias",
  participation: "Solo Participación",
  project: "Solo Proyecto",
  assignments: "Solo Trabajos",
  exam: "Solo Examen",
};

export type CurrentStudentCaptureDraftRow = {
  studentId: string;
  absences?: RawNumericInput;
  participation?: RawNumericInput;
  project?: RawNumericInput;
  assignments?: RawNumericInput;
  exam?: RawNumericInput;
  scaleConfirmed?: boolean;
};

export type ParsedExcelRowPatch = {
  studentId: string;
  rowNumber: number;
  values: Partial<Record<GradeCaptureFieldKey, string>>;
};

export type ExcelPasteCellIssue = {
  studentId: string;
  rowNumber: number;
  field?: string;
  issue: ValidationIssue;
};

export type ParseExcelPasteParams = {
  rawText: string;
  target: ExcelPasteTarget;
  studentIds: readonly string[];
  scaleOrLevel: GradeScaleConfig | AcademicLevel;
  existingRowsByStudentId?:
    | ReadonlyMap<string, CurrentStudentCaptureDraftRow>
    | Record<string, CurrentStudentCaptureDraftRow>;
};

export type ParseExcelPasteResult = {
  canApply: boolean;
  target: ExcelPasteTarget;
  targetColumns: readonly GradeCaptureFieldKey[];
  pastedRowsCount: number;
  expectedStudentsCount: number;
  appliedCount: number;
  errorRowsCount: number;
  partialRowCountWarning: string | null;
  patches: ParsedExcelRowPatch[];
  rowValidations: Record<string, GradeEntryValidationResult>;
  cellIssues: ExcelPasteCellIssue[];
  issues: ValidationIssue[];
};

export type ParseAnchoredGridPasteParams = {
  rawText: string;
  anchorStudentId: string;
  anchorField: GradeCaptureFieldKey;
  studentIds: readonly string[];
  scaleOrLevel: GradeScaleConfig | AcademicLevel;
  canEdit?: boolean;
  lockedStudentIds?: ReadonlySet<string> | readonly string[];
  existingRowsByStudentId?:
    | ReadonlyMap<string, CurrentStudentCaptureDraftRow>
    | Record<string, CurrentStudentCaptureDraftRow>;
};

export type ParseAnchoredGridPasteResult = {
  canApply: boolean;
  anchorStudentId: string;
  anchorField: GradeCaptureFieldKey;
  startRowIndex: number;
  startColIndex: number;
  targetColumns: readonly GradeCaptureFieldKey[];
  targetStudentIds: readonly string[];
  pastedRowsCount: number;
  pastedColsCount: number;
  appliedCount: number;
  appliedRowsCount: number;
  appliedColsCount: number;
  appliedCellsCount: number;
  errorRowsCount: number;
  patches: ParsedExcelRowPatch[];
  rowValidations: Record<string, GradeEntryValidationResult>;
  cellIssues: ExcelPasteCellIssue[];
  issues: ValidationIssue[];
};

export function resolveExcelPasteTargetColumns(
  target: ExcelPasteTarget,
): readonly GradeCaptureFieldKey[] {
  if (target === "all_columns") {
    return ALL_CAPTURE_COLUMNS;
  }
  if (target === "criteria_only") {
    return CRITERIA_ONLY_COLUMNS;
  }
  return [target];
}

function lookupExistingRow(
  source: ParseExcelPasteParams["existingRowsByStudentId"],
  studentId: string,
): CurrentStudentCaptureDraftRow | undefined {
  if (!source) {
    return undefined;
  }
  if (source instanceof Map) {
    return source.get(studentId);
  }
  return (source as Record<string, CurrentStudentCaptureDraftRow | undefined>)[
    studentId
  ];
}

function patchTouchesEvaluationCriteria(
  values: Partial<Record<GradeCaptureFieldKey, string>>,
): boolean {
  return (
    "participation" in values ||
    "project" in values ||
    "assignments" in values ||
    "exam" in values
  );
}

/**
 * Parsea y valida un bloque de texto copiado desde Excel conforme a V11 y V12:
 * - Elimina únicamente saltos de línea vacíos al final del bloque copiado por Excel.
 * - Rechaza sin truncar silenciosamente cuando la cantidad de filas excede los alumnos activos (V12).
 * - Rechaza cuando el número de columnas pegadas es incompatible con el modo seleccionado (V11).
 * - Cuando se puede aplicar, conserva los valores crudos ("N/A", "-5", "120") sin recortarlos,
 *   para que validateGradeEntry marque explícitamente cada celda con error en su alumno correspondiente.
 */
export function parseAndValidateExcelPaste(
  params: ParseExcelPasteParams,
): ParseExcelPasteResult {
  const { rawText, target, studentIds, scaleOrLevel, existingRowsByStudentId } =
    params;
  const scale = resolveGradeScale(scaleOrLevel);
  const targetColumns = resolveExcelPasteTargetColumns(target);
  const expectedStudentsCount = studentIds.length;

  const withoutTrailingNewlines = rawText.replace(/(?:\r?\n)+$/, "");
  if (withoutTrailingNewlines.trim().length === 0) {
    return {
      canApply: false,
      target,
      targetColumns,
      pastedRowsCount: 0,
      expectedStudentsCount,
      appliedCount: 0,
      errorRowsCount: 0,
      partialRowCountWarning: null,
      patches: [],
      rowValidations: {},
      cellIssues: [],
      issues: [
        {
          code: "V11",
          severity: "error",
          message: "No se detectaron datos en el bloque pegado.",
          field: "rawText",
        },
      ],
    };
  }

  const rawLines = withoutTrailingNewlines.split(/\r?\n/);
  const pastedRowsCount = rawLines.length;
  const structuralIssues: ValidationIssue[] = [];

  if (expectedStudentsCount === 0 || pastedRowsCount > expectedStudentsCount) {
    structuralIssues.push({
      code: "V12",
      severity: "error",
      message:
        expectedStudentsCount === 0
          ? "No hay alumnos activos disponibles en la tabla para aplicar el pegado."
          : `Se intentaron pegar ${pastedRowsCount} filas, pero solo hay ${expectedStudentsCount} alumnos activos en la lista.`,
      field: "rawText",
    });
  }

  const parsedRowCells: string[][] = [];

  if (targetColumns.length === 1) {
    for (let idx = 0; idx < rawLines.length; idx += 1) {
      const line = rawLines[idx];
      if (line.includes("\t")) {
        const tabCells = line.split("\t").map((cell) => cell.trim());
        const nonEmptyCells = tabCells.filter((cell) => cell.length > 0);
        if (nonEmptyCells.length > 1) {
          structuralIssues.push({
            code: "V11",
            severity: "error",
            message:
              "Seleccionaste pegar una sola columna, pero el bloque contiene múltiples columnas.",
            field: "rawText",
          });
          break;
        }
        parsedRowCells.push([nonEmptyCells[0] ?? ""]);
      } else {
        parsedRowCells.push([line.trim()]);
      }
    }
  } else {
    const hasAnyTab = rawLines.some((line) => line.includes("\t"));
    for (let idx = 0; idx < rawLines.length; idx += 1) {
      const line = rawLines[idx];
      const rowNumber = idx + 1;
      let cells: string[];

      if (hasAnyTab) {
        cells =
          line === "" ? [] : line.split("\t").map((cell) => cell.trim());
      } else {
        const trimmedLine = line.trim();
        cells =
          trimmedLine === ""
            ? []
            : trimmedLine.split(/[,\s]+/).map((cell) => cell.trim());
      }

      if (cells.length > targetColumns.length) {
        structuralIssues.push({
          code: "V11",
          severity: "error",
          message: `La fila ${rowNumber} del bloque pegado contiene ${cells.length} columnas, pero el modo seleccionado admite máximo ${targetColumns.length} columnas.`,
          field: "rawText",
        });
        break;
      }

      parsedRowCells.push(cells);
    }
  }

  if (structuralIssues.length > 0) {
    return {
      canApply: false,
      target,
      targetColumns,
      pastedRowsCount,
      expectedStudentsCount,
      appliedCount: 0,
      errorRowsCount: 0,
      partialRowCountWarning: null,
      patches: [],
      rowValidations: {},
      cellIssues: [],
      issues: structuralIssues,
    };
  }

  const patches: ParsedExcelRowPatch[] = [];
  const rowValidations: Record<string, GradeEntryValidationResult> = {};
  const cellIssues: ExcelPasteCellIssue[] = [];
  let errorRowsCount = 0;

  for (let idx = 0; idx < parsedRowCells.length; idx += 1) {
    const studentId = studentIds[idx];
    const rowNumber = idx + 1;
    const cells = parsedRowCells[idx];

    const values: Partial<Record<GradeCaptureFieldKey, string>> = {};
    for (let colIdx = 0; colIdx < targetColumns.length; colIdx += 1) {
      const colKey = targetColumns[colIdx];
      values[colKey] = cells[colIdx] ?? "";
    }

    patches.push({
      studentId,
      rowNumber,
      values,
    });

    const existing = lookupExistingRow(existingRowsByStudentId, studentId);
    const touchesCriteria = patchTouchesEvaluationCriteria(values);
    const mergedEntry: GradeEntryValidationInput = {
      studentId,
      absences:
        "absences" in values ? values.absences : (existing?.absences ?? null),
      participation:
        "participation" in values
          ? values.participation
          : (existing?.participation ?? null),
      project:
        "project" in values ? values.project : (existing?.project ?? null),
      assignments:
        "assignments" in values
          ? values.assignments
          : (existing?.assignments ?? null),
      exam: "exam" in values ? values.exam : (existing?.exam ?? null),
      scaleConfirmed: touchesCriteria
        ? false
        : Boolean(existing?.scaleConfirmed),
    };

    const evaluated = validateGradeEntry(mergedEntry, scale);
    rowValidations[studentId] = evaluated;

    if (evaluated.status === "error") {
      errorRowsCount += 1;
      for (const issue of evaluated.issues) {
        if (issue.severity === "error") {
          cellIssues.push({
            studentId,
            rowNumber,
            field: issue.field,
            issue,
          });
        }
      }
    }
  }

  const issues: ValidationIssue[] = [];
  if (errorRowsCount > 0) {
    issues.push({
      code: "V11",
      severity: "error",
      message: `Se aplicaron ${patches.length} filas, pero ${errorRowsCount} ${errorRowsCount === 1 ? "presenta valores inválidos o fuera de rango" : "presentan valores inválidos o fuera de rango"}. Corrige las celdas marcadas con error.`,
      field: "rawText",
    });
  }

  const partialRowCountWarning =
    patches.length < expectedStudentsCount
      ? `Se pegaron datos para ${patches.length} de ${expectedStudentsCount} alumnos activos. Los ${expectedStudentsCount - patches.length} alumnos restantes conservaron sus valores actuales.`
      : null;

  return {
    canApply: true,
    target,
    targetColumns,
    pastedRowsCount,
    expectedStudentsCount,
    appliedCount: patches.length,
    errorRowsCount,
    partialRowCountWarning,
    patches,
    rowValidations,
    cellIssues,
    issues,
  };
}

/**
 * Parsea y valida un pegado directo estilo hoja de cálculo (Ctrl + V) anclado en la celda enfocada
 * (anchorStudentId, anchorField):
 * - Distribuye rangos verticales (N × 1), horizontales (1 × M) y rectangulares (N × M) separados por tabuladores y saltos de línea.
 * - Rechaza antes de mutar cualquier desbordamiento vertical de alumnos (V12) o desbordamiento horizontal hacia columnas de solo lectura como Calificación final (V11).
 * - Rechaza pegado cuando canEdit === false (V21) o cuando el rango toca un alumno bloqueado (V14).
 * - Conserva literalmente valores inválidos o superiores al máximo configurado por criterio para su marcaje explícito con validateGradeEntry.
 */
export function parseAndValidateAnchoredGridPaste(
  params: ParseAnchoredGridPasteParams,
): ParseAnchoredGridPasteResult {
  const {
    rawText,
    anchorStudentId,
    anchorField,
    studentIds,
    scaleOrLevel,
    canEdit = true,
    lockedStudentIds,
    existingRowsByStudentId,
  } = params;

  const scale = resolveGradeScale(scaleOrLevel);
  const startRowIndex = studentIds.indexOf(anchorStudentId);
  const startColIndex = ALL_CAPTURE_COLUMNS.indexOf(anchorField);

  const buildRejectedResult = (
    issues: ValidationIssue[],
    pastedRowsCount = 0,
    pastedColsCount = 0,
  ): ParseAnchoredGridPasteResult => ({
    canApply: false,
    anchorStudentId,
    anchorField,
    startRowIndex,
    startColIndex,
    targetColumns: [],
    targetStudentIds: [],
    pastedRowsCount,
    pastedColsCount,
    appliedCount: 0,
    appliedRowsCount: 0,
    appliedColsCount: 0,
    appliedCellsCount: 0,
    errorRowsCount: 0,
    patches: [],
    rowValidations: {},
    cellIssues: [],
    issues,
  });

  if (!canEdit) {
    return buildRejectedResult([
      {
        code: "V21",
        severity: "error",
        message:
          "La captura se encuentra bloqueada o ya fue enviada; no se permite pegar ni modificar calificaciones.",
        field: "submissionStatus",
      },
    ]);
  }

  if (studentIds.length === 0 || startRowIndex === -1) {
    return buildRejectedResult([
      {
        code: "V04",
        severity: "error",
        message:
          "La celda seleccionada no corresponde a un alumno activo de la tabla.",
        field: "studentId",
      },
    ]);
  }

  if (startColIndex === -1) {
    return buildRejectedResult([
      {
        code: "V11",
        severity: "error",
        message: "La columna seleccionada no admite pegado directo.",
        field: "anchorField",
      },
    ]);
  }

  const withoutTrailingNewlines = rawText.replace(/(?:\r?\n)+$/, "");
  if (
    rawText.length === 0 ||
    (withoutTrailingNewlines.trim().length === 0 &&
      !withoutTrailingNewlines.includes("\t"))
  ) {
    return buildRejectedResult([
      {
        code: "V11",
        severity: "error",
        message: "No se detectaron datos en el portapapeles para pegar.",
        field: "rawText",
      },
    ]);
  }

  const rawLines = withoutTrailingNewlines.split(/\r?\n/);
  const rawGrid = rawLines.map((line) =>
    line.split("\t").map((cell) => cell.trim()),
  );

  const pastedRowsCount = rawGrid.length;
  const pastedColsCount = Math.max(...rawGrid.map((cells) => cells.length));

  const availableRows = studentIds.length - startRowIndex;
  const availableCols = ALL_CAPTURE_COLUMNS.length - startColIndex;
  const structuralIssues: ValidationIssue[] = [];

  if (pastedRowsCount > availableRows) {
    structuralIssues.push({
      code: "V12",
      severity: "error",
      message: `Se intentaron pegar ${pastedRowsCount} filas desde el alumno seleccionado (fila ${startRowIndex + 1}), pero solo quedan ${availableRows} ${availableRows === 1 ? "fila disponible" : "filas disponibles"} en la tabla.`,
      field: "rawText",
    });
  }

  if (pastedColsCount > availableCols) {
    const colLabel = CAPTURE_COLUMN_LABELS[anchorField];
    structuralIssues.push({
      code: "V11",
      severity: "error",
      message: `Se intentaron pegar ${pastedColsCount} columnas a partir de "${colLabel}", pero solo hay ${availableCols} ${availableCols === 1 ? "columna editable disponible" : "columnas editables disponibles"} hacia la derecha. La Calificación final se calcula automáticamente y no admite pegado.`,
      field: "rawText",
    });
  }

  if (structuralIssues.length === 0 && lockedStudentIds) {
    const lockedSet =
      lockedStudentIds instanceof Set
        ? lockedStudentIds
        : new Set(lockedStudentIds);

    for (let r = 0; r < pastedRowsCount; r += 1) {
      const targetSid = studentIds[startRowIndex + r];
      if (lockedSet.has(targetSid)) {
        structuralIssues.push({
          code: "V14",
          severity: "error",
          message: `No se puede aplicar el pegado porque el rango incluye un alumno con calificación bloqueada por conflicto externo (${targetSid}).`,
          field: "studentId",
        });
        break;
      }
    }
  }

  if (structuralIssues.length > 0) {
    return buildRejectedResult(
      structuralIssues,
      pastedRowsCount,
      pastedColsCount,
    );
  }

  const targetColumns = ALL_CAPTURE_COLUMNS.slice(
    startColIndex,
    startColIndex + pastedColsCount,
  );
  const targetStudentIds = studentIds.slice(
    startRowIndex,
    startRowIndex + pastedRowsCount,
  );

  const patches: ParsedExcelRowPatch[] = [];
  const rowValidations: Record<string, GradeEntryValidationResult> = {};
  const cellIssues: ExcelPasteCellIssue[] = [];
  let errorRowsCount = 0;

  for (let r = 0; r < pastedRowsCount; r += 1) {
    const studentId = studentIds[startRowIndex + r];
    const rowNumber = r + 1;
    const rowCells = rawGrid[r];

    const values: Partial<Record<GradeCaptureFieldKey, string>> = {};
    for (let c = 0; c < pastedColsCount; c += 1) {
      const colKey = ALL_CAPTURE_COLUMNS[startColIndex + c];
      values[colKey] = rowCells[c] ?? "";
    }

    patches.push({
      studentId,
      rowNumber,
      values,
    });

    const existing = lookupExistingRow(existingRowsByStudentId, studentId);
    const touchesCriteria = patchTouchesEvaluationCriteria(values);
    const mergedEntry: GradeEntryValidationInput = {
      studentId,
      absences:
        "absences" in values ? values.absences : (existing?.absences ?? null),
      participation:
        "participation" in values
          ? values.participation
          : (existing?.participation ?? null),
      project:
        "project" in values ? values.project : (existing?.project ?? null),
      assignments:
        "assignments" in values
          ? values.assignments
          : (existing?.assignments ?? null),
      exam: "exam" in values ? values.exam : (existing?.exam ?? null),
      scaleConfirmed: touchesCriteria
        ? false
        : Boolean(existing?.scaleConfirmed),
    };

    const evaluated = validateGradeEntry(mergedEntry, scale);
    rowValidations[studentId] = evaluated;

    if (evaluated.status === "error") {
      errorRowsCount += 1;
      for (const issue of evaluated.issues) {
        if (issue.severity === "error") {
          cellIssues.push({
            studentId,
            rowNumber,
            field: issue.field,
            issue,
          });
        }
      }
    }
  }

  const issues: ValidationIssue[] = [];
  if (errorRowsCount > 0) {
    issues.push({
      code: "V11",
      severity: "error",
      message: `Se aplicó el pegado en ${pastedRowsCount} × ${pastedColsCount} celdas, pero ${errorRowsCount} ${errorRowsCount === 1 ? "fila presenta valores inválidos o fuera de rango" : "filas presentan valores inválidos o fuera de rango"}. Corrige las celdas marcadas con error.`,
      field: "rawText",
    });
  }

  return {
    canApply: true,
    anchorStudentId,
    anchorField,
    startRowIndex,
    startColIndex,
    targetColumns,
    targetStudentIds,
    pastedRowsCount,
    pastedColsCount,
    appliedCount: patches.length,
    appliedRowsCount: pastedRowsCount,
    appliedColsCount: pastedColsCount,
    appliedCellsCount: pastedRowsCount * pastedColsCount,
    errorRowsCount,
    patches,
    rowValidations,
    cellIssues,
    issues,
  };
}

/**
 * Aplica de forma inmutable los parches validados de Excel sobre una lista de filas de captura.
 * Si el parche toca cualquiera de los 4 criterios de evaluación, reinicia scaleConfirmed = false;
 * si únicamente actualiza absences, conserva el estado previo de scaleConfirmed.
 */
export function applyExcelPastePatches<T extends CurrentStudentCaptureDraftRow>(
  rows: readonly T[],
  patches: readonly ParsedExcelRowPatch[],
): T[] {
  const patchByStudentId = new Map(patches.map((p) => [p.studentId, p]));

  return rows.map((row) => {
    const patch = patchByStudentId.get(row.studentId);
    if (!patch) {
      return row;
    }

    const touchesCriteria = patchTouchesEvaluationCriteria(patch.values);

    return {
      ...row,
      ...patch.values,
      scaleConfirmed: touchesCriteria ? false : Boolean(row.scaleConfirmed),
    };
  });
}
