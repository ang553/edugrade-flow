import fs from "node:fs";
import path from "node:path";
import { getCaptureWindowPresentation } from "../domain/academic/window-presentation";
import type {
  AcademicLevel,
  CaptureSubmissionStatus,
  CaptureWindowStatus,
  TermStatus,
} from "../domain/academic";
import {
  createDatabaseConnection,
  DEFAULT_SQLITE_FILE_PATH,
} from "./client";

const REQUIRED_DASHBOARD_TABLES = [
  "school_cycles",
  "terms",
  "capture_windows",
  "official_groups",
  "students",
  "teachers",
  "subjects",
  "english_levels",
  "english_level_enrollments",
  "teacher_assignments",
  "capture_submissions",
  "grade_entries",
] as const;

export type UninitializedDatabaseReason =
  | "missing_file"
  | "missing_migrations"
  | "empty_catalog";

export type CaptureWindowSpanishLabel = "Bloqueada" | "Activa" | "Cerrada";

export type AdminDashboardWindowItem = {
  id: string;
  academicLevel: AcademicLevel;
  levelLabel: "Secundaria" | "Preparatoria";
  status: CaptureWindowStatus;
  statusLabel: CaptureWindowSpanishLabel;
  configuredStatus: CaptureWindowStatus | null;
  timingNote: string | null;
  opensAt: string | null;
  closesAt: string | null;
  cycleName: string;
  termName: string;
};

export type AdminDashboardCaptureRowStatus =
  | "Completo"
  | "Pendiente"
  | "Con error"
  | "Duplicado"
  | "En progreso";

export type AdminDashboardCaptureRow = {
  id: string;
  group: string;
  subject: string;
  teacher: string;
  progress: number;
  status: AdminDashboardCaptureRowStatus;
  academicLevel: AcademicLevel;
  isEnglish: boolean;
  expectedStudentsCount: number;
  capturedStudentsCount: number;
  submissionStatus: CaptureSubmissionStatus | "none";
};

export type AdminDashboardTermRow = AdminDashboardCaptureRow & {
  windowStatus: CaptureWindowStatus;
  windowStatusLabel: CaptureWindowSpanishLabel;
};

export type PersistedSubmissionSummaryItem = {
  id: string;
  groupLabel: string;
  subjectName: string;
  teacherName: string;
  academicLevel: AcademicLevel;
  status: CaptureSubmissionStatus;
  statusLabel: string;
  badgeStatus:
    | "completo"
    | "validado"
    | "pendiente"
    | "con error"
    | "en progreso";
  capturedEntriesCount: number;
  expectedStudentsCount: number;
};

export type AdminDashboardReadyData = {
  status: "ready";
  databasePath: string;
  cycle: {
    id: string;
    name: string;
    startYear: number;
    endYear: number;
  };
  terms: Array<{
    id: string;
    name: string;
    order: number;
    status: TermStatus;
  }>;
  referenceTerm: {
    id: string;
    name: string;
    order: number;
    status: TermStatus;
  } | null;
  captureWindows: AdminDashboardWindowItem[];
  hasActiveCaptureWindow: boolean;
  catalogMetrics: {
    activeGroupsCount: number;
    activeSecundariaGroupsCount: number;
    activePreparatoriaGroupsCount: number;
    activeStudentsCount: number;
    activeTeachersCount: number;
    activeSubjectsCount: number;
    activeSecundariaSubjectsCount: number;
    activePreparatoriaSubjectsCount: number;
    activeAssignmentsCount: number;
    activeOrdinaryAssignmentsCount: number;
    activeEnglishAssignmentsCount: number;
  };
  termMetrics: {
    pendingAssignmentsCount: number;
    submittedSubmissionsCount: number;
    validatedSubmissionsCount: number;
    errorGradeEntriesCount: number;
    duplicateGradeEntriesCount: number;
  };
  captureRows: AdminDashboardCaptureRow[];
  allTermRows: AdminDashboardTermRow[];
  persistedSubmissionsSummary: PersistedSubmissionSummaryItem[];
};

export type AdminDashboardDataResult =
  | {
      status: "uninitialized";
      reason: UninitializedDatabaseReason;
      expectedPath: string;
    }
  | AdminDashboardReadyData;

