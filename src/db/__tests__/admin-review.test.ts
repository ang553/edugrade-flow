import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as inboxRoute from "@/app/api/admin/revision/route";
import * as detailRoute from "@/app/api/admin/revision/[submissionId]/route";
import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { filterAdminReviewRows } from "@/domain/academic/admin-review";
import { getAdminReviewDetail, getAdminReviewInbox } from "../admin-review";
import { initializeDatabase } from "../migrate";
import { seedDatabase } from "../seed";
import { initializeLocalAdmin } from "../init-admin";
import { captureSubmissions, captureWindows, gradeEntries, teacherAssignments, teachers, users } from "../schema";
import type { DatabaseConnection } from "../client";
import { closeCachedAuthConnections, createTeacherAccount } from "@/lib/auth";

const NOW = "2027-01-01T12:00:00.000Z";
const BASE_URL = "http://localhost:3000";
const ADMIN_ID = "user_admin_01";
const SEED_SUBMISSION = "subm_t2_math_group_1a_prep";
const FAKE_PASSWORD = "ClaveSoloPrueba2027!";

describe("REV-01-A — consulta administrativa persistida y sin escrituras", () => {
  const dirs: string[] = [];
  const connections: DatabaseConnection[] = [];
  const originalEnv = { EDUGRADE_DB_PATH: process.env.EDUGRADE_DB_PATH, BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET, BETTER_AUTH_URL: process.env.BETTER_AUTH_URL };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(NOW));
  });

  afterEach(async () => {
    await closeCachedAuthConnections();
    while (connections.length) await connections.pop()!.close();
    vi.useRealTimers();
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    const gc = (globalThis as { gc?: () => void }).gc;
    gc?.();
    while (dirs.length) {
      const dir = path.resolve(dirs.pop()!);
      const tempRoot = path.resolve(os.tmpdir());
      if (path.dirname(dir) !== tempRoot || !path.basename(dir).startsWith("edugrade-review-")) throw new Error("Directorio de prueba fuera del ámbito temporal.");
      await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 80 });
    }
  });

  async function fixture() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edugrade-review-"));
    dirs.push(dir);
    const filePath = path.join(dir, "review.db");
    const conn = await initializeDatabase({ filePath });
    connections.push(conn);
    await seedDatabase(conn.db);
    return { conn, filePath, dir };
  }

  async function fingerprint(conn: DatabaseConnection) {
    const tables = await conn.client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    const contents = [];
    for (const row of tables.rows) {
      const name = String(row.name);
      contents.push([name, (await conn.client.execute(`SELECT * FROM "${name.replace(/"/g, '""')}" ORDER BY rowid`)).rows]);
    }
    return crypto.createHash("sha256").update(JSON.stringify(contents)).digest("hex");
  }

  async function login(email: string) {
    const response = await authPost(new Request(`${BASE_URL}/api/auth/sign-in/email`, { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE_URL }, body: JSON.stringify({ email, password: FAKE_PASSWORD }) }));
    expect(response.status).toBe(200);
    return response.headers.getSetCookie().map((v) => v.split(";")[0]).join("; ");
  }

  it("exige administrador activo también en el servicio, sin mutar tablas", async () => {
    const { conn } = await fixture();
    const before = await fingerprint(conn);
    await expect(getAdminReviewInbox(conn.db, "unknown_user")).rejects.toMatchObject({ statusCode: 401 });
    await expect(getAdminReviewInbox(conn.db, "user_teacher_01")).rejects.toMatchObject({ statusCode: 403 });
    await expect(getAdminReviewDetail(conn.db, "user_teacher_01", SEED_SUBMISSION)).rejects.toMatchObject({ statusCode: 403 });
    expect(await fingerprint(conn)).toBe(before);
    await conn.db.update(users).set({ isActive: false }).where(eq(users.id, ADMIN_ID));
    await expect(getAdminReviewInbox(conn.db, ADMIN_ID)).rejects.toMatchObject({ statusCode: 401 });
  });

  it("distingue sin entrega, borrador y enviada, separando IDs y contexto predeterminado", async () => {
    const { conn } = await fixture();
    await conn.db.insert(captureSubmissions).values({ id: "draft_review", cycleId: "cycle_2025_2026", termId: "term_2", assignmentId: "asg_esp_group_1a_prep", status: "draft", participationMax: 0, projectMax: 50, assignmentsMax: 0, examMax: 50, updatedAt: NOW });
    const data = await getAdminReviewInbox(conn.db, ADMIN_ID);
    expect(data.defaultTermId).toBe("term_2");
    expect(data.rows).toHaveLength(22);
    expect(data.rows.every((r) => r.cycleId === data.defaultCycleId && r.termId === data.defaultTermId)).toBe(true);
    expect(data.rows.find((r) => r.assignmentId === "asg_esp_group_1a_prep")).toMatchObject({ submissionId: "draft_review", status: "draft", submittedAt: null });
    expect(data.rows.find((r) => r.submissionId === SEED_SUBMISSION)).toMatchObject({ assignmentId: "asg_math_group_1a_prep", status: "submitted" });
    const absent = data.rows.find((r) => r.assignmentId === "asg_hist_group_1a_prep")!;
    expect(absent).toMatchObject({ submissionId: null, status: "none", entryCount: 0 });
    await expect(getAdminReviewDetail(conn.db, ADMIN_ID, absent.assignmentId)).rejects.toMatchObject({ statusCode: 404 });
    expect((await getAdminReviewInbox(conn.db, ADMIN_ID, { termId: "term_1" })).rows.every((r) => r.termId === "term_1")).toBe(true);
  });

  it("lee cabecera y filas bajo query_only y conserva todas las tablas byte a byte en memoria", async () => {
    const { conn } = await fixture();
    const before = await fingerprint(conn);
    await conn.client.execute("PRAGMA query_only=ON");
    const data = await getAdminReviewInbox(conn.db, ADMIN_ID);
    const detail = await getAdminReviewDetail(conn.db, ADMIN_ID, SEED_SUBMISSION);
    expect(data.rows.some((r) => r.submissionId === detail.row.submissionId)).toBe(true);
    expect(detail.distribution).toEqual({ participation: 25, project: 25, assignments: 25, exam: 25 });
    const stored = await conn.db.query.gradeEntries.findMany({ where: eq(gradeEntries.submissionId, SEED_SUBMISSION) });
    expect(detail.rows).toHaveLength(stored.length);
    for (const row of stored) expect(detail.rows.find((r) => r.entryId === row.id)).toMatchObject({ absences: row.absences, participation: row.participation, project: row.project, assignments: row.assignments, exam: row.exam, finalGrade: row.finalGrade, status: row.status });
    expect(await fingerprint(conn)).toBe(before);
  });

  it("filtra por IDs y conserva el nivel completo de Inglés al filtrar un grupo oficial", async () => {
    const { conn } = await fixture();
    const data = await getAdminReviewInbox(conn.db, ADMIN_ID, { cycleId: "all", termId: "all" });
    expect(new Set((await getAdminReviewInbox(conn.db, ADMIN_ID, { cycleId: "all" })).rows.map((r) => r.termId)).size).toBe(3);
    const math = filterAdminReviewRows(data.rows, { cycleId: "cycle_2025_2026", termId: "term_2", academicLevel: "preparatoria", officialGroupId: "group_1a_prep", teacherId: "teacher_03", subjectId: "subject_math_prep", status: "submitted", search: SEED_SUBMISSION });
    expect(math.map((r) => r.submissionId)).toEqual([SEED_SUBMISSION]);
    expect(filterAdminReviewRows(data.rows, { cycleId: "nonexistent" })).toEqual([]);
    const english = data.rows.find((r) => r.submissionId === "subm_t2_eng_prep_a")!;
    expect(english.officialGroups.length).toBeGreaterThan(1);
    const filtered = filterAdminReviewRows(data.rows, { termId: "term_2", officialGroupId: english.officialGroups[0].id, englishLevelId: english.englishLevelId! });
    expect(filtered).toContainEqual(english);
    const detail = await getAdminReviewDetail(conn.db, ADMIN_ID, english.submissionId!);
    expect(detail.rows).toHaveLength(english.entryCount);
    expect(new Set(detail.rows.map((r) => r.officialGroupId)).size).toBeGreaterThan(1);
    expect(detail.rows.every((r) => r.officialGroupName !== "Grupo no disponible")).toBe(true);
  });

  it("mantiene historial al desactivar docente, cuenta y asignación", async () => {
    const { conn } = await fixture();
    const original = await getAdminReviewDetail(conn.db, ADMIN_ID, SEED_SUBMISSION);
    await conn.db.update(teachers).set({ isActive: false }).where(eq(teachers.id, "teacher_03"));
    await conn.db.update(users).set({ isActive: false, banned: true }).where(eq(users.id, "user_teacher_03"));
    await conn.db.update(teacherAssignments).set({ isActive: false }).where(eq(teacherAssignments.id, "asg_math_group_1a_prep"));
    const before = await fingerprint(conn);
    expect((await getAdminReviewInbox(conn.db, ADMIN_ID)).rows.find((r) => r.submissionId === SEED_SUBMISSION)).toMatchObject({ teacherActive: false, status: "submitted" });
    expect((await getAdminReviewDetail(conn.db, ADMIN_ID, SEED_SUBMISSION)).rows).toEqual(original.rows);
    expect(await fingerprint(conn)).toBe(before);
  });

  it("conserva distribución y decimales de Secundaria al consultar con ventana cerrada y trimestre activo", async () => {
    const { conn } = await fixture();
    const submissionId = "subm_t2_math_group_1a_sec";
    const original = await getAdminReviewDetail(conn.db, ADMIN_ID, submissionId);
    expect(original.distribution).toEqual({ participation: 2, project: 2.5, assignments: 2.5, exam: 3 });
    expect(original.rows.some((r) => [r.participation, r.project, r.assignments, r.exam, r.finalGrade].some((n) => n !== null && !Number.isInteger(n)))).toBe(true);
    await conn.db.update(captureWindows).set({ status: "closed" }).where(eq(captureWindows.id, "win_t2_sec"));
    const before = await fingerprint(conn);
    await conn.client.execute("PRAGMA query_only=ON");
    const detail = await getAdminReviewDetail(conn.db, ADMIN_ID, submissionId);
    expect(detail).toEqual(original);
    expect(detail.row).toMatchObject({ academicLevel: "secundaria", status: "submitted" });
    expect((await getAdminReviewInbox(conn.db, ADMIN_ID)).rows.some((r) => r.submissionId === submissionId)).toBe(true);
    expect(await fingerprint(conn)).toBe(before);
  });

  it("conserva valores nulos y distribución legacy sin sustituirlos por sugerencias", async () => {
    const { conn } = await fixture();
    await conn.db.update(captureSubmissions).set({ participationMax: null, projectMax: null, assignmentsMax: null, examMax: null }).where(eq(captureSubmissions.id, SEED_SUBMISSION));
    const entry = await conn.db.query.gradeEntries.findFirst({ where: eq(gradeEntries.submissionId, SEED_SUBMISSION) });
    await conn.db.update(gradeEntries).set({ participation: null, finalGrade: null, status: "pending" }).where(eq(gradeEntries.id, entry!.id));
    const detail = await getAdminReviewDetail(conn.db, ADMIN_ID, SEED_SUBMISSION);
    expect(Object.values(detail.distribution)).toEqual([null, null, null, null]);
    expect(detail.rows.find((r) => r.entryId === entry!.id)).toMatchObject({ participation: null, finalGrade: null, status: "pending" });
  });

  it("API GET autentica 401/403/200, detalle 404, no expone secretos y no modifica registros", async () => {
    const { conn, filePath } = await fixture();
    process.env.EDUGRADE_DB_PATH = filePath;
    process.env.BETTER_AUTH_URL = BASE_URL;
    process.env.BETTER_AUTH_SECRET = "test-only-review-secret-with-more-than-32-characters";
    await initializeLocalAdmin({ filePath, email: "admin@demo.edugrade.local", name: "Secretaría Ficticia", password: FAKE_PASSWORD });
    await createTeacherAccount(conn.db, ADMIN_ID, { email: "docente-revision@demo.edugrade.local", fullName: "Docente Ficticio Revisión", password: FAKE_PASSWORD });
    const context = { params: Promise.resolve({ submissionId: SEED_SUBMISSION }) };
    expect((await inboxRoute.GET(new Request(`${BASE_URL}/api/admin/revision`))).status).toBe(401);
    expect((await detailRoute.GET(new Request(`${BASE_URL}/api/admin/revision/${SEED_SUBMISSION}`), context)).status).toBe(401);
    const teacherCookie = await login("docente-revision@demo.edugrade.local");
    expect((await inboxRoute.GET(new Request(`${BASE_URL}/api/admin/revision`, { headers: { Cookie: teacherCookie } }))).status).toBe(403);
    expect((await detailRoute.GET(new Request(`${BASE_URL}/api/admin/revision/${SEED_SUBMISSION}`, { headers: { Cookie: teacherCookie } }), context)).status).toBe(403);
    const adminCookie = await login("admin@demo.edugrade.local");
    const before = await fingerprint(conn);
    const response = await inboxRoute.GET(new Request(`${BASE_URL}/api/admin/revision?status=submitted`, { headers: { Cookie: adminCookie } }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const payload = await response.json();
    expect(payload.rows).toHaveLength(2);
    expect(payload.rows.every((r: { status: string; termId: string }) => r.status === "submitted" && r.termId === "term_2")).toBe(true);
    const detail = await detailRoute.GET(new Request(`${BASE_URL}/api/admin/revision/${SEED_SUBMISSION}?officialGroupId=nonexistent`, { headers: { Cookie: adminCookie } }), context);
    expect(detail.status).toBe(200);
    const detailBody = await detail.text();
    expect(detailBody).not.toMatch(/password|token|curp|@demo/i);
    expect((await detailRoute.GET(new Request(`${BASE_URL}/api/admin/revision/unknown`, { headers: { Cookie: adminCookie } }), { params: Promise.resolve({ submissionId: "unknown" }) })).status).toBe(404);
    expect(await fingerprint(conn)).toBe(before);
    expect(Object.keys(inboxRoute)).toEqual(["GET"]);
    expect(Object.keys(detailRoute)).toEqual(["GET"]);
  });

  it("una base ausente no se crea al consultar la API sin sesión", async () => {
    const { dir } = await fixture();
    await closeCachedAuthConnections();
    const absent = path.join(dir, "not-created.db");
    process.env.EDUGRADE_DB_PATH = absent;
    expect((await inboxRoute.GET(new Request(`${BASE_URL}/api/admin/revision`))).status).toBe(401);
    expect(fs.existsSync(absent)).toBe(false);
  });
});
