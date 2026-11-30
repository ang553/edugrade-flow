import fs from "node:fs";
import path from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as relations from "./relations";
import * as schema from "./schema";

export const fullSchema = {
  ...schema,
  ...relations,
};

export type AppDatabase = LibSQLDatabase<typeof fullSchema>;

export const DEFAULT_SQLITE_FILE_PATH = "data/local/edugrade.db";

export type CreateDatabaseConnectionOptions = {
  filePath?: string;
  url?: string;
};

export type DatabaseConnection = {
  client: Client;
  db: AppDatabase;
  url: string;
  filePath: string | null;
  enableForeignKeys: () => Promise<void>;
  close: () => Promise<void>;
};

export function toLibsqlFileUrl(filePath: string): {
  resolvedPath: string;
  url: string;
} {
  const resolvedPath = path.resolve(filePath);
  const normalizedSlashes = resolvedPath.replace(/\\/g, "/");
  return {
    resolvedPath,
    url: `file:${normalizedSlashes}`,
  };
}

export function extractDatabaseErrorMessage(error: unknown): string {
  const messages: string[] = [];
  let current: unknown = error;
  let depth = 0;

  while (current instanceof Error && depth < 6) {
    messages.push(current.message);
    current = current.cause;
    depth += 1;
  }

  if (messages.length === 0) {
    return String(error);
  }

  return messages.join(" | ");
}

export function createDatabaseConnection(
  options?: CreateDatabaseConnectionOptions,
): DatabaseConnection {
  let targetUrl: string;
  let resolvedFilePath: string | null = null;

  if (options?.url) {
    targetUrl = options.url;
  } else {
    const rawFilePath =
      options?.filePath ??
      process.env.EDUGRADE_DB_PATH ??
      DEFAULT_SQLITE_FILE_PATH;
    const converted = toLibsqlFileUrl(rawFilePath);
    resolvedFilePath = converted.resolvedPath;
    fs.mkdirSync(path.dirname(resolvedFilePath), { recursive: true });
    targetUrl = converted.url;
  }

  // concurrency: 1 garantiza que PRAGMA foreign_keys = ON permanezca activo en todas las operaciones de esta conexión SQLite
  const client = createClient({
    url: targetUrl,
    concurrency: 1,
  });

  const db = drizzle(client, { schema: fullSchema });

  return {
    client,
    db,
    url: targetUrl,
    filePath: resolvedFilePath,
    async enableForeignKeys() {
      await client.execute("PRAGMA foreign_keys = ON;");
    },
    async close() {
      client.close();
    },
  };
}