export type GetAdminDashboardDataOptions = {
  filePath?: string;
  now?: Date | string;
};

function mapWindowStatusToSpanish(
  status: CaptureWindowStatus,
): CaptureWindowSpanishLabel {
  if (status === "active") return "Activa";
  if (status === "closed") return "Cerrada";
  return "Bloqueada";
}

function formatLevelDisplay(
  level: AcademicLevel,
): "Secundaria" | "Preparatoria" {
  return level === "secundaria" ? "Secundaria" : "Preparatoria";
}

function mapSubmissionStatusDisplay(status: CaptureSubmissionStatus): {
  statusLabel: string;
  badgeStatus: PersistedSubmissionSummaryItem["badgeStatus"];
} {
  switch (status) {
    case "validated":
      return { statusLabel: "Validada", badgeStatus: "validado" };
    case "submitted":
      return { statusLabel: "Enviada por revisar", badgeStatus: "completo" };
    case "correction_requested":
      return {
        statusLabel: "Corrección solicitada",
        badgeStatus: "con error",
      };
    case "draft":
      return { statusLabel: "En borrador", badgeStatus: "en progreso" };
    case "pending":
    default:
      return { statusLabel: "Pendiente", badgeStatus: "pendiente" };
  }
}

/**
 * Consulta estrictamente de solo lectura desde SQLite para poblar /admin.
 * Jamás crea carpetas, archivos .db ni ejecuta migraciones o seeds durante el renderizado.
 */
