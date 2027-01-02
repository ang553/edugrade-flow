import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as windowsGet } from "@/app/api/admin/ventanas/route";
import { PATCH as windowPatch } from "@/app/api/admin/ventanas/[windowId]/route";
import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { closeCachedAuthConnections, createTeacherAccount, getAuthenticatedTeacherPortalData } from "@/lib/auth";
import { getAdminCaptureWindows, updateAdminCaptureWindow } from "../admin-capture-windows";
import { getAdminValidationPreview, validateAdminSubmission } from "../admin-validation";
import { getAdminBatchValidationPreview, validateAdminSubmissionBatch } from "../admin-validation-batch";
import { createDatabaseConnection, extractDatabaseErrorMessage, type DatabaseConnection } from "../client";
import { initializeDatabase } from "../migrate";
import { seedDatabase } from "../seed";
import { initializeLocalAdmin } from "../init-admin";
import { captureWindows, schoolCycles, terms, users } from "../schema";
import { getAdminDashboardData } from "../admin-dashboard";
import { getTeacherCaptureWorkspace, saveTeacherCaptureDraft, submitTeacherCapture } from "../teacher-capture";

const NOW = "2027-01-01T12:00:00.000Z";
const ADMIN = "user_admin_01";
const SEC = "win_t2_sec", PREP = "win_t2_prep";
const BASE_URL = "http://localhost:3000", PASSWORD = "ClaveFicticiaVentanas2027!";

