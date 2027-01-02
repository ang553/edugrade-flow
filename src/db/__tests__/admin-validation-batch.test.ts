import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as batchPost } from "@/app/api/admin/revision/validar-lote/route";
import { POST as previewPost } from "@/app/api/admin/revision/validar-lote/preview/route";
import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { parseBatchConfirmationRequest, parseBatchPreviewRequest, type AdminBatchPreview, type BatchConfirmationRequest } from "@/domain/academic/admin-validation-batch";
import { closeCachedAuthConnections, createTeacherAccount, getAuthenticatedTeacherPortalData } from "@/lib/auth";
import { getAdminReviewDetail, getAdminReviewInbox } from "../admin-review";
import { getAdminBatchValidationPreview, validateAdminSubmissionBatch } from "../admin-validation-batch";
import { createDatabaseConnection, type DatabaseConnection } from "../client";
import { initializeDatabase } from "../migrate";
import { seedDatabase } from "../seed";
import { initializeLocalAdmin } from "../init-admin";
import { captureSubmissions, gradeEntries, students, users } from "../schema";
import { getAdminDashboardData } from "../admin-dashboard";
import { getTeacherCaptureWorkspace, submitTeacherCapture } from "../teacher-capture";

const NOW = "2027-01-01T12:00:00.000Z";
const ADMIN = "user_admin_01";
const PREP = "subm_t2_math_group_1a_prep";
const SEC = "subm_t2_math_group_1a_sec";
const ALREADY = "subm_t2_eng_prep_a";
const BASE_URL = "http://localhost:3000";
const PASSWORD = "ClaveFicticiaLotes2027!";

