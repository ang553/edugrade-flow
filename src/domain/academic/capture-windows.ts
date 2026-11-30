import type {
  AcademicLevel,
  CaptureSubmissionStatus,
  CaptureWindowRef,
  TermWindowRef,
  ValidationCode,
  ValidationIssue,
} from "./types";

export type EvaluateCaptureWindowAccessParams = {
  term: TermWindowRef;
  captureWindow: CaptureWindowRef | null | undefined;
  academicLevel: AcademicLevel;
  now?: Date | string;
  submissionStatus?: CaptureSubmissionStatus;
  hasAdminException?: boolean;
};

export type CaptureWindowAccessResult = {
  canCapture: boolean;
  reasonCode: ValidationCode | null;
  message: string | null;
  issues: ValidationIssue[];
};

function parseTimestamp(value: Date | string): number | null {
  const ts = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(ts) ? null : ts;
}

export function evaluateCaptureWindowAccess({
  term,
  captureWindow,
  academicLevel,
  now = new Date(),
  submissionStatus = "pending",
  hasAdminException = false,
}: EvaluateCaptureWindowAccessParams): CaptureWindowAccessResult {
  const issues: ValidationIssue[] = [];

  if (!captureWindow) {
    const message = `No existe ventana de captura configurada para ${academicLevel}.`;
    return {
      canCapture: false,
      reasonCode: "V28",
      message,
      issues: [
        {
          code: "V28",
          severity: "error",
          message,
          field: "captureWindow",
        },
      ],
    };
  }

  if (
    term.cycleId !== captureWindow.cycleId ||
    captureWindow.termId !== term.id ||
    captureWindow.academicLevel !== academicLevel
  ) {
    const message =
      "La ventana de captura no coincide con el ciclo escolar, trimestre o nivel educativo solicitado.";
    return {
      canCapture: false,
      reasonCode: "V28",
      message,
      issues: [
        {
          code: "V28",
          severity: "error",
          message,
          field: "captureWindow",
        },
      ],
    };
  }

  const nowMs = parseTimestamp(now);
  if (nowMs === null) {
    const message = "La fecha actual de evaluación es inválida.";
    return {
      canCapture: false,
      reasonCode: "V29",
      message,
      issues: [
        {
          code: "V29",
          severity: "error",
          message,
          field: "now",
        },
      ],
    };
  }

  let opensAtMs: number | null = null;
  if (captureWindow.opensAt !== null && captureWindow.opensAt !== undefined) {
    opensAtMs = parseTimestamp(captureWindow.opensAt);
    if (opensAtMs === null) {
      issues.push({
        code: "V29",
        severity: "error",
        message: "La fecha de apertura de la ventana de captura es inválida.",
        field: "opensAt",
      });
    }
  }

  let closesAtMs: number | null = null;
  if (captureWindow.closesAt !== null && captureWindow.closesAt !== undefined) {
    closesAtMs = parseTimestamp(captureWindow.closesAt);
    if (closesAtMs === null) {
      issues.push({
        code: "V29",
        severity: "error",
        message: "La fecha de cierre de la ventana de captura es inválida.",
        field: "closesAt",
      });
    }
  }

  if (opensAtMs !== null && closesAtMs !== null && opensAtMs > closesAtMs) {
    issues.push({
      code: "V29",
      severity: "error",
      message:
        "El rango de fechas de la ventana de captura es inválido (apertura posterior al cierre).",
      field: "opensAt",
    });
  }

  if (term.status === "locked") {
    issues.push({
      code: "V01",
      severity: "error",
      message: "El trimestre seleccionado aún no está activo para captura.",
      field: "term.status",
    });
    issues.push({
      code: "V03",
      severity: "error",
      message:
        "No se permite capturar calificaciones en un trimestre futuro o bloqueado.",
      field: "term.status",
    });
  }

  if (captureWindow.status === "locked") {
    issues.push({
      code: "V28",
      severity: "error",
      message: `La captura de calificaciones para ${academicLevel} aún no está habilitada.`,
      field: "captureWindow.status",
    });
  }

  if (
    (submissionStatus === "submitted" || submissionStatus === "validated") &&
    !hasAdminException
  ) {
    issues.push({
      code: "V21",
      severity: "error",
      message:
        "La captura ya fue enviada o validada y no puede modificarse sin autorización administrativa.",
      field: "submissionStatus",
    });
  }

  if (opensAtMs !== null && nowMs < opensAtMs) {
    issues.push({
      code: "V29",
      severity: "error",
      message: "La captura aún no está disponible",
      field: "opensAt",
    });
  }

  const isAuthorizedReopen =
    hasAdminException === true || submissionStatus === "correction_requested";

  const isClosedByTerm = term.status === "closed";
  const isClosedByWindow = captureWindow.status === "closed";
  const isClosedByDate = closesAtMs !== null && nowMs > closesAtMs;

  if (!isAuthorizedReopen) {
    if (isClosedByTerm) {
      issues.push({
        code: "V02",
        severity: "error",
        message:
          "El trimestre ya fue cerrado. Solo administración puede autorizar correcciones.",
        field: "term.status",
      });
    }

    if (isClosedByWindow) {
      issues.push({
        code: "V28",
        severity: "error",
        message: `La captura de calificaciones para ${academicLevel} ya fue cerrada. Solicita autorización administrativa para corregir.`,
        field: "captureWindow.status",
      });
    }

    if (isClosedByDate) {
      issues.push({
        code: "V29",
        severity: "error",
        message: "La captura ya fue cerrada",
        field: "closesAt",
      });
    }
  }

  const errorIssues = issues.filter((issue) => issue.severity === "error");

  if (
    errorIssues.length === 0 &&
    isAuthorizedReopen &&
    (isClosedByTerm ||
      isClosedByWindow ||
      isClosedByDate ||
      submissionStatus === "submitted" ||
      submissionStatus === "validated")
  ) {
    issues.push({
      code: "V21",
      severity: "info",
      message:
        "Captura habilitada por solicitud de corrección o excepción administrativa.",
    });
  }

  return {
    canCapture: errorIssues.length === 0,
    reasonCode: errorIssues[0]?.code ?? null,
    message: errorIssues[0]?.message ?? issues[0]?.message ?? null,
    issues,
  };
}
