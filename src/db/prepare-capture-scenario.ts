import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { DEFAULT_SQLITE_FILE_PATH } from "./client";
import { initializeDatabase } from "./migrate";
import {
  accounts,
  captureWindows,
  sessions,
  teachers,
  users,
} from "./schema";
import { seedDatabase, type SeedSummary } from "./seed";

const DAY_MS = 24 * 60 * 60 * 1000;
const DEMO_EMAIL_DOMAIN_REGEX = /^[^\s@]+@demo\.edugrade\.local$/i;

export type PrepareCaptureScenarioOptions = {
  filePath?: string;
  migrationsFolder?: string;
  now?: Date;
  openSecundaria?: boolean;
  lockSecundaria?: boolean;
  demoTeacherEmail?: string;
  demoTeacherPassword?: string;
};

export type PrepareCaptureScenarioResult = {
  databasePath: string;
  seedSummary: SeedSummary;
  preparatoriaWindow: {
    id: string;
    status: "active";
    opensAt: string;
    closesAt: string;
  };
  secundariaWindowUpdated: {
    id: string;
    status: "active" | "locked";
    opensAt: string;
    closesAt: string;
  } | null;
  configuredDemoTeacherEmail: string | null;
};

function generateAccountId(): string {
  return `acc_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

/**
 * Prepara un escenario local controlado para pruebas manuales de captura docente
 * aplicando migraciones (incluida 0003), seed idempotente y fechas ficticias vigentes
 * sin desactivar jamás las validaciones académicas en código de producción.
 */
export async function prepareCaptureScenario(
  options?: PrepareCaptureScenarioOptions,
): Promise<PrepareCaptureScenarioResult> {
  if (options?.openSecundaria && options?.lockSecundaria) {
    throw new Error(
      "No se pueden combinar --open-secundaria y --lock-secundaria simultáneamente.",
    );
  }

  const targetPath =
    options?.filePath ??
    process.env.EDUGRADE_DB_PATH ??
    DEFAULT_SQLITE_FILE_PATH;

  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const activeOpensAt = new Date(nowMs - 7 * DAY_MS).toISOString();
  const activeClosesAt = new Date(nowMs + 45 * DAY_MS).toISOString();
  const futureOpensAt = new Date(nowMs + 15 * DAY_MS).toISOString();
  const futureClosesAt = new Date(nowMs + 60 * DAY_MS).toISOString();

  const rawDemoEmail = (
    options?.demoTeacherEmail ??
    process.env.EDUGRADE_DEMO_TEACHER_EMAIL ??
    ""
  )
    .trim()
    .toLowerCase();
  const rawDemoPassword =
    options?.demoTeacherPassword ??
    process.env.EDUGRADE_DEMO_TEACHER_PASSWORD ??
    "";

  if (rawDemoEmail) {
    if (!DEMO_EMAIL_DOMAIN_REGEX.test(rawDemoEmail)) {
      throw new Error(
        "Por seguridad y privacidad, este comando únicamente admite correos docentes ficticios bajo el dominio @demo.edugrade.local.",
      );
    }
    if (typeof rawDemoPassword !== "string" || rawDemoPassword.length < 8) {
      throw new Error(
        "Para habilitar la credencial docente ficticia debes proporcionar EDUGRADE_DEMO_TEACHER_PASSWORD (o --demo-teacher-password) con al menos 8 caracteres.",
      );
    }
    if (rawDemoPassword.length > 128) {
      throw new Error("La contraseña no puede exceder 128 caracteres.");
    }
  }

  const conn = await initializeDatabase({
    filePath: targetPath,
    migrationsFolder: options?.migrationsFolder,
  });

  try {
    const seedSummary = await seedDatabase(conn.db);

    await conn.db
      .update(captureWindows)
      .set({
        status: "active",
        opensAt: activeOpensAt,
        closesAt: activeClosesAt,
      })
      .where(eq(captureWindows.id, "win_t2_prep"));

    let secundariaWindowUpdated: PrepareCaptureScenarioResult["secundariaWindowUpdated"] =
      null;

    if (options?.openSecundaria) {
      await conn.db
        .update(captureWindows)
        .set({
          status: "active",
          opensAt: activeOpensAt,
          closesAt: activeClosesAt,
        })
        .where(eq(captureWindows.id, "win_t2_sec"));

      secundariaWindowUpdated = {
        id: "win_t2_sec",
        status: "active",
        opensAt: activeOpensAt,
        closesAt: activeClosesAt,
      };
    } else if (options?.lockSecundaria) {
      await conn.db
        .update(captureWindows)
        .set({
          status: "locked",
          opensAt: futureOpensAt,
          closesAt: futureClosesAt,
        })
        .where(eq(captureWindows.id, "win_t2_sec"));

      secundariaWindowUpdated = {
        id: "win_t2_sec",
        status: "locked",
        opensAt: futureOpensAt,
        closesAt: futureClosesAt,
      };
    }

    let configuredDemoTeacherEmail: string | null = null;

    if (rawDemoEmail) {
      const hashedPassword = await hashPassword(rawDemoPassword);

      await conn.db.transaction(async (tx) => {
        const targetUser = await tx.query.users.findFirst({
          where: eq(users.email, rawDemoEmail),
        });

        if (!targetUser) {
          throw new Error(
            `No existe la cuenta docente ficticia "${rawDemoEmail}" en la base local.`,
          );
        }

        if (targetUser.role !== "teacher") {
          throw new Error(
            `La cuenta "${rawDemoEmail}" no corresponde al rol teacher.`,
          );
        }

        await tx
          .update(users)
          .set({
            isActive: true,
            banned: false,
            banReason: null,
            banExpires: null,
            emailVerified: true,
            passwordHash: null,
            updatedAt: nowIso,
          })
          .where(eq(users.id, targetUser.id));

        const teacherProfile = await tx.query.teachers.findFirst({
          where: eq(teachers.userId, targetUser.id),
        });

        if (teacherProfile) {
          await tx
            .update(teachers)
            .set({ isActive: true })
            .where(eq(teachers.id, teacherProfile.id));
        }

        const existingCredential = await tx.query.accounts.findFirst({
          where: and(
            eq(accounts.userId, targetUser.id),
            eq(accounts.providerId, "credential"),
          ),
        });

        if (existingCredential) {
          await tx
            .update(accounts)
            .set({
              accountId: targetUser.id,
              password: hashedPassword,
              updatedAt: nowIso,
            })
            .where(eq(accounts.id, existingCredential.id));
        } else {
          await tx.insert(accounts).values({
            id: generateAccountId(),
            accountId: targetUser.id,
            providerId: "credential",
            userId: targetUser.id,
            password: hashedPassword,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }

        await tx.delete(sessions).where(eq(sessions.userId, targetUser.id));
      });

      configuredDemoTeacherEmail = rawDemoEmail;
    }

    return {
      databasePath: conn.filePath ?? path.resolve(targetPath),
      seedSummary,
      preparatoriaWindow: {
        id: "win_t2_prep",
        status: "active",
        opensAt: activeOpensAt,
        closesAt: activeClosesAt,
      },
      secundariaWindowUpdated,
      configuredDemoTeacherEmail,
    };
  } finally {
    await conn.close();
  }
}

function parseCliArgs(argv: readonly string[]): PrepareCaptureScenarioOptions {
  const options: PrepareCaptureScenarioOptions = {};

  for (const arg of argv) {
    if (arg === "--open-secundaria") {
      options.openSecundaria = true;
    } else if (arg === "--lock-secundaria") {
      options.lockSecundaria = true;
    } else if (arg.startsWith("--demo-teacher-email=")) {
      options.demoTeacherEmail = arg.slice("--demo-teacher-email=".length);
    } else if (arg.startsWith("--demo-teacher-password=")) {
      options.demoTeacherPassword = arg.slice(
        "--demo-teacher-password=".length,
      );
    }
  }

  return options;
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
const modulePath = path.resolve(fileURLToPath(import.meta.url));
const isCliEntrypoint =
  process.platform === "win32"
    ? invokedPath.toLowerCase() === modulePath.toLowerCase()
    : invokedPath === modulePath;

if (isCliEntrypoint) {
  const cliOptions = parseCliArgs(process.argv.slice(2));
  prepareCaptureScenario(cliOptions)
    .then((result) => {
      console.log(
        `[EduGrade Flow] Escenario local de captura preparado en: ${result.databasePath}`,
      );
      console.log(
        `[EduGrade Flow] Ventana Preparatoria (${result.preparatoriaWindow.id}): ACTIVA (${result.preparatoriaWindow.opensAt} -> ${result.preparatoriaWindow.closesAt}).`,
      );
      if (result.secundariaWindowUpdated) {
        console.log(
          `[EduGrade Flow] Ventana Secundaria (${result.secundariaWindowUpdated.id}): ${result.secundariaWindowUpdated.status.toUpperCase()} (${result.secundariaWindowUpdated.opensAt} -> ${result.secundariaWindowUpdated.closesAt}).`,
        );
      }
      if (result.configuredDemoTeacherEmail) {
        console.log(
          `[EduGrade Flow] Cuenta docente ficticia habilitada para prueba local: ${result.configuredDemoTeacherEmail}`,
        );
      }
    })
    .catch((error: unknown) => {
      const safeMessage =
        error instanceof Error ? error.message : "Error desconocido";
      console.error(
        `[EduGrade Flow] No se pudo preparar el escenario de captura: ${safeMessage}`,
      );
      process.exitCode = 1;
    });
}
