import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as validatePost } from "@/app/api/admin/revision/[submissionId]/validar/route";
import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { getAdminReviewDetail } from "../admin-review";
import { getAdminValidationPreview, validateAdminSubmission } from "../admin-validation";
import { createDatabaseConnection, extractDatabaseErrorMessage, type DatabaseConnection } from "../client";
import { initializeDatabase } from "../migrate";
import { seedDatabase } from "../seed";
import { initializeLocalAdmin } from "../init-admin";
import { captureSubmissions, captureWindows, gradeEntries, students, teacherAssignments, teachers, users } from "../schema";
import { getAdminDashboardData } from "../admin-dashboard";
import { getTeacherCaptureWorkspace, submitTeacherCapture } from "../teacher-capture";
import { closeCachedAuthConnections, createTeacherAccount, getAuthenticatedTeacherPortalData } from "@/lib/auth";

const NOW = "2027-01-01T12:00:00.000Z";
const ADMIN = "user_admin_01";
const PREP = "subm_t2_math_group_1a_prep";
const SEC = "subm_t2_math_group_1a_sec";
const BASE_URL = "http://localhost:3000";
const PASSWORD = "ClaveFicticiaValidacion2027!";

describe("REV-01-B — validación administrativa individual transaccional", () => {
  const directories: string[] = [];
  const connections: DatabaseConnection[] = [];
  const originalEnv = { EDUGRADE_DB_PATH: process.env.EDUGRADE_DB_PATH, BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET, BETTER_AUTH_URL: process.env.BETTER_AUTH_URL };

  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(NOW)); });
  afterEach(async () => {
    vi.restoreAllMocks();
    await closeCachedAuthConnections();
    while (connections.length) await connections.pop()!.close();
    vi.useRealTimers();
    for (const [key, value] of Object.entries(originalEnv)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    (globalThis as { gc?: () => void }).gc?.();
    while (directories.length) {
      const directory = path.resolve(directories.pop()!);
      if (path.dirname(directory) !== path.resolve(os.tmpdir()) || !path.basename(directory).startsWith("edugrade-validation-")) throw new Error("Directorio temporal fuera del ámbito de prueba.");
      await fs.promises.rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 80 });
    }
  });

  async function fixture() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edugrade-validation-"));
    directories.push(dir);
    const filePath = path.join(dir, "validation.db");
    const conn = await initializeDatabase({ filePath });
    connections.push(conn);
    await seedDatabase(conn.db);
    return { conn, filePath };
  }
  async function fingerprint(conn: DatabaseConnection) {
    const tables = (await conn.client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")).rows;
    const result = [];
    for (const table of tables) result.push([table.name, (await conn.client.execute(`SELECT * FROM "${String(table.name).replace(/"/g, '""')}" ORDER BY rowid`)).rows]);
    return crypto.createHash("sha256").update(JSON.stringify(result)).digest("hex");
  }
  async function call(conn: DatabaseConnection, id = PREP, actor = ADMIN, version?: string) {
    return validateAdminSubmission(conn.db, { actorUserId: actor, submissionId: id, confirmed: true, expectedVersion: version ?? (await getAdminValidationPreview(conn.db, actor, id)).version, now: new Date(NOW) });
  }
  async function login(email: string) {
    const response = await authPost(new Request(`${BASE_URL}/api/auth/sign-in/email`, { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE_URL }, body: JSON.stringify({ email, password: PASSWORD }) }));
    expect(response.status).toBe(200);
    return response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
  }
  async function englishFixture(conn: DatabaseConnection) {
    const workspace = await getTeacherCaptureWorkspace(conn.db, { actorUserId: "user_teacher_04", assignmentId: "asg_eng_prep_b", now: NOW });
    const sent = await submitTeacherCapture(conn.db, { actorUserId: "user_teacher_04", assignmentId: "asg_eng_prep_b", now: NOW, confirmedByTeacher: true, distribution: { participation: 0, project: 0, assignments: 0, exam: 100 }, entries: workspace.rows.map((row) => ({ studentId: row.studentId, absences: 0, participation: 0, project: 0, assignments: 0, exam: 80 })) });
    return sent.submission!.id;
  }

  it("valida Preparatoria con actor/fecha del servidor, preserva cifras/envío y actualiza lecturas existentes", async () => {
    const { conn, filePath } = await fixture();
    const before = await getAdminReviewDetail(conn.db, ADMIN, PREP);
    const originalHeader = await conn.db.query.captureSubmissions.findFirst({ where: eq(captureSubmissions.id, PREP) });
    const originalRows = await conn.db.query.gradeEntries.findMany({ where: eq(gradeEntries.submissionId, PREP) });
    expect(before.validation.canValidate).toBe(true);
    expect((await call(conn)).outcome).toBe("validated");
    const after = await getAdminReviewDetail(conn.db, ADMIN, PREP);
    expect(after.row.status).toBe("validated");
    expect(after.row.submittedAt).toBe(before.row.submittedAt);
    expect(after.distribution).toEqual(before.distribution);
    expect(after.validation).toMatchObject({ canValidate: false, validatedAt: NOW, validatedBy: ADMIN, validatedByName: "Secretaría Académica Ficticia" });
    expect(after.rows.every((row) => row.status === "validated")).toBe(true);
    const header = await conn.db.query.captureSubmissions.findFirst({ where: eq(captureSubmissions.id, PREP) });
    expect(header).toEqual({ ...originalHeader, status: "validated", validatedBy: ADMIN, validatedAt: NOW, updatedAt: NOW });
    const persistedRows = await conn.db.query.gradeEntries.findMany({ where: eq(gradeEntries.submissionId, PREP) });
    expect(persistedRows).toHaveLength(originalRows.length);
    for (const row of originalRows) expect(persistedRows.find((item) => item.id === row.id)).toEqual({ ...row, status: "validated", updatedAt: NOW });
    const dashboard = await getAdminDashboardData({ filePath });
    expect(dashboard.status).toBe("ready");
    if (dashboard.status === "ready") expect(dashboard.termMetrics).toMatchObject({ submittedSubmissionsCount: 1, validatedSubmissionsCount: 3 });
    expect((await getAuthenticatedTeacherPortalData(conn.db, "user_teacher_03"))?.assignments.find((a) => a.assignmentId === "asg_math_group_1a_prep")?.submissionStatus).toBe("validated");
    await conn.close();
    connections.splice(connections.indexOf(conn), 1);
    const reopened = createDatabaseConnection({ filePath });
    connections.push(reopened);
    expect((await getAdminReviewDetail(reopened.db, ADMIN, PREP)).validation).toMatchObject({ validatedAt: NOW, validatedBy: ADMIN });
  });

  it("valida Secundaria decimal con ventana cerrada y docente/asignación desactivados", async () => {
    const { conn } = await fixture();
    await conn.db.update(captureWindows).set({ status: "closed" }).where(eq(captureWindows.id, "win_t2_sec"));
    await conn.db.update(teachers).set({ isActive: false }).where(eq(teachers.id, "teacher_01"));
    await conn.db.update(users).set({ isActive: false }).where(eq(users.id, "user_teacher_01"));
    await conn.db.update(teacherAssignments).set({ isActive: false }).where(eq(teacherAssignments.id, "asg_math_group_1a_sec"));
    const before = await getAdminReviewDetail(conn.db, ADMIN, SEC);
    expect(before.validation.canValidate).toBe(true);
    expect((await call(conn, SEC)).outcome).toBe("validated");
    const after = await getAdminReviewDetail(conn.db, ADMIN, SEC);
    expect(after.rows.map((r) => r.finalGrade)).toEqual(before.rows.map((r) => r.finalGrade));
    expect(after.distribution).toEqual({ participation: 2, project: 2.5, assignments: 2.5, exam: 3 });
  });

  it("valida el nivel íntegro de Inglés multigrupo sin reasignar alumnos ni modificar cifras", async () => {
    const { conn } = await fixture();
    const id = await englishFixture(conn);
    const before = await getAdminReviewDetail(conn.db, ADMIN, id);
    expect(new Set(before.rows.map((r) => r.officialGroupId)).size).toBeGreaterThan(1);
    expect((await call(conn, id)).outcome).toBe("validated");
    const after = await getAdminReviewDetail(conn.db, ADMIN, id);
    expect(after.rows).toHaveLength(before.rows.length);
    expect(after.rows.map((r) => [r.studentId, r.officialGroupId, r.finalGrade])).toEqual(before.rows.map((r) => [r.studentId, r.officialGroupId, r.finalGrade]));
    expect(after.rows.every((r) => r.status === "validated")).toBe(true);
  });

  it("exige admin activo en el servicio sin depender de la guardia HTTP", async () => {
    const { conn } = await fixture();
    const version = (await getAdminValidationPreview(conn.db, ADMIN, PREP)).version;
    const before = await fingerprint(conn);
    for (const actor of ["unknown", "", "user_teacher_03"]) await expect(call(conn, PREP, actor, version)).rejects.toMatchObject({ statusCode: actor === "user_teacher_03" ? 403 : 401 });
    expect(await fingerprint(conn)).toBe(before);
    for (const patch of [{ isActive: false, banned: false }, { isActive: true, banned: true }]) {
      await conn.db.update(users).set(patch).where(eq(users.id, ADMIN));
      const snapshot = await fingerprint(conn);
      await expect(call(conn, PREP, ADMIN, version)).rejects.toMatchObject({ statusCode: 401 });
      expect(await fingerprint(conn)).toBe(snapshot);
    }
  });

  it("rechaza contexto, distribución, cifras y estados incoherentes sin mutaciones", async () => {
    // Corrupt fixtures deliberately bypass their SQL triggers; production triggers stay intact.
    const cases = [
      "UPDATE capture_submissions SET participation_max=NULL,project_max=NULL,assignments_max=NULL,exam_max=NULL WHERE id='subm_t2_math_group_1a_prep'",
      "UPDATE capture_submissions SET participation_max=24 WHERE id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET participation=26 WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET participation='N/A' WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET participation=-1 WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET participation=1,project=1,assignments=1,exam=1,final_grade=4,scale_confirmed=0 WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET final_grade=NULL WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET final_grade=0 WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET absences=NULL WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET absences=1.5 WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET status='error' WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET status='duplicate' WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET status='validated' WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE grade_entries SET teacher_id='teacher_04' WHERE submission_id='subm_t2_math_group_1a_prep'",
      "UPDATE capture_submissions SET submitted_by=NULL WHERE id='subm_t2_math_group_1a_prep'",
      "UPDATE capture_submissions SET validated_by='user_admin_01',validated_at='2026-12-01T00:00:00Z' WHERE id='subm_t2_math_group_1a_prep'",
      "UPDATE capture_submissions SET status='draft' WHERE id='subm_t2_math_group_1a_prep'",
      "UPDATE terms SET status='closed' WHERE id='term_2'",
      "UPDATE terms SET status='locked' WHERE id='term_2'",
      "UPDATE school_cycles SET is_active=0",
      "UPDATE grade_scales SET max_grade=101 WHERE academic_level='preparatoria'",
      "DELETE FROM grade_entries WHERE id=(SELECT id FROM grade_entries WHERE submission_id='subm_t2_math_group_1a_prep' LIMIT 1)",
    ];
    for (const statement of cases) {
      const { conn } = await fixture();
      const triggers = await conn.client.execute("SELECT name FROM sqlite_master WHERE type='trigger'");
      for (const row of triggers.rows) await conn.client.execute(`DROP TRIGGER "${String(row.name).replace(/"/g, '""')}"`);
      await conn.client.execute(statement);
      const preview = await getAdminValidationPreview(conn.db, ADMIN, PREP);
      expect(preview.canValidate, statement).toBe(false);
      const before = await fingerprint(conn);
      await expect(call(conn, PREP, ADMIN, preview.version), statement).rejects.toMatchObject({ statusCode: 422, code: "INELIGIBLE_SUBMISSION" });
      expect(await fingerprint(conn), statement).toBe(before);
    }
  }, 30_000);

  it("una advertencia de escala confirmada permite validar sin imponer un mínimo aprobatorio", async () => {
    const { conn } = await fixture();
    await conn.db.update(gradeEntries).set({ participation: 1, project: 1, assignments: 1, exam: 1, finalGrade: 4, scaleConfirmed: true }).where(eq(gradeEntries.submissionId, PREP));
    expect((await call(conn)).outcome).toBe("validated");
    expect((await getAdminReviewDetail(conn.db, ADMIN, PREP)).rows.every((r) => r.finalGrade === 4)).toBe(true);
  });

  it("Secundaria con suma explícita cero sigue fuera de escala, sin modificar la entrega", async () => {
    const { conn } = await fixture();
    const triggers = await conn.client.execute("SELECT name FROM sqlite_master WHERE type='trigger'");
    for (const row of triggers.rows) await conn.client.execute(`DROP TRIGGER "${String(row.name).replace(/"/g, '""')}"`);
    await conn.db.update(gradeEntries).set({ participation: 0, project: 0, assignments: 0, exam: 0, finalGrade: 0 }).where(eq(gradeEntries.submissionId, SEC));
    const preview = await getAdminValidationPreview(conn.db, ADMIN, SEC);
    expect(preview.canValidate).toBe(false);
    const before = await fingerprint(conn);
    await expect(call(conn, SEC, ADMIN, preview.version)).rejects.toMatchObject({ statusCode: 422 });
    expect(await fingerprint(conn)).toBe(before);
  });

  it("detecta cambio de matrícula y grupo oficial de Inglés aunque permanezcan los mismos IDs", async () => {
    const { conn } = await fixture();
    const id = await englishFixture(conn);
    const before = await getAdminReviewDetail(conn.db, ADMIN, id);
    const first = before.rows[0];
    const otherGroup = before.rows.find((r) => r.officialGroupId !== first.officialGroupId)!.officialGroupId;
    await conn.db.update(students).set({ officialGroupId: otherGroup, listNumber: 99 }).where(eq(students.id, first.studentId));
    await expect(call(conn, id, ADMIN, before.validation.version)).rejects.toMatchObject({ statusCode: 409, code: "STALE_REVIEW" });
    const changed = await getAdminValidationPreview(conn.db, ADMIN, id);
    expect(changed.canValidate).toBe(false);
    const snapshot = await fingerprint(conn);
    await expect(call(conn, id, ADMIN, changed.version)).rejects.toMatchObject({ statusCode: 422 });
    expect(await fingerprint(conn)).toBe(snapshot);
    await conn.db.update(students).set({ isActive: false }).where(eq(students.id, first.studentId));
    expect((await getAdminValidationPreview(conn.db, ADMIN, id)).reasons.some((r) => /matrícula/.test(r))).toBe(true);
  });

  it("detecta cambios numéricos sin depender de updated_at y nunca valida una versión antigua", async () => {
    const { conn } = await fixture();
    const before = await getAdminReviewDetail(conn.db, ADMIN, PREP);
    const entry = await conn.db.query.gradeEntries.findFirst({ where: eq(gradeEntries.submissionId, PREP) });
    await conn.db.update(gradeEntries).set({ participation: entry!.participation! - 1, finalGrade: entry!.finalGrade! - 1 }).where(eq(gradeEntries.id, entry!.id));
    await expect(call(conn, PREP, ADMIN, before.validation.version)).rejects.toMatchObject({ code: "STALE_REVIEW", statusCode: 409 });
    expect((await call(conn)).outcome).toBe("validated");
  });

  it("una repetición es no-op y conserva responsable y fecha originales", async () => {
    const { conn } = await fixture();
    const version = (await getAdminValidationPreview(conn.db, ADMIN, PREP)).version;
    await call(conn, PREP, ADMIN, version);
    await conn.db.insert(users).values({ id: "admin_second", name: "Secretaría Ficticia Dos", email: "admin02@demo.edugrade.local", role: "admin" });
    const before = await fingerprint(conn);
    expect((await validateAdminSubmission(conn.db, { actorUserId: "admin_second", submissionId: PREP, confirmed: true, expectedVersion: version, now: new Date("2027-01-02T18:00:00.000Z") })).outcome).toBe("already_validated");
    expect(await fingerprint(conn)).toBe(before);
    expect((await getAdminReviewDetail(conn.db, ADMIN, PREP)).validation).toMatchObject({ validatedAt: NOW, validatedBy: ADMIN });
  });

  it("el detalle rechaza una versión mezclada cuando otra conexión cambia cifras durante su lectura", async () => {
    const { conn, filePath } = await fixture();
    const second = createDatabaseConnection({ filePath });
    connections.push(second);
    const entry = await conn.db.query.gradeEntries.findFirst({ where: eq(gradeEntries.submissionId, PREP) });
    const original = conn.db.query.captureSubmissions.findMany.bind(conn.db.query.captureSubmissions);
    let changed = false;
    const spy = vi.spyOn(conn.db.query.captureSubmissions, "findMany").mockImplementation(() => {
      const query = original();
      if (changed) return query;
      changed = true;
      // Real second-connection write scheduled between the two SELECT previews.
      return (async () => {
        const records = await query;
        await second.db.update(gradeEntries).set({ participation: entry!.participation! - 1, finalGrade: entry!.finalGrade! - 1 }).where(eq(gradeEntries.id, entry!.id));
        return records;
      })() as unknown as ReturnType<typeof original>;
    });
    await expect(getAdminReviewDetail(conn.db, ADMIN, PREP)).rejects.toMatchObject({ statusCode: 409, code: "REVIEW_CHANGED" });
    spy.mockRestore();
    expect((await conn.db.query.captureSubmissions.findFirst({ where: eq(captureSubmissions.id, PREP) }))?.status).toBe("submitted");
  });

  it("dos conexiones concurrentes no reemplazan actor/fecha ni duplican la transición", async () => {
    const { conn, filePath } = await fixture();
    await conn.db.insert(users).values({ id: "admin_second", name: "Secretaría Ficticia Dos", email: "admin02@demo.edugrade.local", role: "admin" });
    const second = createDatabaseConnection({ filePath });
    connections.push(second);
    await second.enableForeignKeys();
    const version = (await getAdminValidationPreview(conn.db, ADMIN, PREP)).version;
    const results = await Promise.allSettled([call(conn, PREP, ADMIN, version), call(second, PREP, "admin_second", version)]);
    expect(results.filter((r) => r.status === "fulfilled" && r.value.outcome === "validated")).toHaveLength(1);
    for (const result of results) {
      if (result.status === "rejected") expect(result.reason).toMatchObject({ statusCode: 409 });
    }
    const header = await conn.db.query.captureSubmissions.findFirst({ where: eq(captureSubmissions.id, PREP) });
    expect(header?.validatedAt).toBe(NOW);
    expect([ADMIN, "admin_second"]).toContain(header?.validatedBy);
    expect((await getAdminReviewDetail(conn.db, ADMIN, PREP)).rows.every((r) => r.status === "validated")).toBe(true);
  }, 15_000);

  it("un fallo real de trigger revierte tanto cabecera como todas las filas", async () => {
    const { conn } = await fixture();
    const version = (await getAdminValidationPreview(conn.db, ADMIN, PREP)).version;
    await conn.client.execute("CREATE TRIGGER fail_admin_validation BEFORE UPDATE ON grade_entries WHEN NEW.status='validated' BEGIN SELECT RAISE(ABORT,'FIXTURE_ROLLBACK'); END;");
    const before = await fingerprint(conn);
    let failure: unknown;
    try { await call(conn, PREP, ADMIN, version); } catch (error) { failure = error; }
    expect(extractDatabaseErrorMessage(failure)).toContain("FIXTURE_ROLLBACK");
    expect(await fingerprint(conn)).toBe(before);
  });

  it("POST exige sesión admin, origen/JSON y payload estricto; atribuye el resultado al actor real", async () => {
    const { conn, filePath } = await fixture();
    process.env.EDUGRADE_DB_PATH = filePath;
    process.env.BETTER_AUTH_URL = BASE_URL;
    process.env.BETTER_AUTH_SECRET = "test-only-admin-validation-secret-longer-than-32-chars";
    await initializeLocalAdmin({ filePath, email: "admin@demo.edugrade.local", name: "Secretaría Ficticia", password: PASSWORD });
    await createTeacherAccount(conn.db, ADMIN, { email: "docente-validacion@demo.edugrade.local", fullName: "Docente Ficticio Validación", password: PASSWORD });
    const admin = await login("admin@demo.edugrade.local");
    const teacher = await login("docente-validacion@demo.edugrade.local");
    const expectedVersion = (await getAdminValidationPreview(conn.db, ADMIN, PREP)).version;
    const context = { params: Promise.resolve({ submissionId: PREP }) };
    const send = (body: string, cookie = admin, contentType = "application/json", origin: string | null = BASE_URL) => validatePost(new Request(`${BASE_URL}/api/admin/revision/${PREP}/validar`, { method: "POST", headers: { "Content-Type": contentType, ...(origin === null ? {} : { Origin: origin }), ...(cookie ? { Cookie: cookie } : {}) }, body }), context);
    const body = JSON.stringify({ expectedVersion, confirmed: true });
    const before = await fingerprint(conn);
    expect((await send(body, "")).status).toBe(401);
    expect((await send(body, teacher)).status).toBe(403);
    expect((await send(body, admin, "text/plain")).status).toBe(415);
    expect((await send(body, admin, "application/json", null)).status).toBe(403);
    expect((await send(body, admin, "application/json", "https://external.example.invalid")).status).toBe(403);
    for (const malformed of ["{", "[]", "null", JSON.stringify({ expectedVersion, confirmed: false }), JSON.stringify({ expectedVersion }), JSON.stringify({ expectedVersion, confirmed: true, validatedBy: "forged" }), JSON.stringify({ expectedVersion: "bad", confirmed: true })]) expect((await send(malformed)).status).toBe(400);
    expect(await fingerprint(conn)).toBe(before);
    const response = await send(body);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({ outcome: "validated" });
    expect((await getAdminReviewDetail(conn.db, ADMIN, PREP)).validation.validatedBy).toBe(ADMIN);
  });
});
