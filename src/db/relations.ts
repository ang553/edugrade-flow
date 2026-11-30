import { relations } from "drizzle-orm";
import {
  accounts,
  captureSubmissions,
  captureWindows,
  englishLevelEnrollments,
  englishLevels,
  gradeEntries,
  officialGroups,
  schoolCycles,
  sessions,
  students,
  subjects,
  teacherAssignments,
  teachers,
  terms,
  users,
} from "./schema";

export const usersRelations = relations(users, ({ one, many }) => ({
  teacherProfile: one(teachers, {
    fields: [users.id],
    references: [teachers.userId],
  }),
  sessions: many(sessions),
  accounts: many(accounts),
  submittedSubmissions: many(captureSubmissions, {
    relationName: "submissionSubmittedBy",
  }),
  validatedSubmissions: many(captureSubmissions, {
    relationName: "submissionValidatedBy",
  }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
}));

export const schoolCyclesRelations = relations(schoolCycles, ({ many }) => ({
  terms: many(terms),
  captureWindows: many(captureWindows),
  officialGroups: many(officialGroups),
  students: many(students),
  englishLevels: many(englishLevels),
  englishLevelEnrollments: many(englishLevelEnrollments),
  teacherAssignments: many(teacherAssignments),
  captureSubmissions: many(captureSubmissions),
  gradeEntries: many(gradeEntries),
}));

export const termsRelations = relations(terms, ({ one, many }) => ({
  cycle: one(schoolCycles, {
    fields: [terms.cycleId],
    references: [schoolCycles.id],
  }),
  captureWindows: many(captureWindows),
  captureSubmissions: many(captureSubmissions),
  gradeEntries: many(gradeEntries),
}));

export const captureWindowsRelations = relations(captureWindows, ({ one }) => ({
  cycle: one(schoolCycles, {
    fields: [captureWindows.cycleId],
    references: [schoolCycles.id],
  }),
  term: one(terms, {
    fields: [captureWindows.termId],
    references: [terms.id],
  }),
}));

export const officialGroupsRelations = relations(
  officialGroups,
  ({ one, many }) => ({
    cycle: one(schoolCycles, {
      fields: [officialGroups.cycleId],
      references: [schoolCycles.id],
    }),
    students: many(students),
    teacherAssignments: many(teacherAssignments),
    gradeEntries: many(gradeEntries),
  }),
);

export const studentsRelations = relations(students, ({ one, many }) => ({
  cycle: one(schoolCycles, {
    fields: [students.cycleId],
    references: [schoolCycles.id],
  }),
  officialGroup: one(officialGroups, {
    fields: [students.officialGroupId],
    references: [officialGroups.id],
  }),
  englishEnrollments: many(englishLevelEnrollments),
  gradeEntries: many(gradeEntries),
}));

export const teachersRelations = relations(teachers, ({ one, many }) => ({
  user: one(users, {
    fields: [teachers.userId],
    references: [users.id],
  }),
  assignments: many(teacherAssignments),
  gradeEntries: many(gradeEntries),
}));

export const subjectsRelations = relations(subjects, ({ many }) => ({
  teacherAssignments: many(teacherAssignments),
  gradeEntries: many(gradeEntries),
}));

export const englishLevelsRelations = relations(
  englishLevels,
  ({ one, many }) => ({
    cycle: one(schoolCycles, {
      fields: [englishLevels.cycleId],
      references: [schoolCycles.id],
    }),
    enrollments: many(englishLevelEnrollments),
    teacherAssignments: many(teacherAssignments),
    gradeEntries: many(gradeEntries),
  }),
);

export const englishLevelEnrollmentsRelations = relations(
  englishLevelEnrollments,
  ({ one }) => ({
    cycle: one(schoolCycles, {
      fields: [englishLevelEnrollments.cycleId],
      references: [schoolCycles.id],
    }),
    englishLevel: one(englishLevels, {
      fields: [englishLevelEnrollments.englishLevelId],
      references: [englishLevels.id],
    }),
    student: one(students, {
      fields: [englishLevelEnrollments.studentId],
      references: [students.id],
    }),
  }),
);

export const teacherAssignmentsRelations = relations(
  teacherAssignments,
  ({ one, many }) => ({
    cycle: one(schoolCycles, {
      fields: [teacherAssignments.cycleId],
      references: [schoolCycles.id],
    }),
    teacher: one(teachers, {
      fields: [teacherAssignments.teacherId],
      references: [teachers.id],
    }),
    subject: one(subjects, {
      fields: [teacherAssignments.subjectId],
      references: [subjects.id],
    }),
    officialGroup: one(officialGroups, {
      fields: [teacherAssignments.officialGroupId],
      references: [officialGroups.id],
    }),
    englishLevel: one(englishLevels, {
      fields: [teacherAssignments.englishLevelId],
      references: [englishLevels.id],
    }),
    submissions: many(captureSubmissions),
  }),
);

export const captureSubmissionsRelations = relations(
  captureSubmissions,
  ({ one, many }) => ({
    cycle: one(schoolCycles, {
      fields: [captureSubmissions.cycleId],
      references: [schoolCycles.id],
    }),
    term: one(terms, {
      fields: [captureSubmissions.termId],
      references: [terms.id],
    }),
    assignment: one(teacherAssignments, {
      fields: [captureSubmissions.assignmentId],
      references: [teacherAssignments.id],
    }),
    submittedByUser: one(users, {
      fields: [captureSubmissions.submittedBy],
      references: [users.id],
      relationName: "submissionSubmittedBy",
    }),
    validatedByUser: one(users, {
      fields: [captureSubmissions.validatedBy],
      references: [users.id],
      relationName: "submissionValidatedBy",
    }),
    gradeEntries: many(gradeEntries),
  }),
);

export const gradeEntriesRelations = relations(gradeEntries, ({ one }) => ({
  submission: one(captureSubmissions, {
    fields: [gradeEntries.submissionId],
    references: [captureSubmissions.id],
  }),
  cycle: one(schoolCycles, {
    fields: [gradeEntries.cycleId],
    references: [schoolCycles.id],
  }),
  term: one(terms, {
    fields: [gradeEntries.termId],
    references: [terms.id],
  }),
  student: one(students, {
    fields: [gradeEntries.studentId],
    references: [students.id],
  }),
  officialGroup: one(officialGroups, {
    fields: [gradeEntries.officialGroupId],
    references: [officialGroups.id],
  }),
  subject: one(subjects, {
    fields: [gradeEntries.subjectId],
    references: [subjects.id],
  }),
  teacher: one(teachers, {
    fields: [gradeEntries.teacherId],
    references: [teachers.id],
  }),
  englishLevel: one(englishLevels, {
    fields: [gradeEntries.englishLevelId],
    references: [englishLevels.id],
  }),
}));
