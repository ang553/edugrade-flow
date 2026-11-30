"use server";

import { APIError } from "@better-auth/core/error";
import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { users } from "@/db";
import { getExistingRuntimeAuth } from "@/lib/auth";

export type LoginActionState = {
  error?: string;
  email?: string;
};

export async function loginAction(
  _prevState: LoginActionState | undefined,
  formData: FormData,
): Promise<LoginActionState> {
  const rawEmail = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!rawEmail || !password) {
    return {
      error: "Ingrese su correo electrónico y contraseña institucional.",
      email: rawEmail,
    };
  }

  const runtime = getExistingRuntimeAuth();
  if (!runtime) {
    return {
      error:
        "La base de datos local aún no está inicializada. Ejecute npm run db:init y npm run auth:init-admin.",
      email: rawEmail,
    };
  }

  await runtime.ensureReady();

  let signedInUserId: string | null = null;

  try {
    const response = await runtime.auth.api.signInEmail({
      body: {
        email: rawEmail,
        password,
      },
      headers: await headers(),
    });
    signedInUserId = response?.user?.id ?? null;
  } catch (error) {
    if (error instanceof APIError) {
      const code = String(
        (error.body as { code?: string } | undefined)?.code ?? "",
      );
      if (
        code === "ACCOUNT_DISABLED" ||
        code === "BANNED_USER" ||
        error.status === "FORBIDDEN" ||
        error.statusCode === 403
      ) {
        return {
          error:
            "Su cuenta se encuentra desactivada. Solicite apoyo en Secretaría Académica.",
          email: rawEmail,
        };
      }
    }

    return {
      error: "Credenciales inválidas. Verifique su correo y contraseña.",
      email: rawEmail,
    };
  }

  if (!signedInUserId) {
    return {
      error: "No fue posible iniciar sesión. Verifique sus credenciales.",
      email: rawEmail,
    };
  }

  const userRow = await runtime.connection.db.query.users.findFirst({
    where: eq(users.id, signedInUserId),
  });

  if (!userRow || !userRow.isActive || userRow.banned) {
    return {
      error:
        "Su cuenta se encuentra desactivada. Solicite apoyo en Secretaría Académica.",
      email: rawEmail,
    };
  }

  if (userRow.role === "admin") {
    redirect("/admin");
  }

  redirect("/maestro");
}

export async function logoutAction(): Promise<void> {
  const runtime = getExistingRuntimeAuth();
  if (runtime) {
    try {
      await runtime.ensureReady();
      await runtime.auth.api.signOut({
        headers: await headers(),
      });
    } catch {
      // Limpieza defensiva de cookies locales si la sesión ya había sido revocada
    }
  }

  const cookieStore = await cookies();
  cookieStore.delete("better-auth.session_token");
  cookieStore.delete("__Secure-better-auth.session_token");

  redirect("/login");
}
