import { eq } from "drizzle-orm";
import type {
  AcademicLevel,
  CaptureSubmissionStatus,
  CaptureWindowStatus,
} from "@/domain/academic";
import {
  teachers,
  type AppDatabase,
  type CaptureWindowSpanishLabel,
} from "@/db";

export type TeacherPortalAssignmentItem = {
  assignmentId: string;
  subjectId: string;
  subjectName: string;
  isEnglish: boolean;
  academicLevel: AcademicLevel;
  levelLabel: "Secundaria" | "Preparatoria";
  targetLabel: string;
  expectedStudentsCount: number;
  windowStatus: CaptureWindowStatus;
  windowStatusLabel: CaptureWindowSpanishLabel;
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
  }>;
  assignments: TeacherPortalAssignmentItem[];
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
): Promise<TeacherPortalData | null> {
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
        },
        {
          academicLevel: "preparatoria",
          levelLabel: "Preparatoria",
          status: "locked",
          statusLabel: "Bloqueada",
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

  const windowByLevel = new Map<AcademicLevel, CaptureWindowStatus>();
  const captureWindows = orderedLevels.map((level) => {
    const found = referenceTerm
      ? allWindows.find(
          (w) =>
            w.cycleId === activeCycle.id &&
            w.termId === referenceTerm.id &&
            w.academicLevel === level,
        )
      : undefined;
    const status: CaptureWindowStatus = found?.status ?? "locked";
    windowByLevel.set(level, status);
    return {
      academicLevel: level,
      levelLabel:
        level === "secundaria"
          ? ("Secundaria" as const)
          : ("Preparatoria" as const),
      status,
      statusLabel: mapWindowLabel(status),
    };
  });

  const groupById = new Map(allGroups.map((g) => [g.id, g]));
  const subjectById = new Map(allSubjects.map((s) => [s.id, s]));
  const englishLevelById = new Map(allEnglishLevels.map((el) => [el.id, el]));

  const activeStudentsByGroupId = new Map<string, number>();
  const activeStudentIds = new Set<string>();
  for (const student of allStudents) {
    const group = groupById.get(student.officialGroupId);
    if (
      student.cycleId === activeCycle.id &&
      student.isActive &&
      group?.isActive
    ) {
      activeStudentIds.add(student.id);
      activeStudentsByGroupId.set(
        student.officialGroupId,
        (activeStudentsByGroupId.get(student.officialGroupId) ?? 0) + 1,
      );
    }
  }

  const activeStudentsByEnglishLevelId = new Map<string, number>();
  for (const enr of allEnrollments) {
    if (
      enr.cycleId === activeCycle.id &&
      enr.isActive &&
      activeStudentIds.has(enr.studentId)
    ) {
      activeStudentsByEnglishLevelId.set(
        enr.englishLevelId,
        (activeStudentsByEnglishLevelId.get(enr.englishLevelId) ?? 0) + 1,
      );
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
      let expectedStudentsCount = 0;

      if (!subject.isEnglish) {
        const group = asg.officialGroupId
          ? groupById.get(asg.officialGroupId)
          : undefined;
        if (!group?.isActive) {
          return [];
        }
        targetLabel = `${group.name} ${levelLabel}`;
        expectedStudentsCount = activeStudentsByGroupId.get(group.id) ?? 0;
      } else {
        const engLevel = asg.englishLevelId
          ? englishLevelById.get(asg.englishLevelId)
          : undefined;
        if (!engLevel?.isActive) {
          return [];
        }
        targetLabel = engLevel.name;
        expectedStudentsCount =
          activeStudentsByEnglishLevelId.get(engLevel.id) ?? 0;
      }

      const windowStatus = windowByLevel.get(academicLevel) ?? "locked";
      const submission = submissionByAssignmentId.get(asg.id);
      const submissionStatus: CaptureSubmissionStatus | "none" =
        submission?.status ?? "none";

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
          windowStatus,
          windowStatusLabel: mapWindowLabel(windowStatus),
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
