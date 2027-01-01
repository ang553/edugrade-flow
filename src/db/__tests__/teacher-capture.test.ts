import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as authRoutePost } from "@/app/api/auth/[...all]/route";
import { GET as teacherAssignmentsGet } from "@/app/api/maestro/assignments/route";
import {
  GET as captureGet,
  POST as capturePost,
  PUT as capturePut,
} from "@/app/api/maestro/captura/[assignmentId]/route";
import {
  captureSubmissions,
  createDatabaseConnection,
  englishLevelEnrollments,
  extractDatabaseErrorMessage,
  getTeacherCaptureWorkspace,
  gradeEntries,
  initializeDatabase,
  runMigrations,
  saveTeacherCaptureDraft,
  seedDatabase,
  submitTeacherCapture,
  TeacherCaptureServiceError,
  type DatabaseConnection,
} from "@/db";
import { initializeLocalAdmin } from "@/db/init-admin";
import { prepareCaptureScenario } from "@/db/prepare-capture-scenario";
import {
  closeCachedAuthConnections,
  getAuthenticatedTeacherPortalData,
} from "@/lib/auth";

const TEST_BASE_URL = "http://localhost:3000";
const TEST_SECRET = "test-only-edugrade-secret-key-with-at-least-32-chars!";
const ADMIN_EMAIL = "admin@demo.edugrade.local";
const ADMIN_PASSWORD = "ClaveAdminFicticia2026!";

const DEFAULT_DB_ABS_PATH = path.resolve(
  process.cwd(),
  "data/local/edugrade.db",
);
const DEFAULT_DB_EXISTED_AT_START = fs.existsSync(DEFAULT_DB_ABS_PATH);
const DEFAULT_DB_MTIME_AT_START = DEFAULT_DB_EXISTED_AT_START
  ? fs.statSync(DEFAULT_DB_ABS_PATH).mtimeMs
  : null;

function extractCookieHeader(response: Response): string {
  const rawSetCookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie") ?? ""].filter(Boolean);

  return rawSetCookies
    .filter((line) => !/max-age=0/i.test(line))
    .map((line) => line.split(";")[0]?.trim() ?? "")
    .filter(Boolean)
    .join("; ");
}

async function signInViaHttp(
  email: string,
  password: string,
): Promise<{ response: Response; cookieHeader: string }> {
  const response = await authRoutePost(
    new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: TEST_BASE_URL,
      },
      body: JSON.stringify({ email, password }),
    }),
  );

  return {
    response,
    cookieHeader: extractCookieHeader(response),
  };
}

