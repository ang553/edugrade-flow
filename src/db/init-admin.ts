import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { Writable } from "node:stream";
import { initializeOrUpdateAdminAccount } from "../lib/auth/account-service";
import { DEFAULT_SQLITE_FILE_PATH } from "./client";
import { initializeDatabase } from "./migrate";

export type InitLocalAdminOptions = {
  filePath?: string;
  migrationsFolder?: string;
  email?: string;
  password?: string;
  name?: string;
};

export type InitLocalAdminResult = {
  databasePath: string;
  userId: string;
  email: string;
  name: string;
  created: boolean;
};

function promptLine(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptHiddenPassword(question: string): Promise<string> {
  let muted = false;
  const mutableStdout = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) {
        process.stdout.write(chunk, encoding);
      }
      callback();
    },
  });

  const rl = readline.createInterface({
    input: process.stdin,
    output: mutableStdout,
    terminal: true,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      muted = false;
      process.stdout.write("\n");
      rl.close();
      resolve(answer);
    });
    muted = true;
  });
}

export async function initializeLocalAdmin(
  options?: InitLocalAdminOptions,
): Promise<InitLocalAdminResult> {
  const targetPath =
    options?.filePath ??
    process.env.EDUGRADE_DB_PATH ??
    DEFAULT_SQLITE_FILE_PATH;

  let email = (options?.email ?? process.env.EDUGRADE_ADMIN_EMAIL ?? "").trim();
  let name = (options?.name ?? process.env.EDUGRADE_ADMIN_NAME ?? "").trim();
  let password = options?.password ?? process.env.EDUGRADE_ADMIN_PASSWORD ?? "";

  if (!email && process.stdin.isTTY) {
    const enteredEmail = await promptLine(
      "Correo de Secretaría (Enter para admin@demo.edugrade.local): ",
    );
    email = enteredEmail || "admin@demo.edugrade.local";
  } else if (!email) {
    email = "admin@demo.edugrade.local";
  }

  if (!name && process.stdin.isTTY) {
    const enteredName = await promptLine(
      "Nombre visible de Secretaría (Enter para Secretaría Académica Ficticia): ",
    );
    name = enteredName || "Secretaría Académica Ficticia";
  } else if (!name) {
    name = "Secretaría Académica Ficticia";
  }

  if (!password && process.stdin.isTTY) {
    password = await promptHiddenPassword(
      "Contraseña inicial de Secretaría (mínimo 8 caracteres, no se muestra en pantalla): ",
    );
  }

  if (!password) {
    throw new Error(
      "Debe proporcionar EDUGRADE_ADMIN_PASSWORD en el entorno o ejecutar el comando en una terminal interactiva.",
    );
  }

  const conn = await initializeDatabase({
    filePath: targetPath,
    migrationsFolder: options?.migrationsFolder,
  });

  try {
    const adminResult = await initializeOrUpdateAdminAccount(conn.db, {
      email,
      name,
      password,
    });

    return {
      databasePath: conn.filePath ?? path.resolve(targetPath),
      ...adminResult,
    };
  } finally {
    await conn.close();
  }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
const modulePath = path.resolve(fileURLToPath(import.meta.url));
const isCliEntrypoint =
  process.platform === "win32"
    ? invokedPath.toLowerCase() === modulePath.toLowerCase()
    : invokedPath === modulePath;

if (isCliEntrypoint) {
  initializeLocalAdmin()
    .then((result) => {
      const actionLabel = result.created ? "creada" : "actualizada";
      console.log(
        `[EduGrade Flow] Cuenta administrativa ${actionLabel} correctamente: ${result.email} (${result.name}) en ${result.databasePath}`,
      );
    })
    .catch((error: unknown) => {
      const safeMessage =
        error instanceof Error ? error.message : "Error desconocido";
      console.error(
        `[EduGrade Flow] No se pudo inicializar la cuenta administrativa: ${safeMessage}`,
      );
      process.exitCode = 1;
    });
}