describe("REV-01-C — lotes administrativos reales y atómicos", () => {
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
      if (path.dirname(directory) !== path.resolve(os.tmpdir()) || !path.basename(directory).startsWith("edugrade-batch-")) throw new Error("Directorio temporal fuera del ámbito de prueba.");
      await fs.promises.rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 80 });
    }
  });
  async function fixture() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edugrade-batch-"));
    directories.push(dir);
    const filePath = path.join(dir, "batch.db");
    const conn = await initializeDatabase({ filePath });
    connections.push(conn);
    await seedDatabase(conn.db);
    return { conn, filePath };
  }
  async function snapshot(conn: DatabaseConnection) {
    const tables = (await conn.client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")).rows;
    const result: Record<string, Record<string, unknown>[]> = {};
    for (const table of tables) result[String(table.name)] = (await conn.client.execute(`SELECT * FROM "${String(table.name).replace(/"/g, '""')}" ORDER BY rowid`)).rows as Record<string, unknown>[];
    return result;
  }
  async function fingerprint(conn: DatabaseConnection) { return crypto.createHash("sha256").update(JSON.stringify(await snapshot(conn))).digest("hex"); }
  function confirmation(preview: AdminBatchPreview): BatchConfirmationRequest {
    const eligible = preview.entries.filter((entry) => entry.category === "eligible");
    return { submissionIds: preview.entries.map((entry) => entry.submissionId), confirmedEligibleIds: eligible.map((entry) => entry.submissionId), expectedVersions: eligible.map((entry) => ({ submissionId: entry.submissionId, version: entry.version! })), confirmed: true };
  }
  async function preview(conn: DatabaseConnection, submissionIds = [PREP, SEC]) { return getAdminBatchValidationPreview(conn.db, ADMIN, { submissionIds }); }
  async function englishFixture(conn: DatabaseConnection) {
    const workspace = await getTeacherCaptureWorkspace(conn.db, { actorUserId: "user_teacher_04", assignmentId: "asg_eng_prep_b", now: NOW });
    const sent = await submitTeacherCapture(conn.db, { actorUserId: "user_teacher_04", assignmentId: "asg_eng_prep_b", now: NOW, confirmedByTeacher: true, distribution: { participation: 0, project: 0, assignments: 0, exam: 100 }, entries: workspace.rows.map((row) => ({ studentId: row.studentId, absences: 0, participation: 0, project: 0, assignments: 0, exam: 80 })) });
    return sent.submission!.id;
  }
  async function login(email: string) {
    const response = await authPost(new Request(`${BASE_URL}/api/auth/sign-in/email`, { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE_URL }, body: JSON.stringify({ email, password: PASSWORD }) }));
    expect(response.status).toBe(200);
    return response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
  }

  it("valida dos elegibles en una sola transacción, conserva todo salvo transición y persiste al reabrir", async () => {
    const { conn, filePath } = await fixture();
    const reviewed = await preview(conn);
    expect(reviewed.counts.eligible).toBe(2);
    const before = await snapshot(conn);
    const transaction = vi.spyOn(conn.db, "transaction");
    const report = await validateAdminSubmissionBatch(conn.db, ADMIN, confirmation(reviewed), new Date(NOW));
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(report).toMatchObject({ outcome: "complete", counts: { validated: 2, already_validated: 0, excluded: 0, conflict: 0, rolled_back: 0 } });
    const expected = structuredClone(before);
    for (const row of expected.capture_submissions) if ([PREP, SEC].includes(String(row.id))) Object.assign(row, { status: "validated", validated_at: NOW, validated_by: ADMIN, updated_at: NOW });
    for (const row of expected.grade_entries) if ([PREP, SEC].includes(String(row.submission_id))) Object.assign(row, { status: "validated", updated_at: NOW });
    expect(await snapshot(conn)).toEqual(expected);
    const dashboard = await getAdminDashboardData({ filePath });
    expect(dashboard.status).toBe("ready");
    if (dashboard.status === "ready") expect(dashboard.termMetrics).toMatchObject({ submittedSubmissionsCount: 0, validatedSubmissionsCount: 4 });
    for (const [actor, assignment] of [["user_teacher_03", "asg_math_group_1a_prep"], ["user_teacher_01", "asg_math_group_1a_sec"]]) expect((await getAuthenticatedTeacherPortalData(conn.db, actor))?.assignments.find((row) => row.assignmentId === assignment)?.submissionStatus).toBe("validated");
    await conn.close(); connections.splice(connections.indexOf(conn), 1);
    const reopened = createDatabaseConnection({ filePath }); connections.push(reopened);
    expect(await snapshot(reopened)).toEqual(expected);
  });

  it("preview y GETs conservan todas las tablas bajo query_only, incluidos IDs faltantes y duplicados", async () => {
    const { conn } = await fixture();
    const before = await fingerprint(conn);
    await conn.client.execute("PRAGMA query_only=ON");
    const reviewed = await preview(conn, [PREP, SEC, PREP, ALREADY, "missing"]);
    expect(reviewed.entries).toHaveLength(4);
    expect(reviewed.counts).toEqual({ eligible: 2, already_validated: 1, excluded: 1 });
    await getAdminReviewInbox(conn.db, ADMIN, { cycleId: "all" });
    await getAdminReviewDetail(conn.db, ADMIN, PREP);
    expect(await fingerprint(conn)).toBe(before);
    await conn.client.execute("PRAGMA query_only=OFF");
  });

  it("un lote mixto explica borrador, cifras inválidas, ya validada y faltante; solo cambia su elegible", async () => {
    const { conn } = await fixture();
    const english = await englishFixture(conn);
    await conn.db.update(captureSubmissions).set({ status: "draft" }).where(eq(captureSubmissions.id, SEC));
    await conn.db.update(gradeEntries).set({ participation: 0, project: 0, assignments: 0, exam: 4, finalGrade: 4, scaleConfirmed: false }).where(eq(gradeEntries.submissionId, english));
    const reviewed = await preview(conn, [SEC, english, PREP, ALREADY, "missing"]);
    expect(reviewed.counts).toEqual({ eligible: 1, already_validated: 1, excluded: 3 });
    expect(reviewed.entries.filter((entry) => entry.category === "excluded").every((entry) => entry.reasons.length)).toBe(true);
    const before = await snapshot(conn);
    const report = await validateAdminSubmissionBatch(conn.db, ADMIN, confirmation(reviewed), new Date(NOW));
    expect(report).toMatchObject({ outcome: "partial", counts: { validated: 1, already_validated: 1, excluded: 3, conflict: 0, rolled_back: 0 } });
    const after = await snapshot(conn);
    for (const id of [SEC, english, ALREADY]) {
      expect(after.capture_submissions.find((row) => row.id === id)).toEqual(before.capture_submissions.find((row) => row.id === id));
      expect(after.grade_entries.filter((row) => row.submission_id === id)).toEqual(before.grade_entries.filter((row) => row.submission_id === id));
    }
  });

  it("sin elegibles devuelve exclusiones y no-op sin escribir ni inventar éxito", async () => {
    const { conn } = await fixture();
    await conn.db.update(captureSubmissions).set({ status: "draft" }).where(eq(captureSubmissions.id, SEC));
    const reviewed = await preview(conn, [SEC, ALREADY, "missing"]);
    const before = await fingerprint(conn);
    const report = await validateAdminSubmissionBatch(conn.db, ADMIN, confirmation(reviewed));
    expect(report).toMatchObject({ outcome: "no_changes", counts: { validated: 0, already_validated: 1, excluded: 2 } });
    expect(await fingerprint(conn)).toBe(before);
  });

  it("IDs/versions se deduplican; límites, payloads forjados y versiones contradictorias son400", async () => {
    const { conn } = await fixture();
    const reviewed = await preview(conn, [PREP, PREP]);
    const body = confirmation(reviewed);
    expect(parseBatchPreviewRequest({ submissionIds: [PREP, PREP] }).submissionIds).toEqual([PREP]);
    const duplicates = { ...body, submissionIds: [PREP, PREP], confirmedEligibleIds: [PREP, PREP], expectedVersions: [...body.expectedVersions, ...body.expectedVersions] };
    expect(parseBatchConfirmationRequest(duplicates).expectedVersions).toHaveLength(1);
    const before = await fingerprint(conn);
    for (const malformed of [null, [], {}, { submissionIds: [] }, { submissionIds: Array.from({ length: 51 }, (_, i) => `delivery_${i}`) }, { submissionIds: [" "] }, { submissionIds: [1] }, { submissionIds: [PREP], grades: [] }]) await expect(getAdminBatchValidationPreview(conn.db, ADMIN, malformed)).rejects.toMatchObject({ statusCode: 400 });
    for (const malformed of [{ ...body, actorUserId: "forged" }, { ...body, confirmed: false }, { ...body, confirmedEligibleIds: ["missing"] }, { ...body, expectedVersions: [] }, { ...body, expectedVersions: [{ submissionId: SEC, version: "a".repeat(64) }] }, { ...body, expectedVersions: [...body.expectedVersions, { submissionId: PREP, version: "a".repeat(64) }] }, { ...body, expectedVersions: [{ submissionId: PREP, version: "bad" }] }]) await expect(validateAdminSubmissionBatch(conn.db, ADMIN, malformed)).rejects.toMatchObject({ statusCode: 400 });
    expect(await fingerprint(conn)).toBe(before);
    expect((await validateAdminSubmissionBatch(conn.db, ADMIN, duplicates)).counts.validated).toBe(1);
  });

  it("ambos servicios exigen admin activo y no revelan resultados a docentes o cuentas bloqueadas", async () => {
    const { conn } = await fixture();
    const body = confirmation(await preview(conn));
    const before = await fingerprint(conn);
    for (const actor of ["", "unknown", "user_teacher_03"]) {
      const statusCode = actor === "user_teacher_03" ? 403 : 401;
      await expect(getAdminBatchValidationPreview(conn.db, actor, { submissionIds: [PREP] })).rejects.toMatchObject({ statusCode });
      await expect(validateAdminSubmissionBatch(conn.db, actor, body)).rejects.toMatchObject({ statusCode });
    }
    expect(await fingerprint(conn)).toBe(before);
    for (const patch of [{ isActive: false, banned: false }, { isActive: true, banned: true }]) {
      await conn.db.update(users).set(patch).where(eq(users.id, ADMIN));
      const snapshot = await fingerprint(conn);
      await expect(getAdminBatchValidationPreview(conn.db, ADMIN, { submissionIds: [PREP] })).rejects.toMatchObject({ statusCode: 401 });
      await expect(validateAdminSubmissionBatch(conn.db, ADMIN, body)).rejects.toMatchObject({ statusCode: 401 });
      expect(await fingerprint(conn)).toBe(snapshot);
    }
  });

  it("un cambio de matrícula produce conflicto sin impedir validar las otras versiones vigentes", async () => {
    const { conn } = await fixture();
    const body = confirmation(await preview(conn));
    const row = await conn.db.query.gradeEntries.findFirst({ where: eq(gradeEntries.submissionId, PREP) });
    await conn.db.update(students).set({ isActive: false }).where(eq(students.id, row!.studentId));
    const original = await conn.db.query.captureSubmissions.findFirst({ where: eq(captureSubmissions.id, PREP) });
    const report = await validateAdminSubmissionBatch(conn.db, ADMIN, body);
    expect(report).toMatchObject({ outcome: "partial", counts: { validated: 1, conflict: 1 } });
    expect(report.entries.find((entry) => entry.submissionId === PREP)?.category).toBe("conflict");
    expect(await conn.db.query.captureSubmissions.findFirst({ where: eq(captureSubmissions.id, PREP) })).toEqual(original);
    expect((await preview(conn, [PREP])).entries[0].reasons.join(" ")).toContain("matrícula");
  });

  it("una excluida que pasa a ser elegible no se amplía automáticamente en la confirmación", async () => {
    const { conn } = await fixture();
    await conn.db.update(captureSubmissions).set({ status: "draft" }).where(eq(captureSubmissions.id, SEC));
    const body = confirmation(await preview(conn));
    await conn.db.update(captureSubmissions).set({ status: "submitted" }).where(eq(captureSubmissions.id, SEC));
    const report = await validateAdminSubmissionBatch(conn.db, ADMIN, body);
    expect(report.counts).toMatchObject({ validated: 1, excluded: 1 });
    expect(report.entries.find((entry) => entry.submissionId === SEC)).toMatchObject({ category: "excluded", reasons: [expect.stringContaining("confirmadas")] });
    expect((await conn.db.query.captureSubmissions.findFirst({ where: eq(captureSubmissions.id, SEC) }))?.status).toBe("submitted");
  });

  it("repetir con otro admin/fecha es no-op y conserva toda la autoría original", async () => {
    const { conn } = await fixture();
    const body = confirmation(await preview(conn));
    await validateAdminSubmissionBatch(conn.db, ADMIN, body, new Date(NOW));
    await conn.db.insert(users).values({ id: "batch_admin_two", name: "Secretaría Ficticia Dos", email: "admin-lote02@demo.edugrade.local", role: "admin" });
    const before = await fingerprint(conn);
    expect((await validateAdminSubmissionBatch(conn.db, "batch_admin_two", body, new Date("2027-01-02T18:00:00.000Z"))).counts).toMatchObject({ already_validated: 2, validated: 0 });
    expect(await fingerprint(conn)).toBe(before);
  });

  it("un trigger falla en la segunda elegible y revierte también la primera, conservando historial/exclusiones", async () => {
    const { conn } = await fixture();
    const body = confirmation(await preview(conn, [ALREADY, PREP, "missing", SEC]));
    await conn.client.execute(`CREATE TRIGGER fail_second_batch BEFORE UPDATE ON grade_entries WHEN NEW.status='validated' AND NEW.submission_id='${SEC}' BEGIN SELECT RAISE(ABORT,'FICTITIOUS_BATCH_FAILURE'); END;`);
    const before = await fingerprint(conn);
    const report = await validateAdminSubmissionBatch(conn.db, ADMIN, body);
    expect(report).toMatchObject({ outcome: "rolled_back", counts: { validated: 0, already_validated: 1, excluded: 1, conflict: 0, rolled_back: 2 } });
    expect(report.message).toContain("ninguna validación nueva");
    expect(JSON.stringify(report)).not.toContain("FICTITIOUS_BATCH_FAILURE");
    expect(await fingerprint(conn)).toBe(before);
  });

  it("Inglés seleccionado por grupo valida la entrega íntegra multigrupo y detecta cambio de grupo con mismos alumnos", async () => {
    const { conn } = await fixture();
    const english = await englishFixture(conn);
    const before = await getAdminReviewDetail(conn.db, ADMIN, english);
    const groupIds = [...new Set(before.rows.map((row) => row.officialGroupId))];
    expect(groupIds.length).toBeGreaterThan(1);
    const inbox = await getAdminReviewInbox(conn.db, ADMIN, { cycleId: "all", officialGroupId: groupIds[0] });
    expect(inbox.rows.find((row) => row.submissionId === english)?.entryCount).toBe(before.rows.length);
    const body = confirmation(await preview(conn, [english]));
    const changed = before.rows.find((row) => row.officialGroupId !== groupIds[0])!;
    const originalStudent = await conn.db.query.students.findFirst({ where: eq(students.id, changed.studentId) });
    await conn.db.update(students).set({ officialGroupId: groupIds[0], listNumber: 999 }).where(eq(students.id, changed.studentId));
    const snapshot = await fingerprint(conn);
    expect((await validateAdminSubmissionBatch(conn.db, ADMIN, body)).counts.conflict).toBe(1);
    expect(await fingerprint(conn)).toBe(snapshot);
    expect((await preview(conn, [english])).entries[0].reasons.join(" ")).toContain("grupo oficial distinto");
    await conn.db.update(students).set({ officialGroupId: changed.officialGroupId, listNumber: originalStudent!.listNumber }).where(eq(students.id, changed.studentId));
    expect((await validateAdminSubmissionBatch(conn.db, ADMIN, confirmation(await preview(conn, [english])))).counts.validated).toBe(1);
    const after = await getAdminReviewDetail(conn.db, ADMIN, english);
    expect(after.rows.map((row) => [row.studentId, row.officialGroupId, row.finalGrade])).toEqual(before.rows.map((row) => [row.studentId, row.officialGroupId, row.finalGrade]));
    expect(after.rows.every((row) => row.status === "validated")).toBe(true);
  });

  it("dos conexiones con lotes superpuestos no duplican transición ni sustituyen actor/fecha", async () => {
    const { conn, filePath } = await fixture();
    const english = await englishFixture(conn);
    await conn.db.insert(users).values({ id: "batch_admin_two", name: "Secretaría Ficticia Dos", email: "admin-lote02@demo.edugrade.local", role: "admin" });
    const second = createDatabaseConnection({ filePath }); connections.push(second); await second.enableForeignKeys();
    const firstBody = confirmation(await preview(conn));
    const secondBody = confirmation(await preview(second, [SEC, english]));
    const reports = await Promise.all([validateAdminSubmissionBatch(conn.db, ADMIN, firstBody, new Date(NOW)), validateAdminSubmissionBatch(second.db, "batch_admin_two", secondBody, new Date("2027-01-02T18:00:00.000Z"))]);
    expect(reports.flatMap((report) => report.entries).filter((entry) => entry.submissionId === SEC && entry.category === "validated")).toHaveLength(1);
    for (const id of [PREP, SEC, english]) {
      const transitions = reports.flatMap((report) => report.entries).filter((entry) => entry.submissionId === id && entry.category === "validated");
      expect(transitions.length).toBeLessThanOrEqual(1);
      const header = await conn.db.query.captureSubmissions.findFirst({ where: eq(captureSubmissions.id, id) });
      if (transitions.length) {
        const winningReport = reports.findIndex((report) => report.entries.some((entry) => entry.submissionId === id && entry.category === "validated"));
        expect(header).toMatchObject({ status: "validated", validatedBy: winningReport === 0 ? ADMIN : "batch_admin_two", validatedAt: winningReport === 0 ? NOW : "2027-01-02T18:00:00.000Z" });
        expect((await conn.db.query.gradeEntries.findMany({ where: eq(gradeEntries.submissionId, id) })).every((row) => row.status === "validated")).toBe(true);
      } else expect(header?.status).toBe("submitted");
    }
  }, 15_000);

  it("un cambio entre las dos pasadas SELECT rechaza el preview mezclado", async () => {
    const { conn, filePath } = await fixture();
    const second = createDatabaseConnection({ filePath }); connections.push(second);
    const row = await conn.db.query.gradeEntries.findFirst({ where: eq(gradeEntries.submissionId, PREP) });
    const original = conn.db.query.captureSubmissions.findFirst.bind(conn.db.query.captureSubmissions);
    let reads = 0;
    vi.spyOn(conn.db.query.captureSubmissions, "findFirst").mockImplementation((...args) => {
      const query = original(...args);
      reads++;
      if (reads !== 3) return query;
      return (async () => { await second.db.update(gradeEntries).set({ participation: row!.participation! - 1, finalGrade: row!.finalGrade! - 1 }).where(eq(gradeEntries.id, row!.id)); return await query; })() as unknown as ReturnType<typeof original>;
    });
    await expect(preview(conn)).rejects.toMatchObject({ statusCode: 409, code: "STALE_REVIEW" });
    expect((await original({ where: eq(captureSubmissions.id, PREP) }))?.status).toBe("submitted");
  });

  it("un fallo parcial de lectura conserva el historial conocido y no inicia escrituras", async () => {
    const { conn } = await fixture();
    const body = confirmation(await preview(conn, [ALREADY, PREP, SEC]));
    const before = await fingerprint(conn);
    const original = conn.db.transaction.bind(conn.db);
    vi.spyOn(conn.db, "transaction").mockImplementation((callback) => original(async (tx) => {
      const read = tx.query.captureSubmissions.findFirst.bind(tx.query.captureSubmissions);
      let count = 0;
      vi.spyOn(tx.query.captureSubmissions, "findFirst").mockImplementation((...args) => { if (++count === 3) throw new Error("FICTITIOUS_CONTEXT_FAILURE"); return read(...args); });
      return callback(tx);
    }));
    const report = await validateAdminSubmissionBatch(conn.db, ADMIN, body);
    expect(report.counts).toMatchObject({ validated: 0, already_validated: 1, rolled_back: 1, conflict: 1 });
    expect(await fingerprint(conn)).toBe(before);
  });

  it("ambos POST exigen sesión real/admin/origen/JSON y payload estricto; no aceptan actor ni elegibilidad forjados", async () => {
    const { conn, filePath } = await fixture();
    process.env.EDUGRADE_DB_PATH = filePath; process.env.BETTER_AUTH_URL = BASE_URL; process.env.BETTER_AUTH_SECRET = "test-only-admin-batch-secret-longer-than-32-chars";
    await initializeLocalAdmin({ filePath, email: "admin@demo.edugrade.local", name: "Secretaría Ficticia", password: PASSWORD });
    await createTeacherAccount(conn.db, ADMIN, { email: "docente-lotes@demo.edugrade.local", fullName: "Docente Ficticio Lotes", password: PASSWORD });
    const admin = await login("admin@demo.edugrade.local"); const teacher = await login("docente-lotes@demo.edugrade.local");
    const body = confirmation(await preview(conn));
    const send = (handler: typeof batchPost, value: string, cookie = admin, contentType = "application/json", origin: string | null = BASE_URL) => handler(new Request(`${BASE_URL}/api/admin/revision/validar-lote`, { method: "POST", headers: { "Content-Type": contentType, ...(origin === null ? {} : { Origin: origin }), ...(cookie ? { Cookie: cookie } : {}) }, body: value }));
    const before = await fingerprint(conn);
    for (const [handler, validBody] of [[previewPost, { submissionIds: [PREP, SEC] }], [batchPost, body]] as const) {
      const serialized = JSON.stringify(validBody);
      expect((await send(handler, serialized, "")).status).toBe(401);
      expect((await send(handler, serialized, teacher)).status).toBe(403);
      expect((await send(handler, serialized, admin, "text/plain")).status).toBe(415);
      expect((await send(handler, serialized, admin, "application/json", null)).status).toBe(403);
      expect((await send(handler, serialized, admin, "application/json", "https://external.example.invalid")).status).toBe(403);
      for (const malformed of ["{", "[]", "null", JSON.stringify({ ...validBody, validatedBy: "forged" }), JSON.stringify({ ...validBody, eligible: true })]) expect((await send(handler, malformed)).status).toBe(400);
    }
    expect(await fingerprint(conn)).toBe(before);
    const consultation = await send(previewPost, JSON.stringify({ submissionIds: [PREP, SEC] }));
    expect(consultation.status).toBe(200); expect(consultation.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await fingerprint(conn)).toBe(before);
    await conn.client.execute(`CREATE TRIGGER fail_api_batch BEFORE UPDATE ON grade_entries WHEN NEW.status='validated' AND NEW.submission_id='${SEC}' BEGIN SELECT RAISE(ABORT,'FICTITIOUS_API_FAILURE'); END;`);
    const failed = await send(batchPost, JSON.stringify(body));
    expect(failed.status).toBe(500);
    expect(await failed.json()).toMatchObject({ outcome: "rolled_back", counts: { validated: 0, rolled_back: 2 } });
    expect(await fingerprint(conn)).toBe(before);
    await conn.client.execute("DROP TRIGGER fail_api_batch");
    const response = await send(batchPost, JSON.stringify(body));
    expect(response.status).toBe(200); expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({ outcome: "complete", counts: { validated: 2 } });
    expect((await getAdminReviewDetail(conn.db, ADMIN, PREP)).validation.validatedBy).toBe(ADMIN);
  });
});
