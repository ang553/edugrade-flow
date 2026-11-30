import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import {
  captureWindows,
  createDatabaseConnection,
  getAdminDashboardData,
  initializeDatabase,
  seedDatabase,
  students,
  teachers,
  users,
  type DatabaseConnection,
} from "../index";
import { initializeLocalDatabase } from "../init-local";

describe("CFG-01 — Consultas de solo lectura para /demo/admin sobre SQLite real", () => {
  const tempDirs: string[] = [];
  const openConnections: DatabaseConnection[] = [];

  function createTempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edugrade-cfg01-"));
    tempDirs.push(dir);
    return dir;
  }

  function trackConnection(conn: DatabaseConnection): DatabaseConnection {
    openConnections.push(conn);
    return conn;
  }

  afterEach(async () => {
    while (openConnections.length > 0) {
      const conn = openConnections.pop();
      if (conn) {
        await conn.close();
      }
    }

    const maybeGc = (globalThis as { gc?: () => void }).gc;
    if (typeof maybeGc === "function") {
      maybeGc();
      await new Promise<void>((resolve) => setImmediate(resolve));
    }

    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && fs.existsSync(dir)) {
        fs.rmSync(dir, {
          recursive: true,
          force: true,
          maxRetries: 5,
          retryDelay: 50,
        });
      }
    }
  });

  it("1. detecta BD no inicializada (missing_file, missing_migrations, empty_catalog) sin auto-insertar ni crear archivos .db", async () => {
    const baseDir = createTempDir();
    const missingNestedDbPath = path.join(
      baseDir,
      "nonexistent-subfolder",
      "missing.db",
    );

    // 1a. Archivo inexistente: no debe crear carpetas ni archivo .db
    const missingResult = await getAdminDashboardData({
      filePath: missingNestedDbPath,
    });
    expect(missingResult).toEqual({
      status: "uninitialized",
      reason: "missing_file",
      expectedPath: missingNestedDbPath,
    });
    expect(fs.existsSync(missingNestedDbPath)).toBe(false);
    expect(fs.existsSync(path.dirname(missingNestedDbPath))).toBe(false);

    // 1b. Archivo vacío (0 bytes) o SQLite sin migraciones -> missing_migrations
    const zeroByteDbPath = path.join(baseDir, "empty-zero.db");
    fs.writeFileSync(zeroByteDbPath, "");

    const zeroByteResult = await getAdminDashboardData({
      filePath: zeroByteDbPath,
    });
    expect(zeroByteResult.status).toBe("uninitialized");
    if (zeroByteResult.status === "uninitialized") {
      expect(zeroByteResult.reason).toBe("missing_migrations");
    }
    expect(fs.statSync(zeroByteDbPath).size).toBe(0);

    const unmigratedDbPath = path.join(baseDir, "unmigrated.db");
    {
      const rawConn = createDatabaseConnection({ filePath: unmigratedDbPath });
      await rawConn.client.execute("CREATE TABLE dummy_only (id TEXT PRIMARY KEY);");
      await rawConn.close();
    }

    const unmigratedResult = await getAdminDashboardData({
      filePath: unmigratedDbPath,
    });
    expect(unmigratedResult.status).toBe("uninitialized");
    if (unmigratedResult.status === "uninitialized") {
      expect(unmigratedResult.reason).toBe("missing_migrations");
    }

    // 1c. Base migrada pero sin datos (0 ciclos) -> empty_catalog y sigue con 0 filas
    const emptyCatalogDbPath = path.join(baseDir, "empty-catalog.db");
    {
      const migratedConn = await initializeDatabase({
        filePath: emptyCatalogDbPath,
      });
      await migratedConn.close();
    }

    const emptyCatalogResult = await getAdminDashboardData({
      filePath: emptyCatalogDbPath,
    });
    expect(emptyCatalogResult.status).toBe("uninitialized");
    if (emptyCatalogResult.status === "uninitialized") {
      expect(emptyCatalogResult.reason).toBe("empty_catalog");
    }

    const verifyConn = trackConnection(
      createDatabaseConnection({ filePath: emptyCatalogDbPath }),
    );
    const cyclesAfterRead = await verifyConn.db.query.schoolCycles.findMany();
    expect(cyclesAfterRead).toHaveLength(0);
  });

  it("2. lee con exactitud el catálogo semilla, ventanas por nivel y avance de captura desde SQLite", async () => {
    const dbPath = path.join(createTempDir(), "seeded-admin.db");
    {
      const conn = await initializeDatabase({ filePath: dbPath });
      await seedDatabase(conn.db);
      await conn.close();
    }

    const dashboard = await getAdminDashboardData({ filePath: dbPath });
    expect(dashboard.status).toBe("ready");
    if (dashboard.status !== "ready") return;

    expect(dashboard.cycle.name).toBe("2025-2026");
    expect(dashboard.referenceTerm?.name).toBe("II Trimestre");
    expect(dashboard.referenceTerm?.status).toBe("active");

    expect(dashboard.catalogMetrics).toEqual({
      activeGroupsCount: 6,
      activeSecundariaGroupsCount: 3,
      activePreparatoriaGroupsCount: 3,
      activeStudentsCount: 18,
      activeTeachersCount: 4,
      activeSubjectsCount: 8,
      activeSecundariaSubjectsCount: 4,
      activePreparatoriaSubjectsCount: 4,
      activeAssignmentsCount: 22,
      activeOrdinaryAssignmentsCount: 18,
      activeEnglishAssignmentsCount: 4,
    });

    expect(dashboard.termMetrics).toEqual({
      pendingAssignmentsCount: 18,
      submittedSubmissionsCount: 2,
      validatedSubmissionsCount: 2,
      errorGradeEntriesCount: 0,
      duplicateGradeEntriesCount: 0,
    });

    const secWin = dashboard.captureWindows.find(
      (w) => w.academicLevel === "secundaria",
    );
    const prepWin = dashboard.captureWindows.find(
      (w) => w.academicLevel === "preparatoria",
    );
    expect(secWin?.status).toBe("locked");
    expect(secWin?.statusLabel).toBe("Bloqueada");
    expect(prepWin?.status).toBe("active");
    expect(prepWin?.statusLabel).toBe("Activa");

    expect(dashboard.hasActiveCaptureWindow).toBe(true);
    // Solo las 11 asignaciones de preparatoria (ventana activa): 9 ordinarias + 2 niveles de inglés
    expect(dashboard.captureRows).toHaveLength(11);
    expect(
      dashboard.captureRows.every((row) => row.academicLevel === "preparatoria"),
    ).toBe(true);

    const completedRows = dashboard.captureRows.filter(
      (row) => row.status === "Completo" && row.progress === 100,
    );
    const pendingRows = dashboard.captureRows.filter(
      (row) => row.status === "Pendiente" && row.progress === 0,
    );

    expect(completedRows).toHaveLength(2);
    expect(pendingRows).toHaveLength(9);

    expect(
      completedRows.map((r) => `${r.group} :: ${r.subject}`),
    ).toEqual([
      "1A Preparatoria :: Matemáticas",
      "Nivel Básico Preparatoria :: Inglés",
    ]);
  });

  it("3. mantiene estabilidad entre recargas y refleja de inmediato cambios controlados en SQLite", async () => {
    const dbPath = path.join(createTempDir(), "reload-stability.db");
    {
      const conn = await initializeDatabase({ filePath: dbPath });
      await seedDatabase(conn.db);
      await conn.close();
    }

    const firstRead = await getAdminDashboardData({ filePath: dbPath });
    const secondRead = await getAdminDashboardData({ filePath: dbPath });
    expect(secondRead).toEqual(firstRead);

    // Operación controlada en SQLite: abrir secundaria, cerrar preparatoria, añadir student_019 y teacher_05
    {
      const writer = createDatabaseConnection({ filePath: dbPath });
      await writer.enableForeignKeys();

      await writer.db
        .update(captureWindows)
        .set({ status: "active" })
        .where(eq(captureWindows.id, "win_t2_sec"));

      await writer.db
        .update(captureWindows)
        .set({ status: "closed" })
        .where(eq(captureWindows.id, "win_t2_prep"));

      await writer.db.insert(students).values({
        id: "student_019",
        cycleId: "cycle_2025_2026",
        officialGroupId: "group_1a_sec",
        listNumber: 4,
        fullName: "Alumno 19",
        curp: "CURP_FICT_019",
        isActive: true,
      });

      await writer.db.insert(users).values({
        id: "user_teacher_05",
        name: "Docente Ficticio 05",
        email: "docente05@demo.edugrade.local",
        passwordHash: "synthetic_placeholder_hash_teacher_05",
        role: "teacher",
        isActive: true,
        createdAt: "2026-01-20T10:00:00.000Z",
      });

      await writer.db.insert(teachers).values({
        id: "teacher_05",
        userId: "user_teacher_05",
        fullName: "Docente Ficticio 05",
        isActive: true,
      });

      await writer.close();
    }

    const afterMutation = await getAdminDashboardData({ filePath: dbPath });
    expect(afterMutation.status).toBe("ready");
    if (afterMutation.status !== "ready") return;

    expect(afterMutation.catalogMetrics.activeStudentsCount).toBe(19);
    expect(afterMutation.catalogMetrics.activeTeachersCount).toBe(5);

    const secWin = afterMutation.captureWindows.find(
      (w) => w.academicLevel === "secundaria",
    );
    const prepWin = afterMutation.captureWindows.find(
      (w) => w.academicLevel === "preparatoria",
    );
    expect(secWin?.statusLabel).toBe("Activa");
    expect(prepWin?.statusLabel).toBe("Cerrada");

    // Ahora captureRows refleja exclusivamente las 11 asignaciones de secundaria
    // y 1A Secundaria :: Matemáticas pasa a En progreso (3/4 = 75%) tras el alta de student_019
    expect(afterMutation.hasActiveCaptureWindow).toBe(true);
    expect(afterMutation.captureRows).toHaveLength(11);
    expect(
      afterMutation.captureRows.every(
        (row) => row.academicLevel === "secundaria",
      ),
    ).toBe(true);

    const math1aSec = afterMutation.captureRows.find(
      (row) => row.group === "1A Secundaria" && row.subject === "Matemáticas",
    );
    expect(math1aSec?.expectedStudentsCount).toBe(4);
    expect(math1aSec?.capturedStudentsCount).toBe(3);
    expect(math1aSec?.progress).toBe(75);
    expect(math1aSec?.status).toBe("En progreso");

    // Cerrar también secundaria -> hasActiveCaptureWindow = false y captureRows vacío
    {
      const writer2 = createDatabaseConnection({ filePath: dbPath });
      await writer2.enableForeignKeys();
      await writer2.db
        .update(captureWindows)
        .set({ status: "closed" })
        .where(eq(captureWindows.id, "win_t2_sec"));
      await writer2.close();
    }

    const allClosedRead = await getAdminDashboardData({ filePath: dbPath });
    expect(allClosedRead.status).toBe("ready");
    if (allClosedRead.status !== "ready") return;
    expect(allClosedRead.hasActiveCaptureWindow).toBe(false);
    expect(allClosedRead.captureRows).toEqual([]);
  });

  it("4. inicializa localmente SQLite mediante initializeLocalDatabase (init-local.ts) de forma idempotente", async () => {
    const dbPath = path.join(createTempDir(), "cli-init.db");

    const run1 = await initializeLocalDatabase({ filePath: dbPath });
    const run2 = await initializeLocalDatabase({ filePath: dbPath });

    expect(fs.existsSync(dbPath)).toBe(true);
    expect(run2.seedSummary).toEqual(run1.seedSummary);

    const dashboard = await getAdminDashboardData({ filePath: dbPath });
    expect(dashboard.status).toBe("ready");
    if (dashboard.status === "ready") {
      expect(dashboard.catalogMetrics.activeStudentsCount).toBe(18);
      expect(dashboard.catalogMetrics.activeAssignmentsCount).toBe(22);
    }
  });

  it("5. expone en allTermRows las 22 asignaciones del trimestre sin duplicados incluyendo las 9 pendientes de Secundaria bloqueada, conservando captureRows intacto", async () => {
    const dbPath = path.join(createTempDir(), "all-term-rows-seed.db");
    {
      const conn = await initializeDatabase({ filePath: dbPath });
      await seedDatabase(conn.db);
      await conn.close();
    }

    const dashboard = await getAdminDashboardData({ filePath: dbPath });
    expect(dashboard.status).toBe("ready");
    if (dashboard.status !== "ready") return;

    // 22 asignaciones únicas sin duplicados
    expect(dashboard.allTermRows).toHaveLength(22);
    expect(new Set(dashboard.allTermRows.map((r) => r.id)).size).toBe(22);

    // Orden prioritario: primero las 11 de ventana activa (Preparatoria), luego las 11 bloqueadas (Secundaria)
    const firstEleven = dashboard.allTermRows.slice(0, 11);
    const lastEleven = dashboard.allTermRows.slice(11);

    expect(
      firstEleven.every(
        (r) =>
          r.academicLevel === "preparatoria" &&
          r.windowStatus === "active" &&
          r.windowStatusLabel === "Activa",
      ),
    ).toBe(true);

    expect(
      lastEleven.every(
        (r) =>
          r.academicLevel === "secundaria" &&
          r.windowStatus === "locked" &&
          r.windowStatusLabel === "Bloqueada",
      ),
    ).toBe(true);

    // Las 9 pendientes de Secundaria sin envío + las 2 entregas registradas de Secundaria
    const secPendingUnsubmitted = lastEleven.filter(
      (r) =>
        r.progress === 0 &&
        r.status === "Pendiente" &&
        r.submissionStatus === "none",
    );
    const secSubmitted = lastEleven.filter(
      (r) => r.submissionStatus === "submitted",
    );
    const secValidated = lastEleven.filter(
      (r) => r.submissionStatus === "validated",
    );

    expect(secPendingUnsubmitted).toHaveLength(9);
    expect(secSubmitted).toHaveLength(1);
    expect(secValidated).toHaveLength(1);

    // captureRows permanece 100 % idéntico en contenido y claves (sin propiedades extra)
    expect(dashboard.captureRows).toHaveLength(11);
    for (const row of dashboard.captureRows) {
      expect("windowStatus" in row).toBe(false);
      expect("windowStatusLabel" in row).toBe(false);
    }

    const strippedActiveRows = firstEleven.map(
      ({
        windowStatus: _ws,
        windowStatusLabel: _wsl,
        ...captureShape
      }) => {
        void _ws;
        void _wsl;
        return captureShape;
      },
    );
    expect(strippedActiveRows).toEqual(dashboard.captureRows);
  });

  it("6. mantiene coherencia matemática exacta entre allTermRows, termMetrics y catalogMetrics", async () => {
    const dbPath = path.join(createTempDir(), "all-term-rows-coherence.db");
    {
      const conn = await initializeDatabase({ filePath: dbPath });
      await seedDatabase(conn.db);
      await conn.close();
    }

    const dashboard = await getAdminDashboardData({ filePath: dbPath });
    expect(dashboard.status).toBe("ready");
    if (dashboard.status !== "ready") return;

    const pendingCount = dashboard.allTermRows.filter(
      (r) =>
        r.submissionStatus === "none" ||
        r.submissionStatus === "pending" ||
        r.submissionStatus === "draft" ||
        r.submissionStatus === "correction_requested",
    ).length;
    const submittedCount = dashboard.allTermRows.filter(
      (r) => r.submissionStatus === "submitted",
    ).length;
    const validatedCount = dashboard.allTermRows.filter(
      (r) => r.submissionStatus === "validated",
    ).length;

    expect(pendingCount).toBe(dashboard.termMetrics.pendingAssignmentsCount);
    expect(pendingCount).toBe(18);
    expect(submittedCount).toBe(dashboard.termMetrics.submittedSubmissionsCount);
    expect(submittedCount).toBe(2);
    expect(validatedCount).toBe(dashboard.termMetrics.validatedSubmissionsCount);
    expect(validatedCount).toBe(2);

    expect(pendingCount + submittedCount + validatedCount).toBe(
      dashboard.catalogMetrics.activeAssignmentsCount,
    );
    expect(dashboard.allTermRows.length).toBe(
      dashboard.catalogMetrics.activeAssignmentsCount,
    );
  });

  it("7. cuando todas las ventanas del trimestre están cerradas, captureRows es [] pero allTermRows conserva las 22 asignaciones en modo solo lectura", async () => {
    const dbPath = path.join(createTempDir(), "all-term-rows-closed.db");
    {
      const conn = await initializeDatabase({ filePath: dbPath });
      await seedDatabase(conn.db);
      await conn.db
        .update(captureWindows)
        .set({ status: "closed" })
        .where(eq(captureWindows.id, "win_t2_sec"));
      await conn.db
        .update(captureWindows)
        .set({ status: "closed" })
        .where(eq(captureWindows.id, "win_t2_prep"));
      await conn.close();
    }

    const firstRead = await getAdminDashboardData({ filePath: dbPath });
    const secondRead = await getAdminDashboardData({ filePath: dbPath });
    expect(secondRead).toEqual(firstRead);

    expect(firstRead.status).toBe("ready");
    if (firstRead.status !== "ready") return;

    expect(firstRead.hasActiveCaptureWindow).toBe(false);
    expect(firstRead.captureRows).toEqual([]);

    expect(firstRead.allTermRows).toHaveLength(22);
    expect(new Set(firstRead.allTermRows.map((r) => r.id)).size).toBe(22);
    expect(
      firstRead.allTermRows.every(
        (r) => r.windowStatus === "closed" && r.windowStatusLabel === "Cerrada",
      ),
    ).toBe(true);

    // Con ambas ventanas no activas, respeta orden canónico: secundaria antes que preparatoria
    expect(
      firstRead.allTermRows
        .slice(0, 11)
        .every((r) => r.academicLevel === "secundaria"),
    ).toBe(true);
    expect(
      firstRead.allTermRows
        .slice(11)
        .every((r) => r.academicLevel === "preparatoria"),
    ).toBe(true);
  });
});
