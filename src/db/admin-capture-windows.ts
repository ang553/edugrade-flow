import crypto from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { checkAdminWindowUpdate, getAdminWindowEditPolicy, normalizeWindowIso, parseAdminCaptureWindowUpdate } from "../domain/academic/admin-capture-windows";
import { getCaptureWindowPresentation } from "../domain/academic/window-presentation";
import type { AcademicLevel } from "../domain/academic/types";
import { extractDatabaseErrorMessage, type AppDatabase } from "./client";
import { captureWindows, schoolCycles, terms, users } from "./schema";

type Reader = Pick<AppDatabase, "query">;
type Window = typeof captureWindows.$inferSelect;
type Cycle = typeof schoolCycles.$inferSelect;
type Term = typeof terms.$inferSelect;
export class AdminCaptureWindowError extends Error {
  constructor(public readonly code: string, public readonly statusCode: 400 | 401 | 403 | 404 | 409 | 422, message: string, public readonly reasons: string[] = []) { super(message); this.name = "AdminCaptureWindowError"; }
}
async function requireWindowAdmin(db: Reader, actorUserId: string) {
  const actor = actorUserId ? await db.query.users.findFirst({ where: eq(users.id, actorUserId), columns: { id: true, role: true, isActive: true, banned: true } }) : undefined;
  if (!actor || !actor.isActive || actor.banned) throw new AdminCaptureWindowError("UNAUTHORIZED", 401, "Se requiere una cuenta administrativa activa.");
  if (actor.role !== "admin") throw new AdminCaptureWindowError("FORBIDDEN", 403, "Solo Secretaría Académica puede administrar ventanas de captura.");
}
function version(window: Window, cycle: Cycle | undefined, term: Term | undefined) { return crypto.createHash("sha256").update(JSON.stringify({ window, cycle, term })).digest("hex"); }

export type AdminCaptureWindowItem = {
  id: string | null; version: string | null; cycleId: string; cycleName: string; termId: string; termName: string; academicLevel: AcademicLevel;
  configuredStatus: Window["status"] | null; effectiveStatus: Window["status"]; statusLabel: string;
  canCapture: boolean;
  opensAt: string | null; closesAt: string | null; timingNote: string | null;
  policy: ReturnType<typeof getAdminWindowEditPolicy>;
};
export type AdminCaptureWindowsData = {
  rows: AdminCaptureWindowItem[]; cycles: Array<{ id: string; name: string }>; terms: Array<{ id: string; name: string; cycleId: string }>;
  defaultCycleId: string; defaultTermId: string; evaluatedAt: string;
};

async function catalogs(db: Reader) {
  const [windows, cycles, terms] = await Promise.all([db.query.captureWindows.findMany(), db.query.schoolCycles.findMany(), db.query.terms.findMany()]);
  return { windows, cycles, terms };
}
/** SELECT-only. Missing rows remain absent and are never created automatically. */
export async function getAdminCaptureWindows(db: Reader, actorUserId: string, now = new Date()): Promise<AdminCaptureWindowsData> {
  await requireWindowAdmin(db, actorUserId);
  const before = await catalogs(db), after = await catalogs(db);
  await requireWindowAdmin(db, actorUserId);
  if (JSON.stringify(before) !== JSON.stringify(after)) throw new AdminCaptureWindowError("STALE_WINDOWS", 409, "La configuración cambió durante la consulta. Actualiza las ventanas.");
  const activeCycle = after.cycles.find((cycle) => cycle.isActive) ?? after.cycles[0];
  const activeTerm = after.terms.find((term) => term.cycleId === activeCycle?.id && term.status === "active") ?? after.terms.find((term) => term.cycleId === activeCycle?.id);
  const rows: AdminCaptureWindowItem[] = [];
  for (const term of after.terms) {
    const cycle = after.cycles.find((cycle) => cycle.id === term.cycleId);
    for (const academicLevel of ["secundaria", "preparatoria"] as const) {
      const window = after.windows.find((window) => window.cycleId === term.cycleId && window.termId === term.id && window.academicLevel === academicLevel);
      const presentation = getCaptureWindowPresentation(term, window, academicLevel, now);
      if (cycle?.id !== activeCycle?.id) {
        presentation.canCapture = false;
        presentation.effectiveStatus = window?.status === "closed" || term.status === "closed" ? "closed" : "locked";
        presentation.statusLabel = presentation.effectiveStatus === "closed" ? "Cerrada" : "Bloqueada";
        presentation.timingNote = "Este ciclo no corresponde al contexto docente actual; se muestra solo como consulta histórica.";
      }
      rows.push({ id: window?.id ?? null, version: window ? version(window, cycle, term) : null, cycleId: term.cycleId, cycleName: cycle?.name ?? "Ciclo no disponible", termId: term.id, termName: term.name, academicLevel, ...presentation, opensAt: window?.opensAt ?? null, closesAt: window?.closesAt ?? null, policy: window ? getAdminWindowEditPolicy(window, cycle?.isActive === true, term, now) : { canEditDates: false, canActivate: false, canClose: false, expired: false, reasons: ["No existe una ventana configurada; este bloque no crea ventanas."] } });
    }
  }
  return { rows, cycles: after.cycles.map(({ id, name }) => ({ id, name })), terms: after.terms.map(({ id, name, cycleId }) => ({ id, name, cycleId })), defaultCycleId: activeCycle?.id ?? "all", defaultTermId: activeTerm?.id ?? "all", evaluatedAt: now.toISOString() };
}

