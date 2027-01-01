import { eq } from "drizzle-orm";
import {
  evaluateCaptureWindowAccess,
  type AcademicLevel,
  type CaptureSubmissionStatus,
  type CaptureWindowStatus,
} from "@/domain/academic";
import type { CaptureWindowSpanishLabel } from "@/db/admin-dashboard";
import type { AppDatabase } from "@/db/client";
import { teachers } from "@/db/schema";

export type TeacherPortalAssignmentItem = {
  assignmentId: string;
  subjectId: string;
  subjectName: string;
  isEnglish: boolean;
  academicLevel: AcademicLevel;
  levelLabel: "Secundaria" | "Preparatoria";
  targetLabel: string;
  expectedStudentsCount: number;
  capturedStudentsCount: number;
  draftEntriesCount: number;
  windowStatus: CaptureWindowStatus;
  windowStatusLabel: CaptureWindowSpanishLabel;
  opensAt: string | null;
  closesAt: string | null;
  canEditCapture: boolean;
  captureBlockReason: string | null;
  scaleLabel: "1 a 10" | "0 a 100";
  submissionStatus: CaptureSubmissionStatus | "none";
  submissionStatusLabel: string;
};

export type TeacherPortalData = {
  teacher: {
    id: string;
    userId: string;
    fullName: string;
  };
  cycle: {
    id: string;
    name: string;
  } | null;
  referenceTerm: {
    id: string;
    name: string;
  } | null;
  captureWindows: Array<{
    academicLevel: AcademicLevel;
    levelLabel: "Secundaria" | "Preparatoria";
    status: CaptureWindowStatus;
    statusLabel: CaptureWindowSpanishLabel;
    opensAt?: string | null;
    closesAt?: string | null;
    windowTimingNote?: string | null;
  }>;
  assignments: TeacherPortalAssignmentItem[];
};

export type GetAuthenticatedTeacherPortalOptions = {
  now?: Date | string;
};

function mapWindowLabel(status: CaptureWindowStatus): CaptureWindowSpanishLabel {
  if (status === "active") return "Activa";
  if (status === "closed") return "Cerrada";
  return "Bloqueada";
}

function mapSubmissionLabel(status: CaptureSubmissionStatus | "none"): string {
  switch (status) {
    case "validated":
      return "Validada";
    case "submitted":
      return "Enviada por revisar";
    case "correction_requested":
      return "Corrección solicitada";
    case "draft":
      return "En borrador";
    case "pending":
    case "none":
    default:
      return "Sin envío registrado";
  }
}

