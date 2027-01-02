import { describe, expect, it } from "vitest";
import { checkAdminWindowUpdate, getAdminWindowEditPolicy, normalizeWindowIso, parseAdminCaptureWindowUpdate } from "../admin-capture-windows";
import { getCaptureWindowPresentation } from "../window-presentation";
import type { CaptureWindowRef } from "../types";

const NOW = new Date("2027-01-01T12:00:00.000Z");
const term = { id: "fictitious_term", cycleId: "fictitious_cycle", status: "active" as const };
const window: CaptureWindowRef = { id: "fictitious_window", cycleId: term.cycleId, termId: term.id, academicLevel: "secundaria", status: "locked", opensAt: "2027-01-01T00:00:00Z", closesAt: "2027-02-01T00:00:00Z" };
const body = { status: "active", opensAt: "2027-01-01T00:00:00Z", closesAt: "2027-02-01T00:00:00Z", expectedVersion: "a".repeat(64), confirmed: true };

describe("REV-01-D — fechas estrictas y política ordinaria", () => {
  it("normaliza offsets explícitos a UTC y conserva límites opcionales", () => {
    expect(normalizeWindowIso("2028-02-29T06:30:00.123-06:00")).toBe("2028-02-29T12:30:00.123Z");
    expect(normalizeWindowIso(null)).toBeNull();
    expect(parseAdminCaptureWindowUpdate({ ...body, opensAt: null, closesAt: null })).toMatchObject({ opensAt: null, closesAt: null });
  });
  it.each(["2027-02-29T12:00:00Z", "2027-02-30T12:00:00Z", "2027-04-31T12:00:00Z", "2027-13-01T12:00:00Z", "2027-01-00T12:00:00Z", "2027-01-01T24:00:00Z", "2027-01-01T12:60:00Z", "2027-01-01T12:00:60Z", "2027-01-01T12:00:00", "2027-01-01", "2027-01-01T12:00:00+14:01", "2027-01-01T12:00:00+25:00", "", 123, undefined])("rechaza fecha inválida o sin zona: %s", (value) => expect(() => normalizeWindowIso(value)).toThrow());
  it("rechaza identidad, actor o tipo de estado forjados, falta de confirmación y cronología invertida", () => {
    for (const raw of [{ ...body, status: ["active"] }, { ...body, cycleId: "forged" }, { ...body, actorUserId: "forged" }, { ...body, confirmed: false }, { ...body, opensAt: "2027-03-01T00:00:00Z" }]) expect(() => parseAdminCaptureWindowUpdate(raw)).toThrow();
  });
  it("admite activar bloqueada, editar fechas sin vencer y cerrar activa solo con fechas originales", () => {
    const next = parseAdminCaptureWindowUpdate(body);
    expect(checkAdminWindowUpdate(window, next, true, term, NOW)).toEqual([]);
    expect(checkAdminWindowUpdate(window, { ...next, status: "locked", opensAt: null, closesAt: null }, true, term, NOW)).toEqual([]);
    expect(checkAdminWindowUpdate({ ...window, status: "active" }, { ...next, status: "closed" }, true, term, NOW)).toEqual([]);
    expect(checkAdminWindowUpdate({ ...window, status: "active" }, { ...next, status: "closed", closesAt: null }, true, term, NOW).join(" ")).toContain("fechas originales");
  });
  it("bloquea extensión, eliminación de fechas y activación vencidas; permite cierre explícito activo", () => {
    const next = parseAdminCaptureWindowUpdate(body);
    const expired = { ...window, opensAt: "2026-12-01T00:00:00Z", closesAt: "2026-12-31T23:59:59Z" };
    for (const status of ["locked", "active"] as const) for (const patch of [{ closesAt: next.closesAt }, { closesAt: null }, { opensAt: null, closesAt: null }, { opensAt: "2026-12-01T00:00:00.000Z", closesAt: "2027-04-01T00:00:00.000Z" }]) expect(checkAdminWindowUpdate({ ...expired, status }, { ...next, ...patch }, true, term, NOW).join(" ")).toContain("venció");
    expect(checkAdminWindowUpdate({ ...expired, status: "active" }, { ...next, status: "closed", opensAt: normalizeWindowIso(expired.opensAt), closesAt: normalizeWindowIso(expired.closesAt) }, true, term, NOW)).toEqual([]);
  });
  it("no ofrece reparación silenciosa para fechas guardadas inválidas y rechaza nuevas fechas vencidas", () => {
    const next = parseAdminCaptureWindowUpdate(body);
    for (const closesAt of ["2027-02-30T00:00:00Z", "2027-02-01", "bad"]) {
      const invalid = { ...window, status: "active" as const, closesAt };
      expect(getAdminWindowEditPolicy(invalid, true, term, NOW)).toMatchObject({ canEditDates: false, canClose: false });
      expect(checkAdminWindowUpdate(invalid, next, true, term, NOW).join(" ")).toContain("incoherentes");
    }
    expect(checkAdminWindowUpdate(window, { ...next, opensAt: null, closesAt: "2026-12-31T23:59:59.000Z" }, true, term, NOW).join(" ")).toContain("ya vencida");
  });
  it("mantiene la frontera inclusiva de apertura/cierre y la disponibilidad por contexto", () => {
    const active = { ...window, status: "active" as const, opensAt: NOW.toISOString(), closesAt: NOW.toISOString() };
    for (const [offset, expected] of [[-1, "locked"], [0, "active"], [1, "closed"]] as const) expect(getCaptureWindowPresentation(term, active, "secundaria", new Date(NOW.getTime() + offset)).effectiveStatus).toBe(expected);
    expect(getAdminWindowEditPolicy({ ...window, closesAt: NOW.toISOString() }, true, term, NOW).expired).toBe(false);
    expect(getAdminWindowEditPolicy({ ...window, closesAt: NOW.toISOString() }, true, term, new Date(NOW.getTime() + 1)).expired).toBe(true);
    expect(getCaptureWindowPresentation(term, null, "secundaria", NOW).canCapture).toBe(false);
  });
});
