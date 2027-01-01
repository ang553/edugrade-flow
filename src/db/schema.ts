import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const USER_ROLES = ["admin", "teacher"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ACADEMIC_LEVELS = ["secundaria", "preparatoria"] as const;
export const WINDOW_AND_TERM_STATUSES = [
  "locked",
  "active",
  "closed",
] as const;
export const CAPTURE_SUBMISSION_STATUSES = [
  "pending",
  "draft",
  "submitted",
  "correction_requested",
  "validated",
] as const;
export const GRADE_ENTRY_STATUSES = [
  "pending",
  "scale_warning",
  "error",
  "duplicate",
  "ready",
  "validated",
  "corrected",
] as const;

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: integer("email_verified", { mode: "boolean" })
      .notNull()
      .default(false),
    image: text("image"),
    passwordHash: text("password_hash"),
    role: text("role", { enum: USER_ROLES }).notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    banned: integer("banned", { mode: "boolean" }).notNull().default(false),
    banReason: text("ban_reason"),
    banExpires: text("ban_expires"),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .default("1970-01-01T00:00:00.000Z")
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    check("users_role_check", sql`${t.role} IN ('admin', 'teacher')`),
    check("users_is_active_check", sql`${t.isActive} IN (0, 1)`),
  ],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: text("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    impersonatedBy: text("impersonated_by"),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const accounts = sqliteTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: text("access_token_expires_at"),
    refreshTokenExpiresAt: text("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    index("accounts_user_id_idx").on(t.userId),
    uniqueIndex("accounts_provider_account_uidx").on(
      t.providerId,
      t.accountId,
    ),
  ],
);

export const verifications = sqliteTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

export const schoolCycles = sqliteTable(
  "school_cycles",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull().unique(),
    startYear: integer("start_year").notNull(),
    endYear: integer("end_year").notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    check("school_cycles_years_check", sql`${t.endYear} >= ${t.startYear}`),
  ],
);

