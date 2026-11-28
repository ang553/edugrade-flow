import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { sessions, teachers, users, type UserRole } from "@/db";
import { getExistingRuntimeAuth } from "./server";

export type VerifiedAppSession = {
  sessionId: string;
  expiresAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  };
  teacherProfile: {
    id: string;
    fullName: string;
  } | null;
};

/**
 * Verifica autoritativamente en SQLite la sesión vigente, el estado activo de la cuenta
 * (users.isActive === true && !users.banned) y, para docentes, el perfil teachers activo.
 */
export async function getVerifiedSession(
  explicitHeaders?: Headers,
  explicitDbPath?: string,
): Promise<VerifiedAppSession | null> {
  const runtime = getExistingRuntimeAuth(explicitDbPath);
  if (!runtime) {
    return null;
  }

  await runtime.ensureReady();
  const resolvedHeaders = explicitHeaders ?? (await headers());

  let rawSession: Awaited<ReturnType<typeof runtime.auth.api.getSession>> = null;
  try {
    rawSession = await runtime.auth.api.getSession({
      headers: resolvedHeaders,
    });
  } catch {
    return null;
  }

  if (!rawSession?.session?.id || !rawSession?.user?.id) {
    return null;
  }

  const expiresAtMs = new Date(rawSession.session.expiresAt).getTime();
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
    return null;
  }

  const [sessionRow, userRow] = await Promise.all([
    runtime.connection.db.query.sessions.findFirst({
      where: eq(sessions.id, rawSession.session.id),
    }),
    runtime.connection.db.query.users.findFirst({
      where: eq(users.id, rawSession.user.id),
    }),
  ]);

  if (!sessionRow || !userRow) {
    return null;
  }

  if (!userRow.isActive || userRow.banned) {
    return null;
  }

  if (userRow.role !== "admin" && userRow.role !== "teacher") {
    return null;
  }

  let teacherProfile: VerifiedAppSession["teacherProfile"] = null;

  if (userRow.role === "teacher") {
    const teacherRow = await runtime.connection.db.query.teachers.findFirst({
      where: eq(teachers.userId, userRow.id),
    });
    if (!teacherRow || !teacherRow.isActive) {
      return null;
    }
    teacherProfile = {
      id: teacherRow.id,
      fullName: teacherRow.fullName,
    };
  }

  return {
    sessionId: sessionRow.id,
    expiresAt: sessionRow.expiresAt,
    user: {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      role: userRow.role,
    },
    teacherProfile,
  };
}

export async function requireAuth(): Promise<VerifiedAppSession> {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireAdmin(): Promise<
  VerifiedAppSession & { user: { role: "admin" } }
> {
  const session = await requireAuth();
  if (session.user.role !== "admin") {
    redirect("/maestro");
  }
  return session as VerifiedAppSession & { user: { role: "admin" } };
}

export async function requireTeacher(): Promise<
  VerifiedAppSession & {
    user: { role: "teacher" };
    teacherProfile: NonNullable<VerifiedAppSession["teacherProfile"]>;
  }
> {
  const session = await requireAuth();
  if (session.user.role !== "teacher" || !session.teacherProfile) {
    redirect("/admin");
  }
  return session as VerifiedAppSession & {
    user: { role: "teacher" };
    teacherProfile: NonNullable<VerifiedAppSession["teacherProfile"]>;
  };
}

export type ApiGuardResult<TSession extends VerifiedAppSession = VerifiedAppSession> =
  | {
      ok: true;
      session: TSession;
    }
  | {
      ok: false;
      response: Response;
    };

export async function requireApiAuth(
  request: Request,
  explicitDbPath?: string,
): Promise<ApiGuardResult> {
  const session = await getVerifiedSession(request.headers, explicitDbPath);
  if (!session) {
    return {
      ok: false,
      response: Response.json(
        {
          error: "Sesión inválida, expirada o cuenta desactivada.",
          code: "UNAUTHORIZED",
        },
        { status: 401 },
      ),
    };
  }
  return { ok: true, session };
}

export async function requireApiAdmin(
  request: Request,
  explicitDbPath?: string,
): Promise<
  ApiGuardResult<VerifiedAppSession & { user: { role: "admin" } }>
> {
  const authResult = await requireApiAuth(request, explicitDbPath);
  if (!authResult.ok) {
    return authResult;
  }

  if (authResult.session.user.role !== "admin") {
    return {
      ok: false,
      response: Response.json(
        {
          error:
            "Acceso denegado: operación reservada exclusivamente para Secretaría Académica.",
          code: "FORBIDDEN",
        },
        { status: 403 },
      ),
    };
  }

  return {
    ok: true,
    session: authResult.session as VerifiedAppSession & {
      user: { role: "admin" };
    },
  };
}

export async function requireApiTeacher(
  request: Request,
  explicitDbPath?: string,
): Promise<
  ApiGuardResult<
    VerifiedAppSession & {
      user: { role: "teacher" };
      teacherProfile: NonNullable<VerifiedAppSession["teacherProfile"]>;
    }
  >
> {
  const authResult = await requireApiAuth(request, explicitDbPath);
  if (!authResult.ok) {
    return authResult;
  }

  if (
    authResult.session.user.role !== "teacher" ||
    !authResult.session.teacherProfile
  ) {
    return {
      ok: false,
      response: Response.json(
        {
          error: "Acceso denegado: recurso exclusivo para personal docente activo.",
          code: "FORBIDDEN",
        },
        { status: 403 },
      ),
    };
  }

  return {
    ok: true,
    session: authResult.session as VerifiedAppSession & {
      user: { role: "teacher" };
      teacherProfile: NonNullable<VerifiedAppSession["teacherProfile"]>;
    },
  };
}

/**
 * Defensa CSRF y de formato para mutaciones administrativas JSON:
 * exige Content-Type: application/json y valida Origin cuando está presente.
 */
export function verifyJsonMutationRequest(request: Request): Response | null {
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return Response.json(
      {
        error: "El encabezado Content-Type debe ser application/json.",
        code: "UNSUPPORTED_MEDIA_TYPE",
      },
      { status: 415 },
    );
  }

  const originHeader = request.headers.get("origin");
  if (originHeader !== null) {
    let incomingOrigin: string;
    try {
      incomingOrigin = new URL(originHeader).origin;
    } catch {
      return Response.json(
        {
          error: "Encabezado Origin inválido.",
          code: "CSRF_ORIGIN_INVALID",
        },
        { status: 403 },
      );
    }

    const allowedOrigins = new Set<string>();
    try {
      allowedOrigins.add(new URL(request.url).origin);
    } catch {
      // ignore invalid request url
    }

    const configuredBaseUrl = (process.env.BETTER_AUTH_URL ?? "").trim();
    if (configuredBaseUrl) {
      try {
        allowedOrigins.add(new URL(configuredBaseUrl).origin);
      } catch {
        // ignore invalid env url
      }
    }

    if (!allowedOrigins.has(incomingOrigin)) {
      return Response.json(
        {
          error: "Solicitud rechazada por origen cruzado no autorizado.",
          code: "CSRF_ORIGIN_MISMATCH",
        },
        { status: 403 },
      );
    }
  }

  return null;
}