describe("REV-01-D — edición ordinaria de ventanas persistidas", () => {
  const directories: string[] = [], connections: DatabaseConnection[] = [];
  const originalEnv = { EDUGRADE_DB_PATH: process.env.EDUGRADE_DB_PATH, BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET, BETTER_AUTH_URL: process.env.BETTER_AUTH_URL };
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(NOW)); });
  afterEach(async () => {
    vi.restoreAllMocks(); await closeCachedAuthConnections();
    while (connections.length) await connections.pop()!.close();
    vi.useRealTimers();
    for (const [key, value] of Object.entries(originalEnv)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    (globalThis as { gc?: () => void }).gc?.();
    await new Promise<void>((resolve) => setImmediate(resolve));
    while (directories.length) {
      const directory = path.resolve(directories.pop()!);
      if (path.dirname(directory) !== path.resolve(os.tmpdir()) || !path.basename(directory).startsWith("edugrade-windows-")) throw new Error("Directorio temporal fuera del ámbito de prueba.");
      await fs.promises.rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 80 });
    }
  }, 30_000);
  async function fixture() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edugrade-windows-")); directories.push(dir);
    const filePath = path.join(dir, "windows.db");
    const conn = await initializeDatabase({ filePath }); connections.push(conn); await seedDatabase(conn.db);
    return { conn, filePath };
  }
  async function snapshot(conn: DatabaseConnection) {
    const tables = (await conn.client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")).rows;
    const result: Record<string, Record<string, unknown>[]> = {};
    for (const table of tables) result[String(table.name)] = (await conn.client.execute(`SELECT * FROM "${String(table.name).replace(/"/g, '""')}" ORDER BY rowid`)).rows as Record<string, unknown>[];
    return result;
  }
  async function fingerprint(conn: DatabaseConnection) { return crypto.createHash("sha256").update(JSON.stringify(await snapshot(conn))).digest("hex"); }
  async function body(conn: DatabaseConnection, id = SEC, patch: Record<string, unknown> = {}) {
    const row = (await getAdminCaptureWindows(conn.db, ADMIN)).rows.find((row) => row.id === id)!;
    return { status: row.configuredStatus, opensAt: row.opensAt, closesAt: row.closesAt, expectedVersion: row.version, confirmed: true, ...patch };
  }
  async function update(conn: DatabaseConnection, id = SEC, patch: Record<string, unknown> = {}) { return updateAdminCaptureWindow(conn.db, ADMIN, id, await body(conn, id, patch)); }
  async function login(email: string) {
    const response = await authPost(new Request(`${BASE_URL}/api/auth/sign-in/email`, { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE_URL }, body: JSON.stringify({ email, password: PASSWORD }) }));
    expect(response.status).toBe(200); return response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
  }

  it("consulta solo con SELECT y muestra ventanas ausentes sin crearlas ni inventar IDs", async () => {
    const { conn } = await fixture();
    await conn.db.delete(captureWindows).where(eq(captureWindows.id, PREP));
    const before = await fingerprint(conn);
    await conn.client.execute("PRAGMA query_only=ON");
    const data = await getAdminCaptureWindows(conn.db, ADMIN);
    expect(data.rows.find((row) => row.termId === "term_2" && row.academicLevel === "preparatoria")).toMatchObject({ id: null, version: null, configuredStatus: null, canCapture: false, policy: { canEditDates: false, canActivate: false, canClose: false } });
    expect(data.defaultTermId).toBe("term_2"); expect(await fingerprint(conn)).toBe(before);
    await conn.client.execute("PRAGMA query_only=OFF");
    await expect(updateAdminCaptureWindow(conn.db, ADMIN, "missing", await body(conn))).rejects.toMatchObject({ statusCode: 404 });
    expect(await fingerprint(conn)).toBe(before);
  });

  it("activa, edita fechas UTC opcionales y cierra una ventana; todas las otras tablas y el otro nivel quedan intactos al reabrir", async () => {
    const { conn, filePath } = await fixture();
    const before = await snapshot(conn);
    expect((await update(conn, SEC, { status: "active" })).outcome).toBe("updated");
    expect((await update(conn, SEC, { opensAt: "2027-01-02T06:00:00-06:00", closesAt: null })).outcome).toBe("updated");
    let saved = await conn.db.query.captureWindows.findFirst({ where: eq(captureWindows.id, SEC) });
    expect(saved).toMatchObject({ status: "active", opensAt: "2027-01-02T12:00:00.000Z", closesAt: null });
    expect((await update(conn, SEC, { opensAt: null, closesAt: null })).outcome).toBe("updated");
    expect((await update(conn, SEC, { status: "closed" })).outcome).toBe("updated");
    saved = await conn.db.query.captureWindows.findFirst({ where: eq(captureWindows.id, SEC) });
    const expected = structuredClone(before);
    Object.assign(expected.capture_windows.find((row) => row.id === SEC)!, { status: "closed", opens_at: null, closes_at: null });
    expect(await snapshot(conn)).toEqual(expected);
    expect(saved).toMatchObject({ cycleId: "cycle_2025_2026", termId: "term_2", academicLevel: "secundaria" });
    await conn.close(); connections.splice(connections.indexOf(conn), 1);
    const reopened = createDatabaseConnection({ filePath }); connections.push(reopened);
    expect(await snapshot(reopened)).toEqual(expected);
  });

  it("también cierra Preparatoria con fechas exactas y admite no-op de edición permitida sin escrituras", async () => {
    const { conn } = await fixture();
    const before = await fingerprint(conn);
    expect((await update(conn, PREP)).outcome).toBe("unchanged"); expect(await fingerprint(conn)).toBe(before);
    const windows = await conn.db.query.captureWindows.findMany();
    await update(conn, PREP, { status: "closed" });
    const after = await conn.db.query.captureWindows.findMany();
    expect(after).toEqual(windows.map((row) => row.id === PREP ? { ...row, status: "closed" } : row));
  });

  it("exige administrador activo en consulta y dentro de mutación; no devuelve informes a docentes", async () => {
    const { conn } = await fixture(); const request = await body(conn, SEC, { status: "active" });
    const before = await fingerprint(conn);
    for (const actor of ["", "missing", "user_teacher_02"]) {
      const statusCode = actor === "user_teacher_02" ? 403 : 401;
      await expect(getAdminCaptureWindows(conn.db, actor)).rejects.toMatchObject({ statusCode });
      await expect(updateAdminCaptureWindow(conn.db, actor, SEC, request)).rejects.toMatchObject({ statusCode });
    }
    expect(await fingerprint(conn)).toBe(before);
    for (const patch of [{ isActive: false, banned: false }, { isActive: true, banned: true }]) {
      await conn.db.update(users).set(patch).where(eq(users.id, ADMIN)); const snapshot = await fingerprint(conn);
      await expect(getAdminCaptureWindows(conn.db, ADMIN)).rejects.toMatchObject({ statusCode: 401 });
      await expect(updateAdminCaptureWindow(conn.db, ADMIN, SEC, request)).rejects.toMatchObject({ statusCode: 401 });
      expect(await fingerprint(conn)).toBe(snapshot);
    }
  });

  it("bloquea transiciones no aprobadas, periodos no activos y ciclo inactivo sin alterar datos", async () => {
    const cases = [
      { setup: "UPDATE capture_windows SET status='closed' WHERE id='win_t2_sec'", patch: { status: "active" } },
      { setup: "UPDATE capture_windows SET status='closed' WHERE id='win_t2_sec'", patch: { status: "closed", closesAt: null } },
      { setup: "SELECT 1", patch: { status: "closed" } },
      { setup: "UPDATE capture_windows SET status='active' WHERE id='win_t2_sec'", patch: { status: "locked" } },
      { setup: "UPDATE terms SET status='closed' WHERE id='term_2'", patch: { status: "active" } },
      { setup: "UPDATE terms SET status='locked' WHERE id='term_2'", patch: { status: "active" } },
      { setup: "UPDATE school_cycles SET is_active=0", patch: { status: "active" } },
    ];
    for (const item of cases) {
      const { conn } = await fixture(); await conn.client.execute(item.setup);
      const request = await body(conn, SEC, item.patch), before = await fingerprint(conn);
      await expect(updateAdminCaptureWindow(conn.db, ADMIN, SEC, request)).rejects.toMatchObject({ statusCode: 422 });
      expect(await fingerprint(conn)).toBe(before);
    }
  });

  it("ventanas vencidas no admiten extensión, fechas null, eliminación ni activación; activa vencida solo puede cerrarse con originales", async () => {
    for (const status of ["locked", "active"] as const) {
      const { conn } = await fixture();
      await conn.db.update(captureWindows).set({ status, opensAt: "2026-12-01T00:00:00.000Z", closesAt: "2026-12-31T23:59:59.000Z" }).where(eq(captureWindows.id, SEC));
      for (const patch of [{ status: "active", closesAt: "2027-05-01T00:00:00.000Z" }, { status: "active", closesAt: null }, { status: "active", opensAt: null, closesAt: null }, { status, opensAt: null }]) {
        const request = await body(conn, SEC, patch), before = await fingerprint(conn);
        await expect(updateAdminCaptureWindow(conn.db, ADMIN, SEC, request)).rejects.toMatchObject({ statusCode: 422, reasons: [expect.stringContaining("venció")] });
        expect(await fingerprint(conn)).toBe(before);
      }
      if (status === "active") {
        const original = await conn.db.query.captureWindows.findFirst({ where: eq(captureWindows.id, SEC) });
        await update(conn, SEC, { status: "closed" });
        expect(await conn.db.query.captureWindows.findFirst({ where: eq(captureWindows.id, SEC) })).toEqual({ ...original, status: "closed" });
      }
    }
  });

  it("rechaza nuevas fechas vencidas/calendarios imposibles/identidades forjadas y explica fechas legacy inválidas sin repararlas", async () => {
    const { conn } = await fixture(); const request = await body(conn, SEC, { status: "active" });
    const before = await fingerprint(conn);
    for (const patch of [{ cycleId: "forged" }, { termId: "forged" }, { academicLevel: "preparatoria" }, { windowId: PREP }, { actorUserId: "forged" }, { status: ["active"] }, { confirmed: false }, { expectedVersion: "bad" }, { opensAt: "2027-02-30T00:00:00Z" }, { opensAt: "2027-01-01" }, { opensAt: "2027-04-01T00:00:00Z" }]) await expect(updateAdminCaptureWindow(conn.db, ADMIN, SEC, { ...request, ...patch })).rejects.toMatchObject({ statusCode: 400 });
    expect(await fingerprint(conn)).toBe(before);
    await expect(updateAdminCaptureWindow(conn.db, ADMIN, SEC, { ...request, opensAt: null, closesAt: "2026-12-31T00:00:00Z" })).rejects.toMatchObject({ statusCode: 422 });
    for (const value of ["2027-02-30T00:00:00Z", "2027-03-01", "invalid"]) {
      await conn.db.update(captureWindows).set({ closesAt: value }).where(eq(captureWindows.id, SEC));
      const invalidRequest = await body(conn, SEC, { status: "active", closesAt: "2027-04-01T00:00:00Z" });
      const snapshot = await fingerprint(conn);
      await expect(updateAdminCaptureWindow(conn.db, ADMIN, SEC, invalidRequest)).rejects.toMatchObject({ statusCode: 422, reasons: [expect.stringContaining("incoherentes")] });
      expect(await fingerprint(conn)).toBe(snapshot);
    }
  });

  it("cambios de versión de ventana o contexto obligan a actualizar", async () => {
    const { conn } = await fixture(); const request = await body(conn, SEC, { status: "active" });
    await conn.db.update(terms).set({ name: "Trimestre Ficticio Actualizado" }).where(eq(terms.id, "term_2"));
    const before = await fingerprint(conn);
    await expect(updateAdminCaptureWindow(conn.db, ADMIN, SEC, request)).rejects.toMatchObject({ statusCode: 409, code: "STALE_WINDOW" });
    expect(await fingerprint(conn)).toBe(before);
    const fresh = await body(conn, SEC, { status: "active" });
    await conn.db.update(captureWindows).set({ opensAt: null }).where(eq(captureWindows.id, SEC));
    const changed = await fingerprint(conn);
    await expect(updateAdminCaptureWindow(conn.db, ADMIN, SEC, fresh)).rejects.toMatchObject({ statusCode: 409 });
    expect(await fingerprint(conn)).toBe(changed);
  });

  it("dos conexiones concurrentes conservan una sola transición y exigen nueva versión al segundo intento", async () => {
    const { conn, filePath } = await fixture(); const request = await body(conn, SEC, { status: "active" });
    const second = createDatabaseConnection({ filePath }); connections.push(second); await second.enableForeignKeys();
    const results = await Promise.allSettled([updateAdminCaptureWindow(conn.db, ADMIN, SEC, request), updateAdminCaptureWindow(second.db, ADMIN, SEC, request)]);
    expect(results.filter((result) => result.status === "fulfilled" && result.value.outcome === "updated")).toHaveLength(1);
    for (const result of results) if (result.status === "rejected") expect(result.reason).toMatchObject({ statusCode: 409 });
    expect((await conn.db.query.captureWindows.findFirst({ where: eq(captureWindows.id, SEC) }))?.status).toBe("active");
  }, 15_000);

  it("un fallo real de trigger revierte también un efecto secundario ficticio sobre el otro nivel", async () => {
    const { conn } = await fixture(); const request = await body(conn, SEC, { status: "active" });
    await conn.client.execute("CREATE TRIGGER fail_window_change AFTER UPDATE ON capture_windows WHEN NEW.id='win_t2_sec' BEGIN UPDATE capture_windows SET status='closed' WHERE id='win_t2_prep'; SELECT RAISE(ABORT,'FICTITIOUS_WINDOW_FAILURE'); END;");
    const before = await fingerprint(conn);
    let failureMessage = "";
    try { await updateAdminCaptureWindow(conn.db, ADMIN, SEC, request); } catch (error) { failureMessage = extractDatabaseErrorMessage(error); }
    expect(failureMessage).toContain("FICTITIOUS_WINDOW_FAILURE");
    expect(await fingerprint(conn)).toBe(before);
  });

  it("dashboard, portal y guard docente coinciden antes/igual/después de apertura y cierre; guardar/enviar usan esos mismos límites", async () => {
    const { conn, filePath } = await fixture();
    const close = "2027-01-01T12:00:01.000Z";
    await conn.db.update(captureWindows).set({ opensAt: NOW, closesAt: close }).where(eq(captureWindows.id, PREP));
    const timestamps = ["2027-01-01T11:59:59.999Z", NOW, "2027-01-01T12:00:00.500Z", close, "2027-01-01T12:00:01.001Z"];
    for (const [index, now] of timestamps.entries()) {
      const dashboard = await getAdminDashboardData({ filePath, now });
      const portal = await getAuthenticatedTeacherPortalData(conn.db, "user_teacher_02", { now });
      const workspace = await getTeacherCaptureWorkspace(conn.db, { actorUserId: "user_teacher_02", assignmentId: "asg_hist_group_1a_prep", now });
      const expected = index === 0 ? "locked" : index === 4 ? "closed" : "active";
      expect(dashboard.status).toBe("ready");
      if (dashboard.status === "ready") { expect(dashboard.captureWindows.find((row) => row.academicLevel === "preparatoria")).toMatchObject({ status: expected, configuredStatus: "active" }); expect(dashboard.allTermRows.filter((row) => row.academicLevel === "preparatoria").every((row) => row.windowStatus === expected)).toBe(true); }
      expect(portal?.captureWindows.find((row) => row.academicLevel === "preparatoria")).toMatchObject({ status: expected, configuredStatus: "active" });
      expect(portal?.assignments.find((row) => row.assignmentId === "asg_hist_group_1a_prep")?.canEditCapture).toBe(expected === "active");
      expect(workspace.captureWindow?.effectiveStatus).toBe(expected); expect(workspace.canEdit).toBe(expected === "active");
      if (expected !== "active") {
        const before = await fingerprint(conn);
        for (const operation of [saveTeacherCaptureDraft, submitTeacherCapture]) await expect(operation(conn.db, { actorUserId: "user_teacher_02", assignmentId: "asg_hist_group_1a_prep", now, distribution: { participation: 0, project: 0, assignments: 0, exam: 100 }, entries: [], confirmedByTeacher: true })).rejects.toMatchObject({ statusCode: 409, code: "CAPTURE_WINDOW_CLOSED" });
        expect(await fingerprint(conn)).toBe(before);
      }
    }
    await saveTeacherCaptureDraft(conn.db, { actorUserId: "user_teacher_02", assignmentId: "asg_hist_group_1a_prep", now: NOW, distribution: { participation: 0, project: 0, assignments: 0, exam: 100 }, entries: [] });
    const workspace = await getTeacherCaptureWorkspace(conn.db, { actorUserId: "user_teacher_02", assignmentId: "asg_hist_group_1a_prep", now: close });
    await submitTeacherCapture(conn.db, { actorUserId: "user_teacher_02", assignmentId: "asg_hist_group_1a_prep", now: close, confirmedByTeacher: true, distribution: { participation: 0, project: 0, assignments: 0, exam: 100 }, entries: workspace.rows.map((row) => ({ studentId: row.studentId, absences: 0, participation: 0, project: 0, assignments: 0, exam: 80 })) });
    const portal = await getAuthenticatedTeacherPortalData(conn.db, "user_teacher_02", { now: NOW });
    expect(portal?.assignments.find((row) => row.assignmentId === "asg_hist_group_1a_prep")).toMatchObject({ windowStatus: "active", submissionStatus: "submitted", canEditCapture: false });
    expect(portal?.assignments.filter((row) => row.canEditCapture).every((row) => !["submitted", "validated"].includes(row.submissionStatus))).toBe(true);
    expect((await getTeacherCaptureWorkspace(conn.db, { actorUserId: "user_teacher_02", assignmentId: "asg_hist_group_1a_prep", now: NOW })).canEdit).toBe(false);
  });

  it("un ciclo histórico activo por fechas nunca se presenta como disponible para el contexto docente actual", async () => {
    const { conn } = await fixture();
    await conn.db.insert(schoolCycles).values({ id: "cycle_fictitious_history", name: "Ciclo Ficticio Histórico", startYear: 2020, endYear: 2021, isActive: false });
    await conn.db.insert(terms).values({ id: "term_fictitious_history", cycleId: "cycle_fictitious_history", name: "Trimestre Ficticio Histórico", order: 1, status: "active" });
    await conn.db.insert(captureWindows).values({ id: "window_fictitious_history", cycleId: "cycle_fictitious_history", termId: "term_fictitious_history", academicLevel: "preparatoria", status: "active", opensAt: null, closesAt: null });
    const item = (await getAdminCaptureWindows(conn.db, ADMIN)).rows.find((row) => row.id === "window_fictitious_history");
    expect(item).toMatchObject({ configuredStatus: "active", canCapture: false, effectiveStatus: "locked", policy: { canEditDates: false } });
    expect(item?.timingNote).toContain("histórica");
  });

  it("cerrar ventanas mediante D no bloquea validación administrativa B/C con trimestre activo", async () => {
    const { conn } = await fixture();
    const prep = "subm_t2_math_group_1a_prep", sec = "subm_t2_math_group_1a_sec";
    const before = await getAdminValidationPreview(conn.db, ADMIN, prep);
    const batch = await getAdminBatchValidationPreview(conn.db, ADMIN, { submissionIds: [sec] });
    await update(conn, PREP, { status: "closed" }); await update(conn, SEC, { status: "active" }); await update(conn, SEC, { status: "closed" });
    expect(await getAdminValidationPreview(conn.db, ADMIN, prep)).toEqual(before);
    expect(await getAdminBatchValidationPreview(conn.db, ADMIN, { submissionIds: [sec] })).toEqual(batch);
    expect((await validateAdminSubmission(conn.db, { actorUserId: ADMIN, submissionId: prep, expectedVersion: before.version, confirmed: true })).outcome).toBe("validated");
    expect((await validateAdminSubmissionBatch(conn.db, ADMIN, { submissionIds: [sec], confirmedEligibleIds: [sec], expectedVersions: [{ submissionId: sec, version: batch.entries[0].version }], confirmed: true })).counts.validated).toBe(1);
  });

  it("GET/PATCH reales protegen sesión/rol/JSON/origen/payload; PATCH persiste y un trigger devuelve500 sin cambios", async () => {
    const { conn, filePath } = await fixture();
    process.env.EDUGRADE_DB_PATH = filePath; process.env.BETTER_AUTH_URL = BASE_URL; process.env.BETTER_AUTH_SECRET = "test-only-admin-windows-secret-longer-than-32-chars";
    await initializeLocalAdmin({ filePath, email: "admin@demo.edugrade.local", name: "Secretaría Ficticia", password: PASSWORD });
    await createTeacherAccount(conn.db, ADMIN, { email: "docente-ventanas@demo.edugrade.local", fullName: "Docente Ficticio Ventanas", password: PASSWORD });
    const admin = await login("admin@demo.edugrade.local"), teacher = await login("docente-ventanas@demo.edugrade.local");
    const request = await body(conn, SEC, { status: "active" });
    const send = (value: string, cookie = admin, contentType = "application/json", origin: string | null = BASE_URL) => windowPatch(new Request(`${BASE_URL}/api/admin/ventanas/${SEC}`, { method: "PATCH", headers: { "Content-Type": contentType, ...(origin === null ? {} : { Origin: origin }), ...(cookie ? { Cookie: cookie } : {}) }, body: value }), { params: Promise.resolve({ windowId: SEC }) });
    const before = await fingerprint(conn), serialized = JSON.stringify(request);
    expect((await windowsGet(new Request(`${BASE_URL}/api/admin/ventanas`))).status).toBe(401);
    expect((await windowsGet(new Request(`${BASE_URL}/api/admin/ventanas`, { headers: { Cookie: teacher } }))).status).toBe(403);
    expect((await send(serialized, "")).status).toBe(401); expect((await send(serialized, teacher)).status).toBe(403);
    expect((await send(serialized, admin, "text/plain")).status).toBe(415); expect((await send(serialized, admin, "application/json", null)).status).toBe(403); expect((await send(serialized, admin, "application/json", "https://external.example.invalid")).status).toBe(403);
    for (const invalid of ["{", "[]", "null", JSON.stringify({ ...request, cycleId: "forged" }), JSON.stringify({ ...request, status: ["active"] }), JSON.stringify({ ...request, confirmed: false })]) expect((await send(invalid)).status).toBe(400);
    const consultation = await windowsGet(new Request(`${BASE_URL}/api/admin/ventanas`, { headers: { Cookie: admin } }));
    expect(consultation.status).toBe(200); expect(consultation.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await fingerprint(conn)).toBe(before);
    await conn.client.execute("CREATE TRIGGER fail_api_window AFTER UPDATE ON capture_windows WHEN NEW.id='win_t2_sec' BEGIN SELECT RAISE(ABORT,'FICTITIOUS_WINDOW_API_FAILURE'); END;");
    const failed = await send(serialized); expect(failed.status).toBe(500); expect(JSON.stringify(await failed.json())).not.toContain("FICTITIOUS_WINDOW_API_FAILURE"); expect(await fingerprint(conn)).toBe(before);
    await conn.client.execute("DROP TRIGGER fail_api_window");
    const response = await send(serialized); expect(response.status).toBe(200); expect(response.headers.get("Cache-Control")).toBe("private, no-store"); expect(await response.json()).toMatchObject({ outcome: "updated" });
    expect((await conn.db.query.captureWindows.findFirst({ where: eq(captureWindows.id, SEC) }))?.status).toBe("active");
  });
});
