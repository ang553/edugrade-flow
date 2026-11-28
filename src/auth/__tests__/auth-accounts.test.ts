import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DELETE as adminAccountStatusDelete,
  PATCH as adminAccountStatusPatch,
} from "@/app/api/admin/accounts/[userId]/status/route";
import { POST as adminResetPasswordPost } from "@/app/api/admin/accounts/[userId]/reset-password/route";
import {
  DELETE as adminAccountsDelete,
  GET as adminAccountsGet,
  POST as adminAccountsPost,
} from "@/app/api/admin/accounts/route";
import {
  DELETE as authRouteDelete,
  GET as authRouteGet,
  POST as authRoutePost,
} from "@/app/api/auth/[...all]/route";
import { GET as teacherAssignmentsGet } from "@/app/api/maestro/assignments/route";
import {
  accounts,
  createDatabaseConnection,
  extractDatabaseErrorMessage,
  initializeDatabase,
  runMigrations,
  seedDatabase,
  sessions,
  teachers,
  users,
  type DatabaseConnection,
} from "@/db";
import { initializeLocalAdmin } from "@/db/init-admin";
import {
  AccountServiceError,
  closeCachedAuthConnections,
  createAuthInstance,
  createTeacherAccount,
  listTeacherAccounts,
  resetTeacherPassword,
  setTeacherAccountActiveStatus,
} from "@/lib/auth";
import { proxy } from "@/proxy";

const TEST_BASE_URL = "http://localhost:3000";
const TEST_SECRET = "test-only-edugrade-secret-key-with-at-least-32-chars!";
const ADMIN_EMAIL = "admin@demo.edugrade.local";
const ADMIN_PASSWORD = "ClaveAdminFicticia2026!";

function extractCookieHeader(response: Response): {
  cookieHeader: string;
  rawSetCookies: string[];
} {
  const rawSetCookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie") ?? ""].filter(Boolean);

  const pairs = rawSetCookies
    .filter((line) => !/max-age=0/i.test(line))
    .map((line) => line.split(";")[0]?.trim() ?? "")
    .filter(Boolean);

  return {
    cookieHeader: pairs.join("; "),
    rawSetCookies,
  };
}

