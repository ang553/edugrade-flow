import { describe, expect, it, vi } from "vitest";
import { formatWindowDateUtc, windowIsoInput, windowUtcInput } from "../window-display";

describe("Lectura de ventanas en español y edición UTC sin pérdida de precisión", () => {
  it("muestra fecha española legible y segundos, sin milisegundos", () => {
    expect(formatWindowDateUtc("2027-01-14T15:14:51.275Z")).toBe("14 de enero de 2027, 15:14:51 UTC");
  });
  it("un offset cercano a medianoche se lee en el día UTC correcto y con hora00, nunca24", () => {
    expect(formatWindowDateUtc("2027-01-13T18:14:51-06:00")).toBe("14 de enero de 2027, 00:14:51 UTC");
    expect(formatWindowDateUtc("2027-01-14T00:00:00.000Z")).toBe("14 de enero de 2027, 00:00:00 UTC");
  });
  it("oculta fracciones solo al leer y conserva su roundtrip exacto y las cadenas originales", () => {
    const values = Object.freeze({ opensAt: "2027-01-14T15:14:51.275Z", closesAt: "2027-02-01T23:59:59.007Z" });
    const original = JSON.stringify(values);
    for (const value of Object.values(values)) {
      expect(formatWindowDateUtc(value)).not.toMatch(/\.\d/);
      expect(windowIsoInput(windowUtcInput(value))).toBe(value);
      expect(windowUtcInput(value)).toMatch(/\.\d{3}$/);
    }
    expect(JSON.stringify(values)).toBe(original);
  });
  it("la edición normaliza un offset a una copia UTC del mismo instante, conservando sus milisegundos", () => {
    const original = "2027-01-13T18:14:51.275-06:00";
    const input = windowUtcInput(original);
    expect(input).toBe("2027-01-14T00:14:51.275");
    expect(windowIsoInput(input)).toBe("2027-01-14T00:14:51.275Z");
    expect(Date.parse(windowIsoInput(input)!)).toBe(Date.parse(original));
    expect(original).toBe("2027-01-13T18:14:51.275-06:00");
  });
  it("conserva segundos cero y la entrada sin segundos mantiene la conversión UTC existente", () => {
    expect(windowIsoInput(windowUtcInput("2027-01-14T15:14:00.000Z"))).toBe("2027-01-14T15:14:00.000Z");
    expect(windowIsoInput("2027-01-14T15:14")).toBe("2027-01-14T15:14:00Z");
  });
  it("una fecha opcional ausente se distingue de una fecha inválida", () => {
    expect(formatWindowDateUtc(null)).toBe("Sin límite de fecha");
    expect(windowUtcInput(null)).toBe("");
    expect(windowIsoInput("")).toBeNull();
  });
  it.each(["2027-02-30T12:00:00Z", "2027-02-29T12:00:00Z", "2027-01-14T15:14:51", "2027-01-14", "invalid"])("no normaliza silenciosamente un calendario imposible o fecha sin zona: %s", (value) => {
    expect(formatWindowDateUtc(value)).toBe("Fecha guardada inválida");
    expect(windowUtcInput(value)).toBe("");
  });
  it("la lectura usa UTC incluso al crear el formateador bajo otra zona local", async () => {
    const original = process.env.TZ;
    try {
      process.env.TZ = "Pacific/Honolulu";
      vi.resetModules();
      const reloaded = await import("../window-display");
      expect(reloaded.formatWindowDateUtc("2027-01-14T00:00:00Z")).toBe("14 de enero de 2027, 00:00:00 UTC");
    } finally { if (original === undefined) delete process.env.TZ; else process.env.TZ = original; }
  });
  it("formatea otras fechas y años sin inferir semestres ni periodos escolares", () => {
    expect(formatWindowDateUtc("2040-07-03T09:08:07Z")).toBe("3 de julio de 2040, 09:08:07 UTC");
    expect(formatWindowDateUtc("2040-07-03T09:08:07Z")).not.toMatch(/semestre|trimestre/i);
  });
});