export async function updateAdminCaptureWindow(db: AppDatabase, actorUserId: string, windowId: string, raw: unknown, options?: { now?: Date }) {
  let request;
  try { request = parseAdminCaptureWindowUpdate(raw); } catch (error) { throw new AdminCaptureWindowError("INVALID_REQUEST", 400, error instanceof Error ? error.message : "La solicitud no es válida."); }
  try {
    return await db.transaction(async (tx) => {
      await requireWindowAdmin(tx, actorUserId);
      const window = await tx.query.captureWindows.findFirst({ where: eq(captureWindows.id, windowId) });
      if (!window) throw new AdminCaptureWindowError("WINDOW_NOT_FOUND", 404, "La ventana solicitada no existe; no se creará una nueva.");
      const [cycle, term] = await Promise.all([tx.query.schoolCycles.findFirst({ where: eq(schoolCycles.id, window.cycleId) }), tx.query.terms.findFirst({ where: eq(terms.id, window.termId) })]);
      if (version(window, cycle, term) !== request.expectedVersion) throw new AdminCaptureWindowError("STALE_WINDOW", 409, "La ventana o su contexto cambió. Actualiza la consulta antes de confirmar.");
      const now = options?.now ?? new Date();
      const reasons = checkAdminWindowUpdate(window, request, cycle?.isActive === true, term, now);
      if (reasons.length) throw new AdminCaptureWindowError("WINDOW_POLICY_BLOCKED", 422, "El cambio requiere una operación fuera de las ventanas ordinarias permitidas.", reasons);
      const opensAt = normalizeWindowIso(window.opensAt) === request.opensAt ? window.opensAt : request.opensAt;
      const closesAt = normalizeWindowIso(window.closesAt) === request.closesAt ? window.closesAt : request.closesAt;
      if (window.status === request.status && opensAt === window.opensAt && closesAt === window.closesAt) return { outcome: "unchanged" as const, message: "La ventana ya tiene esa configuración. No se guardaron cambios." };
      const changed = await tx.update(captureWindows).set({ status: request.status, opensAt, closesAt }).where(and(eq(captureWindows.id, window.id), eq(captureWindows.cycleId, window.cycleId), eq(captureWindows.termId, window.termId), eq(captureWindows.academicLevel, window.academicLevel), eq(captureWindows.status, window.status), window.opensAt === null ? isNull(captureWindows.opensAt) : eq(captureWindows.opensAt, window.opensAt), window.closesAt === null ? isNull(captureWindows.closesAt) : eq(captureWindows.closesAt, window.closesAt))).returning({ id: captureWindows.id });
      if (changed.length !== 1) throw new AdminCaptureWindowError("STALE_WINDOW", 409, "La ventana cambió durante la operación. Actualiza la consulta.");
      return { outcome: "updated" as const, message: "Ventana actualizada. Los docentes verán la disponibilidad vigente al navegar o recargar." };
    });
  } catch (error) {
    if (error instanceof AdminCaptureWindowError) throw error;
    if (/SQLITE_BUSY|SQLITE_LOCKED|database is locked/i.test(extractDatabaseErrorMessage(error))) throw new AdminCaptureWindowError("CONCURRENT_WINDOW", 409, "Otra operación está modificando las ventanas. Actualiza la consulta.");
    throw error;
  }
}
