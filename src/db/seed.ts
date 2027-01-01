import { calculateFinalGrade } from "../domain/academic";
import type { AppDatabase } from "./client";
import {
  captureSubmissions,
  captureWindows,
  englishLevelEnrollments,
  englishLevels,
  gradeEntries,
  gradeScales,
  officialGroups,
  schoolCycles,
  students,
  subjects,
  teacherAssignments,
  teachers,
  terms,
  users,
} from "./schema";

const SEED_TIMESTAMP = "2026-01-15T10:00:00.000Z";

export type SeedSummary = {
  cycles: number;
  terms: number;
  gradeScales: number;
  captureWindows: number;
  users: number;
  teachers: number;
  officialGroups: number;
  students: number;
  subjects: number;
  englishLevels: number;
  englishLevelEnrollments: number;
  teacherAssignments: number;
  captureSubmissions: number;
  gradeEntries: number;
};

/**
 * Pobla la base de datos con datos 100 % ficticios, deterministas e idempotentes,
 * alineados estrictamente con docs/14-contrato-funcional-y-excel.md.
 */
export async function seedDatabase(db: AppDatabase): Promise<SeedSummary> {
  const seedCycles: (typeof schoolCycles.$inferInsert)[] = [
    {
      id: "cycle_2025_2026",
      name: "2025-2026",
      startYear: 2025,
      endYear: 2026,
      isActive: true,
    },
  ];

  const seedTerms: (typeof terms.$inferInsert)[] = [
    {
      id: "term_1",
      cycleId: "cycle_2025_2026",
      name: "I Trimestre",
      order: 1,
      status: "closed",
    },
    {
      id: "term_2",
      cycleId: "cycle_2025_2026",
      name: "II Trimestre",
      order: 2,
      status: "active",
    },
    {
      id: "term_3",
      cycleId: "cycle_2025_2026",
      name: "III Trimestre",
      order: 3,
      status: "locked",
    },
  ];

  const seedScales: (typeof gradeScales.$inferInsert)[] = [
    {
      id: "scale_secundaria",
      academicLevel: "secundaria",
      minGrade: 1,
      maxGrade: 10,
      decimalsAllowed: true,
      suspiciousLowThreshold: null,
    },
    {
      id: "scale_preparatoria",
      academicLevel: "preparatoria",
      minGrade: 0,
      maxGrade: 100,
      decimalsAllowed: true,
      suspiciousLowThreshold: 10,
    },
  ];

  const seedWindows: (typeof captureWindows.$inferInsert)[] = [
    {
      id: "win_t1_sec",
      cycleId: "cycle_2025_2026",
      termId: "term_1",
      academicLevel: "secundaria",
      status: "closed",
      opensAt: "2025-10-10T00:00:00.000Z",
      closesAt: "2025-10-25T23:59:59.000Z",
    },
    {
      id: "win_t1_prep",
      cycleId: "cycle_2025_2026",
      termId: "term_1",
      academicLevel: "preparatoria",
      status: "closed",
      opensAt: "2025-10-10T00:00:00.000Z",
      closesAt: "2025-10-25T23:59:59.000Z",
    },
    {
      id: "win_t2_sec",
      cycleId: "cycle_2025_2026",
      termId: "term_2",
      academicLevel: "secundaria",
      status: "locked",
      opensAt: "2026-12-15T00:00:00.000Z",
      closesAt: "2027-03-31T23:59:59.000Z",
    },
    {
      id: "win_t2_prep",
      cycleId: "cycle_2025_2026",
      termId: "term_2",
      academicLevel: "preparatoria",
      status: "active",
      opensAt: "2026-11-01T00:00:00.000Z",
      closesAt: "2027-03-31T23:59:59.000Z",
    },
    {
      id: "win_t3_sec",
      cycleId: "cycle_2025_2026",
      termId: "term_3",
      academicLevel: "secundaria",
      status: "locked",
      opensAt: null,
      closesAt: null,
    },
    {
      id: "win_t3_prep",
      cycleId: "cycle_2025_2026",
      termId: "term_3",
      academicLevel: "preparatoria",
      status: "locked",
      opensAt: null,
      closesAt: null,
    },
  ];

  const seedUsers: (typeof users.$inferInsert)[] = [
    {
      id: "user_admin_01",
      name: "Secretaría Académica Ficticia",
      email: "admin@demo.edugrade.local",
      passwordHash: "synthetic_placeholder_hash_admin_01",
      role: "admin",
      isActive: true,
      createdAt: SEED_TIMESTAMP,
    },
    {
      id: "user_teacher_01",
      name: "Docente Ficticio 01",
      email: "docente01@demo.edugrade.local",
      passwordHash: "synthetic_placeholder_hash_teacher_01",
      role: "teacher",
      isActive: true,
      createdAt: SEED_TIMESTAMP,
    },
    {
      id: "user_teacher_02",
      name: "Docente Ficticio 02",
      email: "docente02@demo.edugrade.local",
      passwordHash: "synthetic_placeholder_hash_teacher_02",
      role: "teacher",
      isActive: true,
      createdAt: SEED_TIMESTAMP,
    },
    {
      id: "user_teacher_03",
      name: "Docente Ficticio 03",
      email: "docente03@demo.edugrade.local",
      passwordHash: "synthetic_placeholder_hash_teacher_03",
      role: "teacher",
      isActive: true,
      createdAt: SEED_TIMESTAMP,
    },
    {
      id: "user_teacher_04",
      name: "Docente Ficticio 04",
      email: "docente04@demo.edugrade.local",
      passwordHash: "synthetic_placeholder_hash_teacher_04",
      role: "teacher",
      isActive: true,
      createdAt: SEED_TIMESTAMP,
    },
  ];

  const seedTeachers: (typeof teachers.$inferInsert)[] = [
    {
      id: "teacher_01",
      userId: "user_teacher_01",
      fullName: "Docente Ficticio 01",
      isActive: true,
    },
    {
      id: "teacher_02",
      userId: "user_teacher_02",
      fullName: "Docente Ficticio 02",
      isActive: true,
    },
    {
      id: "teacher_03",
      userId: "user_teacher_03",
      fullName: "Docente Ficticio 03",
      isActive: true,
    },
    {
      id: "teacher_04",
      userId: "user_teacher_04",
      fullName: "Docente Ficticio 04",
      isActive: true,
    },
  ];

  const seedGroups: (typeof officialGroups.$inferInsert)[] = [
    {
      id: "group_1a_sec",
      cycleId: "cycle_2025_2026",
      name: "1A",
      level: "secundaria",
      isActive: true,
    },
    {
      id: "group_2a_sec",
      cycleId: "cycle_2025_2026",
      name: "2A",
      level: "secundaria",
      isActive: true,
    },
    {
      id: "group_3a_sec",
      cycleId: "cycle_2025_2026",
      name: "3A",
      level: "secundaria",
      isActive: true,
    },
    {
      id: "group_1a_prep",
      cycleId: "cycle_2025_2026",
      name: "1A",
      level: "preparatoria",
      isActive: true,
    },
    {
      id: "group_2a_prep",
      cycleId: "cycle_2025_2026",
      name: "2A",
      level: "preparatoria",
      isActive: true,
    },
    {
      id: "group_3a_prep",
      cycleId: "cycle_2025_2026",
      name: "3A",
      level: "preparatoria",
      isActive: true,
    },
  ];

  const groupIdsInOrder = [
    "group_1a_sec",
    "group_2a_sec",
    "group_3a_sec",
    "group_1a_prep",
    "group_2a_prep",
    "group_3a_prep",
  ] as const;

  const seedStudents: (typeof students.$inferInsert)[] = [];
  let studentCounter = 1;
  for (const groupId of groupIdsInOrder) {
    for (let listNumber = 1; listNumber <= 3; listNumber += 1) {
      const padded3 = String(studentCounter).padStart(3, "0");
      const padded2 = String(studentCounter).padStart(2, "0");
      seedStudents.push({
        id: `student_${padded3}`,
        cycleId: "cycle_2025_2026",
        officialGroupId: groupId,
        listNumber,
        fullName: `Alumno ${padded2}`,
        curp: `CURP_FICT_${padded3}`,
        isActive: true,
      });
      studentCounter += 1;
    }
  }

  const seedSubjects: (typeof subjects.$inferInsert)[] = [
    {
      id: "subject_math_sec",
      name: "Matemáticas",
      level: "secundaria",
      isEnglish: false,
      sortOrder: 1,
      isActive: true,
    },
    {
      id: "subject_hist_sec",
      name: "Historia",
      level: "secundaria",
      isEnglish: false,
      sortOrder: 2,
      isActive: true,
    },
    {
      id: "subject_esp_sec",
      name: "Español",
      level: "secundaria",
      isEnglish: false,
      sortOrder: 3,
      isActive: true,
    },
    {
      id: "subject_eng_sec",
      name: "Inglés",
      level: "secundaria",
      isEnglish: true,
      sortOrder: 4,
      isActive: true,
    },
    {
      id: "subject_math_prep",
      name: "Matemáticas",
      level: "preparatoria",
      isEnglish: false,
      sortOrder: 1,
      isActive: true,
    },
    {
      id: "subject_hist_prep",
      name: "Historia",
      level: "preparatoria",
      isEnglish: false,
      sortOrder: 2,
      isActive: true,
    },
    {
      id: "subject_esp_prep",
      name: "Español",
      level: "preparatoria",
      isEnglish: false,
      sortOrder: 3,
      isActive: true,
    },
    {
      id: "subject_eng_prep",
      name: "Inglés",
      level: "preparatoria",
      isEnglish: true,
      sortOrder: 4,
      isActive: true,
    },
  ];

  const seedEnglishLevels: (typeof englishLevels.$inferInsert)[] = [
    {
      id: "english_level_sec_a",
      cycleId: "cycle_2025_2026",
      name: "Nivel Básico Secundaria",
      level: "secundaria",
      isActive: true,
    },
    {
      id: "english_level_sec_b",
      cycleId: "cycle_2025_2026",
      name: "Nivel Intermedio Secundaria",
      level: "secundaria",
      isActive: true,
    },
    {
      id: "english_level_prep_a",
      cycleId: "cycle_2025_2026",
      name: "Nivel Básico Preparatoria",
      level: "preparatoria",
      isActive: true,
    },
    {
      id: "english_level_prep_b",
      cycleId: "cycle_2025_2026",
      name: "Nivel Intermedio Preparatoria",
      level: "preparatoria",
      isActive: true,
    },
  ];

  // Secundaria: student_001..student_009 distribuidos transversalmente sin mezclar preparatoria
  const secLevelAStudents = [
    "student_001",
    "student_002",
    "student_004",
    "student_005",
    "student_007",
  ];
  const secLevelBStudents = [
    "student_003",
    "student_006",
    "student_008",
    "student_009",
  ];
  // Preparatoria: student_010..student_018 distribuidos transversalmente sin mezclar secundaria
  const prepLevelAStudents = [
    "student_010",
    "student_011",
    "student_013",
    "student_014",
    "student_016",
  ];
  const prepLevelBStudents = [
    "student_012",
    "student_015",
    "student_017",
    "student_018",
  ];

  const seedEnglishEnrollments: (typeof englishLevelEnrollments.$inferInsert)[] =
    [
      ...secLevelAStudents.map((studentId) => ({
        id: `enr_${studentId}`,
        cycleId: "cycle_2025_2026",
        englishLevelId: "english_level_sec_a",
        studentId,
        isActive: true,
      })),
      ...secLevelBStudents.map((studentId) => ({
        id: `enr_${studentId}`,
        cycleId: "cycle_2025_2026",
        englishLevelId: "english_level_sec_b",
        studentId,
        isActive: true,
      })),
      ...prepLevelAStudents.map((studentId) => ({
        id: `enr_${studentId}`,
        cycleId: "cycle_2025_2026",
        englishLevelId: "english_level_prep_a",
        studentId,
        isActive: true,
      })),
      ...prepLevelBStudents.map((studentId) => ({
        id: `enr_${studentId}`,
        cycleId: "cycle_2025_2026",
        englishLevelId: "english_level_prep_b",
        studentId,
        isActive: true,
      })),
    ];

  const secGroups = ["group_1a_sec", "group_2a_sec", "group_3a_sec"] as const;
  const prepGroups = [
    "group_1a_prep",
    "group_2a_prep",
    "group_3a_prep",
  ] as const;

  const seedAssignments: (typeof teacherAssignments.$inferInsert)[] = [
    // Secundaria ordinarias (teacher_01 y teacher_02)
    ...secGroups.map((groupId) => ({
      id: `asg_math_${groupId}`,
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_01",
      subjectId: "subject_math_sec",
      officialGroupId: groupId,
      englishLevelId: null,
      isActive: true,
    })),
    ...secGroups.map((groupId) => ({
      id: `asg_hist_${groupId}`,
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_02",
      subjectId: "subject_hist_sec",
      officialGroupId: groupId,
      englishLevelId: null,
      isActive: true,
    })),
    ...secGroups.map((groupId) => ({
      id: `asg_esp_${groupId}`,
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_01",
      subjectId: "subject_esp_sec",
      officialGroupId: groupId,
      englishLevelId: null,
      isActive: true,
    })),
    // Secundaria Inglés por niveles (teacher_04)
    {
      id: "asg_eng_sec_a",
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_04",
      subjectId: "subject_eng_sec",
      officialGroupId: null,
      englishLevelId: "english_level_sec_a",
      isActive: true,
    },
    {
      id: "asg_eng_sec_b",
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_04",
      subjectId: "subject_eng_sec",
      officialGroupId: null,
      englishLevelId: "english_level_sec_b",
      isActive: true,
    },
    // Preparatoria ordinarias (teacher_02 y teacher_03)
    ...prepGroups.map((groupId) => ({
      id: `asg_math_${groupId}`,
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_03",
      subjectId: "subject_math_prep",
      officialGroupId: groupId,
      englishLevelId: null,
      isActive: true,
    })),
    ...prepGroups.map((groupId) => ({
      id: `asg_hist_${groupId}`,
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_02",
      subjectId: "subject_hist_prep",
      officialGroupId: groupId,
      englishLevelId: null,
      isActive: true,
    })),
    ...prepGroups.map((groupId) => ({
      id: `asg_esp_${groupId}`,
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_03",
      subjectId: "subject_esp_prep",
      officialGroupId: groupId,
      englishLevelId: null,
      isActive: true,
    })),
    // Preparatoria Inglés por niveles (teacher_04)
    {
      id: "asg_eng_prep_a",
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_04",
      subjectId: "subject_eng_prep",
      officialGroupId: null,
      englishLevelId: "english_level_prep_a",
      isActive: true,
    },
    {
      id: "asg_eng_prep_b",
      cycleId: "cycle_2025_2026",
      teacherId: "teacher_04",
      subjectId: "subject_eng_prep",
      officialGroupId: null,
      englishLevelId: "english_level_prep_b",
      isActive: true,
    },
  ];

  const seedSubmissions: (typeof captureSubmissions.$inferInsert)[] = [
    {
      id: "subm_t2_math_group_1a_sec",
      cycleId: "cycle_2025_2026",
      termId: "term_2",
      assignmentId: "asg_math_group_1a_sec",
      status: "submitted",
      participationMax: 2,
      projectMax: 2.5,
      assignmentsMax: 2.5,
      examMax: 3,
      submittedAt: SEED_TIMESTAMP,
      submittedBy: "user_teacher_01",
      validatedAt: null,
      validatedBy: null,
      reviewNotes: null,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "subm_t2_eng_sec_a",
      cycleId: "cycle_2025_2026",
      termId: "term_2",
      assignmentId: "asg_eng_sec_a",
      status: "validated",
      participationMax: 2,
      projectMax: 2.5,
      assignmentsMax: 2.5,
      examMax: 3,
      submittedAt: SEED_TIMESTAMP,
      submittedBy: "user_teacher_04",
      validatedAt: SEED_TIMESTAMP,
      validatedBy: "user_admin_01",
      reviewNotes: null,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "subm_t2_math_group_1a_prep",
      cycleId: "cycle_2025_2026",
      termId: "term_2",
      assignmentId: "asg_math_group_1a_prep",
      status: "submitted",
      participationMax: 25,
      projectMax: 25,
      assignmentsMax: 25,
      examMax: 25,
      submittedAt: SEED_TIMESTAMP,
      submittedBy: "user_teacher_03",
      validatedAt: null,
      validatedBy: null,
      reviewNotes: null,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "subm_t2_eng_prep_a",
      cycleId: "cycle_2025_2026",
      termId: "term_2",
      assignmentId: "asg_eng_prep_a",
      status: "validated",
      participationMax: 25,
      projectMax: 25,
      assignmentsMax: 25,
      examMax: 25,
      submittedAt: SEED_TIMESTAMP,
      submittedBy: "user_teacher_04",
      validatedAt: SEED_TIMESTAMP,
      validatedBy: "user_admin_01",
      reviewNotes: null,
      updatedAt: SEED_TIMESTAMP,
    },
  ];

  const studentGroupById = new Map(
    seedStudents.map((s) => [s.id, s.officialGroupId]),
  );

  function buildSeededGrade(params: {
    id: string;
    submissionId: string;
    studentId: string;
    subjectId: string;
    teacherId: string;
    englishLevelId: string | null;
    absences: number;
    participation: number;
    project: number;
    assignments: number;
    exam: number;
    status: "ready" | "validated";
  }): typeof gradeEntries.$inferInsert {
    const officialGroupId = studentGroupById.get(params.studentId);
    if (!officialGroupId) {
      throw new Error(`Alumno semilla desconocido: ${params.studentId}`);
    }

    const finalGrade = calculateFinalGrade({
      participation: params.participation,
      project: params.project,
      assignments: params.assignments,
      exam: params.exam,
    });

    return {
      id: params.id,
      submissionId: params.submissionId,
      cycleId: "cycle_2025_2026",
      termId: "term_2",
      studentId: params.studentId,
      officialGroupId,
      subjectId: params.subjectId,
      teacherId: params.teacherId,
      englishLevelId: params.englishLevelId,
      absences: params.absences,
      participation: params.participation,
      project: params.project,
      assignments: params.assignments,
      exam: params.exam,
      finalGrade,
      scaleConfirmed: false,
      status: params.status,
      capturedAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    };
  }

  const seedGrades: (typeof gradeEntries.$inferInsert)[] = [
    // Secundaria Matemáticas 1A (escala 1-10 exacta con V08)
    buildSeededGrade({
      id: "grade_t2_math_stu_001",
      submissionId: "subm_t2_math_group_1a_sec",
      studentId: "student_001",
      subjectId: "subject_math_sec",
      teacherId: "teacher_01",
      englishLevelId: null,
      absences: 0,
      participation: 2,
      project: 2.5,
      assignments: 2.5,
      exam: 2.5,
      status: "ready",
    }),
    buildSeededGrade({
      id: "grade_t2_math_stu_002",
      submissionId: "subm_t2_math_group_1a_sec",
      studentId: "student_002",
      subjectId: "subject_math_sec",
      teacherId: "teacher_01",
      englishLevelId: null,
      absences: 1,
      participation: 1.5,
      project: 2,
      assignments: 2.5,
      exam: 2.5,
      status: "ready",
    }),
    buildSeededGrade({
      id: "grade_t2_math_stu_003",
      submissionId: "subm_t2_math_group_1a_sec",
      studentId: "student_003",
      subjectId: "subject_math_sec",
      teacherId: "teacher_01",
      englishLevelId: null,
      absences: 2,
      participation: 1.5,
      project: 2,
      assignments: 2,
      exam: 2.5,
      status: "ready",
    }),

    // Secundaria Inglés Nivel A (alumnos de 1A, 2A y 3A conservando su officialGroupId)
    buildSeededGrade({
      id: "grade_t2_eng_stu_001",
      submissionId: "subm_t2_eng_sec_a",
      studentId: "student_001",
      subjectId: "subject_eng_sec",
      teacherId: "teacher_04",
      englishLevelId: "english_level_sec_a",
      absences: 0,
      participation: 2,
      project: 2.5,
      assignments: 2.5,
      exam: 2,
      status: "validated",
    }),
    buildSeededGrade({
      id: "grade_t2_eng_stu_002",
      submissionId: "subm_t2_eng_sec_a",
      studentId: "student_002",
      subjectId: "subject_eng_sec",
      teacherId: "teacher_04",
      englishLevelId: "english_level_sec_a",
      absences: 0,
      participation: 2,
      project: 2,
      assignments: 2,
      exam: 2,
      status: "validated",
    }),
    buildSeededGrade({
      id: "grade_t2_eng_stu_004",
      submissionId: "subm_t2_eng_sec_a",
      studentId: "student_004",
      subjectId: "subject_eng_sec",
      teacherId: "teacher_04",
      englishLevelId: "english_level_sec_a",
      absences: 1,
      participation: 2,
      project: 2.5,
      assignments: 2.5,
      exam: 2.5,
      status: "validated",
    }),
    buildSeededGrade({
      id: "grade_t2_eng_stu_005",
      submissionId: "subm_t2_eng_sec_a",
      studentId: "student_005",
      subjectId: "subject_eng_sec",
      teacherId: "teacher_04",
      englishLevelId: "english_level_sec_a",
      absences: 0,
      participation: 1.5,
      project: 2,
      assignments: 2,
      exam: 2,
      status: "validated",
    }),
    buildSeededGrade({
      id: "grade_t2_eng_stu_007",
      submissionId: "subm_t2_eng_sec_a",
      studentId: "student_007",
      subjectId: "subject_eng_sec",
      teacherId: "teacher_04",
      englishLevelId: "english_level_sec_a",
      absences: 2,
      participation: 2,
      project: 2.5,
      assignments: 2.5,
      exam: 3,
      status: "validated",
    }),

    // Preparatoria Matemáticas 1A (escala 0-100 exacta con V08)
    buildSeededGrade({
      id: "grade_t2_math_stu_010",
      submissionId: "subm_t2_math_group_1a_prep",
      studentId: "student_010",
      subjectId: "subject_math_prep",
      teacherId: "teacher_03",
      englishLevelId: null,
      absences: 0,
      participation: 18,
      project: 21,
      assignments: 22,
      exam: 24,
      status: "ready",
    }),
    buildSeededGrade({
      id: "grade_t2_math_stu_011",
      submissionId: "subm_t2_math_group_1a_prep",
      studentId: "student_011",
      subjectId: "subject_math_prep",
      teacherId: "teacher_03",
      englishLevelId: null,
      absences: 1,
      participation: 20,
      project: 24,
      assignments: 23,
      exam: 25,
      status: "ready",
    }),
    buildSeededGrade({
      id: "grade_t2_math_stu_012",
      submissionId: "subm_t2_math_group_1a_prep",
      studentId: "student_012",
      subjectId: "subject_math_prep",
      teacherId: "teacher_03",
      englishLevelId: null,
      absences: 3,
      participation: 15,
      project: 20,
      assignments: 18,
      exam: 22,
      status: "ready",
    }),

    // Preparatoria Inglés Nivel A (alumnos de 1A, 2A y 3A conservando su officialGroupId)
    buildSeededGrade({
      id: "grade_t2_eng_stu_010",
      submissionId: "subm_t2_eng_prep_a",
      studentId: "student_010",
      subjectId: "subject_eng_prep",
      teacherId: "teacher_04",
      englishLevelId: "english_level_prep_a",
      absences: 0,
      participation: 20,
      project: 22,
      assignments: 23,
      exam: 25,
      status: "validated",
    }),
    buildSeededGrade({
      id: "grade_t2_eng_stu_011",
      submissionId: "subm_t2_eng_prep_a",
      studentId: "student_011",
      subjectId: "subject_eng_prep",
      teacherId: "teacher_04",
      englishLevelId: "english_level_prep_a",
      absences: 1,
      participation: 18,
      project: 20,
      assignments: 22,
      exam: 24,
      status: "validated",
    }),
    buildSeededGrade({
      id: "grade_t2_eng_stu_013",
      submissionId: "subm_t2_eng_prep_a",
      studentId: "student_013",
      subjectId: "subject_eng_prep",
      teacherId: "teacher_04",
      englishLevelId: "english_level_prep_a",
      absences: 0,
      participation: 22,
      project: 24,
      assignments: 24,
      exam: 25,
      status: "validated",
    }),
    buildSeededGrade({
      id: "grade_t2_eng_stu_014",
      submissionId: "subm_t2_eng_prep_a",
      studentId: "student_014",
      subjectId: "subject_eng_prep",
      teacherId: "teacher_04",
      englishLevelId: "english_level_prep_a",
      absences: 2,
      participation: 16,
      project: 20,
      assignments: 20,
      exam: 22,
      status: "validated",
    }),
    buildSeededGrade({
      id: "grade_t2_eng_stu_016",
      submissionId: "subm_t2_eng_prep_a",
      studentId: "student_016",
      subjectId: "subject_eng_prep",
      teacherId: "teacher_04",
      englishLevelId: "english_level_prep_a",
      absences: 0,
      participation: 19,
      project: 22,
      assignments: 21,
      exam: 24,
      status: "validated",
    }),
  ];

  await db.transaction(async (tx) => {
    await tx.insert(schoolCycles).values(seedCycles).onConflictDoNothing();
    await tx.insert(terms).values(seedTerms).onConflictDoNothing();
    await tx.insert(gradeScales).values(seedScales).onConflictDoNothing();
    await tx.insert(captureWindows).values(seedWindows).onConflictDoNothing();
    await tx.insert(users).values(seedUsers).onConflictDoNothing();
    await tx.insert(teachers).values(seedTeachers).onConflictDoNothing();
    await tx.insert(officialGroups).values(seedGroups).onConflictDoNothing();
    await tx.insert(students).values(seedStudents).onConflictDoNothing();
    await tx.insert(subjects).values(seedSubjects).onConflictDoNothing();
    await tx
      .insert(englishLevels)
      .values(seedEnglishLevels)
      .onConflictDoNothing();
    await tx
      .insert(englishLevelEnrollments)
      .values(seedEnglishEnrollments)
      .onConflictDoNothing();
    await tx
      .insert(teacherAssignments)
      .values(seedAssignments)
      .onConflictDoNothing();
    await tx
      .insert(captureSubmissions)
      .values(seedSubmissions)
      .onConflictDoNothing();
    await tx.insert(gradeEntries).values(seedGrades).onConflictDoNothing();
  });

  return {
    cycles: seedCycles.length,
    terms: seedTerms.length,
    gradeScales: seedScales.length,
    captureWindows: seedWindows.length,
    users: seedUsers.length,
    teachers: seedTeachers.length,
    officialGroups: seedGroups.length,
    students: seedStudents.length,
    subjects: seedSubjects.length,
    englishLevels: seedEnglishLevels.length,
    englishLevelEnrollments: seedEnglishEnrollments.length,
    teacherAssignments: seedAssignments.length,
    captureSubmissions: seedSubmissions.length,
    gradeEntries: seedGrades.length,
  };
}
