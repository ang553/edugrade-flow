import crypto from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import {
  accounts,
  sessions,
  teachers,
  users,
  type AppDatabase,
} from "@/db";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AccountErrorCode =
  | "UNAUTHORIZED_ACTOR"
  | "ACCOUNT_DISABLED"
  | "FORBIDDEN_ADMIN_ONLY"
  | "FORBIDDEN_OPERATION"
  | "VALIDATION_ERROR"
  | "EMAIL_ALREADY_EXISTS"
  | "USER_NOT_FOUND";

export class AccountServiceError extends Error {
  public readonly code: AccountErrorCode;
  public readonly statusCode: 400 | 401 | 403 | 404 | 409;

  constructor(
    code: AccountErrorCode,
    statusCode: 400 | 401 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
    this.name = "AccountServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export type TeacherAccountSummary = {
  userId: string;
  teacherId: string;
  fullName: string;
  email: string;
  isActive: boolean;
  accessStatusLabel: "Activa" | "Desactivada";
  hasCredential: boolean;
  credentialStatusLabel: "Configurada" | "Requiere restablecer contraseña";
  activeAssignmentsCount: number;
  historicalSubmissionsCount: number;
  historicalGradesCount: number;
  createdAt: string;
};

export type CreateTeacherAccountInput = {
  fullName: string;
  email: string;
  password: string;
  role?: string;
  nowIso?: string;
};

export type SetTeacherAccountActiveStatusInput = {
  userId: string;
  isActive: boolean;
  reason?: string;
  nowIso?: string;
};

export type ResetTeacherPasswordInput = {
  userId: string;
  newPassword: string;
  nowIso?: string;
};

export type InitializeAdminAccountInput = {
  email: string;
  password: string;
  name: string;
  nowIso?: string;
};

export type InitializedAdminAccountResult = {
  userId: string;
  email: string;
  name: string;
  created: boolean;
};

function generatePrefixedId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

function normalizeEmail(rawEmail: string): string {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized || !EMAIL_PATTERN.test(normalized) || normalized.length > 160) {
    throw new AccountServiceError(
      "VALIDATION_ERROR",
      400,
      "Ingrese un correo electrónico válido.",
    );
  }
  return normalized;
}

function validatePersonName(rawName: string, label: string): string {
  const trimmed = rawName.trim().replace(/\s+/g, " ");
  if (trimmed.length < 3 || trimmed.length > 120) {
    throw new AccountServiceError(
      "VALIDATION_ERROR",
      400,
      `El campo ${label} debe tener entre 3 y 120 caracteres.`,
    );
  }
  return trimmed;
}

function validatePassword(rawPassword: string): string {
  if (typeof rawPassword !== "string" || rawPassword.length < 8) {
    throw new AccountServiceError(
      "VALIDATION_ERROR",
      400,
      "La contraseña debe contener al menos 8 caracteres.",
    );
  }
  if (rawPassword.length > 128) {
    throw new AccountServiceError(
      "VALIDATION_ERROR",
      400,
      "La contraseña no puede exceder 128 caracteres.",
    );
  }
  return rawPassword;
}

async function assertActiveAdminActor(
  db: AppDatabase,
  actorUserId: string,
): Promise<typeof users.$inferSelect> {
  if (!actorUserId || typeof actorUserId !== "string") {
    throw new AccountServiceError(
      "UNAUTHORIZED_ACTOR",
      401,
      "Debe iniciar sesión para ejecutar esta operación.",
    );
  }

  const actor = await db.query.users.findFirst({
    where: eq(users.id, actorUserId),
  });

  if (!actor) {
    throw new AccountServiceError(
      "UNAUTHORIZED_ACTOR",
      401,
      "La sesión no corresponde a una cuenta válida.",
    );
  }

  if (!actor.isActive || actor.banned) {
    throw new AccountServiceError(
      "ACCOUNT_DISABLED",
      401,
      "La cuenta administrativa no se encuentra activa.",
    );
  }

  if (actor.role !== "admin") {
    throw new AccountServiceError(
      "FORBIDDEN_ADMIN_ONLY",
      403,
      "Operación reservada exclusivamente para Secretaría Académica.",
    );
  }

  return actor;
}

