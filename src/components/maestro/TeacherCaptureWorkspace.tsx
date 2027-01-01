"use client";

import {
  ArrowLeft,
  CheckCheck,
  ClipboardCheck,
  FileSpreadsheet,
  Lock,
  Save,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type ClipboardEvent, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert, type AlertVariant } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { TeacherCaptureWorkspace as TeacherCaptureWorkspaceData } from "@/db";
import {
  applyDistributionToScale,
  applyExcelPastePatches,
  CRITERIA_LABELS,
  EVALUATION_CRITERIA_KEYS,
  normalizeFloatingPoint,
  parseAndValidateAnchoredGridPaste,
  validateEvaluationDistribution,
  validateGradeEntry,
  type CaptureSubmissionStatus,
  type EvaluationCriterionKey,
  type GradeCaptureFieldKey,
  type GradeEntryStatus,
  type GradeScaleConfig,
  type ValidationIssue,
} from "@/domain/academic";

export type SerializableGradeScaleConfig = Omit<
  GradeScaleConfig,
  "roundingStrategy"
>;

export type SerializableTeacherCaptureWorkspace = Omit<
  TeacherCaptureWorkspaceData,
  "scale"
> & {
  scale: SerializableGradeScaleConfig;
};

export type TeacherCaptureWorkspaceProps = {
  initialWorkspace: SerializableTeacherCaptureWorkspace;
};

type DistributionFormState = Record<EvaluationCriterionKey, string>;

type EditableStudentRowState = {
  studentId: string;
  absences: string;
  participation: string;
  project: string;
  assignments: string;
  exam: string;
  scaleConfirmed: boolean;
};

type BannerFeedback = {
  variant: AlertVariant;
  title?: string;
  message: string;
  items?: string[];
};

function buildDistributionFormState(
  ws: SerializableTeacherCaptureWorkspace,
): DistributionFormState {
  const source = ws.distribution ?? ws.defaultDistributionSuggestion;
  return {
    participation: String(source.participation),
    project: String(source.project),
    assignments: String(source.assignments),
    exam: String(source.exam),
  };
}

function buildRowsFormState(
  ws: SerializableTeacherCaptureWorkspace,
): Record<string, EditableStudentRowState> {
  const map: Record<string, EditableStudentRowState> = {};
  for (const row of ws.rows) {
    map[row.studentId] = {
      studentId: row.studentId,
      absences: row.absences === null ? "" : String(row.absences),
      participation:
        row.participation === null ? "" : String(row.participation),
      project: row.project === null ? "" : String(row.project),
      assignments: row.assignments === null ? "" : String(row.assignments),
      exam: row.exam === null ? "" : String(row.exam),
      scaleConfirmed: row.scaleConfirmed,
    };
  }
  return map;
}

function serializeCaptureSnapshot(
  distribution: DistributionFormState,
  rowsByStudentId: Record<string, EditableStudentRowState>,
  orderedStudentIds: readonly string[],
): string {
  return JSON.stringify({
    distribution,
    rows: orderedStudentIds.map((id) => rowsByStudentId[id] ?? null),
  });
}

function toSerializableWorkspace(
  ws: TeacherCaptureWorkspaceData,
): SerializableTeacherCaptureWorkspace {
  return {
    ...ws,
    scale: {
      academicLevel: ws.scale.academicLevel,
      minGrade: ws.scale.minGrade,
      maxGrade: ws.scale.maxGrade,
      decimalsAllowed: ws.scale.decimalsAllowed,
      suspiciousLowThreshold: ws.scale.suspiciousLowThreshold,
      maxCriterionScores: ws.scale.maxCriterionScores,
    },
  };
}

function renderHeaderSubmissionBadge(
  status: CaptureSubmissionStatus | undefined,
) {
  if (status === "validated") {
    return <StatusBadge status="Validada" />;
  }
  if (status === "submitted") {
    return <StatusBadge status="Enviada por revisar" />;
  }
  if (status === "correction_requested") {
    return (
      <Badge tone="danger" dot>
        Corrección solicitada
      </Badge>
    );
  }
  if (status === "draft") {
    return (
      <Badge tone="info" dot>
        En borrador
      </Badge>
    );
  }
  return (
    <Badge tone="neutral" dot>
      Sin envío registrado
    </Badge>
  );
}

function renderRowStatusBadge(status: GradeEntryStatus) {
  if (status === "validated") {
    return <StatusBadge status="Validado" />;
  }
  if (status === "ready" || status === "corrected") {
    return <StatusBadge status="Completo" />;
  }
  if (status === "error") {
    return <StatusBadge status="Con error" />;
  }
  if (status === "duplicate") {
    return <StatusBadge status="Duplicado" />;
  }
  if (status === "scale_warning") {
    return (
      <Badge tone="warning" dot>
        Revisar escala
      </Badge>
    );
  }
  return <StatusBadge status="Pendiente" />;
}

function formatShortTimestamp(isoString: string | null | undefined): string | null {
  if (!isoString) {
    return null;
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function parseSingleNonNegativeMax(
  raw: string,
  maxGrade: number,
  decimalsAllowed: boolean,
): number | undefined {
  const trimmed = raw.trim();
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed)) {
    return undefined;
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > maxGrade) {
    return undefined;
  }
  if (!decimalsAllowed && !Number.isInteger(num)) {
    return undefined;
  }
  return Object.is(num, -0) ? 0 : normalizeFloatingPoint(num);
}