export async function getAdminDashboardData(
  options?: GetAdminDashboardDataOptions,
): Promise<AdminDashboardDataResult> {
  const rawPath =
    options?.filePath ??
    process.env.EDUGRADE_DB_PATH ??
    DEFAULT_SQLITE_FILE_PATH;
  const resolvedPath = path.resolve(rawPath);
  const displayPath = options?.filePath
    ? rawPath
    : rawPath.replace(/\\/g, "/");

  if (!fs.existsSync(resolvedPath)) {
    return {
      status: "uninitialized",
      reason: "missing_file",
      expectedPath: displayPath,
    };
  }

  let stat: fs.Stats;
  try {
    stat = fs.statSync(resolvedPath);
  } catch {
    return {
      status: "uninitialized",
      reason: "missing_file",
      expectedPath: displayPath,
    };
  }

  if (!stat.isFile()) {
    return {
      status: "uninitialized",
      reason: "missing_file",
      expectedPath: displayPath,
    };
  }

  if (stat.size === 0) {
    return {
      status: "uninitialized",
      reason: "missing_migrations",
      expectedPath: displayPath,
    };
  }

  const conn = createDatabaseConnection({ filePath: resolvedPath });

  try {
    let existingTableNames: Set<string>;
    try {
      const masterResult = await conn.client.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table';",
      );
      existingTableNames = new Set(
        masterResult.rows
          .map((row) => row.name)
          .filter((name): name is string => typeof name === "string"),
      );
    } catch {
      return {
        status: "uninitialized",
        reason: "missing_migrations",
        expectedPath: displayPath,
      };
    }

    const hasAllRequiredTables = REQUIRED_DASHBOARD_TABLES.every((tableName) =>
      existingTableNames.has(tableName),
    );
    if (!hasAllRequiredTables) {
      return {
        status: "uninitialized",
        reason: "missing_migrations",
        expectedPath: displayPath,
      };
    }

    const allCycles = await conn.db.query.schoolCycles.findMany();
    if (allCycles.length === 0) {
      return {
        status: "uninitialized",
        reason: "empty_catalog",
        expectedPath: displayPath,
      };
    }

    const activeCycle =
      allCycles.find((cycle) => cycle.isActive) ?? allCycles[0];

    const [
      allTerms,
      allWindows,
      allGroups,
      allStudents,
      allTeachers,
      allSubjects,
      allEnglishLevels,
      allEnrollments,
      allAssignments,
      allSubmissions,
      allGradeEntries,
    ] = await Promise.all([
      conn.db.query.terms.findMany(),
      conn.db.query.captureWindows.findMany(),
      conn.db.query.officialGroups.findMany(),
      conn.db.query.students.findMany(),
      conn.db.query.teachers.findMany(),
      conn.db.query.subjects.findMany(),
      conn.db.query.englishLevels.findMany(),
      conn.db.query.englishLevelEnrollments.findMany(),
      conn.db.query.teacherAssignments.findMany(),
      conn.db.query.captureSubmissions.findMany(),
      conn.db.query.gradeEntries.findMany(),
    ]);

    const cycleTerms = allTerms
      .filter((t) => t.cycleId === activeCycle.id)
      .sort((a, b) => a.order - b.order);

    const referenceTermRecord =
      cycleTerms.find((t) => t.status === "active") ?? cycleTerms[0] ?? null;

    // Catálogos activos del ciclo activo
    const activeGroups = allGroups.filter(
      (g) => g.cycleId === activeCycle.id && g.isActive,
    );
    const activeGroupById = new Map(activeGroups.map((g) => [g.id, g]));
    const allGroupById = new Map(allGroups.map((g) => [g.id, g]));

    const activeStudents = allStudents.filter(
      (s) =>
        s.cycleId === activeCycle.id &&
        s.isActive &&
        activeGroupById.has(s.officialGroupId),
    );
    const activeStudentIds = new Set(activeStudents.map((s) => s.id));

    const activeTeachers = allTeachers.filter((t) => t.isActive);
    const teacherById = new Map(allTeachers.map((t) => [t.id, t]));

    const activeSubjects = allSubjects.filter((sub) => sub.isActive);
    const subjectById = new Map(allSubjects.map((sub) => [sub.id, sub]));

    const englishLevelById = new Map(allEnglishLevels.map((el) => [el.id, el]));

    const activeAssignments = allAssignments.filter((asg) => {
      if (asg.cycleId !== activeCycle.id || !asg.isActive) {
        return false;
      }
      const subject = subjectById.get(asg.subjectId);
      const teacher = teacherById.get(asg.teacherId);
      if (!subject?.isActive || !teacher?.isActive) {
        return false;
      }
      if (!subject.isEnglish) {
        return Boolean(
          asg.officialGroupId && activeGroupById.has(asg.officialGroupId),
        );
      }
      const engLevel = asg.englishLevelId
        ? englishLevelById.get(asg.englishLevelId)
        : undefined;
      return Boolean(
        engLevel && engLevel.cycleId === activeCycle.id && engLevel.isActive,
      );
    });

    // Ventanas de captura del ciclo + trimestre de referencia en orden canónico
    const orderedLevels: readonly AcademicLevel[] = [
      "secundaria",
      "preparatoria",
    ];
    const termNameLabel =
      referenceTermRecord?.name ?? "Sin trimestre configurado";

    const dashboardWindows: AdminDashboardWindowItem[] = orderedPathsForLevels(
      orderedLevels,
      allWindows,
      activeCycle.id,
      activeCycle.name,
      referenceTermRecord?.id ?? null,
      termNameLabel,
      referenceTermRecord,
      options?.now ?? new Date(),
    );

    const windowByLevel = new Map<AcademicLevel, AdminDashboardWindowItem>(
      dashboardWindows.map((w) => [w.academicLevel, w]),
    );

    const activeWindowLevels = new Set<AcademicLevel>(
      dashboardWindows
        .filter((w) => w.status === "active")
        .map((w) => w.academicLevel),
    );
    const hasActiveCaptureWindow = activeWindowLevels.size > 0;

    // Alumnos esperados activos por grupo oficial y por nivel de inglés
    const activeStudentsByGroupId = new Map<string, Set<string>>();
    for (const student of activeStudents) {
      const set =
        activeStudentsByGroupId.get(student.officialGroupId) ??
        new Set<string>();
      set.add(student.id);
      activeStudentsByGroupId.set(student.officialGroupId, set);
    }

    const activeStudentsByEnglishLevelId = new Map<string, Set<string>>();
    for (const enr of allEnrollments) {
      if (
        enr.cycleId !== activeCycle.id ||
        !enr.isActive ||
        !activeStudentIds.has(enr.studentId)
      ) {
        continue;
      }
      const set =
        activeStudentsByEnglishLevelId.get(enr.englishLevelId) ??
        new Set<string>();
      set.add(enr.studentId);
      activeStudentsByEnglishLevelId.set(enr.englishLevelId, set);
    }

    // Entregas y calificaciones del trimestre de referencia
    const termSubmissions = referenceTermRecord
      ? allSubmissions.filter(
          (subm) =>
            subm.cycleId === activeCycle.id &&
            subm.termId === referenceTermRecord.id,
        )
      : [];

    const submissionByAssignmentId = new Map(
      termSubmissions.map((subm) => [subm.assignmentId, subm]),
    );

    const termGradeEntries = referenceTermRecord
      ? allGradeEntries.filter(
          (ge) =>
            ge.cycleId === activeCycle.id &&
            ge.termId === referenceTermRecord.id,
        )
      : [];

    const entriesBySubmissionId = new Map<
      string,
      typeof termGradeEntries
    >();
    for (const entry of termGradeEntries) {
      const bucket = entriesBySubmissionId.get(entry.submissionId);
      if (bucket) {
        bucket.push(entry);
      } else {
        entriesBySubmissionId.set(entry.submissionId, [entry]);
      }
    }

    let pendingAssignmentsCount = 0;
    for (const assignment of activeAssignments) {
      const subm = submissionByAssignmentId.get(assignment.id);
      if (
        !subm ||
        subm.status === "pending" ||
        subm.status === "draft" ||
        subm.status === "correction_requested"
      ) {
        pendingAssignmentsCount += 1;
      }
    }

    const activeAssignmentIds = new Set(activeAssignments.map((a) => a.id));
    const activeTermSubmissions = termSubmissions.filter((subm) =>
      activeAssignmentIds.has(subm.assignmentId),
    );

    const submittedSubmissionsCount = activeTermSubmissions.filter(
      (subm) => subm.status === "submitted",
    ).length;
    const validatedSubmissionsCount = activeTermSubmissions.filter(
      (subm) => subm.status === "validated",
    ).length;

    const errorGradeEntriesCount = termGradeEntries.filter(
      (ge) => ge.status === "error",
    ).length;
    const duplicateGradeEntriesCount = termGradeEntries.filter(
      (ge) => ge.status === "duplicate",
    ).length;

    function resolveAssignmentDisplay(
      assignment: (typeof activeAssignments)[number],
    ) {
      const subject = subjectById.get(assignment.subjectId)!;
      const teacher = teacherById.get(assignment.teacherId)!;
      const academicLevel = subject.level;

      let groupLabel: string;
      let expectedStudentSet: Set<string>;

      if (!subject.isEnglish) {
        const group = allGroupById.get(assignment.officialGroupId ?? "");
        groupLabel = group
          ? `${group.name} ${formatLevelDisplay(group.level)}`
          : "Grupo no definido";
        expectedStudentSet =
          activeStudentsByGroupId.get(assignment.officialGroupId ?? "") ??
          new Set<string>();
      } else {
        const engLevel = englishLevelById.get(assignment.englishLevelId ?? "");
        groupLabel = engLevel?.name ?? "Nivel de inglés no definido";
        expectedStudentSet =
          activeStudentsByEnglishLevelId.get(assignment.englishLevelId ?? "") ??
          new Set<string>();
      }

      return {
        subject,
        teacher,
        academicLevel,
        groupLabel,
        expectedStudentSet,
      };
    }

    function compareCanonicalRowOrder(
      a: {
        academicLevel: AcademicLevel;
        isEnglish: boolean;
        group: string;
        _sortOrder: number;
      },
      b: {
        academicLevel: AcademicLevel;
        isEnglish: boolean;
        group: string;
        _sortOrder: number;
      },
    ): number {
      if (a.academicLevel !== b.academicLevel) {
        return a.academicLevel === "secundaria" ? -1 : 1;
      }
      if (a.isEnglish !== b.isEnglish) {
        return a.isEnglish ? 1 : -1;
      }
      const groupCmp = a.group.localeCompare(b.group, "es");
      if (groupCmp !== 0) {
        return groupCmp;
      }
      return a._sortOrder - b._sortOrder;
    }

    // Construir todas las filas activas del trimestre (sin duplicados: 1 fila por asignación activa)
    const allTermRowsWithSort = activeAssignments
      .map((assignment) => {
        const {
          subject,
          teacher,
          academicLevel,
          groupLabel,
          expectedStudentSet,
        } = resolveAssignmentDisplay(assignment);

        const submission = submissionByAssignmentId.get(assignment.id);
        const rawEntries = submission
          ? (entriesBySubmissionId.get(submission.id) ?? [])
          : [];
        const relevantEntries = rawEntries.filter((entry) =>
          expectedStudentSet.has(entry.studentId),
        );

        const expectedCount = expectedStudentSet.size;
        const capturedStudentIds = new Set(
          relevantEntries
            .filter(
              (entry) =>
                entry.finalGrade !== null &&
                entry.status !== "pending" &&
                entry.status !== "error",
            )
            .map((entry) => entry.studentId),
        );
        const capturedCount = capturedStudentIds.size;

        const hasDuplicates = relevantEntries.some(
          (entry) => entry.status === "duplicate",
        );
        const hasErrors = relevantEntries.some(
          (entry) => entry.status === "error",
        );

        let progress = 0;
        let rowStatus: AdminDashboardCaptureRowStatus = "Pendiente";

        if (expectedCount > 0) {
          if (capturedCount >= expectedCount) {
            progress = 100;
          } else if (capturedCount > 0) {
            progress = Math.min(
              99,
              Math.max(1, Math.round((capturedCount / expectedCount) * 100)),
            );
          }
        }

        if (hasDuplicates) {
          rowStatus = "Duplicado";
        } else if (hasErrors) {
          rowStatus = "Con error";
        } else if (progress === 100) {
          rowStatus = "Completo";
        } else if (progress === 0) {
          rowStatus = "Pendiente";
        } else {
          rowStatus = "En progreso";
        }

        const resolvedSubmissionStatus: CaptureSubmissionStatus | "none" =
          submission?.status ?? "none";

        const levelWindow = windowByLevel.get(academicLevel);
        const windowStatus: CaptureWindowStatus =
          levelWindow?.status ?? "locked";
        const windowStatusLabel: CaptureWindowSpanishLabel =
          levelWindow?.statusLabel ?? mapWindowStatusToSpanish(windowStatus);

        return {
          id: assignment.id,
          group: groupLabel,
          subject: subject.name,
          teacher: teacher.fullName,
          progress,
          status: rowStatus,
          academicLevel,
          isEnglish: subject.isEnglish,
          expectedStudentsCount: expectedCount,
          capturedStudentsCount: capturedCount,
          submissionStatus: resolvedSubmissionStatus,
          windowStatus,
          windowStatusLabel,
          _sortOrder: subject.sortOrder,
        };
      })
      .sort((a, b) => {
        const activePriorityDiff =
          (a.windowStatus === "active" ? 0 : 1) -
          (b.windowStatus === "active" ? 0 : 1);
        if (activePriorityDiff !== 0) {
          return activePriorityDiff;
        }
        return compareCanonicalRowOrder(a, b);
      });

    const allTermRows: AdminDashboardTermRow[] = allTermRowsWithSort.map(
      ({ _sortOrder: _unusedSort, ...cleanTermRow }) => {
        void _unusedSort;
        return cleanTermRow;
      },
    );

    // Conservar captureRows 100 % idéntico en tipo, propiedades y orden canónico
    const captureRows: AdminDashboardCaptureRow[] = hasActiveCaptureWindow
      ? allTermRows
          .filter((row) => row.windowStatus === "active")
          .map(
            ({
              windowStatus: _unusedWinStatus,
              windowStatusLabel: _unusedWinLabel,
              ...captureRow
            }) => {
              void _unusedWinStatus;
              void _unusedWinLabel;
              return captureRow;
            },
          )
      : [];

    // Resumen real de entregas persistidas en SQLite para el trimestre de referencia
    const assignmentById = new Map(
      activeAssignments.map((asg) => [asg.id, asg]),
    );

    const persistedSubmissionsSummary: PersistedSubmissionSummaryItem[] =
      activeTermSubmissions
        .map((subm) => {
          const assignment = assignmentById.get(subm.assignmentId)!;
          const {
            subject,
            teacher,
            academicLevel,
            groupLabel,
            expectedStudentSet,
          } = resolveAssignmentDisplay(assignment);

          const entries = entriesBySubmissionId.get(subm.id) ?? [];
          const capturedEntriesCount = entries.filter(
            (e) =>
              expectedStudentSet.has(e.studentId) &&
              e.finalGrade !== null &&
              e.status !== "pending",
          ).length;

          const { statusLabel, badgeStatus } = mapSubmissionStatusDisplay(
            subm.status,
          );

          return {
            id: subm.id,
            groupLabel,
            subjectName: subject.name,
            teacherName: teacher.fullName,
            academicLevel,
            status: subm.status,
            statusLabel,
            badgeStatus,
            capturedEntriesCount,
            expectedStudentsCount: expectedStudentSet.size,
          };
        })
        .sort((a, b) => a.id.localeCompare(b.id));

    return {
      status: "ready",
      databasePath: displayPath,
      cycle: {
        id: activeCycle.id,
        name: activeCycle.name,
        startYear: activeCycle.startYear,
        endYear: activeCycle.endYear,
      },
      terms: cycleTerms.map((t) => ({
        id: t.id,
        name: t.name,
        order: t.order,
        status: t.status,
      })),
      referenceTerm: referenceTermRecord
        ? {
            id: referenceTermRecord.id,
            name: referenceTermRecord.name,
            order: referenceTermRecord.order,
            status: referenceTermRecord.status,
          }
        : null,
      captureWindows: dashboardWindows,
      hasActiveCaptureWindow,
      catalogMetrics: {
        activeGroupsCount: activeGroups.length,
        activeSecundariaGroupsCount: activeGroups.filter(
          (g) => g.level === "secundaria",
        ).length,
        activePreparatoriaGroupsCount: activeGroups.filter(
          (g) => g.level === "preparatoria",
        ).length,
        activeStudentsCount: activeStudents.length,
        activeTeachersCount: activeTeachers.length,
        activeSubjectsCount: activeSubjects.length,
        activeSecundariaSubjectsCount: activeSubjects.filter(
          (s) => s.level === "secundaria",
        ).length,
        activePreparatoriaSubjectsCount: activeSubjects.filter(
          (s) => s.level === "preparatoria",
        ).length,
        activeAssignmentsCount: activeAssignments.length,
        activeOrdinaryAssignmentsCount: activeAssignments.filter((a) => {
          const sub = subjectById.get(a.subjectId);
          return sub ? !sub.isEnglish : false;
        }).length,
        activeEnglishAssignmentsCount: activeAssignments.filter((a) => {
          const sub = subjectById.get(a.subjectId);
          return sub ? sub.isEnglish : false;
        }).length,
      },
      termMetrics: {
        pendingAssignmentsCount,
        submittedSubmissionsCount,
        validatedSubmissionsCount,
        errorGradeEntriesCount,
        duplicateGradeEntriesCount,
      },
      captureRows,
      allTermRows,
      persistedSubmissionsSummary,
    };
  } finally {
    await conn.close();
  }
}

