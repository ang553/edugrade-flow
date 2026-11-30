import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import {
  createDatabaseConnection,
  type CreateDatabaseConnectionOptions,
  type DatabaseConnection,
} from "./client";

export const DEFAULT_MIGRATIONS_FOLDER = path.resolve(
  process.cwd(),
  "drizzle",
);

export async function runMigrations(
  connection: Pick<DatabaseConnection, "db" | "enableForeignKeys">,
  migrationsFolder: string = DEFAULT_MIGRATIONS_FOLDER,
): Promise<void> {
  await connection.enableForeignKeys();
  await migrate(connection.db, { migrationsFolder });
  await connection.enableForeignKeys();
}

export async function initializeDatabase(
  options?: CreateDatabaseConnectionOptions & { migrationsFolder?: string },
): Promise<DatabaseConnection> {
  const connection = createDatabaseConnection(options);
  await runMigrations(connection, options?.migrationsFolder);
  return connection;
}