describe("CAP-01 / CAP-02 — Captura docente real autenticada, borradores SQLite, ventanas y seguridad", () => {
  const tempDirs: string[] = [];
  const openConnections: DatabaseConnection[] = [];
  const originalEnv = {
    EDUGRADE_DB_PATH: process.env.EDUGRADE_DB_PATH,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  };

  function createTempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edugrade-cap01-02-"));
    tempDirs.push(dir);
    return dir;
  }

  function trackConnection(conn: DatabaseConnection): DatabaseConnection {
    openConnections.push(conn);
    return conn;
  }

  beforeEach(async () => {
    await closeCachedAuthConnections();
  });

  afterEach(async () => {
    await closeCachedAuthConnections();

    while (openConnections.length > 0) {
      const conn = openConnections.pop();
      if (conn) {
        await conn.close();
      }
    }

    if (originalEnv.EDUGRADE_DB_PATH === undefined) {
      delete process.env.EDUGRADE_DB_PATH;
    } else {
      process.env.EDUGRADE_DB_PATH = originalEnv.EDUGRADE_DB_PATH;
    }

    if (originalEnv.BETTER_AUTH_SECRET === undefined) {
      delete process.env.BETTER_AUTH_SECRET;
    } else {
      process.env.BETTER_AUTH_SECRET = originalEnv.BETTER_AUTH_SECRET;
    }

    if (originalEnv.BETTER_AUTH_URL === undefined) {
      delete process.env.BETTER_AUTH_URL;
    } else {
      process.env.BETTER_AUTH_URL = originalEnv.BETTER_AUTH_URL;
    }

    const maybeGc = (globalThis as { gc?: () => void }).gc;
    if (typeof maybeGc === "function") {
      maybeGc();
      await new Promise<void>((resolve) => setTimeout(resolve, 20));
      maybeGc();
    }

    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && fs.existsSync(dir)) {
        await fs.promises.rm(dir, {
          recursive: true,
          force: true,
          maxRetries: 10,
          retryDelay: 80,
        });
      }
    }
  });

  it("1. aplica la migración incremental 0003 sobre una base 0000..0002 preservando entregas y calificaciones existentes, rellenando máximos y blindando triggers SQLite", async () => {
    const tempRoot = createTempDir();
    const legacyMigrationsDir = path.join(tempRoot, "legacy-0002");
    const legacyMetaDir = path.join(legacyMigrationsDir, "meta");
    fs.mkdirSync(legacyMetaDir, { recursive: true });

    const repoDrizzleDir = path.resolve(process.cwd(), "drizzle");
    for (const sqlFile of [
      "0000_initial_schema.sql",
      "0001_academic_integrity_triggers.sql",
      "0002_auth_tables_and_user_lifecycle.sql",
    ]) {
      fs.copyFileSync(
        path.join(repoDrizzleDir, sqlFile),
        path.join(legacyMigrationsDir, sqlFile),
      );
    }
    for (const snapFile of [
      "0000_snapshot.json",
      "0001_snapshot.json",
      "0002_snapshot.json",
    ]) {
      fs.copyFileSync(
        path.join(repoDrizzleDir, "meta", snapFile),
        path.join(legacyMetaDir, snapFile),
      );
    }

    const fullJournal = JSON.parse(
      fs.readFileSync(
        path.join(repoDrizzleDir, "meta", "_journal.json"),
        "utf8",
      ),
    ) as {
      version: string;
      dialect: string;
      entries: Array<{ idx: number }>;
    };

    fs.writeFileSync(
      path.join(legacyMetaDir, "_journal.json"),
      JSON.stringify(
        {
          ...fullJournal,
          entries: fullJournal.entries.filter((entry) => entry.idx <= 2),
        },
        null,
        2,
      ),
    );

    const dbPath = path.join(tempRoot, "upgrade-to-0003.db");

    // Crear base en estado 0002 con entregas submitted/validated tanto de secundaria como de preparatoria
    {
      const preConn = createDatabaseConnection({ filePath: dbPath });
      await runMigrations(preConn, legacyMigrationsDir);

      await preConn.client.batch(
        [
          {
            sql: `INSERT INTO school_cycles (id, name, start_year, end_year, is_active) VALUES ('cycle_2025_2026', '2025-2026', 2025, 2026, 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO terms (id, cycle_id, name, "order", status) VALUES ('term_2', 'cycle_2025_2026', 'II Trimestre', 2, 'active')`,
            args: [],
          },
          {
            sql: `INSERT INTO official_groups (id, cycle_id, name, level, is_active) VALUES ('group_1a_sec', 'cycle_2025_2026', '1A', 'secundaria', 1), ('group_1a_prep', 'cycle_2025_2026', '1A', 'preparatoria', 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO students (id, cycle_id, official_group_id, list_number, full_name, curp, is_active) VALUES ('student_001', 'cycle_2025_2026', 'group_1a_sec', 1, 'Alumno 01', 'CURP_FICT_001', 1), ('student_010', 'cycle_2025_2026', 'group_1a_prep', 1, 'Alumno 10', 'CURP_FICT_010', 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO subjects (id, name, level, is_english, sort_order, is_active) VALUES ('subject_math_sec', 'Matemáticas', 'secundaria', 0, 1, 1), ('subject_math_prep', 'Matemáticas', 'preparatoria', 0, 1, 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO users (id, name, email, role, is_active, created_at) VALUES ('user_teacher_01', 'Docente Ficticio 01', 'docente01@demo.edugrade.local', 'teacher', 1, '2026-01-15T10:00:00.000Z'), ('user_teacher_03', 'Docente Ficticio 03', 'docente03@demo.edugrade.local', 'teacher', 1, '2026-01-15T10:00:00.000Z')`,
            args: [],
          },
          {
            sql: `INSERT INTO teachers (id, user_id, full_name, is_active) VALUES ('teacher_01', 'user_teacher_01', 'Docente Ficticio 01', 1), ('teacher_03', 'user_teacher_03', 'Docente Ficticio 03', 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO teacher_assignments (id, cycle_id, teacher_id, subject_id, official_group_id, english_level_id, is_active) VALUES ('asg_math_group_1a_sec', 'cycle_2025_2026', 'teacher_01', 'subject_math_sec', 'group_1a_sec', NULL, 1), ('asg_math_group_1a_prep', 'cycle_2025_2026', 'teacher_03', 'subject_math_prep', 'group_1a_prep', NULL, 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO capture_submissions (id, cycle_id, term_id, assignment_id, status, submitted_at, submitted_by) VALUES ('subm_t2_math_group_1a_sec', 'cycle_2025_2026', 'term_2', 'asg_math_group_1a_sec', 'submitted', '2026-01-15T10:00:00.000Z', 'user_teacher_01'), ('subm_t2_math_group_1a_prep', 'cycle_2025_2026', 'term_2', 'asg_math_group_1a_prep', 'validated', '2026-01-15T10:00:00.000Z', 'user_teacher_03')`,
            args: [],
          },
          {
            sql: `INSERT INTO grade_entries (id, submission_id, cycle_id, term_id, student_id, official_group_id, subject_id, teacher_id, english_level_id, absences, participation, project, assignments, exam, final_grade, scale_confirmed, status, captured_at, updated_at) VALUES ('grade_t2_math_stu_001', 'subm_t2_math_group_1a_sec', 'cycle_2025_2026', 'term_2', 'student_001', 'group_1a_sec', 'subject_math_sec', 'teacher_01', NULL, 0, 2, 2.5, 2.5, 2.5, 9.5, 0, 'ready', '2026-01-15T10:00:00.000Z', '2026-01-15T10:00:00.000Z'), ('grade_t2_math_stu_010', 'subm_t2_math_group_1a_prep', 'cycle_2025_2026', 'term_2', 'student_010', 'group_1a_prep', 'subject_math_prep', 'teacher_03', NULL, 1, 20, 22, 23, 25, 90, 0, 'validated', '2026-01-15T10:00:00.000Z', '2026-01-15T10:00:00.000Z')`,
            args: [],
          },
        ],
        "write",
      );

      await preConn.close();
    }

    // Ejecutar migración completa (aplicando 0003)
    const conn = trackConnection(
      await initializeDatabase({ filePath: dbPath }),
    );

    const [upgradedSubmissions, upgradedGrades] = await Promise.all([
      conn.db.query.captureSubmissions.findMany(),
      conn.db.query.gradeEntries.findMany(),
    ]);

    expect(upgradedSubmissions).toHaveLength(2);
    expect(upgradedGrades).toHaveLength(2);

    const secSubm = upgradedSubmissions.find(
      (s) => s.id === "subm_t2_math_group_1a_sec",
    );
    const prepSubm = upgradedSubmissions.find(
      (s) => s.id === "subm_t2_math_group_1a_prep",
    );

    expect(secSubm).toMatchObject({
      participationMax: 2,
      projectMax: 2.5,
      assignmentsMax: 2.5,
      examMax: 3,
      updatedAt: "2026-01-15T10:00:00.000Z",
    });
    expect(prepSubm).toMatchObject({
      participationMax: 25,
      projectMax: 25,
      assignmentsMax: 25,
      examMax: 25,
      updatedAt: "2026-01-15T10:00:00.000Z",
    });

    await seedDatabase(conn.db);

    // Trigger SQLite: rechaza suma incorrecta en capture_submissions (DISTRIBUTION_SUM_MISMATCH)
    let sumMismatchErr = "";
    try {
      await conn.db.insert(captureSubmissions).values({
        id: "subm_bad_sum_trigger",
        cycleId: "cycle_2025_2026",
        termId: "term_2",
        assignmentId: "asg_esp_group_1a_prep",
        status: "draft",
        participationMax: 10,
        projectMax: 10,
        assignmentsMax: 10,
        examMax: 10,
      });
    } catch (error) {
      sumMismatchErr = extractDatabaseErrorMessage(error);
    }
    expect(sumMismatchErr).toMatch(/DISTRIBUTION_SUM_MISMATCH/);

    // Trigger SQLite: rechaza puntaje mayor al máximo configurado del criterio (CRITERION_MAX_EXCEEDED)
    let exceededMaxErr = "";
    try {
      await conn.db
        .update(gradeEntries)
        .set({ participation: 30 }) // participation_max = 25 en subm_t2_math_group_1a_prep
        .where(eq(gradeEntries.id, "grade_t2_math_stu_010"));
    } catch (error) {
      exceededMaxErr = extractDatabaseErrorMessage(error);
    }
    expect(exceededMaxErr).toMatch(/CRITERION_MAX_EXCEEDED/);
  });

  it("2. blinda autenticación (401), exclusividad docente frente a admin (403), defensas CSRF (403/415) y propiedad estricta de asignación (403 FORBIDDEN_ASSIGNMENT_OWNER)", async () => {
    const dir = createTempDir();
    const dbPath = path.join(dir, "security-capture.db");

    process.env.EDUGRADE_DB_PATH = dbPath;
    process.env.BETTER_AUTH_SECRET = TEST_SECRET;
    process.env.BETTER_AUTH_URL = TEST_BASE_URL;

    await prepareCaptureScenario({
      filePath: dbPath,
      demoTeacherEmail: "docente03@demo.edugrade.local",
      demoTeacherPassword: "ClaveDocente03Segura!",
    });

    await initializeLocalAdmin({
      filePath: dbPath,
      email: ADMIN_EMAIL,
      name: "Secretaría Académica Ficticia",
      password: ADMIN_PASSWORD,
    });

    const routeCtxOwn = {
      params: Promise.resolve({ assignmentId: "asg_esp_group_1a_prep" }),
    };

    // Sin sesión -> 401 en GET, PUT y POST
    expect(
      (
        await captureGet(
          new Request(`${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`),
          routeCtxOwn,
        )
      ).status,
    ).toBe(401);

    expect(
      (
        await capturePut(
          new Request(
            `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                Origin: TEST_BASE_URL,
              },
              body: JSON.stringify({ distribution: {}, entries: [] }),
            },
          ),
          routeCtxOwn,
        )
      ).status,
    ).toBe(401);

    expect(
      (
        await capturePost(
          new Request(
            `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Origin: TEST_BASE_URL,
              },
              body: JSON.stringify({
                distribution: {},
                entries: [],
                confirmedByTeacher: true,
              }),
            },
          ),
          routeCtxOwn,
        )
      ).status,
    ).toBe(401);

    // Sesión admin -> 403 en ruta exclusiva de maestros
    const adminLogin = await signInViaHttp(ADMIN_EMAIL, ADMIN_PASSWORD);
    expect(adminLogin.response.status).toBe(200);

    expect(
      (
        await captureGet(
          new Request(
            `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
            {
              headers: { Cookie: adminLogin.cookieHeader },
            },
          ),
          routeCtxOwn,
        )
      ).status,
    ).toBe(403);

    // Sesión docente03 auténtica
    const teacherLogin = await signInViaHttp(
      "docente03@demo.edugrade.local",
      "ClaveDocente03Segura!",
    );
    expect(teacherLogin.response.status).toBe(200);

    // CSRF: Content-Type form-urlencoded -> 415 y Origin externo -> 403
    expect(
      (
        await capturePut(
          new Request(
            `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                Cookie: teacherLogin.cookieHeader,
              },
              body: "distribution=bad",
            },
          ),
          routeCtxOwn,
        )
      ).status,
    ).toBe(415);

    expect(
      (
        await capturePost(
          new Request(
            `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Origin: "https://sitio-externo-no-autorizado.example",
                Cookie: teacherLogin.cookieHeader,
              },
              body: JSON.stringify({
                distribution: {},
                entries: [],
                confirmedByTeacher: true,
              }),
            },
          ),
          routeCtxOwn,
        )
      ).status,
    ).toBe(403);

    // Propiedad estricta: docente03 intenta GET, PUT y POST sobre asignaciones de docente02 y docente04 -> 403 sin filtrar datos
    for (const foreignAssignmentId of [
      "asg_hist_group_1a_prep", // pertenece a teacher_02
      "asg_eng_prep_a", // pertenece a teacher_04
    ]) {
      const foreignCtx = {
        params: Promise.resolve({ assignmentId: foreignAssignmentId }),
      };

      const getForeign = await captureGet(
        new Request(
          `${TEST_BASE_URL}/api/maestro/captura/${foreignAssignmentId}`,
          {
            headers: { Cookie: teacherLogin.cookieHeader },
          },
        ),
        foreignCtx,
      );
      expect(getForeign.status).toBe(403);
      const getForeignBody = (await getForeign.json()) as Record<
        string,
        unknown
      >;
      expect(getForeignBody.code).toBe("FORBIDDEN_ASSIGNMENT_OWNER");
      expect(JSON.stringify(getForeignBody)).not.toContain("Alumno");

      const putForeign = await capturePut(
        new Request(
          `${TEST_BASE_URL}/api/maestro/captura/${foreignAssignmentId}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Origin: TEST_BASE_URL,
              Cookie: teacherLogin.cookieHeader,
            },
            body: JSON.stringify({
              distribution: {
                participation: 25,
                project: 25,
                assignments: 25,
                exam: 25,
              },
              entries: [],
            }),
          },
        ),
        foreignCtx,
      );
      expect(putForeign.status).toBe(403);

      const postForeign = await capturePost(
        new Request(
          `${TEST_BASE_URL}/api/maestro/captura/${foreignAssignmentId}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Origin: TEST_BASE_URL,
              Cookie: teacherLogin.cookieHeader,
            },
            body: JSON.stringify({
              distribution: {
                participation: 25,
                project: 25,
                assignments: 25,
                exam: 25,
              },
              entries: [],
              confirmedByTeacher: true,
            }),
          },
        ),
        foreignCtx,
      );
      expect(postForeign.status).toBe(403);
    }
  });

  it("3. aplica bloqueo por ventana cerrada/bloqueada y vigencia temporal real (V28, V29) y valida prepareCaptureScenario", async () => {
    const dir = createTempDir();
    const dbPath = path.join(dir, "windows-v29.db");

    // prepareCaptureScenario rechaza correos fuera de @demo.edugrade.local
    await expect(
      prepareCaptureScenario({
        filePath: dbPath,
        demoTeacherEmail: "docente@example.invalid",
        demoTeacherPassword: "ClavePrueba123!",
      }),
    ).rejects.toThrow(/@demo\.edugrade\.local/i);

    // Inicializar base semilla estándar (win_t2_sec locked; win_t2_prep active 2026-11-01 .. 2027-03-31)
    const conn = trackConnection(
      await initializeDatabase({ filePath: dbPath }),
    );
    await seedDatabase(conn.db);

    // 3a. Secundaria con ventana locked -> GET canEdit: false (V28) y mutación rechazada (409 CAPTURE_WINDOW_CLOSED)
    const secLockedWs = await getTeacherCaptureWorkspace(conn.db, {
      actorUserId: "user_teacher_02",
      assignmentId: "asg_hist_group_1a_sec",
      now: "2026-11-30T12:00:00.000Z",
    });
    expect(secLockedWs.canEdit).toBe(false);
    expect(secLockedWs.lockReasonCode).toBe("V28");

    await expect(
      saveTeacherCaptureDraft(conn.db, {
        actorUserId: "user_teacher_02",
        assignmentId: "asg_hist_group_1a_sec",
        distribution: {
          participation: 2.5,
          project: 2.5,
          assignments: 2.5,
          exam: 2.5,
        },
        entries: [],
        now: "2026-11-30T12:00:00.000Z",
      }),
    ).rejects.toMatchObject({
      code: "CAPTURE_WINDOW_CLOSED",
      statusCode: 409,
    } satisfies Partial<TeacherCaptureServiceError>);

    // 3b. Preparatoria con status = "active" pero evaluada ANTES de opensAt (V29) y DESPUÉS de closesAt (V29)
    const beforeOpenPortal = await getAuthenticatedTeacherPortalData(
      conn.db,
      "user_teacher_02",
      { now: "2026-10-15T12:00:00.000Z" },
    );
    const prepWinBefore = beforeOpenPortal?.captureWindows.find(
      (w) => w.academicLevel === "preparatoria",
    );
    expect(prepWinBefore?.status).toBe("locked");
    expect(
      beforeOpenPortal?.assignments
        .filter((a) => a.academicLevel === "preparatoria")
        .every((a) => !a.canEditCapture),
    ).toBe(true);

    const expiredPortal = await getAuthenticatedTeacherPortalData(
      conn.db,
      "user_teacher_02",
      { now: "2027-05-01T12:00:00.000Z" },
    );
    const prepWinExpired = expiredPortal?.captureWindows.find(
      (w) => w.academicLevel === "preparatoria",
    );
    expect(prepWinExpired?.status).toBe("closed");

    const expiredWs = await getTeacherCaptureWorkspace(conn.db, {
      actorUserId: "user_teacher_02",
      assignmentId: "asg_hist_group_1a_prep",
      now: "2027-05-01T12:00:00.000Z",
    });
    expect(expiredWs.canEdit).toBe(false);
    expect(expiredWs.lockReasonCode).toBe("V29");

    await expect(
      submitTeacherCapture(conn.db, {
        actorUserId: "user_teacher_02",
        assignmentId: "asg_hist_group_1a_prep",
        distribution: {
          participation: 25,
          project: 25,
          assignments: 25,
          exam: 25,
        },
        entries: [],
        confirmedByTeacher: true,
        now: "2027-05-01T12:00:00.000Z",
      }),
    ).rejects.toMatchObject({
      code: "CAPTURE_WINDOW_CLOSED",
      statusCode: 409,
    } satisfies Partial<TeacherCaptureServiceError>);
  });

  it("4. ejecuta el ciclo completo CAP-02: distribución propia, borrador parcial persistente tras cerrar sesión, independencia entre asignaciones, confirmación V31/envío y bloqueo post-envío", async () => {
    const dir = createTempDir();
    const dbPath = path.join(dir, "lifecycle-cap02.db");

    process.env.EDUGRADE_DB_PATH = dbPath;
    process.env.BETTER_AUTH_SECRET = TEST_SECRET;
    process.env.BETTER_AUTH_URL = TEST_BASE_URL;

    await prepareCaptureScenario({
      filePath: dbPath,
      demoTeacherEmail: "docente03@demo.edugrade.local",
      demoTeacherPassword: "ClaveDocente03Ciclo!",
    });

    const login1 = await signInViaHttp(
      "docente03@demo.edugrade.local",
      "ClaveDocente03Ciclo!",
    );
    expect(login1.response.status).toBe(200);

    const esp1aCtx = {
      params: Promise.resolve({ assignmentId: "asg_esp_group_1a_prep" }),
    };
    const esp2aCtx = {
      params: Promise.resolve({ assignmentId: "asg_esp_group_2a_prep" }),
    };

    // Guardar borrador parcial con distribución 0 / 50 / 50 / 0:
    // - student_010: completo (90)
    // - student_011: calificación baja (8) sin confirmar V31 (permitido en borrador)
    // - student_012: incompleto / pendiente (falta assignments)
    const putDraftRes = await capturePut(
      new Request(
        `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Origin: TEST_BASE_URL,
            Cookie: login1.cookieHeader,
          },
          body: JSON.stringify({
            distribution: {
              participation: 0,
              project: 50,
              assignments: 50,
              exam: 0,
            },
            entries: [
              {
                studentId: "student_010",
                absences: 2,
                participation: 0,
                project: 45,
                assignments: 45,
                exam: 0,
              },
              {
                studentId: "student_011",
                absences: 0,
                participation: 0,
                project: 3,
                assignments: 5,
                exam: 0,
                scaleConfirmed: false,
              },
              {
                studentId: "student_012",
                absences: 1,
                participation: 0,
                project: 40,
                assignments: "",
                exam: "",
              },
            ],
          }),
        },
      ),
      esp1aCtx,
    );
    expect(putDraftRes.status).toBe(200);

    // /api/maestro/assignments refleja estado "draft" y avance real
    const portalRes = await teacherAssignmentsGet(
      new Request(`${TEST_BASE_URL}/api/maestro/assignments`, {
        headers: { Cookie: login1.cookieHeader },
      }),
    );
    expect(portalRes.status).toBe(200);
    const portalJson = (await portalRes.json()) as {
      assignments: Array<{
        assignmentId: string;
        submissionStatus: string;
        submissionStatusLabel: string;
        capturedStudentsCount: number;
        draftEntriesCount: number;
      }>;
    };
    const esp1aPortalItem = portalJson.assignments.find(
      (a) => a.assignmentId === "asg_esp_group_1a_prep",
    );
    expect(esp1aPortalItem).toMatchObject({
      submissionStatus: "draft",
      submissionStatusLabel: "En borrador",
      capturedStudentsCount: 2,
      draftEntriesCount: 3,
    });

    // Cerrar sesión real (/api/auth/sign-out) y volver a iniciar sesión
    const signOutRes = await authRoutePost(
      new Request(`${TEST_BASE_URL}/api/auth/sign-out`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
          Cookie: login1.cookieHeader,
        },
        body: JSON.stringify({}),
      }),
    );
    expect(signOutRes.status).toBe(200);

    const login2 = await signInViaHttp(
      "docente03@demo.edugrade.local",
      "ClaveDocente03Ciclo!",
    );
    expect(login2.response.status).toBe(200);

    // Recuperar borrador persistido tras nuevo inicio de sesión
    const reloadDraftRes = await captureGet(
      new Request(
        `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
        {
          headers: { Cookie: login2.cookieHeader },
        },
      ),
      esp1aCtx,
    );
    expect(reloadDraftRes.status).toBe(200);
    const reloadDraftJson = (await reloadDraftRes.json()) as {
      workspace: {
        distribution: Record<string, number> | null;
        rows: Array<{
          studentId: string;
          absences: number | null;
          project: number | null;
          assignments: number | null;
          finalGrade: number | null;
          status: string;
        }>;
      };
    };
    expect(reloadDraftJson.workspace.distribution).toEqual({
      participation: 0,
      project: 50,
      assignments: 50,
      exam: 0,
    });
    expect(
      reloadDraftJson.workspace.rows.find((r) => r.studentId === "student_010")
        ?.finalGrade,
    ).toBe(90);
    expect(
      reloadDraftJson.workspace.rows.find((r) => r.studentId === "student_011")
        ?.status,
    ).toBe("scale_warning");
    expect(
      reloadDraftJson.workspace.rows.find((r) => r.studentId === "student_012")
        ?.status,
    ).toBe("pending");

    // Otra asignación del mismo maestro (Español 2A Prep) permanece 100 % independiente
    const otherAsgRes = await captureGet(
      new Request(
        `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_2a_prep`,
        {
          headers: { Cookie: login2.cookieHeader },
        },
      ),
      esp2aCtx,
    );
    expect(otherAsgRes.status).toBe(200);
    const otherAsgJson = (await otherAsgRes.json()) as {
      workspace: {
        distribution: unknown;
        submission: unknown;
      };
    };
    expect(otherAsgJson.workspace.distribution).toBeNull();
    expect(otherAsgJson.workspace.submission).toBeNull();

    // Rechazo 400 si falta confirmedByTeacher: true
    const unconfirmedSubmitRes = await capturePost(
      new Request(
        `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: TEST_BASE_URL,
            Cookie: login2.cookieHeader,
          },
          body: JSON.stringify({
            distribution: {
              participation: 0,
              project: 50,
              assignments: 50,
              exam: 0,
            },
            entries: [],
            confirmedByTeacher: false,
          }),
        },
      ),
      esp1aCtx,
    );
    expect(unconfirmedSubmitRes.status).toBe(400);

    // Rechazo 422 si hay pendientes o scale_warning sin confirmar
    const incompleteSubmitRes = await capturePost(
      new Request(
        `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: TEST_BASE_URL,
            Cookie: login2.cookieHeader,
          },
          body: JSON.stringify({
            distribution: {
              participation: 0,
              project: 50,
              assignments: 50,
              exam: 0,
            },
            entries: [
              {
                studentId: "student_010",
                absences: 2,
                participation: 0,
                project: 45,
                assignments: 45,
                exam: 0,
              },
              {
                studentId: "student_011",
                absences: 0,
                participation: 0,
                project: 3,
                assignments: 5,
                exam: 0,
                scaleConfirmed: false, // V31 sin confirmar -> bloqueado
              },
              {
                studentId: "student_012",
                absences: 1,
                participation: 0,
                project: 40,
                assignments: 42,
                exam: 0,
              },
            ],
            confirmedByTeacher: true,
          }),
        },
      ),
      esp1aCtx,
    );
    expect(incompleteSubmitRes.status).toBe(422);

    // Envío definitivo válido (100 % completo + scaleConfirmed: true + confirmedByTeacher: true)
    const validSubmitRes = await capturePost(
      new Request(
        `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: TEST_BASE_URL,
            Cookie: login2.cookieHeader,
          },
          body: JSON.stringify({
            distribution: {
              participation: 0,
              project: 50,
              assignments: 50,
              exam: 0,
            },
            entries: [
              {
                studentId: "student_010",
                absences: 2,
                participation: 0,
                project: 45,
                assignments: 45,
                exam: 0,
              },
              {
                studentId: "student_011",
                absences: 0,
                participation: 0,
                project: 3,
                assignments: 5,
                exam: 0,
                scaleConfirmed: true,
              },
              {
                studentId: "student_012",
                absences: 1,
                participation: 0,
                project: 40,
                assignments: 42,
                exam: 0,
              },
            ],
            confirmedByTeacher: true,
          }),
        },
      ),
      esp1aCtx,
    );
    expect(validSubmitRes.status).toBe(200);
    const validSubmitJson = (await validSubmitRes.json()) as {
      workspace: {
        canEdit: boolean;
        lockReasonCode: string | null;
        submission: { status: string };
      };
    };
    expect(validSubmitJson.workspace.canEdit).toBe(false);
    expect(validSubmitJson.workspace.lockReasonCode).toBe("V21");
    expect(validSubmitJson.workspace.submission.status).toBe("submitted");

    // Bloqueo inmediato ante intento de reedición PUT o reenvío POST (409 SUBMISSION_LOCKED)
    const editAfterSubmitRes = await capturePut(
      new Request(
        `${TEST_BASE_URL}/api/maestro/captura/asg_esp_group_1a_prep`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Origin: TEST_BASE_URL,
            Cookie: login2.cookieHeader,
          },
          body: JSON.stringify({
            distribution: {
              participation: 0,
              project: 50,
              assignments: 50,
              exam: 0,
            },
            entries: [],
          }),
        },
      ),
      esp1aCtx,
    );
    expect(editAfterSubmitRes.status).toBe(409);
    const editAfterSubmitJson = (await editAfterSubmitRes.json()) as {
      code: string;
    };
    expect(editAfterSubmitJson.code).toBe("SUBMISSION_LOCKED");
  });

  it("5. valida Secundaria (escala 1–10 exacta) e Inglés por niveles (RB04 grupo oficial inmutable + prevención V14) sin mutar data/local/edugrade.db", async () => {
    const dir = createTempDir();
    const dbPath = path.join(dir, "sec-and-english.db");

    await prepareCaptureScenario({
      filePath: dbPath,
      openSecundaria: true,
    });

    const conn = trackConnection(createDatabaseConnection({ filePath: dbPath }));
    await conn.enableForeignKeys();

    // 5a. Secundaria (asg_esp_group_1a_sec de teacher_01): rechaza calificación < 1 (0.5 -> V30) y acepta 1..10 con decimales (8.5)
    await expect(
      saveTeacherCaptureDraft(conn.db, {
        actorUserId: "user_teacher_01",
        assignmentId: "asg_esp_group_1a_sec",
        distribution: {
          participation: 1,
          project: 3,
          assignments: 3,
          exam: 3,
        },
        entries: [
          {
            studentId: "student_001",
            absences: 0,
            participation: 0,
            project: 0,
            assignments: 0,
            exam: 0.5, // Suma = 0.5 < 1 -> error V30
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      statusCode: 422,
    } satisfies Partial<TeacherCaptureServiceError>);

    const secSubmitted = await submitTeacherCapture(conn.db, {
      actorUserId: "user_teacher_01",
      assignmentId: "asg_esp_group_1a_sec",
      distribution: {
        participation: 1,
        project: 3,
        assignments: 3,
        exam: 3,
      },
      entries: [
        {
          studentId: "student_001",
          absences: 0,
          participation: 1,
          project: 2.5,
          assignments: 2.5,
          exam: 2.5, // 8.5
        },
        {
          studentId: "student_002",
          absences: 1,
          participation: 1,
          project: 3,
          assignments: 3,
          exam: 3, // 10
        },
        {
          studentId: "student_003",
          absences: 0,
          participation: 0.5,
          project: 2,
          assignments: 2,
          exam: 2.5, // 7
        },
      ],
      confirmedByTeacher: true,
    });
    expect(secSubmitted.submission?.status).toBe("submitted");
    expect(
      secSubmitted.rows.find((r) => r.studentId === "student_001")?.finalGrade,
    ).toBe(8.5);

    // 5b. Inglés por niveles (asg_eng_prep_b de teacher_04):
    // Alumnos inscritos transversalmente desde 1A (student_012), 2A (student_015) y 3A (student_017, student_018)
    const engWorkspace = await getTeacherCaptureWorkspace(conn.db, {
      actorUserId: "user_teacher_04",
      assignmentId: "asg_eng_prep_b",
    });
    expect(engWorkspace.assignment.isEnglish).toBe(true);
    expect(
      engWorkspace.rows.map(
        (r) => `${r.studentId}:${r.officialGroupId}:${r.officialGroupName}`,
      ),
    ).toEqual([
      "student_012:group_1a_prep:1A",
      "student_015:group_2a_prep:2A",
      "student_017:group_3a_prep:3A",
      "student_018:group_3a_prep:3A",
    ]);

    // Enviar payload intentando falsificar officialGroupId = "group_1a_prep" para todos -> servidor persiste el grupo oficial real de cada alumno (RB04)
    const engSubmitted = await submitTeacherCapture(conn.db, {
      actorUserId: "user_teacher_04",
      assignmentId: "asg_eng_prep_b",
      distribution: {
        participation: 0,
        project: 0,
        assignments: 0,
        exam: 100,
      },
      entries: [
        {
          studentId: "student_012",
          officialGroupId: "group_3a_prep",
          absences: 0,
          participation: 0,
          project: 0,
          assignments: 0,
          exam: 88,
        },
        {
          studentId: "student_015",
          officialGroupId: "group_1a_prep",
          absences: 1,
          participation: 0,
          project: 0,
          assignments: 0,
          exam: 91,
        },
        {
          studentId: "student_017",
          officialGroupId: "group_1a_prep",
          absences: 0,
          participation: 0,
          project: 0,
          assignments: 0,
          exam: 79,
        },
        {
          studentId: "student_018",
          officialGroupId: "group_1a_prep",
          absences: 2,
          participation: 0,
          project: 0,
          assignments: 0,
          exam: 95,
        },
      ],
      confirmedByTeacher: true,
    });
    expect(engSubmitted.submission?.status).toBe("submitted");

    const persistedStu18 = await conn.db.query.gradeEntries.findFirst({
      where: eq(gradeEntries.studentId, "student_018"),
    });
    expect(persistedStu18?.officialGroupId).toBe("group_3a_prep");
    expect(persistedStu18?.englishLevelId).toBe("english_level_prep_b");
    expect(persistedStu18?.finalGrade).toBe(95);

    // 5c. Prevención V14: si student_001 (que ya tiene Inglés en subm_t2_eng_sec_a) se reasigna a english_level_sec_b en el mismo trimestre,
    // el intento de capturar otra calificación de Inglés en asg_eng_sec_b es bloqueado con 409 DUPLICATE_GRADE_ENTRY (V14)
    await conn.db
      .update(englishLevelEnrollments)
      .set({ isActive: false })
      .where(eq(englishLevelEnrollments.id, "enr_student_001"));
    await conn.db.insert(englishLevelEnrollments).values({
      id: "enr_student_001_reassigned_sec_b",
      cycleId: "cycle_2025_2026",
      englishLevelId: "english_level_sec_b",
      studentId: "student_001",
      isActive: true,
    });

    const engSecBWs = await getTeacherCaptureWorkspace(conn.db, {
      actorUserId: "user_teacher_04",
      assignmentId: "asg_eng_sec_b",
    });
    const stu001ConflictRow = engSecBWs.rows.find(
      (r) => r.studentId === "student_001",
    );
    expect(stu001ConflictRow?.externalConflict).toBe(true);
    expect(stu001ConflictRow?.conflictIssue?.code).toBe("V14");

    await expect(
      saveTeacherCaptureDraft(conn.db, {
        actorUserId: "user_teacher_04",
        assignmentId: "asg_eng_sec_b",
        distribution: {
          participation: 2.5,
          project: 2.5,
          assignments: 2.5,
          exam: 2.5,
        },
        entries: [
          {
            studentId: "student_001",
            participation: 2,
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: "DUPLICATE_GRADE_ENTRY",
      statusCode: 409,
    } satisfies Partial<TeacherCaptureServiceError>);

    // 5d. Verificar que data/local/edugrade.db jamás fue creada ni modificada por las pruebas
    expect(fs.existsSync(DEFAULT_DB_ABS_PATH)).toBe(
      DEFAULT_DB_EXISTED_AT_START,
    );
    if (DEFAULT_DB_EXISTED_AT_START && DEFAULT_DB_MTIME_AT_START !== null) {
      expect(fs.statSync(DEFAULT_DB_ABS_PATH).mtimeMs).toBe(
        DEFAULT_DB_MTIME_AT_START,
      );
    }
  });
});