function orderedPathsForLevels(
  levels: readonly AcademicLevel[],
  allWindows: Array<{
    id: string;
    cycleId: string;
    termId: string;
    academicLevel: AcademicLevel;
    status: CaptureWindowStatus;
    opensAt: string | null;
    closesAt: string | null;
  }>,
  cycleId: string,
  cycleName: string,
  termId: string | null,
  termName: string,
  term: { id: string; cycleId: string; status: TermStatus } | null,
  now: Date | string,
): AdminDashboardWindowItem[] {
  return levels.map((level) => {
    const found = termId
      ? allWindows.find(
          (w) =>
            w.cycleId === cycleId &&
            w.termId === termId &&
            w.academicLevel === level,
        )
      : undefined;

    const presentation = getCaptureWindowPresentation(term, found, level, now);
    const status = presentation.effectiveStatus;

    return {
      id: found?.id ?? `unconfigured_${cycleId}_${termId ?? "none"}_${level}`,
      academicLevel: level,
      levelLabel: formatLevelDisplay(level),
      status,
      statusLabel: mapWindowStatusToSpanish(status),
      configuredStatus: presentation.configuredStatus,
      timingNote: presentation.timingNote,
      opensAt: found?.opensAt ?? null,
      closesAt: found?.closesAt ?? null,
      cycleName,
      termName,
    };
  });
}
