import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_SQLITE_FILE_PATH } from "./client";
import { initializeDatabase } from "./migrate";
import { seedDatabase, type SeedSummary } from "./seed";

export type InitializeLocalDatabaseOptions = {
  filePath?: string;
  migrationsFolder?: string;
};

export type InitializeLocalDatabaseResult = {
  databasePath: string;
  seedSummary: SeedSummary;
};

/**
 * Inicializa explícitamente una base SQLite local aplicando migraciones y seed ficticio idempotente.
 * Prohibido invocar esta función desde el renderizado de páginas o componentes.
 */
export async function initializeLocalDatabase(
  options?: InitializeLocalDatabaseOptions,
): Promise<InitializeLocalDatabaseResult> {
  const targetPath =
    options?.filePath ??
    process.env.EDUGRADE_DB_PATH ??
    DEFAULT_SQLITE_FILE_PATH;

  const conn = await initializeDatabase({
    filePath: targetPath,
    migrationsFolder: options?.migrationsFolder,
  });

  try {
    const seedSummary = await seedDatabase(conn.db);
    return {
      databasePath: conn.filePath ?? path.resolve(targetPath),
      seedSummary,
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
  initializeLocalDatabase()
    .then((result) => {
      console.log(
        `[EduGrade Flow] Base SQLite inicializada en: ${result.databasePath}`,
      );
      console.log(
        `[EduGrade Flow] Catálogo semilla verificado: ${result.seedSummary.officialGroups} grupos, ${result.seedSummary.students} alumnos, ${result.seedSummary.teachers} docentes, ${result.seedSummary.teacherAssignments} asignaciones y ${result.seedSummary.gradeEntries} calificaciones.`,
      );
    })
    .catch((error: unknown) => {
      console.error(
        "[EduGrade Flow] Error al inicializar la base SQLite local:",
        error,
      );
      process.exitCode = 1;
    });
}