export function TeacherCaptureWorkspace({
  initialWorkspace,
}: TeacherCaptureWorkspaceProps) {
  const router = useRouter();

  const [workspace, setWorkspace] =
    useState<SerializableTeacherCaptureWorkspace>(initialWorkspace);
  const [distributionInputs, setDistributionInputs] =
    useState<DistributionFormState>(() =>
      buildDistributionFormState(initialWorkspace),
    );
  const [rowInputsByStudentId, setRowInputsByStudentId] = useState<
    Record<string, EditableStudentRowState>
  >(() => buildRowsFormState(initialWorkspace));

  const orderedStudentIds = useMemo(
    () => workspace.rows.map((r) => r.studentId),
    [workspace.rows],
  );

  const lockedStudentIds = useMemo(
    () =>
      new Set(
        workspace.rows
          .filter((r) => r.externalConflict)
          .map((r) => r.studentId),
      ),
    [workspace.rows],
  );

  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    serializeCaptureSnapshot(
      buildDistributionFormState(initialWorkspace),
      buildRowsFormState(initialWorkspace),
      initialWorkspace.rows.map((r) => r.studentId),
    ),
  );

  const [actionFeedback, setActionFeedback] = useState<BannerFeedback | null>(
    null,
  );

  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmittingFinal, setIsSubmittingFinal] = useState(false);
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);

  const canEdit = workspace.canEdit;
  const isBusy = isSavingDraft || isSubmittingFinal;

  const currentSnapshot = useMemo(
    () =>
      serializeCaptureSnapshot(
        distributionInputs,
        rowInputsByStudentId,
        orderedStudentIds,
      ),
    [distributionInputs, rowInputsByStudentId, orderedStudentIds],
  );

  const hasUnsavedChanges = canEdit && currentSnapshot !== savedSnapshot;

  useEffect(() => {
    if (!hasUnsavedChanges) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);

  const distributionValidation = useMemo(
    () => validateEvaluationDistribution(distributionInputs, workspace.scale),
    [distributionInputs, workspace.scale],
  );

  const parsedCriterionMaxByKey = useMemo(() => {
    const partial: Partial<Record<EvaluationCriterionKey, number>> = {};
    for (const key of EVALUATION_CRITERIA_KEYS) {
      const parsed = parseSingleNonNegativeMax(
        distributionInputs[key],
        workspace.scale.maxGrade,
        workspace.scale.decimalsAllowed,
      );
      if (parsed !== undefined) {
        partial[key] = parsed;
      }
    }
    return partial;
  }, [
    distributionInputs,
    workspace.scale.maxGrade,
    workspace.scale.decimalsAllowed,
  ]);

  const effectiveScale: GradeScaleConfig = useMemo(() => {
    if (
      distributionValidation.isValid &&
      distributionValidation.normalizedDistribution
    ) {
      return applyDistributionToScale(
        workspace.scale,
        distributionValidation.normalizedDistribution,
      );
    }

    return {
      ...workspace.scale,
      maxCriterionScores: parsedCriterionMaxByKey,
    };
  }, [
    distributionValidation.isValid,
    distributionValidation.normalizedDistribution,
    parsedCriterionMaxByKey,
    workspace.scale,
  ]);

  const zeroPointCriteriaKeys = useMemo(
    () =>
      EVALUATION_CRITERIA_KEYS.filter(
        (key) => parsedCriterionMaxByKey[key] === 0,
      ),
    [parsedCriterionMaxByKey],
  );

  const evaluatedRows = useMemo(() => {
    return workspace.rows.map((row) => {
      const draft: EditableStudentRowState = rowInputsByStudentId[
        row.studentId
      ] ?? {
        studentId: row.studentId,
        absences: "",
        participation: "",
        project: "",
        assignments: "",
        exam: "",
        scaleConfirmed: false,
      };

      const validation = validateGradeEntry(
        {
          cycleId: workspace.cycle.id,
          termId: workspace.term.id,
          studentId: row.studentId,
          officialGroupId: row.officialGroupId,
          subjectId: workspace.assignment.subjectId,
          teacherId: workspace.teacher.id,
          englishLevelId: workspace.assignment.englishLevelId,
          absences: draft.absences,
          participation: draft.participation,
          project: draft.project,
          assignments: draft.assignments,
          exam: draft.exam,
          scaleConfirmed: draft.scaleConfirmed,
        },
        effectiveScale,
        { requireMetadata: true },
      );

      let displayStatus: GradeEntryStatus = validation.status;
      let issues: ValidationIssue[] = validation.issues;

      if (row.externalConflict && row.conflictIssue) {
        displayStatus = "duplicate";
        issues = [row.conflictIssue, ...validation.issues];
      } else if (
        !canEdit &&
        workspace.submission?.status === "validated" &&
        row.status === "validated"
      ) {
        displayStatus = "validated";
      }

      const fieldErrorByKey: Partial<
        Record<GradeCaptureFieldKey | "finalGrade", string>
      > = {};
      for (const issue of issues) {
        if (issue.severity === "error" && issue.field) {
          const k = issue.field as GradeCaptureFieldKey | "finalGrade";
          if (!(k in fieldErrorByKey)) {
            fieldErrorByKey[k] = issue.message;
          }
        }
      }

      const primaryErrorOrWarning =
        issues.find((i) => i.severity === "error") ??
        (displayStatus === "scale_warning"
          ? issues.find((i) => i.code === "V31" && i.severity === "warning")
          : undefined) ??
        null;

      const hasAnyText =
        draft.absences.trim() !== "" ||
        draft.participation.trim() !== "" ||
        draft.project.trim() !== "" ||
        draft.assignments.trim() !== "" ||
        draft.exam.trim() !== "";

      return {
        row,
        draft,
        validation,
        displayStatus,
        fieldErrorByKey,
        primaryErrorOrWarning,
        hasAnyText,
      };
    });
  }, [
    workspace.rows,
    workspace.cycle.id,
    workspace.term.id,
    workspace.assignment.subjectId,
    workspace.assignment.englishLevelId,
    workspace.teacher.id,
    workspace.submission?.status,
    rowInputsByStudentId,
    effectiveScale,
    canEdit,
  ]);

  const liveSummary = useMemo(() => {
    let completos = 0;
    let pendientes = 0;
    let conError = 0;
    let revisarEscala = 0;
    let duplicados = 0;
    let gradeSum = 0;
    let gradedCount = 0;

    for (const item of evaluatedRows) {
      if (
        item.displayStatus === "ready" ||
        item.displayStatus === "validated" ||
        item.displayStatus === "corrected"
      ) {
        completos += 1;
        if (item.validation.finalGrade !== null) {
          gradeSum += item.validation.finalGrade;
          gradedCount += 1;
        }
      } else if (item.displayStatus === "error") {
        conError += 1;
      } else if (item.displayStatus === "duplicate") {
        duplicados += 1;
      } else if (item.displayStatus === "scale_warning") {
        revisarEscala += 1;
      } else {
        pendientes += 1;
      }
    }

    const average =
      gradedCount > 0
        ? Number((gradeSum / gradedCount).toFixed(1)).toString()
        : "—";

    return {
      total: evaluatedRows.length,
      completos,
      pendientes,
      conError,
      revisarEscala,
      duplicados,
      average,
    };
  }, [evaluatedRows]);

  const assignmentSelectOptions = useMemo(() => {
    return workspace.teacherAssignments.map((item) => {
      const stateSuffix =
        item.submissionStatus === "validated"
          ? " · Validada"
          : item.submissionStatus === "submitted"
            ? " · Enviada"
            : item.submissionStatus === "correction_requested"
              ? " · Corrección solicitada"
              : item.submissionStatus === "draft"
                ? " · En borrador"
                : item.canEditCapture
                  ? " · Captura abierta"
                  : " · Solo consulta";

      return {
        value: item.assignmentId,
        label: `${item.subjectName} — ${item.targetLabel}${stateSuffix}`,
      };
    });
  }, [workspace.teacherAssignments]);

  const applyServerWorkspace = (nextWsRaw: TeacherCaptureWorkspaceData) => {
    const nextWs = toSerializableWorkspace(nextWsRaw);
    const nextDist = buildDistributionFormState(nextWs);
    const nextRows = buildRowsFormState(nextWs);
    const nextIds = nextWs.rows.map((r) => r.studentId);

    setWorkspace(nextWs);
    setDistributionInputs(nextDist);
    setRowInputsByStudentId(nextRows);
    setSavedSnapshot(serializeCaptureSnapshot(nextDist, nextRows, nextIds));
  };

  const buildPayloadEntries = () => {
    return orderedStudentIds.map((studentId) => {
      const row = rowInputsByStudentId[studentId];
      return {
        studentId,
        absences: row?.absences ?? "",
        participation: row?.participation ?? "",
        project: row?.project ?? "",
        assignments: row?.assignments ?? "",
        exam: row?.exam ?? "",
        scaleConfirmed: row?.scaleConfirmed === true,
      };
    });
  };

  const handleAssignmentSwitch = (nextAssignmentId: string) => {
    if (!nextAssignmentId || nextAssignmentId === workspace.assignment.id) {
      return;
    }

    if (
      hasUnsavedChanges &&
      !window.confirm(
        "Tienes cambios sin guardar en esta captura. ¿Deseas cambiar de asignación y descartar los cambios locales?",
      )
    ) {
      return;
    }

    router.push(`/maestro/captura/${encodeURIComponent(nextAssignmentId)}`);
  };

  const handleBackToPortal = () => {
    if (
      hasUnsavedChanges &&
      !window.confirm(
        "Tienes cambios sin guardar en esta captura. ¿Deseas volver al panel del maestro sin guardar?",
      )
    ) {
      return;
    }

    router.push("/maestro");
  };

  const handleDistributionFieldChange = (
    key: EvaluationCriterionKey,
    value: string,
  ) => {
    if (!canEdit || isBusy) {
      return;
    }
    setActionFeedback(null);
    setDistributionInputs((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const applyDistributionPreset = (
    preset: "equal" | "exam_100" | "project_assignments_50_50",
  ) => {
    if (!canEdit || isBusy) {
      return;
    }
    setActionFeedback(null);
    const max = workspace.scale.maxGrade;
    if (preset === "equal") {
      const quarter = normalizeFloatingPoint(max / 4);
      setDistributionInputs({
        participation: String(quarter),
        project: String(quarter),
        assignments: String(quarter),
        exam: String(quarter),
      });
      return;
    }
    if (preset === "exam_100") {
      setDistributionInputs({
        participation: "0",
        project: "0",
        assignments: "0",
        exam: String(max),
      });
      return;
    }
    const half = normalizeFloatingPoint(max / 2);
    setDistributionInputs({
      participation: "0",
      project: String(half),
      assignments: String(half),
      exam: "0",
    });
  };

  const handleFillZeroForZeroMaxCriteria = () => {
    if (!canEdit || isBusy || zeroPointCriteriaKeys.length === 0) {
      return;
    }

    let filledCells = 0;
    setRowInputsByStudentId((prev) => {
      const next = { ...prev };
      for (const studentId of orderedStudentIds) {
        const current = next[studentId];
        if (!current) continue;
        let rowModified = false;
        const updatedRow: EditableStudentRowState = { ...current };

        for (const key of zeroPointCriteriaKeys) {
          if (updatedRow[key].trim() === "") {
            updatedRow[key] = "0";
            rowModified = true;
            filledCells += 1;
          }
        }

        if (rowModified) {
          next[studentId] = updatedRow;
        }
      }
      return next;
    });

    if (filledCells > 0) {
      setActionFeedback({
        variant: "info",
        title: "Criterios de 0 puntos completados",
        message: `Se rellenaron ${filledCells} celdas vacías con 0 en los criterios configurados con puntaje máximo de 0, sin modificar ningún valor previamente escrito.`,
      });
    } else {
      setActionFeedback({
        variant: "info",
        message:
          "No había celdas vacías pendientes en los criterios configurados con 0 puntos.",
      });
    }
  };

  const handleRowFieldChange = (
    studentId: string,
    field: GradeCaptureFieldKey,
    value: string,
  ) => {
    if (!canEdit || isBusy) {
      return;
    }
    setActionFeedback(null);
    setRowInputsByStudentId((prev) => {
      const current = prev[studentId] ?? {
        studentId,
        absences: "",
        participation: "",
        project: "",
        assignments: "",
        exam: "",
        scaleConfirmed: false,
      };

      return {
        ...prev,
        [studentId]: {
          ...current,
          [field]: value,
          scaleConfirmed:
            field === "absences" ? current.scaleConfirmed : false,
        },
      };
    });
  };

  const handleConfirmRowScale = (studentId: string) => {
    if (!canEdit || isBusy) {
      return;
    }
    setActionFeedback(null);
    setRowInputsByStudentId((prev) => {
      const current = prev[studentId];
      if (!current) return prev;
      return {
        ...prev,
        [studentId]: {
          ...current,
          scaleConfirmed: true,
        },
      };
    });
  };

  const handleClearRow = (studentId: string) => {
    if (!canEdit || isBusy) {
      return;
    }
    setActionFeedback(null);
    setRowInputsByStudentId((prev) => ({
      ...prev,
      [studentId]: {
        studentId,
        absences: "",
        participation: "",
        project: "",
        assignments: "",
        exam: "",
        scaleConfirmed: false,
      },
    }));
  };

  const handleCellPaste = (
    event: ClipboardEvent<HTMLInputElement>,
    studentId: string,
    field: GradeCaptureFieldKey,
    isRowBlocked: boolean,
  ) => {
    if (!canEdit || isBusy || isRowBlocked) {
      event.preventDefault();
      return;
    }

    const rawClipboard = event.clipboardData?.getData("text/plain") ?? "";
    if (
      !rawClipboard.includes("\t") &&
      !rawClipboard.includes("\n") &&
      !rawClipboard.includes("\r")
    ) {
      return;
    }

    event.preventDefault();

    const pasteResult = parseAndValidateAnchoredGridPaste({
      rawText: rawClipboard,
      anchorStudentId: studentId,
      anchorField: field,
      studentIds: orderedStudentIds,
      scaleOrLevel: effectiveScale,
      canEdit,
      lockedStudentIds,
      existingRowsByStudentId: rowInputsByStudentId,
    });

    if (!pasteResult.canApply) {
      setActionFeedback({
        variant: "danger",
        title: "No se pudo pegar en el rango seleccionado",
        message:
          pasteResult.issues[0]?.message ??
          "El bloque copiado excede los límites de las celdas editables de la tabla.",
      });
      return;
    }

    const existingList = orderedStudentIds.map(
      (id) =>
        rowInputsByStudentId[id] ?? {
          studentId: id,
          absences: "",
          participation: "",
          project: "",
          assignments: "",
          exam: "",
          scaleConfirmed: false,
        },
    );

    const updatedRowsList = applyExcelPastePatches(
      existingList,
      pasteResult.patches,
    );
    const updatedMap: Record<string, EditableStudentRowState> = {};
    for (const row of updatedRowsList) {
      updatedMap[row.studentId] = row;
    }
    setRowInputsByStudentId(updatedMap);

    if (pasteResult.appliedCellsCount === 1 && pasteResult.errorRowsCount === 0) {
      setActionFeedback(null);
      return;
    }

    const rowsLabel =
      pasteResult.appliedRowsCount === 1
        ? "1 fila"
        : `${pasteResult.appliedRowsCount} filas`;
    const colsLabel =
      pasteResult.appliedColsCount === 1
        ? "1 columna"
        : `${pasteResult.appliedColsCount} columnas`;

    setActionFeedback({
      variant: pasteResult.errorRowsCount > 0 ? "warning" : "success",
      title:
        pasteResult.errorRowsCount > 0
          ? "Pegado aplicado con celdas por corregir"
          : "Pegado directo aplicado en la tabla",
      message:
        pasteResult.errorRowsCount > 0
          ? `Se distribuyó un bloque de ${rowsLabel} × ${colsLabel}, pero ${pasteResult.errorRowsCount} ${pasteResult.errorRowsCount === 1 ? "fila presenta valores inválidos o fuera del máximo permitido" : "filas presentan valores inválidos o fuera del máximo permitido"}. Corrige las celdas marcadas en rojo.`
          : `Se distribuyó correctamente un bloque de ${rowsLabel} × ${colsLabel} a partir de la celda enfocada.`,
    });
  };

  const collectSubmissionBlockers = (): string[] => {
    const blockers: string[] = [];

    if (!distributionValidation.isValid) {
      blockers.push(
        distributionValidation.issues[0]?.message ??
          `La suma de puntajes máximos debe ser exactamente ${workspace.scale.maxGrade} puntos.`,
      );
    }

    if (liveSummary.total === 0) {
      blockers.push(
        "No existen alumnos activos asignados en este grupo o nivel para enviar captura.",
      );
    }

    if (liveSummary.duplicados > 0) {
      blockers.push(
        `Hay ${liveSummary.duplicados} ${liveSummary.duplicados === 1 ? "alumno con calificación duplicada en otra entrega" : "alumnos con calificación duplicada en otra entrega"}. Solicita revisión en Secretaría Académica.`,
      );
    }

    if (liveSummary.conError > 0) {
      blockers.push(
        `Hay ${liveSummary.conError} ${liveSummary.conError === 1 ? "alumno con errores de formato o puntaje superior al máximo" : "alumnos con errores de formato o puntaje superior al máximo"}.`,
      );
    }

    if (liveSummary.revisarEscala > 0) {
      blockers.push(
        `Hay ${liveSummary.revisarEscala} ${liveSummary.revisarEscala === 1 ? "alumno con advertencia preventiva de escala sin confirmar" : "alumnos con advertencia preventiva de escala sin confirmar"} (usa el botón "Confirmar escala" si la calificación es correcta).`,
      );
    }

    if (liveSummary.pendientes > 0) {
      blockers.push(
        `Faltan criterios por capturar en ${liveSummary.pendientes} ${liveSummary.pendientes === 1 ? "alumno" : "alumnos"} (puedes usar "Guardar borrador" para conservar tu avance parcial).`,
      );
    }

    return blockers;
  };

  const handleValidateErrorsClick = () => {
    const blockers = collectSubmissionBlockers();

    if (blockers.length === 0) {
      setActionFeedback({
        variant: "success",
        title: "Validación completada sin errores",
        message: `La distribución suma exactamente ${workspace.scale.maxGrade} puntos y los ${liveSummary.total} alumnos activos están completos y listos para enviarse.`,
      });
      return;
    }

    const hasHardError =
      !distributionValidation.isValid ||
      liveSummary.conError > 0 ||
      liveSummary.duplicados > 0;

    setActionFeedback({
      variant: hasHardError ? "danger" : "warning",
      title: hasHardError
        ? "Se detectaron errores que impiden guardar o enviar"
        : "Captura en progreso con pendientes antes del envío definitivo",
      message:
        "Revisa los siguientes puntos antes de enviar la captura definitiva:",
      items: blockers,
    });
  };

  const handleSaveDraft = async () => {
    if (!canEdit || isBusy) {
      return;
    }


    if (!distributionValidation.isValid) {
      setActionFeedback({
        variant: "danger",
        title: "Distribución de criterios incompleta o inválida",
        message:
          distributionValidation.issues[0]?.message ??
          `Configura los 4 puntajes máximos sumando exactamente ${workspace.scale.maxGrade} puntos antes de guardar el borrador.`,
      });
      return;
    }

    if (liveSummary.conError > 0) {
      const errorNames = evaluatedRows
        .filter((item) => item.displayStatus === "error")
        .slice(0, 5)
        .map(
          (item) =>
            `${item.row.fullName}: ${item.primaryErrorOrWarning?.message ?? "Valor inválido"}`,
        );

      setActionFeedback({
        variant: "danger",
        title: "Corrige las celdas con error antes de guardar el borrador",
        message:
          "El borrador admite filas pendientes o en blanco, pero no permite almacenar texto inválido ni puntajes fuera del máximo configurado:",
        items: errorNames,
      });
      return;
    }

    setIsSavingDraft(true);
    setActionFeedback(null);

    try {
      const response = await fetch(
        `/api/maestro/captura/${encodeURIComponent(workspace.assignment.id)}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            distribution: distributionInputs,
            entries: buildPayloadEntries(),
          }),
        },
      );

      const data = (await response.json()) as {
        workspace?: TeacherCaptureWorkspaceData;
        message?: string;
        error?: string;
        details?: { issues?: ValidationIssue[] } | null;
      };

      if (!response.ok || !data.workspace) {
        const apiIssues =
          data.details?.issues?.slice(0, 5).map((i) => i.message) ?? undefined;
        setActionFeedback({
          variant: "danger",
          title: "No fue posible guardar el borrador",
          message:
            data.error ??
            "Ocurrió un problema al guardar el borrador en la base de datos.",
          items: apiIssues,
        });
        return;
      }

      applyServerWorkspace(data.workspace);
      router.refresh();

      setActionFeedback({
        variant: "success",
        title: "Borrador guardado en la base de datos",
        message:
          "Tu avance y la distribución de puntos quedaron guardados entre sesiones. Esta acción no envía todavía las calificaciones a Secretaría Académica.",
      });
    } catch {
      setActionFeedback({
        variant: "danger",
        title: "Error de conexión",
        message:
          "No se pudo conectar con el servidor para guardar el borrador. Tus datos permanecen en pantalla; intenta nuevamente.",
      });
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleOpenSubmitConfirmation = () => {
    if (!canEdit || isBusy) {
      return;
    }

    const blockers = collectSubmissionBlockers();

    if (blockers.length > 0) {
      setActionFeedback({
        variant: "danger",
        title: "No se puede enviar la captura definitiva todavía",
        message:
          "Para enviar a Secretaría Académica el 100 % de los alumnos activos debe estar completo y validado:",
        items: blockers,
      });
      return;
    }

    setActionFeedback(null);
    setIsConfirmDialogOpen(true);
  };

  const handleConfirmDefinitiveSubmit = async () => {
    if (!canEdit || isSubmittingFinal) {
      return;
    }

    setIsSubmittingFinal(true);

    try {
      const response = await fetch(
        `/api/maestro/captura/${encodeURIComponent(workspace.assignment.id)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            distribution: distributionInputs,
            entries: buildPayloadEntries(),
            confirmedByTeacher: true,
          }),
        },
      );

      const data = (await response.json()) as {
        workspace?: TeacherCaptureWorkspaceData;
        message?: string;
        error?: string;
        details?: { issues?: ValidationIssue[] } | null;
      };

      if (!response.ok || !data.workspace) {
        setIsConfirmDialogOpen(false);
        const apiIssues =
          data.details?.issues?.slice(0, 5).map((i) => i.message) ?? undefined;
        setActionFeedback({
          variant: "danger",
          title: "No fue posible enviar la captura definitiva",
          message:
            data.error ??
            "La entrega fue rechazada por validación en el servidor.",
          items: apiIssues,
        });
        return;
      }

      applyServerWorkspace(data.workspace);
      setIsConfirmDialogOpen(false);
      router.refresh();

      setActionFeedback({
        variant: "success",
        title: "Captura enviada definitivamente a Secretaría Académica",
        message:
          "Las calificaciones quedaron registradas y bloqueadas para edición. Secretaría Académica revisará la entrega para su validación oficial.",
      });
    } catch {
      setIsConfirmDialogOpen(false);
      setActionFeedback({
        variant: "danger",
        title: "Error de conexión",
        message:
          "No se pudo completar el envío definitivo. Revisa tu conexión e inténtalo nuevamente.",
      });
    } finally {
      setIsSubmittingFinal(false);
    }
  };

  const isSubmittedOrValidated =
    workspace.submission?.status === "submitted" ||
    workspace.submission?.status === "validated";
  const lastUpdatedText = formatShortTimestamp(
    workspace.submission?.updatedAt ?? workspace.submission?.submittedAt,
  );

  const assignmentSubtitle = workspace.assignment.isEnglish
    ? `${workspace.assignment.subjectName} · ${workspace.assignment.targetLabel} (${workspace.assignment.levelLabel}) · ${workspace.term.name}`
    : `${workspace.assignment.subjectName} · Grupo ${workspace.assignment.officialGroupName} (${workspace.assignment.levelLabel}) · ${workspace.term.name}`;

  return (
    <div className="space-y-4">
      {/* Zona 1 — Encabezado institucional */}
      <PageHeader
        icon={<FileSpreadsheet className="h-5 w-5" />}
        title="Captura de calificaciones"
        badge={renderHeaderSubmissionBadge(workspace.submission?.status)}
        description={assignmentSubtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {workspace.teacherAssignments.length > 1 ? (
              <Select
                id="capture-assignment-switcher"
                aria-label="Cambiar asignación docente"
                value={workspace.assignment.id}
                onChange={(event) => handleAssignmentSwitch(event.target.value)}
                options={assignmentSelectOptions}
                disabled={isBusy}
                containerClassName="w-full sm:w-72"
              />
            ) : null}

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleBackToPortal}
              disabled={isBusy}
              leadingIcon={<ArrowLeft className="h-4 w-4" />}
            >
              Volver al panel
            </Button>
          </div>
        }
      />

      {/* Zona 2 — Avisos preventivos obligatorios (V32, Inglés por niveles, bloqueo o solicitud de corrección) */}
      <div className="space-y-2.5">
        <Alert variant="institutional" className="py-2.5">
          <p className="font-medium text-foreground">
            {workspace.scaleBannerMessage}
          </p>
          {workspace.assignment.isEnglish ? (
            <p className="mt-1 font-medium text-brand-deep">
              Para Inglés, la captura se realiza por nivel, pero los reportes
              oficiales (actas y boletas) se generarán por grupo oficial.
            </p>
          ) : null}
        </Alert>

        {workspace.submission?.status === "correction_requested" ? (
          <Alert
            variant="danger"
            title="Corrección solicitada por Secretaría Académica"
          >
            <p>
              {workspace.reviewNotes?.trim() ||
                "Secretaría Académica habilitó nuevamente esta entrega para que revises y ajustes las calificaciones observadas antes de volver a enviarla."}
            </p>
          </Alert>
        ) : null}

        {!canEdit ? (
          <Alert
            variant={isSubmittedOrValidated ? "info" : "warning"}
            icon={
              isSubmittedOrValidated ? (
                <ShieldCheck className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )
            }
            title={
              workspace.submission?.status === "validated"
                ? "Entrega validada oficialmente (solo consulta)"
                : workspace.submission?.status === "submitted"
                  ? "Entrega enviada en revisión por Secretaría Académica"
                  : "Captura bloqueada en modo de solo consulta"
            }
          >
            <p>
              {workspace.lockMessage ??
                "Esta asignación no permite edición en este momento. Puedes consultar la distribución y las calificaciones registradas."}
            </p>
          </Alert>
        ) : null}
      </div>

      {/* Zona 3 — Configuración de distribución máxima por criterio */}
      <Card
        icon={<SlidersHorizontal className="h-4 w-4" />}
        title="Distribución de puntajes máximos por criterio"
        description={`Define cuántos puntos vale cada criterio en esta entrega. Cualquier criterio puede ser 0 o mayor, siempre que la suma total sea exactamente ${workspace.scale.maxGrade} puntos.`}
        className="p-4"
        actions={
          <Badge
            tone={distributionValidation.isValid ? "success" : "danger"}
            dot
            className="tabular-nums"
          >
            Suma configurada:{" "}
            {distributionValidation.totalMax !== null
              ? distributionValidation.totalMax
              : "—"}{" "}
            / {distributionValidation.expectedMax} pts
          </Badge>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {EVALUATION_CRITERIA_KEYS.map((key) => {
              const label = CRITERIA_LABELS[key];
              const fieldError = distributionValidation.fieldErrors[key];
              const inputId = `dist-max-${key}`;

              return (
                <div key={key} className="flex flex-col">
                  <label
                    htmlFor={inputId}
                    className="mb-1 text-xs font-semibold text-foreground"
                  >
                    {label} (máx.)
                  </label>
                  <input
                    id={inputId}
                    type="text"
                    inputMode="decimal"
                    placeholder={
                      workspace.assignment.academicLevel === "secundaria"
                        ? "Ej. 2.5"
                        : "Ej. 25"
                    }
                    value={distributionInputs[key]}
                    onChange={(event) =>
                      handleDistributionFieldChange(key, event.target.value)
                    }
                    disabled={!canEdit || isBusy}
                    aria-invalid={Boolean(fieldError) || undefined}
                    className={`h-9 w-full rounded-lg border px-3 text-sm font-medium tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:bg-neutral-bg disabled:text-muted-foreground ${
                      fieldError
                        ? "border-danger-border-strong bg-danger-bg/35 text-danger-fg focus-visible:outline-danger-fg"
                        : "border-border-strong bg-input-surface text-foreground hover:border-border-hover focus-visible:border-brand-primary focus-visible:outline-brand-primary"
                    }`}
                  />
                  {fieldError ? (
                    <p
                      role="alert"
                      className="mt-1 text-[11px] font-medium leading-4 text-danger-fg"
                    >
                      {fieldError}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>

          {!distributionValidation.isValid ? (
            <p
              role="alert"
              className="rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-xs font-medium text-danger-fg"
            >
              {distributionValidation.issues.find(
                (i) => i.field === "distributionTotal",
              )?.message ??
                distributionValidation.issues[0]?.message ??
                `La suma de los 4 criterios debe ser exactamente ${workspace.scale.maxGrade} puntos.`}
            </p>
          ) : null}

          {canEdit ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-muted-foreground">
                  Distribuciones frecuentes:
                </span>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => applyDistributionPreset("equal")}
                  className="inline-flex h-7 items-center rounded-md border border-border bg-surface-subtle px-2.5 font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-warm-hover disabled:opacity-60"
                >
                  Equitativa
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => applyDistributionPreset("exam_100")}
                  className="inline-flex h-7 items-center rounded-md border border-border bg-surface-subtle px-2.5 font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-warm-hover disabled:opacity-60"
                >
                  Examen 100 %
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    applyDistributionPreset("project_assignments_50_50")
                  }
                  className="inline-flex h-7 items-center rounded-md border border-border bg-surface-subtle px-2.5 font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-warm-hover disabled:opacity-60"
                >
                  Proyecto y Trabajos 50/50
                </button>
              </div>

              {zeroPointCriteriaKeys.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-muted-foreground">
                    Para calcular la calificación, los criterios con máximo 0
                    también deben capturarse en 0. Usa este botón para completar
                    solo sus celdas vacías, sin cambiar los valores ya escritos.
                  </p>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleFillZeroForZeroMaxCriteria}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md border border-institutional-border bg-institutional-bg px-2.5 font-semibold text-brand-deep transition-colors hover:border-brand-primary/40 disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Completar con 0 criterios de 0 pts</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>

      {/* Zona 4 y 5 — Resumen, herramientas (Pegado Excel / Validación / Guardado) y Tabla protagonista */}
      <Card
        title="Tabla de captura por alumno"
        description={
          canEdit
            ? "Captura en las celdas o pega bloques de Excel directamente con Ctrl + V sobre la celda inicial. La calificación final se calcula automáticamente."
            : "Registro de calificaciones por criterio, inasistencias y calificación final calculada."
        }
        className="p-4"
        actions={
          canEdit ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isBusy || liveSummary.total === 0}
                onClick={handleValidateErrorsClick}
                leadingIcon={<ClipboardCheck className="h-4 w-4" />}
              >
                Validar errores
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isBusy || liveSummary.total === 0}
                onClick={handleSaveDraft}
                leadingIcon={<Save className="h-4 w-4" />}
              >
                {isSavingDraft ? "Guardando..." : "Guardar borrador"}
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isBusy || liveSummary.total === 0}
                onClick={handleOpenSubmitConfirmation}
                leadingIcon={<Send className="h-4 w-4" />}
              >
                Guardar captura
              </Button>
            </div>
          ) : null
        }
      >
        <div className="space-y-3">
          {/* Franja de indicadores de la tabla y estado de sincronización */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <Badge tone="neutral">Alumnos: {liveSummary.total}</Badge>
              <Badge tone="success" dot>
                Completos: {liveSummary.completos}
              </Badge>
              <Badge tone="warning" dot>
                Pendientes: {liveSummary.pendientes}
              </Badge>
              <Badge tone={liveSummary.conError > 0 ? "danger" : "neutral"} dot>
                Con error: {liveSummary.conError}
              </Badge>
              {liveSummary.revisarEscala > 0 ? (
                <Badge tone="warning" dot>
                  Revisar escala: {liveSummary.revisarEscala}
                </Badge>
              ) : null}
              {liveSummary.duplicados > 0 ? (
                <Badge tone="orange" dot>
                  Duplicados: {liveSummary.duplicados}
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canEdit ? (
                hasUnsavedChanges ? (
                  <Badge tone="warning" dot>
                    Cambios sin guardar
                  </Badge>
                ) : workspace.submission ? (
                  <Badge tone="success" dot>
                    Sincronizado
                    {lastUpdatedText ? ` · ${lastUpdatedText}` : ""}
                  </Badge>
                ) : (
                  <Badge tone="neutral">Sin borrador guardado</Badge>
                )
              ) : lastUpdatedText ? (
                <span className="text-xs text-muted-foreground">
                  Última actualización: {lastUpdatedText}
                </span>
              ) : null}
            </div>
          </div>

          {/* Retroalimentación operativa de validación / guardado / envío */}
          {actionFeedback ? (
            <Alert
              variant={actionFeedback.variant}
              title={actionFeedback.title}
            >
              <p>{actionFeedback.message}</p>
              {actionFeedback.items && actionFeedback.items.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                  {actionFeedback.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </Alert>
          ) : null}

          {/* Tabla editable de alumnos */}
          {evaluatedRows.length === 0 ? (
            <EmptyState
              compact
              title="No hay alumnos activos registrados en esta asignación"
              description="Secretaría Académica aún no ha inscrito alumnos activos en este grupo oficial o nivel de Inglés para el ciclo escolar actual."
            />
          ) : (
            <div className="edu-table-wrapper">
              <table className="edu-table min-w-[980px]">
                <thead>
                  <tr>
                    <th className="w-12">#</th>
                    <th>Alumno</th>
                    <th className="w-28">Inasistencias</th>
                    {EVALUATION_CRITERIA_KEYS.map((key) => {
                      const maxShown = distributionInputs[key].trim() || "—";
                      return (
                        <th key={key} className="w-32">
                          <div className="flex flex-col">
                            <span>{CRITERIA_LABELS[key]}</span>
                            <span className="text-[10px] font-medium normal-case tracking-normal text-muted-foreground tabular-nums">
                              máx. {maxShown}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                    <th className="w-32 text-right">Calificación final</th>
                    <th className="w-32">Estado</th>
                    {canEdit ? <th className="w-36">Acción</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {evaluatedRows.map((item) => {
                    const {
                      row,
                      draft,
                      validation,
                      displayStatus,
                      fieldErrorByKey,
                      primaryErrorOrWarning,
                      hasAnyText,
                    } = item;

                    const showFinalGrade =
                      displayStatus !== "pending" &&
                      displayStatus !== "error" &&
                      displayStatus !== "duplicate" &&
                      validation.finalGrade !== null;

                    const rowHighlightClass =
                      displayStatus === "error" || displayStatus === "duplicate"
                        ? "bg-danger-bg/20"
                        : displayStatus === "scale_warning"
                          ? "bg-warning-bg/25"
                          : "";

                    return (
                      <tr key={row.studentId} className={rowHighlightClass}>
                        <td className="font-mono text-xs text-muted-foreground tabular-nums">
                          {row.listNumber}
                        </td>

                        <td>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-foreground">
                              {row.fullName}
                            </span>
                            {workspace.assignment.isEnglish ? (
                              <span className="inline-flex items-center whitespace-nowrap rounded border border-institutional-border bg-institutional-bg px-1.5 py-0.5 text-[11px] font-medium text-brand-deep">
                                Grupo {row.officialGroupName}
                              </span>
                            ) : null}
                          </div>

                          {primaryErrorOrWarning ? (
                            <p
                              className={`mt-0.5 text-xs leading-4 ${
                                displayStatus === "scale_warning"
                                  ? "font-medium text-warning-fg"
                                  : "font-medium text-danger-fg"
                              }`}
                            >
                              {primaryErrorOrWarning.message}
                            </p>
                          ) : null}
                        </td>

                        <td>
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Inasistencias de ${row.fullName}`}
                            aria-invalid={
                              Boolean(fieldErrorByKey.absences) || undefined
                            }
                            disabled={!canEdit || isBusy || row.externalConflict}
                            value={draft.absences}
                            placeholder="0"
                            onPaste={(event) =>
                              handleCellPaste(
                                event,
                                row.studentId,
                                "absences",
                                row.externalConflict,
                              )
                            }
                            onChange={(event) =>
                              handleRowFieldChange(
                                row.studentId,
                                "absences",
                                event.target.value,
                              )
                            }
                            className={`h-8 w-20 rounded-md border px-2.5 text-right text-sm tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:bg-neutral-bg disabled:text-muted-foreground ${
                              fieldErrorByKey.absences
                                ? "border-danger-border-strong bg-danger-bg/35 font-semibold text-danger-fg focus-visible:outline-danger-fg"
                                : "border-border-strong bg-input-surface text-foreground hover:border-border-hover focus-visible:border-brand-primary focus-visible:outline-brand-primary"
                            }`}
                          />
                        </td>

                        {EVALUATION_CRITERIA_KEYS.map((key) => {
                          const hasCellError = Boolean(fieldErrorByKey[key]);
                          const criterionMax = parsedCriterionMaxByKey[key];
                          const criterionPlaceholder =
                            criterionMax === 0
                              ? "0"
                              : criterionMax !== undefined
                                ? `0–${criterionMax}`
                                : workspace.assignment.academicLevel ===
                                    "secundaria"
                                  ? "0–2.5"
                                  : "0–25";
                          return (
                            <td key={key}>
                              <input
                                type="text"
                                inputMode="decimal"
                                aria-label={`${CRITERIA_LABELS[key]} de ${row.fullName}`}
                                aria-invalid={hasCellError || undefined}
                                disabled={
                                  !canEdit || isBusy || row.externalConflict
                                }
                                value={draft[key]}
                                placeholder={criterionPlaceholder}
                                onPaste={(event) =>
                                  handleCellPaste(
                                    event,
                                    row.studentId,
                                    key,
                                    row.externalConflict,
                                  )
                                }
                                onChange={(event) =>
                                  handleRowFieldChange(
                                    row.studentId,
                                    key,
                                    event.target.value,
                                  )
                                }
                                className={`h-8 w-24 rounded-md border px-2.5 text-right text-sm tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:bg-neutral-bg disabled:text-muted-foreground ${
                                  hasCellError
                                    ? "border-danger-border-strong bg-danger-bg/35 font-semibold text-danger-fg focus-visible:outline-danger-fg"
                                    : "border-border-strong bg-input-surface text-foreground hover:border-border-hover focus-visible:border-brand-primary focus-visible:outline-brand-primary"
                                }`}
                              />
                            </td>
                          );
                        })}

                        <td className="text-right font-semibold tabular-nums text-foreground">
                          {showFinalGrade ? validation.finalGrade : "-"}
                        </td>

                        <td className="whitespace-nowrap">
                          {renderRowStatusBadge(displayStatus)}
                        </td>

                        {canEdit ? (
                          <td className="whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              {displayStatus === "scale_warning" &&
                              !draft.scaleConfirmed ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleConfirmRowScale(row.studentId)
                                  }
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-warning-border bg-warning-bg px-2 text-xs font-semibold text-warning-fg transition-colors hover:border-brand-primary hover:bg-surface disabled:opacity-60"
                                >
                                  <CheckCheck
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Confirmar escala</span>
                                </button>
                              ) : null}

                              {draft.scaleConfirmed &&
                              displayStatus === "ready" ? (
                                <span className="text-[11px] font-medium text-success-fg">
                                  Escala confirmada
                                </span>
                              ) : null}

                              {hasAnyText && !row.externalConflict ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleClearRow(row.studentId)}
                                  className="inline-flex h-7 items-center rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-neutral-bg hover:text-foreground disabled:opacity-60"
                                >
                                  Limpiar fila
                                </button>
                              ) : null}
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>

      {/* Zona 6 — Confirmación explícita previa al envío definitivo */}
      <ConfirmationDialog
        open={isConfirmDialogOpen}
        onClose={() => {
          if (!isSubmittingFinal) {
            setIsConfirmDialogOpen(false);
          }
        }}
        disableClose={isSubmittingFinal}
        tone="info"
        icon={<Send className="h-5 w-5" />}
        title="Confirmar envío definitivo de captura"
        description="Revisa el resumen antes de confirmar. Al enviar definitivamente las calificaciones a Secretaría Académica, esta captura quedará bloqueada para edición."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSubmittingFinal}
              onClick={() => setIsConfirmDialogOpen(false)}
            >
              Revisar tabla
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isSubmittingFinal}
              onClick={handleConfirmDefinitiveSubmit}
              leadingIcon={<Send className="h-4 w-4" />}
            >
              {isSubmittingFinal
                ? "Enviando captura..."
                : "Confirmar envío definitivo"}
            </Button>
          </>
        }
      >
        <div className="space-y-2.5 rounded-lg border border-border bg-surface-subtle p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Materia y destino:</span>
            <span className="font-semibold text-foreground">
              {workspace.assignment.subjectName} ·{" "}
              {workspace.assignment.targetLabel}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Periodo escolar:</span>
            <span className="font-medium text-foreground">
              Ciclo {workspace.cycle.name} · {workspace.term.name}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">
              Distribución configurada:
            </span>
            <span className="font-medium tabular-nums text-foreground">
              P {distributionInputs.participation} · Pr{" "}
              {distributionInputs.project} · T {distributionInputs.assignments}{" "}
              · Ex {distributionInputs.exam} ({workspace.scale.maxGrade} pts)
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
            <span className="text-muted-foreground">Alumnos evaluados:</span>
            <span className="font-semibold tabular-nums text-brand-deep">
              {liveSummary.completos} de {liveSummary.total} completos ·
              Promedio: {liveSummary.average}
            </span>
          </div>
        </div>
      </ConfirmationDialog>
    </div>
  );
}
