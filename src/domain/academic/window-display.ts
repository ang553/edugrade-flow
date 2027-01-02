import { normalizeWindowIso } from "./admin-capture-windows";

const utcDateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "numeric", month: "long", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
  timeZone: "UTC", hourCycle: "h23",
});

/** Reading only: omit fractions without changing the original instant or form values. */
export function formatWindowDateUtc(value: string | null): string {
  if (value === null) return "Sin límite de fecha";
  try {
    const normalized = normalizeWindowIso(value);
    const parts = Object.fromEntries(utcDateFormatter.formatToParts(new Date(normalized!)).map((part) => [part.type, part.value]));
    return `${parts.day} de ${parts.month} de ${parts.year}, ${parts.hour}:${parts.minute}:${parts.second} UTC`;
  } catch { return "Fecha guardada inválida"; }
}

/** Keep the existing datetime-local representation, including millisecond precision. */
export function windowUtcInput(value: string | null): string {
  try { return normalizeWindowIso(value)?.slice(0, -1) ?? ""; } catch { return ""; }
}

/** The form is explicitly UTC; localized reading strings never enter the payload. */
export function windowIsoInput(value: string): string | null {
  return value ? `${value.length === 16 ? `${value}:00` : value}Z` : null;
}
