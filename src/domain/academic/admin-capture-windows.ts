import type { CaptureWindowRef, CaptureWindowStatus, TermWindowRef } from "./types";

export type AdminCaptureWindowUpdate = { status: CaptureWindowStatus; opensAt: string | null; closesAt: string | null; expectedVersion: string; confirmed: true };

function normalizeStoredDate(value: string | Date | null | undefined): string | null {
  return normalizeWindowIso(value instanceof Date ? value.toISOString() : value ?? null);
}

/** Accept explicit ISO offsets, validate the calendar before Date can normalize it. */
export function normalizeWindowIso(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string") throw new Error("Las fechas deben ser ISO con zona horaria explícita o null.");
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) throw new Error("Usa fechas ISO completas con zona horaria explícita, por ejemplo 2027-01-10T12:00:00Z.");
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , zone] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1] || Number(hourText) > 23 || Number(minuteText) > 59 || Number(secondText) > 59 || (zone !== "Z" && (Number(zone.slice(1, 3)) > 14 || Number(zone.slice(4, 6)) > 59 || (Number(zone.slice(1, 3)) === 14 && Number(zone.slice(4, 6)) !== 0)))) throw new Error("La fecha contiene un día, hora o zona horaria no válidos.");
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.getUTCFullYear() < 1 || parsed.getUTCFullYear() > 9999) throw new Error("La fecha está fuera del intervalo admitido.");
  return parsed.toISOString();
}

export function parseAdminCaptureWindowUpdate(raw: unknown): AdminCaptureWindowUpdate {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Indica estado, ambas fechas opcionales, versión y confirmación.");
  const value = raw as Record<string, unknown>;
  const keys = ["status", "opensAt", "closesAt", "expectedVersion", "confirmed"];
  if (Object.keys(value).length !== keys.length || keys.some((key) => !Object.hasOwn(value, key)) || typeof value.status !== "string" || !["locked", "active", "closed"].includes(value.status) || typeof value.expectedVersion !== "string" || !/^[a-f0-9]{64}$/.test(value.expectedVersion) || value.confirmed !== true) throw new Error("Envía únicamente estado, apertura, cierre, versión consultada y confirmación explícita.");
  const opensAt = normalizeWindowIso(value.opensAt), closesAt = normalizeWindowIso(value.closesAt);
  if (opensAt !== null && closesAt !== null && Date.parse(opensAt) > Date.parse(closesAt)) throw new Error("La fecha de apertura no puede ser posterior al cierre.");
  return { status: value.status as CaptureWindowStatus, opensAt, closesAt, expectedVersion: value.expectedVersion, confirmed: true };
}

export function getAdminWindowEditPolicy(window: CaptureWindowRef, cycleActive: boolean, term: TermWindowRef | undefined, now: Date) {
  const contextActive = cycleActive && term?.status === "active" && term.id === window.termId && term.cycleId === window.cycleId;
  let expired = false;
  let invalidDates = false;
  try {
    const opensAt = normalizeStoredDate(window.opensAt), closesAt = normalizeStoredDate(window.closesAt);
    expired = closesAt !== null && Date.parse(closesAt) < now.getTime();
    invalidDates = opensAt !== null && closesAt !== null && Date.parse(opensAt) > Date.parse(closesAt);
  } catch { invalidDates = true; }
  const reasons = !contextActive ? ["La edición ordinaria requiere ciclo y trimestre activos y coherentes."] : window.status === "closed" ? ["Una ventana cerrada no puede editarse ni reabrirse en este bloque."] : invalidDates ? ["Las fechas guardadas son incoherentes; no se ofrece reparación automática."] : expired ? ["El cierre guardado ya venció: no se pueden cambiar ni quitar fechas ni activar la ventana. Solo puede cerrarse una ventana configurada activa conservando sus fechas."] : [];
  return { canEditDates: contextActive && window.status !== "closed" && !expired && !invalidDates, canActivate: contextActive && window.status === "locked" && !expired && !invalidDates, canClose: contextActive && window.status === "active" && !invalidDates, expired, reasons };
}

export function checkAdminWindowUpdate(window: CaptureWindowRef, next: AdminCaptureWindowUpdate, cycleActive: boolean, term: TermWindowRef | undefined, now: Date): string[] {
  const policy = getAdminWindowEditPolicy(window, cycleActive, term, now);
  if (!Number.isFinite(now.getTime())) return ["La fecha actual del servidor no es válida."];
  if (!cycleActive || term?.status !== "active" || term.id !== window.termId || term.cycleId !== window.cycleId) return policy.reasons;
  if (!policy.canEditDates && !policy.canClose) return policy.reasons;
  const sameDates = normalizeStoredDate(window.opensAt) === next.opensAt && normalizeStoredDate(window.closesAt) === next.closesAt;
  if (window.status === "active" && next.status === "closed") return sameDates && policy.canClose ? [] : ["Para cerrar una ventana activa conserva sus fechas originales."];
  if (!policy.canEditDates) return policy.reasons;
  if (!(window.status === next.status || (window.status === "locked" && next.status === "active"))) return ["Solo se permite activar una ventana bloqueada o cerrar una ventana activa; no se permiten reaperturas ni otros cambios de estado."];
  if (next.closesAt !== null && Date.parse(next.closesAt) < now.getTime()) return ["No se permite guardar una nueva fecha de cierre ya vencida. Usa el cierre explícito de una ventana activa."];
  return [];
}