async function buildTeacherAccountSummaries(
  db: AppDatabase,
  onlyUserId?: string,
): Promise<TeacherAccountSummary[]> {
  const [
    allUsers,
    allTeachers,
    allAccounts,
    allAssignments,
    allSubmissions,
    allGrades,
  ] = await Promise.all([
    onlyUserId
      ? db.query.users.findMany({ where: eq(users.id, onlyUserId) })
      : db.query.users.findMany(),
    db.query.teachers.findMany(),
    db.query.accounts.findMany(),
    db.query.teacherAssignments.findMany(),
    db.query.captureSubmissions.findMany(),
    db.query.gradeEntries.findMany(),
  ]);

  const teacherByUserId = new Map(allTeachers.map((t) => [t.userId, t]));
  const credentialUserIds = new Set(
    allAccounts
      .filter(
        (acc) =>
          acc.providerId === "credential" &&
          typeof acc.password === "string" &&
          acc.password.length > 0,
      )
      .map((acc) => acc.userId),
  );

  const activeAssignmentsByTeacherId = new Map<string, number>();
  const assignmentToTeacherId = new Map<string, string>();
  for (const asg of allAssignments) {
    assignmentToTeacherId.set(asg.id, asg.teacherId);
    if (asg.isActive) {
      activeAssignmentsByTeacherId.set(
        asg.teacherId,
        (activeAssignmentsByTeacherId.get(asg.teacherId) ?? 0) + 1,
      );
    }
  }

  const submissionsByTeacherId = new Map<string, number>();
  for (const subm of allSubmissions) {
    const teacherId = assignmentToTeacherId.get(subm.assignmentId);
    if (teacherId) {
      submissionsByTeacherId.set(
        teacherId,
        (submissionsByTeacherId.get(teacherId) ?? 0) + 1,
      );
    }
  }

  const gradesByTeacherId = new Map<string, number>();
  for (const entry of allGrades) {
    gradesByTeacherId.set(
      entry.teacherId,
      (gradesByTeacherId.get(entry.teacherId) ?? 0) + 1,
    );
  }

  return allUsers
    .filter((u) => u.role === "teacher")
    .map((u) => {
      const teacher = teacherByUserId.get(u.id);
      const isEffectivelyActive = Boolean(
        u.isActive && !u.banned && (teacher ? teacher.isActive : false),
      );
      const hasCredential = credentialUserIds.has(u.id);
      const teacherId = teacher?.id ?? "";

      return {
        userId: u.id,
        teacherId,
        fullName: teacher?.fullName ?? u.name,
        email: u.email,
        isActive: isEffectivelyActive,
        accessStatusLabel: isEffectivelyActive
          ? ("Activa" as const)
          : ("Desactivada" as const),
        hasCredential,
        credentialStatusLabel: hasCredential
          ? ("Configurada" as const)
          : ("Requiere restablecer contraseña" as const),
        activeAssignmentsCount: teacherId
          ? (activeAssignmentsByTeacherId.get(teacherId) ?? 0)
          : 0,
        historicalSubmissionsCount: teacherId
          ? (submissionsByTeacherId.get(teacherId) ?? 0)
          : 0,
        historicalGradesCount: teacherId
          ? (gradesByTeacherId.get(teacherId) ?? 0)
          : 0,
        createdAt: u.createdAt,
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "es"));
}

export async function listTeacherAccounts(
  db: AppDatabase,
  actorAdminUserId: string,
): Promise<TeacherAccountSummary[]> {
  await assertActiveAdminActor(db, actorAdminUserId);
  return buildTeacherAccountSummaries(db);
}

export async function createTeacherAccount(
  db: AppDatabase,
  actorAdminUserId: string,
  input: CreateTeacherAccountInput,
): Promise<TeacherAccountSummary> {
  await assertActiveAdminActor(db, actorAdminUserId);

  if (input.role !== undefined && input.role !== "teacher") {
    throw new AccountServiceError(
      "FORBIDDEN_OPERATION",
      403,
      "Desde la gestión de cuentas docentes únicamente se pueden crear usuarios con rol teacher.",
    );
  }

  const fullName = validatePersonName(input.fullName ?? "", "nombre completo");
  const email = normalizeEmail(input.email ?? "");
  const password = validatePassword(input.password ?? "");
  const nowIso = input.nowIso ?? new Date().toISOString();

  const hashedPassword = await hashPassword(password);

  const createdUserId = await db.transaction(async (tx) => {
    const existingUser = await tx.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (existingUser) {
      throw new AccountServiceError(
        "EMAIL_ALREADY_EXISTS",
        409,
        "Ya existe una cuenta registrada con ese correo electrónico.",
      );
    }

    const userId = generatePrefixedId("user_teacher");
    const teacherId = generatePrefixedId("teacher");
    const accountRowId = generatePrefixedId("acc");

    await tx.insert(users).values({
      id: userId,
      name: fullName,
      email,
      emailVerified: true,
      image: null,
      passwordHash: null,
      role: "teacher",
      isActive: true,
      banned: false,
      banReason: null,
      banExpires: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    await tx.insert(accounts).values({
      id: accountRowId,
      accountId: userId,
      providerId: "credential",
      userId,
      password: hashedPassword,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    await tx.insert(teachers).values({
      id: teacherId,
      userId,
      fullName,
      isActive: true,
    });

    return userId;
  });

  const summaries = await buildTeacherAccountSummaries(db, createdUserId);
  const summary = summaries[0];
  if (!summary) {
    throw new Error("No fue posible recuperar la cuenta docente recién creada.");
  }
  return summary;
}

export async function setTeacherAccountActiveStatus(
  db: AppDatabase,
  actorAdminUserId: string,
  input: SetTeacherAccountActiveStatusInput,
): Promise<TeacherAccountSummary> {
  await assertActiveAdminActor(db, actorAdminUserId);

  const targetUserId = (input.userId ?? "").trim();
  if (!targetUserId) {
    throw new AccountServiceError(
      "VALIDATION_ERROR",
      400,
      "Debe indicar el identificador de la cuenta docente.",
    );
  }

  if (typeof input.isActive !== "boolean") {
    throw new AccountServiceError(
      "VALIDATION_ERROR",
      400,
      "Debe especificar un estado booleano válido (activar o desactivar).",
    );
  }

  const nowIso = input.nowIso ?? new Date().toISOString();

  await db.transaction(async (tx) => {
    const targetUser = await tx.query.users.findFirst({
      where: eq(users.id, targetUserId),
    });

    if (!targetUser) {
      throw new AccountServiceError(
        "USER_NOT_FOUND",
        404,
        "No se encontró la cuenta solicitada.",
      );
    }

    if (targetUser.role !== "teacher") {
      throw new AccountServiceError(
        "FORBIDDEN_OPERATION",
        403,
        "Solo se permite activar o desactivar cuentas docentes desde este módulo.",
      );
    }

    const targetTeacher = await tx.query.teachers.findFirst({
      where: eq(teachers.userId, targetUser.id),
    });

    if (!input.isActive) {
      await tx
        .update(users)
        .set({
          isActive: false,
          banned: true,
          banReason:
            input.reason?.trim() ||
            "Cuenta desactivada por Secretaría Académica",
          banExpires: null,
          updatedAt: nowIso,
        })
        .where(eq(users.id, targetUser.id));

      if (targetTeacher) {
        await tx
          .update(teachers)
          .set({ isActive: false })
          .where(eq(teachers.id, targetTeacher.id));
      } else {
        await tx.insert(teachers).values({
          id: generatePrefixedId("teacher"),
          userId: targetUser.id,
          fullName: targetUser.name,
          isActive: false,
        });
      }

      // Revocación inmediata de todas las sesiones activas en SQLite
      await tx.delete(sessions).where(eq(sessions.userId, targetUser.id));
    } else {
      await tx
        .update(users)
        .set({
          isActive: true,
          banned: false,
          banReason: null,
          banExpires: null,
          updatedAt: nowIso,
        })
        .where(eq(users.id, targetUser.id));

      if (targetTeacher) {
        await tx
          .update(teachers)
          .set({ isActive: true })
          .where(eq(teachers.id, targetTeacher.id));
      } else {
        await tx.insert(teachers).values({
          id: generatePrefixedId("teacher"),
          userId: targetUser.id,
          fullName: targetUser.name,
          isActive: true,
        });
      }
    }
  });

  const summaries = await buildTeacherAccountSummaries(db, targetUserId);
  const summary = summaries[0];
  if (!summary) {
    throw new Error("No fue posible recuperar el estado actualizado de la cuenta.");
  }
  return summary;
}

export async function resetTeacherPassword(
  db: AppDatabase,
  actorAdminUserId: string,
  input: ResetTeacherPasswordInput,
): Promise<{ userId: string; revokedSessions: boolean }> {
  await assertActiveAdminActor(db, actorAdminUserId);

  const targetUserId = (input.userId ?? "").trim();
  if (!targetUserId) {
    throw new AccountServiceError(
      "VALIDATION_ERROR",
      400,
      "Debe indicar el identificador de la cuenta docente.",
    );
  }

  const newPassword = validatePassword(input.newPassword ?? "");
  const hashedPassword = await hashPassword(newPassword);
  const nowIso = input.nowIso ?? new Date().toISOString();

  await db.transaction(async (tx) => {
    const targetUser = await tx.query.users.findFirst({
      where: eq(users.id, targetUserId),
    });

    if (!targetUser) {
      throw new AccountServiceError(
        "USER_NOT_FOUND",
        404,
        "No se encontró la cuenta docente solicitada.",
      );
    }

    if (targetUser.role !== "teacher") {
      throw new AccountServiceError(
        "FORBIDDEN_OPERATION",
        403,
        "Solo se puede restablecer la contraseña de cuentas docentes en este módulo.",
      );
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
        id: generatePrefixedId("acc"),
        accountId: targetUser.id,
        providerId: "credential",
        userId: targetUser.id,
        password: hashedPassword,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    await tx
      .update(users)
      .set({
        emailVerified: true,
        passwordHash: null,
        updatedAt: nowIso,
      })
      .where(eq(users.id, targetUser.id));

    await tx.delete(sessions).where(eq(sessions.userId, targetUser.id));
  });

  return { userId: targetUserId, revokedSessions: true };
}

/**
 * Inicialización controlada e idempotente de la cuenta inicial de Secretaría (admin).
 * Exclusiva para el procedimiento administrativo de arranque (src/db/init-admin.ts y pruebas aisladas).
 */
export async function initializeOrUpdateAdminAccount(
  db: AppDatabase,
  input: InitializeAdminAccountInput,
): Promise<InitializedAdminAccountResult> {
  const email = normalizeEmail(input.email ?? "");
  const name = validatePersonName(input.name ?? "", "nombre administrativo");
  const password = validatePassword(input.password ?? "");
  const hashedPassword = await hashPassword(password);
  const nowIso = input.nowIso ?? new Date().toISOString();

  return db.transaction(async (tx) => {
    const existingUser = await tx.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (existingUser && existingUser.role !== "admin") {
      throw new AccountServiceError(
        "FORBIDDEN_OPERATION",
        409,
        "El correo indicado pertenece a una cuenta docente y no puede convertirse en cuenta administrativa.",
      );
    }

    let userId: string;
    let created = false;

    if (existingUser) {
      userId = existingUser.id;
      await tx
        .update(users)
        .set({
          name,
          emailVerified: true,
          passwordHash: null,
          role: "admin",
          isActive: true,
          banned: false,
          banReason: null,
          banExpires: null,
          updatedAt: nowIso,
        })
        .where(eq(users.id, userId));
    } else {
      userId = generatePrefixedId("user_admin");
      created = true;
      await tx.insert(users).values({
        id: userId,
        name,
        email,
        emailVerified: true,
        image: null,
        passwordHash: null,
        role: "admin",
        isActive: true,
        banned: false,
        banReason: null,
        banExpires: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    const existingCredential = await tx.query.accounts.findFirst({
      where: and(
        eq(accounts.userId, userId),
        eq(accounts.providerId, "credential"),
      ),
    });

    if (existingCredential) {
      await tx
        .update(accounts)
        .set({
          accountId: userId,
          password: hashedPassword,
          updatedAt: nowIso,
        })
        .where(eq(accounts.id, existingCredential.id));
    } else {
      await tx.insert(accounts).values({
        id: generatePrefixedId("acc"),
        accountId: userId,
        providerId: "credential",
        userId,
        password: hashedPassword,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    await tx.delete(sessions).where(eq(sessions.userId, userId));

    return {
      userId,
      email,
      name,
      created,
    };
  });
}
