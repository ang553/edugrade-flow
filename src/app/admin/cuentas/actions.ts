"use server";

import { revalidatePath } from "next/cache";
import {
  AccountServiceError,
  createTeacherAccount,
  getExistingRuntimeAuth,
  requireAdmin,
  resetTeacherPassword,
  setTeacherAccountActiveStatus,
} from "@/lib/auth";

export type AccountManagementActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
};

export async function createTeacherAccountAction(
  _prevState: AccountManagementActionState | undefined,
  formData: FormData,
): Promise<AccountManagementActionState> {
  const session = await requireAdmin();
  const runtime = getExistingRuntimeAuth();

  if (!runtime) {
    return {
      ok: false,
      error: "La base de datos local no está inicializada.",
    };
  }

  const fullName = String(formData.get("fullName") ?? "");
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  try {
    await runtime.ensureReady();
    const created = await createTeacherAccount(
      runtime.connection.db,
      session.user.id,
      {
        fullName,
        email,
        password,
      },
    );

    revalidatePath("/admin/cuentas");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Cuenta docente creada para ${created.fullName} (${created.email}).`,
    };
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return { ok: false, error: error.message };
    }
    return {
      ok: false,
      error: "No fue posible registrar la cuenta docente.",
    };
  }
}

export async function toggleTeacherAccountStatusAction(
  _prevState: AccountManagementActionState | undefined,
  formData: FormData,
): Promise<AccountManagementActionState> {
  const session = await requireAdmin();
  const runtime = getExistingRuntimeAuth();

  if (!runtime) {
    return {
      ok: false,
      error: "La base de datos local no está inicializada.",
    };
  }

  const userId = String(formData.get("userId") ?? "");
  const nextActive = String(formData.get("nextActive") ?? "") === "true";

  try {
    await runtime.ensureReady();
    const updated = await setTeacherAccountActiveStatus(
      runtime.connection.db,
      session.user.id,
      {
        userId,
        isActive: nextActive,
        reason: nextActive
          ? undefined
          : "Desactivación administrativa desde panel de Secretaría",
      },
    );

    revalidatePath("/admin/cuentas");
    revalidatePath("/admin");

    return {
      ok: true,
      message: nextActive
        ? `Cuenta de ${updated.fullName} reactivada correctamente.`
        : `Cuenta de ${updated.fullName} desactivada y sesiones activas revocadas. El historial académico permanece intacto.`,
    };
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return { ok: false, error: error.message };
    }
    return {
      ok: false,
      error: "No fue posible actualizar el estado de la cuenta docente.",
    };
  }
}

export async function resetTeacherPasswordAction(
  _prevState: AccountManagementActionState | undefined,
  formData: FormData,
): Promise<AccountManagementActionState> {
  const session = await requireAdmin();
  const runtime = getExistingRuntimeAuth();

  if (!runtime) {
    return {
      ok: false,
      error: "La base de datos local no está inicializada.",
    };
  }

  const userId = String(formData.get("userId") ?? "");
  const teacherLabel = String(formData.get("teacherLabel") ?? "el docente");
  const newPassword = String(formData.get("newPassword") ?? "");

  try {
    await runtime.ensureReady();
    await resetTeacherPassword(runtime.connection.db, session.user.id, {
      userId,
      newPassword,
    });

    revalidatePath("/admin/cuentas");

    return {
      ok: true,
      message: `Contraseña restablecida para ${teacherLabel} y sesiones previas cerradas.`,
    };
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return { ok: false, error: error.message };
    }
    return {
      ok: false,
      error: "No fue posible restablecer la contraseña docente.",
    };
  }
}
