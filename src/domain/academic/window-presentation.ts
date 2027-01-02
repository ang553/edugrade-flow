import { evaluateCaptureWindowAccess } from "./capture-windows";
import type { AcademicLevel, CaptureWindowRef, CaptureWindowStatus, TermWindowRef } from "./types";

export function captureWindowStatusLabel(status: CaptureWindowStatus): "Activa" | "Cerrada" | "Bloqueada" {
  return status === "active" ? "Activa" : status === "closed" ? "Cerrada" : "Bloqueada";
}

/** Presentation only: mirrors the existing capture guard, with no administrative exception. */
export function getCaptureWindowPresentation(term: TermWindowRef | null, window: CaptureWindowRef | null | undefined, academicLevel: AcademicLevel, now: Date | string = new Date()) {
  const access = term ? evaluateCaptureWindowAccess({ term, captureWindow: window, academicLevel, now, submissionStatus: "pending" }) : null;
  const effectiveStatus: CaptureWindowStatus = access?.canCapture ? "active" : term?.status === "closed" || window?.status === "closed" || access?.issues.some((issue) => issue.code === "V29" && issue.field === "closesAt") ? "closed" : "locked";
  const contextualIssue = access?.issues.find((issue) => issue.field === "term.status") ?? access?.issues.find((issue) => issue.code === "V29" && issue.field === "closesAt") ?? access?.issues.find((issue) => issue.code === "V29" && issue.field === "opensAt");
  return { configuredStatus: window?.status ?? null, effectiveStatus, statusLabel: captureWindowStatusLabel(effectiveStatus), canCapture: access?.canCapture ?? false, timingNote: contextualIssue?.message ?? access?.message ?? (!term ? "No existe trimestre configurado." : null) };
}