export const terms = sqliteTable(
  "terms",
  {
    id: text("id").primaryKey(),
    cycleId: text("cycle_id")
      .notNull()
      .references(() => schoolCycles.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    order: integer("order").notNull(),
    status: text("status", { enum: WINDOW_AND_TERM_STATUSES }).notNull(),
  },
  (t) => [
    uniqueIndex("terms_cycle_order_uidx").on(t.cycleId, t.order),
    uniqueIndex("terms_cycle_name_uidx").on(t.cycleId, t.name),
    check("terms_order_check", sql`${t.order} IN (1, 2, 3)`),
    check(
      "terms_status_check",
      sql`${t.status} IN ('locked', 'active', 'closed')`,
    ),
  ],
);

export const captureWindows = sqliteTable(
  "capture_windows",
  {
    id: text("id").primaryKey(),
    cycleId: text("cycle_id")
      .notNull()
      .references(() => schoolCycles.id, { onDelete: "restrict" }),
    termId: text("term_id")
      .notNull()
      .references(() => terms.id, { onDelete: "restrict" }),
    academicLevel: text("academic_level", { enum: ACADEMIC_LEVELS }).notNull(),
    status: text("status", { enum: WINDOW_AND_TERM_STATUSES }).notNull(),
    opensAt: text("opens_at"),
    closesAt: text("closes_at"),
  },
  (t) => [
    uniqueIndex("capture_windows_cycle_term_level_uidx").on(
      t.cycleId,
      t.termId,
      t.academicLevel,
    ),
    check(
      "capture_windows_level_check",
      sql`${t.academicLevel} IN ('secundaria', 'preparatoria')`,
    ),
    check(
      "capture_windows_status_check",
      sql`${t.status} IN ('locked', 'active', 'closed')`,
    ),
  ],
);

export const gradeScales = sqliteTable(
  "grade_scales",
  {
    id: text("id").primaryKey(),
    academicLevel: text("academic_level", { enum: ACADEMIC_LEVELS })
      .notNull()
      .unique(),
    minGrade: real("min_grade").notNull(),
    maxGrade: real("max_grade").notNull(),
    decimalsAllowed: integer("decimals_allowed", { mode: "boolean" })
      .notNull()
      .default(true),
    suspiciousLowThreshold: real("suspicious_low_threshold"),
  },
  (t) => [
    check(
      "grade_scales_level_check",
      sql`${t.academicLevel} IN ('secundaria', 'preparatoria')`,
    ),
    check("grade_scales_range_check", sql`${t.maxGrade} > ${t.minGrade}`),
  ],
);

export const officialGroups = sqliteTable(
  "official_groups",
  {
    id: text("id").primaryKey(),
    cycleId: text("cycle_id")
      .notNull()
      .references(() => schoolCycles.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    level: text("level", { enum: ACADEMIC_LEVELS }).notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    uniqueIndex("official_groups_cycle_name_level_uidx").on(
      t.cycleId,
      t.name,
      t.level,
    ),
    check(
      "official_groups_level_check",
      sql`${t.level} IN ('secundaria', 'preparatoria')`,
    ),
  ],
);

export const students = sqliteTable(
  "students",
  {
    id: text("id").primaryKey(),
    cycleId: text("cycle_id")
      .notNull()
      .references(() => schoolCycles.id, { onDelete: "restrict" }),
    officialGroupId: text("official_group_id")
      .notNull()
      .references(() => officialGroups.id, { onDelete: "restrict" }),
    listNumber: integer("list_number").notNull(),
    fullName: text("full_name").notNull(),
    curp: text("curp"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    uniqueIndex("students_group_list_number_uidx").on(
      t.officialGroupId,
      t.listNumber,
    ),
    check("students_list_number_check", sql`${t.listNumber} >= 1`),
  ],
);

export const teachers = sqliteTable("teachers", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "restrict" }),
  fullName: text("full_name").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

export const subjects = sqliteTable(
  "subjects",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    level: text("level", { enum: ACADEMIC_LEVELS }).notNull(),
    isEnglish: integer("is_english", { mode: "boolean" })
      .notNull()
      .default(false),
    sortOrder: integer("sort_order").notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    uniqueIndex("subjects_name_level_uidx").on(t.name, t.level),
    check(
      "subjects_level_check",
      sql`${t.level} IN ('secundaria', 'preparatoria')`,
    ),
  ],
);

export const englishLevels = sqliteTable(
  "english_levels",
  {
    id: text("id").primaryKey(),
    cycleId: text("cycle_id")
      .notNull()
      .references(() => schoolCycles.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    level: text("level", { enum: ACADEMIC_LEVELS }).notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    uniqueIndex("english_levels_cycle_name_level_uidx").on(
      t.cycleId,
      t.name,
      t.level,
    ),
    check(
      "english_levels_level_check",
      sql`${t.level} IN ('secundaria', 'preparatoria')`,
    ),
  ],
);

export const englishLevelEnrollments = sqliteTable(
  "english_level_enrollments",
  {
    id: text("id").primaryKey(),
    cycleId: text("cycle_id")
      .notNull()
      .references(() => schoolCycles.id, { onDelete: "restrict" }),
    englishLevelId: text("english_level_id")
      .notNull()
      .references(() => englishLevels.id, { onDelete: "restrict" }),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    uniqueIndex("english_enrollments_active_student_uidx")
      .on(t.cycleId, t.studentId)
      .where(sql`${t.isActive} = 1`),
  ],
);

export const teacherAssignments = sqliteTable(
  "teacher_assignments",
  {
    id: text("id").primaryKey(),
    cycleId: text("cycle_id")
      .notNull()
      .references(() => schoolCycles.id, { onDelete: "restrict" }),
    teacherId: text("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "restrict" }),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    officialGroupId: text("official_group_id").references(
      () => officialGroups.id,
      { onDelete: "restrict" },
    ),
    englishLevelId: text("english_level_id").references(
      () => englishLevels.id,
      { onDelete: "restrict" },
    ),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    check(
      "teacher_assignments_xor_check",
      sql`((${t.officialGroupId} IS NOT NULL AND ${t.englishLevelId} IS NULL) OR (${t.officialGroupId} IS NULL AND ${t.englishLevelId} IS NOT NULL))`,
    ),
    uniqueIndex("teacher_assignments_active_group_uidx")
      .on(t.cycleId, t.subjectId, t.officialGroupId)
      .where(sql`${t.isActive} = 1 AND ${t.officialGroupId} IS NOT NULL`),
    uniqueIndex("teacher_assignments_active_english_uidx")
      .on(t.cycleId, t.subjectId, t.englishLevelId)
      .where(sql`${t.isActive} = 1 AND ${t.englishLevelId} IS NOT NULL`),
  ],
);

export const captureSubmissions = sqliteTable(
  "capture_submissions",
  {
    id: text("id").primaryKey(),
    cycleId: text("cycle_id")
      .notNull()
      .references(() => schoolCycles.id, { onDelete: "restrict" }),
    termId: text("term_id")
      .notNull()
      .references(() => terms.id, { onDelete: "restrict" }),
    assignmentId: text("assignment_id")
      .notNull()
      .references(() => teacherAssignments.id, { onDelete: "restrict" }),
    status: text("status", { enum: CAPTURE_SUBMISSION_STATUSES }).notNull(),
    participationMax: real("participation_max"),
    projectMax: real("project_max"),
    assignmentsMax: real("assignments_max"),
    examMax: real("exam_max"),
    submittedAt: text("submitted_at"),
    submittedBy: text("submitted_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    validatedAt: text("validated_at"),
    validatedBy: text("validated_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    reviewNotes: text("review_notes"),
    updatedAt: text("updated_at"),
  },
  (t) => [
    uniqueIndex("capture_submissions_term_assignment_uidx").on(
      t.termId,
      t.assignmentId,
    ),
    check(
      "capture_submissions_status_check",
      sql`${t.status} IN ('pending', 'draft', 'submitted', 'correction_requested', 'validated')`,
    ),
  ],
);

export const gradeEntries = sqliteTable(
  "grade_entries",
  {
    id: text("id").primaryKey(),
    submissionId: text("submission_id")
      .notNull()
      .references(() => captureSubmissions.id, { onDelete: "restrict" }),
    cycleId: text("cycle_id")
      .notNull()
      .references(() => schoolCycles.id, { onDelete: "restrict" }),
    termId: text("term_id")
      .notNull()
      .references(() => terms.id, { onDelete: "restrict" }),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    officialGroupId: text("official_group_id")
      .notNull()
      .references(() => officialGroups.id, { onDelete: "restrict" }),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    teacherId: text("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "restrict" }),
    englishLevelId: text("english_level_id").references(
      () => englishLevels.id,
      { onDelete: "restrict" },
    ),
    absences: integer("absences"),
    participation: real("participation"),
    project: real("project"),
    assignments: real("assignments"),
    exam: real("exam"),
    finalGrade: real("final_grade"),
    scaleConfirmed: integer("scale_confirmed", { mode: "boolean" })
      .notNull()
      .default(false),
    status: text("status", { enum: GRADE_ENTRY_STATUSES }).notNull(),
    capturedAt: text("captured_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("grade_entries_cycle_term_student_subject_uidx").on(
      t.cycleId,
      t.termId,
      t.studentId,
      t.subjectId,
    ),
    check(
      "grade_entries_absences_check",
      sql`${t.absences} IS NULL OR ${t.absences} >= 0`,
    ),
    check(
      "grade_entries_status_check",
      sql`${t.status} IN ('pending', 'scale_warning', 'error', 'duplicate', 'ready', 'validated', 'corrected')`,
    ),
  ],
);
