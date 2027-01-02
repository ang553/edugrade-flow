import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminBatchResultNotice } from "@/components/admin/AdminBatchValidation";
import { getAdminBatchResultPresentation, getBatchRequestErrorVariant } from "../admin-batch-result-presentation";
import type { AdminBatchResult, BatchResultCategory } from "../admin-validation-batch";

function report(categories: BatchResultCategory[], outcome: AdminBatchResult["outcome"] = "partial"): AdminBatchResult {
  const counts = { validated: 0, already_validated: 0, excluded: 0, conflict: 0, rolled_back: 0 };
  for (const category of categories) counts[category]++;
  return { outcome, counts, message: "No se conservaron validaciones nuevas del intento ficticio.", entries: categories.map((category, i) => ({ submissionId: `fictitious_${i}`, label: `Entrega ficticia ${i + 1}`, version: null, category, reasons: ["Motivo ficticio disponible al consultar el detalle."] })) };
}
describe("Presentación de resultado administrativo por lote", () => {
  beforeEach(() => vi.stubGlobal("React", React));
  afterEach(() => vi.unstubAllGlobals());
  it("distingue errores HTTP de revisión de fallos técnicos o resultado ambiguo de red", () => {
    for (const status of [400, 401, 403, 409, 422]) expect(getBatchRequestErrorVariant(status)).toBe("warning");
    for (const status of [500, 503, null]) expect(getBatchRequestErrorVariant(status)).toBe("danger");
  });
  it("2 nuevas y 1 ya validada son verdes con resumen breve y detalles HTML accesibles", () => {
    const value = report(["validated", "validated", "already_validated"]);
    expect(getAdminBatchResultPresentation(value)).toMatchObject({ variant: "success", summary: "2 validadas · 1 ya validada" });
    const html = renderToStaticMarkup(createElement(AdminBatchResultNotice, { result: value }));
    expect(html).toContain("bg-success-bg"); expect(html).toContain("2 validadas · 1 ya validada");
    expect(html).toContain("<details"); expect(html).toContain("<summary"); expect(html).toContain("Motivo ficticio");
  });
  it("un lote compuesto solo por ya validadas también es verde", () => {
    expect(getAdminBatchResultPresentation(report(["already_validated", "already_validated"], "no_changes"))).toMatchObject({ variant: "success", summary: "2 ya validadas" });
  });
  it.each(["excluded", "conflict"] as const)("%s produce amarillo y cuenta el problema", (category) => {
    const value = report(["validated", category]);
    const html = renderToStaticMarkup(createElement(AdminBatchResultNotice, { result: value }));
    expect(getAdminBatchResultPresentation(value).variant).toBe("warning");
    expect(html).toContain("bg-warning-bg"); expect(html).toContain("Motivo ficticio");
  });
  it("un bloqueo concurrente409 requiere revisión y se muestra amarillo", () => {
    expect(getAdminBatchResultPresentation(report(["conflict"], "conflict")).variant).toBe("warning");
  });
  it.each([report(["rolled_back"], "rolled_back"), report(["conflict", "already_validated"], "rolled_back")])("un fallo técnico tiene prioridad roja incluso sin filas revertidas", (value) => {
    const html = renderToStaticMarkup(createElement(AdminBatchResultNotice, { result: value }));
    expect(getAdminBatchResultPresentation(value).variant).toBe("danger");
    expect(html).toContain("bg-danger-bg"); expect(html).toContain(value.message);
  });
});
