import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { validateGradeEntry } from "../../domain/academic";
import {
  captureSubmissions,
  createDatabaseConnection,
  createValidatedTeacherAssignment,
  englishLevelEnrollments,
  enrollStudentInEnglishLevel,
  extractDatabaseErrorMessage,
  getGradeEntryWithContext,
  gradeEntries,
  initializeDatabase,
  saveValidatedGradeEntry,
  seedDatabase,
  students,
  teacherAssignments,
  type DatabaseConnection,
} from "../index";

async function expectSqliteFailure(
  operation: () => Promise<unknown>,
  expectedPattern: RegExp,
): Promise<void> {
  let caughtError: unknown = null;
  try {
    await operation();
  } catch (error) {
    caughtError = error;
  }

  expect(caughtError).not.toBeNull();
  expect(extractDatabaseErrorMessage(caughtError)).toMatch(expectedPattern);
}

describe("DB-01 — Persistencia real SQLite + Drizzle + Invariantes académicos", () => {
  const tempDirs: string[] = [];
  const openConnections: DatabaseConnection[] = [];

  function createTempDbPath(fileName = "edugrade-test.db"): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edugrade-db01-"));
    tempDirs.push(dir);
    return path.join(dir, fileName);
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

    // Liberar descriptores nativos N-API de @libsql/win32-x64-msvc antes de borrar el directorio temporal en Windows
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

  it("1. migra e inicializa el seed ficticio de forma determinista, idempotente y 100 % válida según DOM-01", async () => {
    const dbPath = createTempDbPath();
    const conn = trackConnection(
      await initializeDatabase({ filePath: dbPath }),
    );

    expect(fs.existsSync(dbPath)).toBe(true);

    const firstSummary = await seedDatabase(conn.db);
    const secondSummary = await seedDatabase(conn.db);

    expect(secondSummary).toEqual(firstSummary);

    const [
      allCycles,
      allTerms,
      allScales,
      allWindows,
      allUsers,
      allTeachers,
      allGroups,
      allStudents,
      allSubjects,
      allEnglishLevels,
      allEnrollments,
      allAssignments,
      allSubmissions,
      allGrades,
    ] = await Promise.all([
      conn.db.query.schoolCycles.findMany(),
      conn.db.query.terms.findMany(),
      conn.db.query.gradeScales.findMany(),
      conn.db.query.captureWindows.findMany(),
      conn.db.query.users.findMany(),
      conn.db.query.teachers.findMany(),
      conn.db.query.officialGroups.findMany(),
      conn.db.query.students.findMany(),
      conn.db.query.subjects.findMany(),
      conn.db.query.englishLevels.findMany(),
      conn.db.query.englishLevelEnrollments.findMany({
        with: {
          englishLevel: true,
          student: { with: { officialGroup: true } },
        },
      }),
      conn.db.query.teacherAssignments.findMany(),
      conn.db.query.captureSubmissions.findMany(),
      conn.db.query.gradeEntries.findMany({
        with: { officialGroup: true },
      }),
    ]);

    expect(allCycles).toHaveLength(1);
    expect(allTerms).toHaveLength(3);
    expect(allScales).toHaveLength(2);
    expect(allWindows).toHaveLength(6);
    expect(allUsers).toHaveLength(5);
    expect(allTeachers).toHaveLength(4);
    expect(allGroups).toHaveLength(6);
    expect(allStudents).toHaveLength(18);
    expect(allSubjects).toHaveLength(8);
    expect(allEnglishLevels).toHaveLength(4);
    expect(allEnrollments).toHaveLength(18);
    expect(allAssignments).toHaveLength(22);
    expect(allSubmissions).toHaveLength(4);
    expect(allGrades).toHaveLength(16);

    // Ninguna inscripción semilla mezcla niveles educativos
    for (const enrollment of allEnrollments) {
      expect(enrollment.student.officialGroup.level).toBe(
        enrollment.englishLevel.level,
      );
    }

    // El 100 % de las calificaciones semilla cumplen V08 y la escala de su nivel
    for (const grade of allGrades) {
      const evaluated = validateGradeEntry(
        {
          cycleId: grade.cycleId,
          termId: grade.termId,
          studentId: grade.studentId,
          officialGroupId: grade.officialGroupId,
          subjectId: grade.subjectId,
          teacherId: grade.teacherId,
          englishLevelId: grade.englishLevelId,
          absences: grade.absences,
          participation: grade.participation,
          project: grade.project,
          assignments: grade.assignments,
          exam: grade.exam,
          recordedFinalGrade: grade.finalGrade,
          scaleConfirmed: grade.scaleConfirmed,
        },
        grade.officialGroup.level,
        { requireMetadata: true },
      );

      expect(evaluated.status).toBe("ready");
      expect(evaluated.canSubmit).toBe(true);
      expect(evaluated.finalGrade).toBe(grade.finalGrade);
    }
  });

  it("2. previene calificaciones duplicadas (V13 ordinaria y V14 Inglés multinivel) en operaciones y a nivel índice UNIQUE de SQLite", async () => {
    const dbPath = createTempDbPath();
    const conn = trackConnection(
      await initializeDatabase({ filePath: dbPath }),
    );
    await seedDatabase(conn.db);

    // Rechazo V13 en capa de operaciones (otro ID para el mismo alumno+materia+trimestre+ciclo)
    const dupOrdinaryOp = await saveValidatedGradeEntry(conn.db, {
      id: "grade_dup_ordinary_op",
      submissionId: "subm_t2_math_group_1a_sec",
      studentId: "student_001",
      absences: 0,
      participation: 2,
      project: 2,
      assignments: 2,
      exam: 2,
    });
    expect(dupOrdinaryOp.ok).toBe(false);
    if (!dupOrdinaryOp.ok) {
      expect(dupOrdinaryOp.status).toBe("duplicate");
      expect(dupOrdinaryOp.issues.some((i) => i.code === "V13")).toBe(true);
    }

    // Rechazo directo en SQLite por UNIQUE(cycle_id, term_id, student_id, subject_id)
    await expectSqliteFailure(
      () =>
        conn.db.insert(gradeEntries).values({
          id: "grade_dup_ordinary_sql",
          submissionId: "subm_t2_math_group_1a_sec",
          cycleId: "cycle_2025_2026",
          termId: "term_2",
          studentId: "student_001",
          officialGroupId: "group_1a_sec",
          subjectId: "subject_math_sec",
          teacherId: "teacher_01",
          englishLevelId: null,
          absences: 0,
          participation: 2,
          project: 2,
          assignments: 2,
          exam: 2,
          finalGrade: 8,
          scaleConfirmed: false,
          status: "ready",
          capturedAt: "2026-01-16T10:00:00.000Z",
          updatedAt: "2026-01-16T10:00:00.000Z",
        }),
      /UNIQUE constraint failed/i,
    );

    // Crear entrega para el segundo nivel de inglés de secundaria e intentar duplicar Inglés para student_001 (V14)
    await conn.db.insert(captureSubmissions).values({
      id: "subm_t2_eng_sec_b",
      cycleId: "cycle_2025_2026",
      termId: "term_2",
      assignmentId: "asg_eng_sec_b",
      status: "draft",
    });

    await expectSqliteFailure(
      () =>
        conn.db.insert(gradeEntries).values({
          id: "grade_dup_english_cross_level_sql",
          submissionId: "subm_t2_eng_sec_b",
          cycleId: "cycle_2025_2026",
          termId: "term_2",
          studentId: "student_001",
          officialGroupId: "group_1a_sec",
          subjectId: "subject_eng_sec",
          teacherId: "teacher_04",
          englishLevelId: "english_level_sec_b",
          absences: 0,
          participation: 2,
          project: 2,
          assignments: 2,
          exam: 2,
          finalGrade: 8,
          scaleConfirmed: false,
          status: "ready",
          capturedAt: "2026-01-16T10:00:00.000Z",
          updatedAt: "2026-01-16T10:00:00.000Z",
        }),
      /UNIQUE constraint failed/i,
    );
  });

  it("3. impide mezclar secundaria y preparatoria en niveles de inglés y bloquea doble inscripción activa (V15) en operaciones y triggers SQLite", async () => {
    const dbPath = createTempDbPath();
    const conn = trackConnection(
      await initializeDatabase({ filePath: dbPath }),
    );
    await seedDatabase(conn.db);

    // Alta de un alumno nuevo de preparatoria y otro de secundaria sin inscripción previa en inglés
    await conn.db.insert(students).values([
      {
        id: "student_019_prep",
        cycleId: "cycle_2025_2026",
        officialGroupId: "group_1a_prep",
        listNumber: 4,
        fullName: "Alumno 19",
        curp: "CURP_FICT_019",
        isActive: true,
      },
      {
        id: "student_020_sec",
        cycleId: "cycle_2025_2026",
        officialGroupId: "group_1a_sec",
        listNumber: 4,
        fullName: "Alumno 20",
        curp: "CURP_FICT_020",
        isActive: true,
      },
    ]);

    // 3a. Rechazo en capa de operaciones (DOM-01) al mezclar preparatoria en nivel de secundaria
    const opMixed = await enrollStudentInEnglishLevel(conn.db, {
      id: "enr_mixed_op",
      cycleId: "cycle_2025_2026",
      englishLevelId: "english_level_sec_a",
      studentId: "student_019_prep",
    });
    expect(opMixed.ok).toBe(false);
    if (!opMixed.ok) {
      expect(
        opMixed.issues.some((i) => i.code === "ENGLISH_LEVEL_MISMATCH"),
      ).toBe(true);
    }

    // 3b. Rechazo directo en motor SQLite por trigger BEFORE INSERT en ambas direcciones
    await expectSqliteFailure(
      () =>
        conn.db.insert(englishLevelEnrollments).values({
          id: "enr_mixed_prep_in_sec_sql",
          cycleId: "cycle_2025_2026",
          englishLevelId: "english_level_sec_a",
          studentId: "student_019_prep",
          isActive: true,
        }),
      /ENGLISH_LEVEL_MISMATCH/,
    );

    await expectSqliteFailure(
      () =>
        conn.db.insert(englishLevelEnrollments).values({
          id: "enr_mixed_sec_in_prep_sql",
          cycleId: "cycle_2025_2026",
          englishLevelId: "english_level_prep_a",
          studentId: "student_020_sec",
          isActive: true,
        }),
      /ENGLISH_LEVEL_MISMATCH/,
    );

    // 3c. Inscripción válida en nivel de preparatoria
    const validEnroll = await enrollStudentInEnglishLevel(conn.db, {
      id: "enr_prep_019_a",
      cycleId: "cycle_2025_2026",
      englishLevelId: "english_level_prep_a",
      studentId: "student_019_prep",
    });
    expect(validEnroll.ok).toBe(true);

    // 3d. Rechazo de segunda inscripción activa en el mismo ciclo (V15 en operación y UNIQUE parcial en SQLite)
    const dupEnrollOp = await enrollStudentInEnglishLevel(conn.db, {
      id: "enr_prep_019_b",
      cycleId: "cycle_2025_2026",
      englishLevelId: "english_level_prep_b",
      studentId: "student_019_prep",
    });
    expect(dupEnrollOp.ok).toBe(false);
    if (!dupEnrollOp.ok) {
      expect(dupEnrollOp.issues.some((i) => i.code === "V15")).toBe(true);
    }

    await expectSqliteFailure(
      () =>
        conn.db.insert(englishLevelEnrollments).values({
          id: "enr_prep_019_b_sql",
          cycleId: "cycle_2025_2026",
          englishLevelId: "english_level_prep_b",
          studentId: "student_019_prep",
          isActive: true,
        }),
      /UNIQUE constraint failed/i,
    );

    // Si se desactiva la anterior, el índice parcial permite reasignar nivel del mismo grado educativo
    await conn.db
      .update(englishLevelEnrollments)
      .set({ isActive: false })
      .where(eq(englishLevelEnrollments.id, "enr_prep_019_a"));

    const reassigned = await enrollStudentInEnglishLevel(conn.db, {
      id: "enr_prep_019_reassigned",
      cycleId: "cycle_2025_2026",
      englishLevelId: "english_level_prep_b",
      studentId: "student_019_prep",
    });
    expect(reassigned.ok).toBe(true);
  });

  it("4. blinda XOR de TeacherAssignment e inmutabilidad de officialGroupId (RB04) en SQLite y saveValidatedGradeEntry", async () => {
    const dbPath = createTempDbPath();
    const conn = trackConnection(
      await initializeDatabase({ filePath: dbPath }),
    );
    await seedDatabase(conn.db);

    // Violación XOR directa en SQLite (ambos nulos o materia Inglés con grupo oficial)
    await expectSqliteFailure(
      () =>
        conn.db.insert(teacherAssignments).values({
          id: "asg_bad_xor_both_null",
          cycleId: "cycle_2025_2026",
          teacherId: "teacher_01",
          subjectId: "subject_math_sec",
          officialGroupId: null,
          englishLevelId: null,
          isActive: true,
        }),
      /CHECK constraint failed|ASSIGNMENT_XOR_VIOLATION/i,
    );

    await expectSqliteFailure(
      () =>
        conn.db.insert(teacherAssignments).values({
          id: "asg_bad_eng_with_group",
          cycleId: "cycle_2025_2026",
          teacherId: "teacher_04",
          subjectId: "subject_eng_sec",
          officialGroupId: "group_1a_sec",
          englishLevelId: null,
          isActive: true,
        }),
      /ASSIGNMENT_XOR_VIOLATION/,
    );

    // Violación de nivel en TeacherAssignment (materia secundaria en grupo preparatoria)
    const badLevelAsg = await createValidatedTeacherAssignment(conn.db, {
      id: "asg_bad_level_op",
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_01",
      subjectId: "subject_math_sec",
      officialGroupId: "group_1a_prep",
      englishLevelId: null,
    });
    expect(badLevelAsg.ok).toBe(false);

    await expectSqliteFailure(
      () =>
        conn.db.insert(teacherAssignments).values({
          id: "asg_bad_level_sql",
          cycleId: "cycle_2025_2026",
          teacherId: "teacher_01",
          subjectId: "subject_math_sec",
          officialGroupId: "group_1a_prep",
          englishLevelId: null,
          isActive: true,
        }),
      /ASSIGNMENT_LEVEL_MISMATCH/,
    );

    // Crear entrega de Inglés Nivel B Secundaria para capturar a student_008 (cuyo grupo oficial es group_3a_sec)
    await conn.db.insert(captureSubmissions).values({
      id: "subm_t2_eng_sec_b",
      cycleId: "cycle_2025_2026",
      termId: "term_2",
      assignmentId: "asg_eng_sec_b",
      status: "draft",
    });

    // SQLite rechaza directamente un gradeEntry con officialGroupId distinto al del alumno (RB04)
    await expectSqliteFailure(
      () =>
        conn.db.insert(gradeEntries).values({
          id: "grade_bad_group_sql",
          submissionId: "subm_t2_eng_sec_b",
          cycleId: "cycle_2025_2026",
          termId: "term_2",
          studentId: "student_008",
          officialGroupId: "group_1a_sec", // Falso: student_008 pertenece a group_3a_sec
          subjectId: "subject_eng_sec",
          teacherId: "teacher_04",
          englishLevelId: "english_level_sec_b",
          absences: 0,
          participation: 2,
          project: 2,
          assignments: 2,
          exam: 2,
          finalGrade: 8,
          scaleConfirmed: false,
          status: "ready",
          capturedAt: "2026-01-16T10:00:00.000Z",
          updatedAt: "2026-01-16T10:00:00.000Z",
        }),
      /OFFICIAL_GROUP_MISMATCH/,
    );

    // saveValidatedGradeEntry rechaza escala inválida (85 en secundaria) y negativos (-5)
    const outOfScaleSave = await saveValidatedGradeEntry(conn.db, {
      id: "grade_eng_stu_008_invalid_85",
      submissionId: "subm_t2_eng_sec_b",
      studentId: "student_008",
      absences: 0,
      participation: 20,
      project: 20,
      assignments: 20,
      exam: 25,
    });
    expect(outOfScaleSave.ok).toBe(false);
    if (!outOfScaleSave.ok) {
      expect(outOfScaleSave.status).toBe("error");
      expect(outOfScaleSave.issues.some((i) => i.code === "V30")).toBe(true);
    }

    const negativeSave = await saveValidatedGradeEntry(conn.db, {
      id: "grade_eng_stu_008_neg",
      submissionId: "subm_t2_eng_sec_b",
      studentId: "student_008",
      absences: 0,
      participation: -5,
      project: 3,
      assignments: 3,
      exam: 3,
    });
    expect(negativeSave.ok).toBe(false);
    if (!negativeSave.ok) {
      expect(negativeSave.issues.some((i) => i.code === "V06")).toBe(true);
    }

    // saveValidatedGradeEntry válido ignora untrustedOfficialGroupId y persiste el grupo oficial real (group_3a_sec) + englishLevelId
    const validEnglishSave = await saveValidatedGradeEntry(conn.db, {
      id: "grade_t2_eng_stu_008",
      submissionId: "subm_t2_eng_sec_b",
      studentId: "student_008",
      untrustedOfficialGroupId: "group_1a_sec",
      absences: "1",
      participation: "2",
      project: "2.5",
      assignments: "2.5",
      exam: "2.5",
    });

    expect(validEnglishSave.ok).toBe(true);
    if (validEnglishSave.ok) {
      expect(validEnglishSave.entry.officialGroupId).toBe("group_3a_sec");
      expect(validEnglishSave.entry.englishLevelId).toBe("english_level_sec_b");
      expect(validEnglishSave.entry.finalGrade).toBe(9.5);
      expect(validEnglishSave.entry.absences).toBe(1);
    }
  });

  it("5. persiste realmente en disco tras cerrar la conexión y reabrir una nueva instancia independiente con FOREIGN KEYS activas", async () => {
    const dbPath = createTempDbPath("persistent-reopen.db");

    // Conexión #1 en alcance aislado: migrar, sembrar, insertar nueva entrega + calificación y cerrar completamente
    {
      const conn1 = await initializeDatabase({ filePath: dbPath });
      await seedDatabase(conn1.db);

      await conn1.db.insert(captureSubmissions).values({
        id: "subm_t2_hist_2a_sec",
        cycleId: "cycle_2025_2026",
        termId: "term_2",
        assignmentId: "asg_hist_group_2a_sec",
        status: "draft",
      });

      const savedResult = await saveValidatedGradeEntry(conn1.db, {
        id: "grade_persisted_stu_004_hist",
        submissionId: "subm_t2_hist_2a_sec",
        studentId: "student_004",
        absences: 2,
        participation: 2,
        project: 2.5,
        assignments: 2,
        exam: 3,
        nowIso: "2026-01-18T15:30:00.000Z",
      });
      expect(savedResult.ok).toBe(true);

      await conn1.close();
    }

    // Conexión #2 independiente hacia el mismo archivo .db en disco
    const conn2 = trackConnection(
      createDatabaseConnection({ filePath: dbPath }),
    );
    await conn2.enableForeignKeys();

    const reloaded = await getGradeEntryWithContext(
      conn2.db,
      "grade_persisted_stu_004_hist",
    );

    expect(reloaded).toBeDefined();
    expect(reloaded?.finalGrade).toBe(9.5);
    expect(reloaded?.absences).toBe(2);
    expect(reloaded?.student.fullName).toBe("Alumno 04");
    expect(reloaded?.officialGroup.id).toBe("group_2a_sec");
    expect(reloaded?.officialGroup.name).toBe("2A");
    expect(reloaded?.subject.name).toBe("Historia");
    expect(reloaded?.englishLevel).toBeNull();

    // Verificar PRAGMA foreign_keys = ON activo en la nueva conexión independiente
    await expectSqliteFailure(
      () =>
        conn2.db.insert(students).values({
          id: "student_fk_violation",
          cycleId: "cycle_2025_2026",
          officialGroupId: "group_nonexistent_999",
          listNumber: 99,
          fullName: "Alumno Invalido",
          curp: null,
          isActive: true,
        }),
      /FOREIGN KEY constraint failed/i,
    );
  });

  it("6. protege los archivos locales SQLite mediante .gitignore (git check-ignore)", () => {
    const candidatePaths = [
      "data/local/edugrade.db",
      "data/local/edugrade.db-wal",
      "data/local/edugrade.db-shm",
      "tmp_test.db",
      "sample.sqlite3",
    ];

    const stdout = execFileSync("git", ["check-ignore", ...candidatePaths], {
      cwd: process.cwd(),
      encoding: "utf8",
    });

    const ignoredLines = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    expect(ignoredLines).toEqual(candidatePaths);
  });
});