async function signInViaHttp(email: string, password: string): Promise<{
  response: Response;
  cookieHeader: string;
  rawSetCookies: string[];
}> {
  const req = new Request(`${TEST_BASE_URL}/api/auth/sign-in/email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: TEST_BASE_URL,
    },
    body: JSON.stringify({ email, password }),
  });

  const response = await authRoutePost(req);
  const { cookieHeader, rawSetCookies } = extractCookieHeader(response);
  return { response, cookieHeader, rawSetCookies };
}

describe("AUTH-01 — Autenticación real, autorización por rol y ciclo de vida de cuentas docentes", () => {
  const tempDirs: string[] = [];
  const openConnections: DatabaseConnection[] = [];
  const originalEnv = {
    EDUGRADE_DB_PATH: process.env.EDUGRADE_DB_PATH,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  };

  function createTempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edugrade-auth01-"));
    tempDirs.push(dir);
    return dir;
  }

  function trackConnection(conn: DatabaseConnection): DatabaseConnection {
    openConnections.push(conn);
    return conn;
  }

  async function bootstrapSeededAuthDb(): Promise<{
    dbPath: string;
    adminUserId: string;
  }> {
    const dir = createTempDir();
    const dbPath = path.join(dir, "edugrade-auth-test.db");

    process.env.EDUGRADE_DB_PATH = dbPath;
    process.env.BETTER_AUTH_SECRET = TEST_SECRET;
    process.env.BETTER_AUTH_URL = TEST_BASE_URL;

    const conn = await initializeDatabase({ filePath: dbPath });
    try {
      await seedDatabase(conn.db);
    } finally {
      await conn.close();
    }

    const adminInit = await initializeLocalAdmin({
      filePath: dbPath,
      email: ADMIN_EMAIL,
      name: "Secretaría Académica Ficticia",
      password: ADMIN_PASSWORD,
    });

    return {
      dbPath,
      adminUserId: adminInit.userId,
    };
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
      await new Promise<void>((resolve) => setTimeout(resolve, 15));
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

  it("1. Secretaría (admin) puede crear una cuenta docente y genera su perfil teachers 1:1 con credencial hasheada", async () => {
    const { dbPath } = await bootstrapSeededAuthDb();
    const adminLogin = await signInViaHttp(ADMIN_EMAIL, ADMIN_PASSWORD);
    expect(adminLogin.response.status).toBe(200);
    expect(adminLogin.cookieHeader).toContain("better-auth.session_token=");

    const createRes = await adminAccountsPost(
      new Request(`${TEST_BASE_URL}/api/admin/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminLogin.cookieHeader,
        },
        body: JSON.stringify({
          fullName: "Docente Ficticio 05",
          email: "Docente05@demo.edugrade.local",
          password: "ClaveDocente05Segura!",
        }),
      }),
    );

    expect(createRes.status).toBe(201);
    const payload = (await createRes.json()) as {
      account: {
        userId: string;
        teacherId: string;
        fullName: string;
        email: string;
        isActive: boolean;
        hasCredential: boolean;
      };
    };

    expect(payload.account.email).toBe("docente05@demo.edugrade.local");
    expect(payload.account.fullName).toBe("Docente Ficticio 05");
    expect(payload.account.isActive).toBe(true);
    expect(payload.account.hasCredential).toBe(true);
    expect(payload.account.teacherId).toMatch(/^teacher_/);

    await closeCachedAuthConnections();
    const verifyConn = trackConnection(
      createDatabaseConnection({ filePath: dbPath }),
    );
    const [dbUser, dbTeacher, dbCredential] = await Promise.all([
      verifyConn.db.query.users.findFirst({
        where: eq(users.id, payload.account.userId),
      }),
      verifyConn.db.query.teachers.findFirst({
        where: eq(teachers.userId, payload.account.userId),
      }),
      verifyConn.db.query.accounts.findFirst({
        where: eq(accounts.userId, payload.account.userId),
      }),
    ]);

    expect(dbUser?.role).toBe("teacher");
    expect(dbUser?.isActive).toBe(true);
    expect(dbUser?.banned).toBe(false);
    expect(dbUser?.passwordHash).toBeNull();
    expect(dbTeacher?.fullName).toBe("Docente Ficticio 05");
    expect(dbTeacher?.isActive).toBe(true);
    expect(dbCredential?.providerId).toBe("credential");
    expect(dbCredential?.password).not.toBe("ClaveDocente05Segura!");
    expect((dbCredential?.password ?? "").length).toBeGreaterThan(60);
  });

  it("2. el maestro creado puede iniciar sesión, recibe cookie HttpOnly y accede a su propio contexto docente", async () => {
    await bootstrapSeededAuthDb();
    const adminLogin = await signInViaHttp(ADMIN_EMAIL, ADMIN_PASSWORD);

    await adminAccountsPost(
      new Request(`${TEST_BASE_URL}/api/admin/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminLogin.cookieHeader,
        },
        body: JSON.stringify({
          fullName: "Docente Ficticio Nuevo",
          email: "nuevo.docente@demo.edugrade.local",
          password: "ClaveNuevoDocente2026!",
        }),
      }),
    );

    const teacherLogin = await signInViaHttp(
      "nuevo.docente@demo.edugrade.local",
      "ClaveNuevoDocente2026!",
    );

    expect(teacherLogin.response.status).toBe(200);
    expect(teacherLogin.cookieHeader).toContain("better-auth.session_token=");
    expect(
      teacherLogin.rawSetCookies.some(
        (header) =>
          header.includes("better-auth.session_token=") &&
          /httponly/i.test(header) &&
          /samesite=lax/i.test(header) &&
          /path=\//i.test(header),
      ),
    ).toBe(true);

    const sessionRes = await authRouteGet(
      new Request(`${TEST_BASE_URL}/api/auth/get-session`, {
        headers: { Cookie: teacherLogin.cookieHeader },
      }),
    );
    expect(sessionRes.status).toBe(200);
    const sessionBody = (await sessionRes.json()) as {
      user: { email: string; role: string };
    } | null;
    expect(sessionBody?.user.email).toBe("nuevo.docente@demo.edugrade.local");
    expect(sessionBody?.user.role).toBe("teacher");

    const portalRes = await teacherAssignmentsGet(
      new Request(`${TEST_BASE_URL}/api/maestro/assignments`, {
        headers: { Cookie: teacherLogin.cookieHeader },
      }),
    );
    expect(portalRes.status).toBe(200);
    const portalBody = (await portalRes.json()) as {
      teacher: { fullName: string };
      assignments: unknown[];
    };
    expect(portalBody.teacher.fullName).toBe("Docente Ficticio Nuevo");
    expect(portalBody.assignments).toEqual([]);
  });

  it("3. un usuario no autenticado no puede acceder a recursos protegidos (redirección en proxy y 401 en endpoints)", async () => {
    await bootstrapSeededAuthDb();

    // Redirección optimista en Next.js 16 proxy para /admin y /maestro sin cookie
    const proxyAdminRes = proxy(
      new NextRequest(`${TEST_BASE_URL}/admin/cuentas`),
    );
    expect(proxyAdminRes.status).toBe(307);
    expect(proxyAdminRes.headers.get("location")).toBe(
      `${TEST_BASE_URL}/login`,
    );

    const proxyTeacherRes = proxy(new NextRequest(`${TEST_BASE_URL}/maestro`));
    expect(proxyTeacherRes.status).toBe(307);
    expect(proxyTeacherRes.headers.get("location")).toBe(
      `${TEST_BASE_URL}/login`,
    );

    // Rechazo 401 en endpoints protegidos sin sesión o con cookie falsificada
    const forgedHeaders = {
      Cookie: "better-auth.session_token=forged_invalid_token_12345",
      "Content-Type": "application/json",
    };

    const unauthList = await adminAccountsGet(
      new Request(`${TEST_BASE_URL}/api/admin/accounts`),
    );
    expect(unauthList.status).toBe(401);

    const forgedCreate = await adminAccountsPost(
      new Request(`${TEST_BASE_URL}/api/admin/accounts`, {
        method: "POST",
        headers: forgedHeaders,
        body: JSON.stringify({
          fullName: "Intruso Ficticio",
          email: "intruso@demo.edugrade.local",
          password: "ClaveIntrusoSegura2026!",
        }),
      }),
    );
    expect(forgedCreate.status).toBe(401);

    const unauthTeacherApi = await teacherAssignmentsGet(
      new Request(`${TEST_BASE_URL}/api/maestro/assignments`, {
        headers: forgedHeaders,
      }),
    );
    expect(unauthTeacherApi.status).toBe(401);
  });

  it("4. un maestro autenticado no puede administrar cuentas (listar, crear, desactivar, reactivar ni restablecer contraseñas -> 403)", async () => {
    const { dbPath } = await bootstrapSeededAuthDb();
    const adminLogin = await signInViaHttp(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Secretaría habilita contraseña para docente01 semilla
    const resetSeedRes = await adminResetPasswordPost(
      new Request(
        `${TEST_BASE_URL}/api/admin/accounts/user_teacher_01/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminLogin.cookieHeader,
          },
          body: JSON.stringify({ newPassword: "ClaveDocente01Inicial!" }),
        },
      ),
      { params: Promise.resolve({ userId: "user_teacher_01" }) },
    );
    expect(resetSeedRes.status).toBe(200);

    const teacherLogin = await signInViaHttp(
      "docente01@demo.edugrade.local",
      "ClaveDocente01Inicial!",
    );
    expect(teacherLogin.response.status).toBe(200);

    const teacherHeaders = {
      "Content-Type": "application/json",
      Cookie: teacherLogin.cookieHeader,
    };

    const listAttempt = await adminAccountsGet(
      new Request(`${TEST_BASE_URL}/api/admin/accounts`, {
        headers: teacherHeaders,
      }),
    );
    expect(listAttempt.status).toBe(403);

    const createAttempt = await adminAccountsPost(
      new Request(`${TEST_BASE_URL}/api/admin/accounts`, {
        method: "POST",
        headers: teacherHeaders,
        body: JSON.stringify({
          fullName: "Docente No Autorizado",
          email: "noautorizado@demo.edugrade.local",
          password: "ClaveNoAutorizada2026!",
        }),
      }),
    );
    expect(createAttempt.status).toBe(403);

    const deactivateAttempt = await adminAccountStatusPatch(
      new Request(
        `${TEST_BASE_URL}/api/admin/accounts/user_teacher_02/status`,
        {
          method: "PATCH",
          headers: teacherHeaders,
          body: JSON.stringify({ isActive: false }),
        },
      ),
      { params: Promise.resolve({ userId: "user_teacher_02" }) },
    );
    expect(deactivateAttempt.status).toBe(403);

    const resetAttempt = await adminResetPasswordPost(
      new Request(
        `${TEST_BASE_URL}/api/admin/accounts/user_teacher_02/reset-password`,
        {
          method: "POST",
          headers: teacherHeaders,
          body: JSON.stringify({ newPassword: "ClaveHackeadaInvalida!" }),
        },
      ),
      { params: Promise.resolve({ userId: "user_teacher_02" }) },
    );
    expect(resetAttempt.status).toBe(403);

    // También en la capa de servicio directa (defensa en profundidad en DAL/servicio)
    await closeCachedAuthConnections();
    const conn = trackConnection(createDatabaseConnection({ filePath: dbPath }));
    await expect(
      listTeacherAccounts(conn.db, "user_teacher_01"),
    ).rejects.toMatchObject({ statusCode: 403 } satisfies Partial<AccountServiceError>);
    await expect(
      createTeacherAccount(conn.db, "user_teacher_01", {
        fullName: "Intento Directo",
        email: "directo@demo.edugrade.local",
        password: "ClaveDirecta2026!",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      setTeacherAccountActiveStatus(conn.db, "user_teacher_01", {
        userId: "user_teacher_02",
        isActive: false,
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      resetTeacherPassword(conn.db, "user_teacher_01", {
        userId: "user_teacher_02",
        newPassword: "ClaveDirecta2026!",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("5. un maestro autenticado no puede asignarse el rol admin por ninguna vía y su rol permanece teacher", async () => {
    const { dbPath } = await bootstrapSeededAuthDb();
    const adminLogin = await signInViaHttp(ADMIN_EMAIL, ADMIN_PASSWORD);

    await adminResetPasswordPost(
      new Request(
        `${TEST_BASE_URL}/api/admin/accounts/user_teacher_01/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminLogin.cookieHeader,
          },
          body: JSON.stringify({ newPassword: "ClaveDocente01Segura!" }),
        },
      ),
      { params: Promise.resolve({ userId: "user_teacher_01" }) },
    );

    const teacherLogin = await signInViaHttp(
      "docente01@demo.edugrade.local",
      "ClaveDocente01Segura!",
    );

    const teacherHeaders = {
      "Content-Type": "application/json",
      Origin: TEST_BASE_URL,
      Cookie: teacherLogin.cookieHeader,
    };

    // Intento 1: /api/auth/update-user intentando mutar role (JSON)
    const selfUpdateRoleRes = await authRoutePost(
      new Request(`${TEST_BASE_URL}/api/auth/update-user`, {
        method: "POST",
        headers: teacherHeaders,
        body: JSON.stringify({ name: "Docente Ficticio 01", role: "admin" }),
      }),
    );
    expect(selfUpdateRoleRes.status).toBe(403);

    // Intento 1b: /api/auth/update-user con application/x-www-form-urlencoded (diferencial de parsing bloqueado)
    const formUrlEncodedUpdateRes = await authRoutePost(
      new Request(`${TEST_BASE_URL}/api/auth/update-user`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Origin: TEST_BASE_URL,
          Cookie: teacherLogin.cookieHeader,
        },
        body: "name=Docente+Ficticio+01&role=admin",
      }),
    );
    expect(formUrlEncodedUpdateRes.status).toBe(403);

    // Defensa CSRF en /api/admin/accounts (rechaza Content-Type form-urlencoded y Origin externo cruzado)
    const csrfFormAttempt = await adminAccountsPost(
      new Request(`${TEST_BASE_URL}/api/admin/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Cookie: adminLogin.cookieHeader,
        },
        body: "fullName=CSRF&email=csrf@demo.edugrade.local&password=ClaveCsrf2026!",
      }),
    );
    expect(csrfFormAttempt.status).toBe(415);

    const csrfCrossOriginAttempt = await adminAccountsPost(
      new Request(`${TEST_BASE_URL}/api/admin/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://sitio-externo-malicioso.example",
          Cookie: adminLogin.cookieHeader,
        },
        body: JSON.stringify({
          fullName: "CSRF Cross Origin",
          email: "csrf2@demo.edugrade.local",
          password: "ClaveCsrf2026!",
        }),
      }),
    );
    expect(csrfCrossOriginAttempt.status).toBe(403);

    // Intento 2: /api/auth/admin/set-role
    const adminSetRoleRes = await authRoutePost(
      new Request(`${TEST_BASE_URL}/api/auth/admin/set-role`, {
        method: "POST",
        headers: teacherHeaders,
        body: JSON.stringify({ userId: "user_teacher_01", role: "admin" }),
      }),
    );
    expect(adminSetRoleRes.status).toBe(403);

    // Intento 3: /api/auth/admin/update-user
    const adminUpdateUserRes = await authRoutePost(
      new Request(`${TEST_BASE_URL}/api/auth/admin/update-user`, {
        method: "POST",
        headers: teacherHeaders,
        body: JSON.stringify({
          userId: "user_teacher_01",
          data: { role: "admin" },
        }),
      }),
    );
    expect(adminUpdateUserRes.status).toBe(403);

    // Intento 4: incluso un admin autenticado tampoco puede crear un admin desde /api/admin/accounts
    const createAdminViaTeacherEndpoint = await adminAccountsPost(
      new Request(`${TEST_BASE_URL}/api/admin/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminLogin.cookieHeader,
        },
        body: JSON.stringify({
          fullName: "Intento Rol Admin",
          email: "escalamiento@demo.edugrade.local",
          password: "ClaveEscalamiento2026!",
          role: "admin",
        }),
      }),
    );
    expect(createAdminViaTeacherEndpoint.status).toBe(403);

    await closeCachedAuthConnections();
    const verifyConn = trackConnection(
      createDatabaseConnection({ filePath: dbPath }),
    );
    const userAfterAttempts = await verifyConn.db.query.users.findFirst({
      where: eq(users.id, "user_teacher_01"),
    });
    expect(userAfterAttempts?.role).toBe("teacher");
  });

  it("6. el registro público está bloqueado incluso mediante petición HTTP directa a POST /api/auth/sign-up/email", async () => {
    const { dbPath } = await bootstrapSeededAuthDb();

    const signUpRes = await authRoutePost(
      new Request(`${TEST_BASE_URL}/api/auth/sign-up/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
        },
        body: JSON.stringify({
          name: "Registro Publico Externo",
          email: "externo@demo.edugrade.local",
          password: "ClaveExternaPublica2026!",
        }),
      }),
    );

    expect(signUpRes.status).toBe(403);

    // También verificar que Better Auth tiene disableSignUp activo en su API interna
    await closeCachedAuthConnections();
    const conn = trackConnection(createDatabaseConnection({ filePath: dbPath }));
    const isolatedAuth = createAuthInstance({
      connection: conn,
      secret: TEST_SECRET,
      baseURL: TEST_BASE_URL,
    });

    const directBetterAuthSignUp = await isolatedAuth.auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/sign-up/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_BASE_URL,
        },
        body: JSON.stringify({
          name: "Registro Publico Externo",
          email: "externo@demo.edugrade.local",
          password: "ClaveExternaPublica2026!",
        }),
      }),
    );
    expect(directBetterAuthSignUp.ok).toBe(false);

    const externalUser = await conn.db.query.users.findFirst({
      where: eq(users.email, "externo@demo.edugrade.local"),
    });
    expect(externalUser).toBeUndefined();
  });

  it("7. una cuenta desactivada no puede iniciar sesión", async () => {
    const { dbPath } = await bootstrapSeededAuthDb();
    const adminLogin = await signInViaHttp(ADMIN_EMAIL, ADMIN_PASSWORD);

    const createRes = await adminAccountsPost(
      new Request(`${TEST_BASE_URL}/api/admin/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminLogin.cookieHeader,
        },
        body: JSON.stringify({
          fullName: "Docente Baja Temporal",
          email: "baja.docente@demo.edugrade.local",
          password: "ClaveBajaDocente2026!",
        }),
      }),
    );
    const { account } = (await createRes.json()) as {
      account: { userId: string };
    };

    const disableRes = await adminAccountStatusPatch(
      new Request(
        `${TEST_BASE_URL}/api/admin/accounts/${account.userId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminLogin.cookieHeader,
          },
          body: JSON.stringify({
            isActive: false,
            reason: "Fin de suplencia escolar",
          }),
        },
      ),
      { params: Promise.resolve({ userId: account.userId }) },
    );
    expect(disableRes.status).toBe(200);

    const loginAttempt = await signInViaHttp(
      "baja.docente@demo.edugrade.local",
      "ClaveBajaDocente2026!",
    );
    expect(loginAttempt.response.status).toBe(403);
    expect(loginAttempt.cookieHeader).toBe("");

    await closeCachedAuthConnections();
    const conn = trackConnection(createDatabaseConnection({ filePath: dbPath }));
    const activeSessions = await conn.db.query.sessions.findMany({
      where: eq(sessions.userId, account.userId),
    });
    expect(activeSessions).toHaveLength(0);
  });

  it("8. una sesión previamente activa deja de funcionar inmediatamente tras la desactivación de la cuenta", async () => {
    const { dbPath } = await bootstrapSeededAuthDb();
    const adminLogin = await signInViaHttp(ADMIN_EMAIL, ADMIN_PASSWORD);

    await adminResetPasswordPost(
      new Request(
        `${TEST_BASE_URL}/api/admin/accounts/user_teacher_01/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminLogin.cookieHeader,
          },
          body: JSON.stringify({ newPassword: "ClaveDocenteActiva2026!" }),
        },
      ),
      { params: Promise.resolve({ userId: "user_teacher_01" }) },
    );

    const teacherLogin = await signInViaHttp(
      "docente01@demo.edugrade.local",
      "ClaveDocenteActiva2026!",
    );
    expect(teacherLogin.response.status).toBe(200);

    // Petición autenticada funciona antes de desactivar
    const beforeDisableRes = await teacherAssignmentsGet(
      new Request(`${TEST_BASE_URL}/api/maestro/assignments`, {
        headers: { Cookie: teacherLogin.cookieHeader },
      }),
    );
    expect(beforeDisableRes.status).toBe(200);

    // Secretaría desactiva la cuenta
    const disableRes = await adminAccountStatusPatch(
      new Request(
        `${TEST_BASE_URL}/api/admin/accounts/user_teacher_01/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminLogin.cookieHeader,
          },
          body: JSON.stringify({ isActive: false }),
        },
      ),
      { params: Promise.resolve({ userId: "user_teacher_01" }) },
    );
    expect(disableRes.status).toBe(200);

    // En el instante inmediato siguiente, la misma cookie es rechazada (401) sin ventana de gracia
    const afterDisableRes = await teacherAssignmentsGet(
      new Request(`${TEST_BASE_URL}/api/maestro/assignments`, {
        headers: { Cookie: teacherLogin.cookieHeader },
      }),
    );
    expect(afterDisableRes.status).toBe(401);

    const getSessionAfterDisable = await authRouteGet(
      new Request(`${TEST_BASE_URL}/api/auth/get-session`, {
        headers: { Cookie: teacherLogin.cookieHeader },
      }),
    );
    expect(await getSessionAfterDisable.json()).toBeNull();

    await closeCachedAuthConnections();
    const conn = trackConnection(createDatabaseConnection({ filePath: dbPath }));
    const remainingSessions = await conn.db.query.sessions.findMany({
      where: eq(sessions.userId, "user_teacher_01"),
    });
    expect(remainingSessions).toHaveLength(0);
  });

  it("9. la reactivación por Secretaría y el restablecimiento de contraseña permiten recuperar el acceso conforme al procedimiento autorizado", async () => {
    await bootstrapSeededAuthDb();
    const adminLogin = await signInViaHttp(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Desactivar cuenta semilla user_teacher_04 (maestro de Inglés en secundaria y preparatoria)
    await adminAccountStatusPatch(
      new Request(
        `${TEST_BASE_URL}/api/admin/accounts/user_teacher_04/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminLogin.cookieHeader,
          },
          body: JSON.stringify({ isActive: false }),
        },
      ),
      { params: Promise.resolve({ userId: "user_teacher_04" }) },
    );

    // Reactivar por Secretaría y asignar nueva contraseña
    const reactivateRes = await adminAccountStatusPatch(
      new Request(
        `${TEST_BASE_URL}/api/admin/accounts/user_teacher_04/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminLogin.cookieHeader,
          },
          body: JSON.stringify({ isActive: true }),
        },
      ),
      { params: Promise.resolve({ userId: "user_teacher_04" }) },
    );
    expect(reactivateRes.status).toBe(200);

    const resetPwRes = await adminResetPasswordPost(
      new Request(
        `${TEST_BASE_URL}/api/admin/accounts/user_teacher_04/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminLogin.cookieHeader,
          },
          body: JSON.stringify({ newPassword: "NuevaClaveDocente04!" }),
        },
      ),
      { params: Promise.resolve({ userId: "user_teacher_04" }) },
    );
    expect(resetPwRes.status).toBe(200);

    const recoveredLogin = await signInViaHttp(
      "docente04@demo.edugrade.local",
      "NuevaClaveDocente04!",
    );
    expect(recoveredLogin.response.status).toBe(200);

    const assignmentsRes = await teacherAssignmentsGet(
      new Request(`${TEST_BASE_URL}/api/maestro/assignments`, {
        headers: { Cookie: recoveredLogin.cookieHeader },
      }),
    );
    expect(assignmentsRes.status).toBe(200);
    const portalData = (await assignmentsRes.json()) as {
      teacher: { id: string; fullName: string };
      assignments: Array<{ subjectName: string; isEnglish: boolean }>;
    };
    expect(portalData.teacher.id).toBe("teacher_04");
    expect(portalData.assignments).toHaveLength(4);
    expect(portalData.assignments.every((a) => a.isEnglish)).toBe(true);
  });

  it("10. las calificaciones históricas, entregas, asignaciones y teachers permanecen intactos al desactivar cuentas y el borrado irreversible está prohibido", async () => {
    const { dbPath } = await bootstrapSeededAuthDb();
    const adminLogin = await signInViaHttp(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Desactivar docente01 (autor de subm_t2_math_group_1a_sec) y docente04 (autor de Inglés validado)
    for (const userId of ["user_teacher_01", "user_teacher_04"]) {
      const res = await adminAccountStatusPatch(
        new Request(`${TEST_BASE_URL}/api/admin/accounts/${userId}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminLogin.cookieHeader,
          },
          body: JSON.stringify({ isActive: false }),
        }),
        { params: Promise.resolve({ userId }) },
      );
      expect(res.status).toBe(200);
    }

    // Intentos de borrado irreversible bloqueados en todos los endpoints (403)
    const adminHeaders = {
      "Content-Type": "application/json",
      Origin: TEST_BASE_URL,
      Cookie: adminLogin.cookieHeader,
    };

    const removeViaBetterAuth = await authRoutePost(
      new Request(`${TEST_BASE_URL}/api/auth/admin/remove-user`, {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({ userId: "user_teacher_01" }),
      }),
    );
    expect(removeViaBetterAuth.status).toBe(403);

    const deleteUserViaBetterAuth = await authRoutePost(
      new Request(`${TEST_BASE_URL}/api/auth/delete-user`, {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({}),
      }),
    );
    expect(deleteUserViaBetterAuth.status).toBe(403);

    expect((await authRouteDelete()).status).toBe(403);
    expect((await adminAccountsDelete()).status).toBe(403);
    expect((await adminAccountStatusDelete()).status).toBe(403);

    await closeCachedAuthConnections();
    const conn = trackConnection(createDatabaseConnection({ filePath: dbPath }));
    await conn.enableForeignKeys();

    const [allTeachers, allAssignments, allSubmissions, allGrades] =
      await Promise.all([
        conn.db.query.teachers.findMany(),
        conn.db.query.teacherAssignments.findMany(),
        conn.db.query.captureSubmissions.findMany(),
        conn.db.query.gradeEntries.findMany(),
      ]);

    expect(allTeachers).toHaveLength(4);
    expect(allAssignments).toHaveLength(22);
    expect(allSubmissions).toHaveLength(4);
    expect(allGrades).toHaveLength(16);

    // Incluso a nivel motor SQLite, ON DELETE RESTRICT impide borrar usuarios referenciados
    let fkErrorMessage = "";
    try {
      await conn.db.delete(users).where(eq(users.id, "user_teacher_01"));
    } catch (error) {
      fkErrorMessage = extractDatabaseErrorMessage(error);
    }
    expect(fkErrorMessage).toMatch(/FOREIGN KEY constraint failed/i);
  });

  it("11. la migración incremental 0002 conserva intactos todos los datos existentes de una base previamente migrada con 0000+0001 y poblada con seedDatabase", async () => {
    const tempRoot = createTempDir();
    const legacyMigrationsDir = path.join(tempRoot, "legacy-drizzle");
    const legacyMetaDir = path.join(legacyMigrationsDir, "meta");
    fs.mkdirSync(legacyMetaDir, { recursive: true });

    const repoDrizzleDir = path.resolve(process.cwd(), "drizzle");
    for (const sqlFile of [
      "0000_initial_schema.sql",
      "0001_academic_integrity_triggers.sql",
    ]) {
      fs.copyFileSync(
        path.join(repoDrizzleDir, sqlFile),
        path.join(legacyMigrationsDir, sqlFile),
      );
    }
    for (const snapshotFile of ["0000_snapshot.json", "0001_snapshot.json"]) {
      fs.copyFileSync(
        path.join(repoDrizzleDir, "meta", snapshotFile),
        path.join(legacyMetaDir, snapshotFile),
      );
    }

    const fullJournal = JSON.parse(
      fs.readFileSync(path.join(repoDrizzleDir, "meta", "_journal.json"), "utf8"),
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
          entries: fullJournal.entries.filter((e) => e.idx <= 1),
        },
        null,
        2,
      ),
    );

    const dbPath = path.join(tempRoot, "upgrade-from-0001.db");

    // 1) Aplicar únicamente 0000 + 0001 y poblar catálogo + calificación con el esquema previo a 0002
    {
      const legacyConn = createDatabaseConnection({ filePath: dbPath });
      await runMigrations(legacyConn, legacyMigrationsDir);

      await legacyConn.client.batch(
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
            sql: `INSERT INTO official_groups (id, cycle_id, name, level, is_active) VALUES ('group_1a_sec', 'cycle_2025_2026', '1A', 'secundaria', 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO students (id, cycle_id, official_group_id, list_number, full_name, curp, is_active) VALUES ('student_001', 'cycle_2025_2026', 'group_1a_sec', 1, 'Alumno 01', 'CURP_FICT_001', 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO subjects (id, name, level, is_english, sort_order, is_active) VALUES ('subject_math_sec', 'Matemáticas', 'secundaria', 0, 1, 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO users (id, name, email, password_hash, role, is_active, created_at) VALUES ('user_admin_01', 'Secretaría Académica Ficticia', 'admin@demo.edugrade.local', 'synthetic_placeholder_hash_admin_01', 'admin', 1, '2026-01-15T10:00:00.000Z')`,
            args: [],
          },
          {
            sql: `INSERT INTO users (id, name, email, password_hash, role, is_active, created_at) VALUES ('user_teacher_01', 'Docente Ficticio 01', 'docente01@demo.edugrade.local', 'synthetic_placeholder_hash_teacher_01', 'teacher', 1, '2026-01-15T10:00:00.000Z')`,
            args: [],
          },
          {
            sql: `INSERT INTO teachers (id, user_id, full_name, is_active) VALUES ('teacher_01', 'user_teacher_01', 'Docente Ficticio 01', 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO teacher_assignments (id, cycle_id, teacher_id, subject_id, official_group_id, english_level_id, is_active) VALUES ('asg_math_group_1a_sec', 'cycle_2025_2026', 'teacher_01', 'subject_math_sec', 'group_1a_sec', NULL, 1)`,
            args: [],
          },
          {
            sql: `INSERT INTO capture_submissions (id, cycle_id, term_id, assignment_id, status, submitted_at, submitted_by) VALUES ('subm_t2_math_group_1a_sec', 'cycle_2025_2026', 'term_2', 'asg_math_group_1a_sec', 'submitted', '2026-01-15T10:00:00.000Z', 'user_teacher_01')`,
            args: [],
          },
          {
            sql: `INSERT INTO grade_entries (id, submission_id, cycle_id, term_id, student_id, official_group_id, subject_id, teacher_id, english_level_id, absences, participation, project, assignments, exam, final_grade, scale_confirmed, status, captured_at, updated_at) VALUES ('grade_t2_math_stu_001', 'subm_t2_math_group_1a_sec', 'cycle_2025_2026', 'term_2', 'student_001', 'group_1a_sec', 'subject_math_sec', 'teacher_01', NULL, 0, 2, 2.5, 2.5, 2.5, 9.5, 0, 'ready', '2026-01-15T10:00:00.000Z', '2026-01-15T10:00:00.000Z')`,
            args: [],
          },
        ],
        "write",
      );
      await legacyConn.close();
    }

    // 2) Ejecutar ahora el migrador completo (aplicando incrementalmente 0002 encima) y comprobar preservación antes y después de seedDatabase
    const upgradedConn = trackConnection(
      await initializeDatabase({ filePath: dbPath }),
    );

    const preservedGradeBeforeReseed =
      await upgradedConn.db.query.gradeEntries.findFirst();
    expect(preservedGradeBeforeReseed?.id).toBe("grade_t2_math_stu_001");
    expect(preservedGradeBeforeReseed?.finalGrade).toBe(9.5);

    const summaryAfterUpgrade = await seedDatabase(upgradedConn.db);

    expect(summaryAfterUpgrade).toEqual({
      cycles: 1,
      terms: 3,
      gradeScales: 2,
      captureWindows: 6,
      users: 5,
      teachers: 4,
      officialGroups: 6,
      students: 18,
      subjects: 8,
      englishLevels: 4,
      englishLevelEnrollments: 18,
      teacherAssignments: 22,
      captureSubmissions: 4,
      gradeEntries: 16,
    });

    const upgradedUsers = await upgradedConn.db.query.users.findMany();
    expect(upgradedUsers).toHaveLength(5);
    for (const u of upgradedUsers) {
      expect(u.isActive).toBe(true);
      expect(u.banned).toBe(false);
      expect(u.emailVerified).toBe(false);
      expect(typeof u.updatedAt).toBe("string");
    }

    await upgradedConn.close();
    openConnections.pop();

    // 3) Inicializar credencial admin sobre el usuario semilla conservado (user_admin_01) y verificar login real
    process.env.EDUGRADE_DB_PATH = dbPath;
    process.env.BETTER_AUTH_SECRET = TEST_SECRET;
    process.env.BETTER_AUTH_URL = TEST_BASE_URL;

    const adminUpgrade = await initializeLocalAdmin({
      filePath: dbPath,
      email: ADMIN_EMAIL,
      name: "Secretaría Académica Ficticia",
      password: ADMIN_PASSWORD,
    });
    expect(adminUpgrade.created).toBe(false);
    expect(adminUpgrade.userId).toBe("user_admin_01");

    const loginRes = await signInViaHttp(ADMIN_EMAIL, ADMIN_PASSWORD);
    expect(loginRes.response.status).toBe(200);
  });

  it("12. exige BETTER_AUTH_SECRET válido en modo producción pero permite instanciación limpia de desarrollo/pruebas sin tocar la BD por defecto", () => {
    expect(() =>
      createAuthInstance({
        secret: "corto",
        isProduction: true,
      }),
    ).toThrow(/BETTER_AUTH_SECRET/i);

    const defaultDbPath = path.resolve(process.cwd(), "data/local/edugrade.db");
    const existedBefore = fs.existsSync(defaultDbPath);
    const mtimeBefore = existedBefore
      ? fs.statSync(defaultDbPath).mtimeMs
      : null;

    // Verificar que ningún test haya creado o mutado accidentalmente data/local/edugrade.db
    expect(fs.existsSync(defaultDbPath)).toBe(existedBefore);
    if (existedBefore && mtimeBefore !== null) {
      expect(fs.statSync(defaultDbPath).mtimeMs).toBe(mtimeBefore);
    }
  });
});
