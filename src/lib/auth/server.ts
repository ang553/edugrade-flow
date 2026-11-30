import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { APIError } from "@better-auth/core/error";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";
import { defaultAc } from "better-auth/plugins/admin/access";
import { eq } from "drizzle-orm";
import {
  createDatabaseConnection,
  DEFAULT_SQLITE_FILE_PATH,
  fullSchema,
  teachers,
  users,
  type DatabaseConnection,
} from "@/db";

declare global {
  var __edugradeEphemeralDevSecret: string | undefined;
}

function getOrCreateEphemeralDevSecret(): string {
  if (!globalThis.__edugradeEphemeralDevSecret) {
    globalThis.__edugradeEphemeralDevSecret = crypto
      .randomBytes(32)
      .toString("hex");
  }
  return globalThis.__edugradeEphemeralDevSecret;
}

const adminRolePermissions = defaultAc.newRole({
  user: ["create", "list", "ban", "set-password", "get", "update"],
  session: ["list", "revoke"],
});

const teacherRolePermissions = defaultAc.newRole({
  user: [],
  session: [],
});

export type CreateAuthInstanceOptions = {
  connection?: DatabaseConnection;
  filePath?: string;
  secret?: string;
  baseURL?: string;
  isProduction?: boolean;
};

export function resolveAuthSecret(
  explicitSecret?: string,
  isProduction: boolean = process.env.NODE_ENV === "production",
): string {
  const candidate = (explicitSecret ?? process.env.BETTER_AUTH_SECRET ?? "").trim();

  if (isProduction) {
    if (candidate.length < 32) {
      throw new Error(
        "Configuración inválida en producción: BETTER_AUTH_SECRET debe definirse con al menos 32 caracteres.",
      );
    }
    return candidate;
  }

  if (candidate.length >= 32) {
    return candidate;
  }

  return getOrCreateEphemeralDevSecret();
}

export function resolveConfiguredDatabasePath(explicitFilePath?: string): string {
  const rawPath =
    explicitFilePath ?? process.env.EDUGRADE_DB_PATH ?? DEFAULT_SQLITE_FILE_PATH;
  return path.resolve(rawPath);
}

export function hasInitializedDatabaseFile(explicitFilePath?: string): boolean {
  const resolvedPath = resolveConfiguredDatabasePath(explicitFilePath);
  if (!fs.existsSync(resolvedPath)) {
    return false;
  }
  try {
    const stat = fs.statSync(resolvedPath);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}

export function createAuthInstance(options?: CreateAuthInstanceOptions) {
  const isProd = options?.isProduction ?? process.env.NODE_ENV === "production";
  const secret = resolveAuthSecret(options?.secret, isProd);
  const baseURL = (
    options?.baseURL ??
    process.env.BETTER_AUTH_URL ??
    "http://localhost:3000"
  ).trim();

  const ownsConnection = !options?.connection;
  const connection =
    options?.connection ??
    createDatabaseConnection({
      filePath: options?.filePath,
    });

  // Garantiza PRAGMA foreign_keys = ON en la conexión secuencial de @libsql/client
  const fkReadyPromise = connection.enableForeignKeys();

  const auth = betterAuth({
    appName: "EduGrade Flow",
    secret,
    baseURL,
    trustedOrigins: Array.from(new Set([baseURL, "http://localhost:3000"])),
    database: drizzleAdapter(connection.db, {
      provider: "sqlite",
      schema: fullSchema,
      usePlural: true,
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
    },
    user: {
      additionalFields: {
        isActive: {
          type: "boolean",
          required: false,
          defaultValue: true,
          input: false,
        },
        passwordHash: {
          type: "string",
          required: false,
          returned: false,
          input: false,
        },
      },
      deleteUser: {
        enabled: false,
      },
    },
    session: {
      expiresIn: 60 * 60 * 12,
      updateAge: 60 * 30,
      cookieCache: {
        enabled: false,
      },
    },
    advanced: {
      useSecureCookies: isProd,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProd,
      },
    },
    databaseHooks: {
      session: {
        create: {
          async before(session) {
            await fkReadyPromise;
            const userRecord = await connection.db.query.users.findFirst({
              where: eq(users.id, session.userId),
            });

            if (!userRecord || !userRecord.isActive || userRecord.banned) {
              throw APIError.from("FORBIDDEN", {
                message:
                  "La cuenta se encuentra desactivada. Contacte a Secretaría Académica.",
                code: "ACCOUNT_DISABLED",
              });
            }

            if (userRecord.role === "teacher") {
              const teacherRecord = await connection.db.query.teachers.findFirst({
                where: eq(teachers.userId, userRecord.id),
              });
              if (!teacherRecord || !teacherRecord.isActive) {
                throw APIError.from("FORBIDDEN", {
                  message:
                    "El perfil docente asociado se encuentra desactivado. Contacte a Secretaría Académica.",
                  code: "ACCOUNT_DISABLED",
                });
              }
            }
          },
        },
      },
    },
    plugins: [
      admin({
        defaultRole: "teacher",
        adminRoles: ["admin"],
        roles: {
          admin: adminRolePermissions,
          teacher: teacherRolePermissions,
        },
        bannedUserMessage:
          "La cuenta se encuentra desactivada. Contacte a Secretaría Académica.",
      }),
      nextCookies(),
    ],
  });

  return {
    auth,
    connection,
    ownsConnection,
    ensureReady: () => fkReadyPromise,
    async close() {
      if (ownsConnection) {
        await connection.close();
      }
    },
  };
}

export type RuntimeAuthBundle = ReturnType<typeof createAuthInstance>;

const runtimeAuthCache = new Map<string, RuntimeAuthBundle>();

function buildRuntimeCacheKey(filePath?: string): {
  key: string;
  resolvedDbPath: string;
} {
  const resolvedDbPath = resolveConfiguredDatabasePath(filePath);
  const isProd = process.env.NODE_ENV === "production";
  const secret = resolveAuthSecret(undefined, isProd);
  const baseURL = (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").trim();
  return {
    key: `${resolvedDbPath}::${baseURL}::${isProd ? "prod" : "nonprod"}::${secret}`,
    resolvedDbPath,
  };
}

/**
 * Obtiene la instancia de Better Auth conectada al SQLite configurado solo si el archivo existe.
 * Evita crear archivos SQLite vacíos accidentalmente durante renderizados en entornos no inicializados.
 */
export function getExistingRuntimeAuth(
  explicitFilePath?: string,
): RuntimeAuthBundle | null {
  if (!hasInitializedDatabaseFile(explicitFilePath)) {
    return null;
  }

  const { key, resolvedDbPath } = buildRuntimeCacheKey(explicitFilePath);
  const existing = runtimeAuthCache.get(key);
  if (existing) {
    return existing;
  }

  const created = createAuthInstance({ filePath: resolvedDbPath });
  runtimeAuthCache.set(key, created);
  return created;
}

export function getRuntimeAuth(explicitFilePath?: string): RuntimeAuthBundle {
  const { key, resolvedDbPath } = buildRuntimeCacheKey(explicitFilePath);
  const existing = runtimeAuthCache.get(key);
  if (existing) {
    return existing;
  }

  const created = createAuthInstance({ filePath: resolvedDbPath });
  runtimeAuthCache.set(key, created);
  return created;
}

export async function closeCachedAuthConnections(): Promise<void> {
  const entries = Array.from(runtimeAuthCache.values());
  runtimeAuthCache.clear();

  for (const bundle of entries) {
    await bundle.close();
  }
}