export async function getAuthenticatedTeacherPortalData(
  db: AppDatabase,
  userId: string,
  options?: GetAuthenticatedTeacherPortalOptions,
): Promise<TeacherPortalData | null> {
  const now = options?.now ?? new Date();

  const teacherRow = await db.query.teachers.findFirst({
    where: eq(teachers.userId, userId),
  });

  if (!teacherRow || !teacherRow.isActive) {
    return null;
  }

  const allCycles = await db.query.schoolCycles.findMany();
  if (allCycles.length === 0) {
    return {
      teacher: {
        id: teacherRow.id,
        userId: teacherRow.userId,
        fullName: teacherRow.fullName,
      },
      cycle: null,
      referenceTerm: null,
      captureWindows: [
        {
          academicLevel: "secundaria",
          levelLabel: "Secundaria",
          status: "locked",
          statusLabel: "Bloqueada",
          opensAt: null,
          closesAt: null,
          windowTimingNote: null,
        },
        {
          academicLevel: "preparatoria",
          levelLabel: "Preparatoria",
          status: "locked",
          statusLabel: "Bloqueada",
          opensAt: null,
          closesAt: null,
          windowTimingNote: null,
        },
      ],
      assignments: [],
    };
  }

  const activeCycle = allCycles.find((c) => c.isActive) ?? allCycles[0];

  const [
    allTerms,
    allWindows,
    allGroups,
    allStudents,
    allSubjects,
    allEnglishLevels,
    allEnrollments,
    teacherAssignmentRows,
    allSubmissions,
    allGradeEntries,
  ] = await Promise.all([
    db.query.terms.findMany(),
    db.query.captureWindows.findMany(),
    db.query.officialGroups.findMany(),
    db.query.students.findMany(),
    db.query.subjects.findMany(),
    db.query.englishLevels.findMany(),
    db.query.englishLevelEnrollments.findMany(),
    db.query.teacherAssignments.findMany(),
    db.query.captureSubmissions.findMany(),
    db.query.gradeEntries.findMany(),
  ]);

  const cycleTerms = allTerms
    .filter((t) => t.cycleId === activeCycle.id)
    .sort((a, b) => a.order - b.order);

  const referenceTerm =
    cycleTerms.find((t) => t.status === "active") ?? cycleTerms[0] ?? null;

  const orderedLevels: readonly AcademicLevel[] = [
    "secundaria",
    "preparatoria",
  ];

  const rawWindowRowByLevel = new Map<
    AcademicLevel,
    (typeof allWindows)[number] | undefined
  >();
  const effectiveWindowStatusByLevel = new Map<
    AcademicLevel,
    CaptureWindowStatus
  >();

  const captureWindows = orderedLevels.map((level) => {
    const found = referenceTerm
      ? allWindows.find(
          (w) =>
            w.cycleId === activeCycle.id &&
            w.termId === referenceTerm.id &&
            w.academicLevel === level,
        )
      : undefined;
    rawWindowRowByLevel.set(level, found);

    let effectiveStatus: CaptureWindowStatus = "locked";
    let windowTimingNote: string | null = null;

    if (referenceTerm && found) {
      const access = evaluateCaptureWindowAccess({
        term: referenceTerm,
        captureWindow: found,
        academicLevel: level,
        now,
        submissionStatus: "pending",
      });

      if (access.canCapture) {
        effectiveStatus = "active";
      } else {
        const isClosedState =
          referenceTerm.status === "closed" ||
          found.status === "closed" ||
          access.issues.some(
            (issue) => issue.code === "V29" && issue.field === "closesAt",
          );
        effectiveStatus = isClosedState ? "closed" : "locked";
        if (found.status === "active") {
          windowTimingNote = access.message;
        }
      }
    } else if (referenceTerm?.status === "closed") {
      effectiveStatus = "closed";
    }

    effectiveWindowStatusByLevel.set(level, effectiveStatus);

    return {
      academicLevel: level,
      levelLabel:
        level === "secundaria"
          ? ("Secundaria" as const)
          : ("Preparatoria" as const),
      status: effectiveStatus,
      statusLabel: mapWindowLabel(effectiveStatus),
      opensAt: found?.opensAt ?? null,
      closesAt: found?.closesAt ?? null,
      windowTimingNote,
    };
  });

  const groupById = new Map(allGroups.map((g) => [g.id, g]));
  const subjectById = new Map(allSubjects.map((s) => [s.id, s]));
  const englishLevelById = new Map(allEnglishLevels.map((el) => [el.id, el]));

  const activeStudentIdSetByGroupId = new Map<string, Set<string>>();
  const activeStudentIds = new Set<string>();
  for (const student of allStudents) {
    const group = groupById.get(student.officialGroupId);
    if (
      student.cycleId === activeCycle.id &&
      student.isActive &&
      group?.isActive
    ) {
      activeStudentIds.add(student.id);
      let groupSet = activeStudentIdSetByGroupId.get(student.officialGroupId);
      if (!groupSet) {
        groupSet = new Set<string>();
        activeStudentIdSetByGroupId.set(student.officialGroupId, groupSet);
      }
      groupSet.add(student.id);
    }
  }

  const activeStudentIdSetByEnglishLevelId = new Map<string, Set<string>>();
  for (const enr of allEnrollments) {
    if (
      enr.cycleId === activeCycle.id &&
      enr.isActive &&
      activeStudentIds.has(enr.studentId)
    ) {
      let levelSet = activeStudentIdSetByEnglishLevelId.get(enr.englishLevelId);
      if (!levelSet) {
        levelSet = new Set<string>();
        activeStudentIdSetByEnglishLevelId.set(enr.englishLevelId, levelSet);
      }
      levelSet.add(enr.studentId);
    }
  }

  const submissionByAssignmentId = new Map(
    allSubmissions
      .filter(
        (subm) =>
          subm.cycleId === activeCycle.id &&
          referenceTerm !== null &&
          subm.termId === referenceTerm.id,
      )
      .map((subm) => [subm.assignmentId, subm]),
  );

  const gradesBySubmissionId = new Map<
    string,
    Array<(typeof allGradeEntries)[number]>
  >();
  for (const entry of allGradeEntries) {
    let list = gradesBySubmissionId.get(entry.submissionId);
    if (!list) {
      list = [];
      gradesBySubmissionId.set(entry.submissionId, list);
    }
    list.push(entry);
  }

  const assignments: TeacherPortalAssignmentItem[] = teacherAssignmentRows
    .filter(
      (asg) =>
        asg.cycleId === activeCycle.id &&
        asg.teacherId === teacherRow.id &&
        asg.isActive,
    )
    .flatMap((asg) => {
      const subject = subjectById.get(asg.subjectId);
      if (!subject?.isActive) {
        return [];
      }

      const academicLevel = subject.level;
      const levelLabel: "Secundaria" | "Preparatoria" =
        academicLevel === "secundaria" ? "Secundaria" : "Preparatoria";

      let targetLabel: string;
      let expectedStudentIdSet: Set<string>;

      if (!subject.isEnglish) {
        const group = asg.officialGroupId
          ? groupById.get(asg.officialGroupId)
          : undefined;
        if (!group?.isActive) {
          return [];
        }
        targetLabel = `${group.name} ${levelLabel}`;
        expectedStudentIdSet =
          activeStudentIdSetByGroupId.get(group.id) ?? new Set<string>();
      } else {
        const engLevel = asg.englishLevelId
          ? englishLevelById.get(asg.englishLevelId)
          : undefined;
        if (!engLevel?.isActive) {
          return [];
        }
        targetLabel = engLevel.name;
        expectedStudentIdSet =
          activeStudentIdSetByEnglishLevelId.get(engLevel.id) ??
          new Set<string>();
      }

      const expectedStudentsCount = expectedStudentIdSet.size;
      const rawWindow = rawWindowRowByLevel.get(academicLevel);
      const windowStatus =
        effectiveWindowStatusByLevel.get(academicLevel) ?? "locked";
      const submission = submissionByAssignmentId.get(asg.id);
      const submissionStatus: CaptureSubmissionStatus | "none" =
        submission?.status ?? "none";

      let canEditCapture = false;
      let captureBlockReason: string | null =
        "No existe trimestre activo configurado.";

      if (referenceTerm) {
        const assignmentAccess = evaluateCaptureWindowAccess({
          term: referenceTerm,
          captureWindow: rawWindow,
          academicLevel,
          now,
          submissionStatus: submission?.status ?? "pending",
        });
        canEditCapture = assignmentAccess.canCapture;
        captureBlockReason = assignmentAccess.canCapture
          ? null
          : assignmentAccess.message;
      }

      const submissionGrades = submission
        ? (gradesBySubmissionId.get(submission.id) ?? []).filter((entry) =>
            expectedStudentIdSet.has(entry.studentId),
          )
        : [];
      const draftEntriesCount = submissionGrades.length;
      const capturedStudentsCount = submissionGrades.filter(
        (entry) =>
          entry.finalGrade !== null &&
          entry.status !== "pending" &&
          entry.status !== "error",
      ).length;

      return [
        {
          assignmentId: asg.id,
          subjectId: subject.id,
          subjectName: subject.name,
          isEnglish: subject.isEnglish,
          academicLevel,
          levelLabel,
          targetLabel,
          expectedStudentsCount,
          capturedStudentsCount,
          draftEntriesCount,
          windowStatus,
          windowStatusLabel: mapWindowLabel(windowStatus),
          opensAt: rawWindow?.opensAt ?? null,
          closesAt: rawWindow?.closesAt ?? null,
          canEditCapture,
          captureBlockReason,
          scaleLabel:
            academicLevel === "secundaria"
              ? ("1 a 10" as const)
              : ("0 a 100" as const),
          submissionStatus,
          submissionStatusLabel: mapSubmissionLabel(submissionStatus),
        },
      ];
    })
    .sort((a, b) => {
      if (a.academicLevel !== b.academicLevel) {
        return a.academicLevel === "secundaria" ? -1 : 1;
      }
      const targetCmp = a.targetLabel.localeCompare(b.targetLabel, "es");
      if (targetCmp !== 0) {
        return targetCmp;
      }
      return a.subjectName.localeCompare(b.subjectName, "es");
    });

  return {
    teacher: {
      id: teacherRow.id,
      userId: teacherRow.userId,
      fullName: teacherRow.fullName,
    },
    cycle: {
      id: activeCycle.id,
      name: activeCycle.name,
    },
    referenceTerm: referenceTerm
      ? {
          id: referenceTerm.id,
          name: referenceTerm.name,
        }
      : null,
    captureWindows,
    assignments,
  };
}
