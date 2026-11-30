import {
  getExistingRuntimeAuth,
  getVerifiedSession,
  requireApiAdmin,
} from "@/lib/auth";

function extractAuthSubpath(request: Request): string {
  const pathname = new URL(request.url).pathname.replace(/\/+$/, "");
  const prefix = "/api/auth";
  if (pathname === prefix) {
    return "/";
  }
  if (pathname.startsWith(`${prefix}/`)) {
    return pathname.slice(prefix.length);
  }
  return pathname;
}

const ALLOWED_AUTH_SUBPATHS = new Set([
  "/sign-in/email",
  "/sign-out",
  "/get-session",
  "/ok",
  "/admin/list-users",
  "/admin/list-user-sessions",
  "/admin/revoke-user-session",
  "/admin/revoke-user-sessions",
]);

const INSTITUTIONAL_SERVICE_REQUIRED_ADMIN_SUBPATHS = new Set([
  "/admin/create-user",
  "/admin/update-user",
  "/admin/ban-user",
  "/admin/unban-user",
  "/admin/set-user-password",
]);

async function handleAuthRequest(request: Request): Promise<Response> {
  const subpath = extractAuthSubpath(request);

  // 1. Bloqueo estricto de registro público
  if (subpath === "/sign-up" || subpath.startsWith("/sign-up/")) {
    return Response.json(
      {
        error:
          "El registro público está deshabilitado. Únicamente Secretaría Académica puede dar de alta cuentas docentes.",
        code: "SIGNUP_DISABLED",
      },
      { status: 403 },
    );
  }

  // 2. Prohibición absoluta de eliminación irreversible de usuarios
  if (
    subpath === "/delete-user" ||
    subpath.startsWith("/delete-user/") ||
    subpath === "/admin/remove-user"
  ) {
    return Response.json(
      {
        error:
          "El borrado irreversible de cuentas está prohibido para conservar el historial académico. Utilice la desactivación de cuenta.",
        code: "DELETE_USER_PROHIBITED",
      },
      { status: 403 },
    );
  }

  // 3. Bloqueo incondicional de auto-edición de usuario/correo (independiente de Content-Type)
  if (
    subpath === "/update-user" ||
    subpath.startsWith("/update-user/") ||
    subpath === "/change-email" ||
    subpath.startsWith("/change-email/")
  ) {
    return Response.json(
      {
        error:
          "La modificación directa de perfil, correo, rol o estado de cuenta está deshabilitada.",
        code: "PRIVILEGE_ESCALATION_BLOCKED",
      },
      { status: 403 },
    );
  }

  // 4. Bloqueo de cambio arbitrario de rol e impersonación
  if (
    subpath === "/admin/set-role" ||
    subpath === "/admin/impersonate-user" ||
    subpath === "/admin/stop-impersonating" ||
    subpath.startsWith("/admin/impersonate")
  ) {
    return Response.json(
      {
        error:
          "Operación bloqueada por política institucional de control de roles.",
        code: "FORBIDDEN_OPERATION",
      },
      { status: 403 },
    );
  }

  // 5. Bloqueo de mutaciones /admin/* directas de Better Auth para exigir sincronía transaccional 1:1 en /api/admin/accounts/**
  if (INSTITUTIONAL_SERVICE_REQUIRED_ADMIN_SUBPATHS.has(subpath)) {
    return Response.json(
      {
        error:
          "Utilice los endpoints institucionales /api/admin/accounts/** para mantener sincronizados usuarios, perfiles docentes y sesiones.",
        code: "USE_INSTITUTIONAL_ACCOUNT_SERVICE",
      },
      { status: 403 },
    );
  }

  // 6. Política default-deny por lista blanca estricta de subrutas autorizadas
  if (!ALLOWED_AUTH_SUBPATHS.has(subpath)) {
    return Response.json(
      {
        error: "Subruta de autenticación no habilitada en esta aplicación.",
        code: "FORBIDDEN_AUTH_SUBPATH",
      },
      { status: 403 },
    );
  }

  // 7. Las subrutas administrativas permitidas exigen sesión admin activa verificada en SQLite
  if (subpath.startsWith("/admin/")) {
    const adminGuard = await requireApiAdmin(request);
    if (!adminGuard.ok) {
      return adminGuard.response;
    }
  }

  const runtime = getExistingRuntimeAuth();
  if (!runtime) {
    if (subpath === "/get-session") {
      return Response.json(null, { status: 200 });
    }
    return Response.json(
      {
        error:
          "La base de datos local no está inicializada. Ejecute npm run db:init y npm run auth:init-admin.",
        code: "DB_UNINITIALIZED",
      },
      { status: 503 },
    );
  }

  if (subpath === "/get-session") {
    const verified = await getVerifiedSession(request.headers);
    if (!verified) {
      return Response.json(null, { status: 200 });
    }
  }

  await runtime.ensureReady();
  return runtime.auth.handler(request);
}

export async function GET(request: Request): Promise<Response> {
  return handleAuthRequest(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleAuthRequest(request);
}

export async function PATCH(request: Request): Promise<Response> {
  return handleAuthRequest(request);
}

export async function PUT(request: Request): Promise<Response> {
  return handleAuthRequest(request);
}

export async function DELETE(): Promise<Response> {
  return Response.json(
    {
      error:
        "Operaciones DELETE directas sobre cuentas de autenticación están prohibidas.",
      code: "DELETE_PROHIBITED",
    },
    { status: 403 },
  );
}
