CREATE TABLE `capture_submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`cycle_id` text NOT NULL,
	`term_id` text NOT NULL,
	`assignment_id` text NOT NULL,
	`status` text NOT NULL,
	`submitted_at` text,
	`submitted_by` text,
	`validated_at` text,
	`validated_by` text,
	`review_notes` text,
	FOREIGN KEY (`cycle_id`) REFERENCES `school_cycles`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`term_id`) REFERENCES `terms`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`assignment_id`) REFERENCES `teacher_assignments`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`validated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "capture_submissions_status_check" CHECK("capture_submissions"."status" IN ('pending', 'draft', 'submitted', 'correction_requested', 'validated'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `capture_submissions_term_assignment_uidx` ON `capture_submissions` (`term_id`,`assignment_id`);--> statement-breakpoint
CREATE TABLE `capture_windows` (
	`id` text PRIMARY KEY NOT NULL,
	`cycle_id` text NOT NULL,
	`term_id` text NOT NULL,
	`academic_level` text NOT NULL,
	`status` text NOT NULL,
	`opens_at` text,
	`closes_at` text,
	FOREIGN KEY (`cycle_id`) REFERENCES `school_cycles`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`term_id`) REFERENCES `terms`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "capture_windows_level_check" CHECK("capture_windows"."academic_level" IN ('secundaria', 'preparatoria')),
	CONSTRAINT "capture_windows_status_check" CHECK("capture_windows"."status" IN ('locked', 'active', 'closed'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `capture_windows_cycle_term_level_uidx` ON `capture_windows` (`cycle_id`,`term_id`,`academic_level`);--> statement-breakpoint
CREATE TABLE `english_level_enrollments` (
	`id` text PRIMARY KEY NOT NULL,
	`cycle_id` text NOT NULL,
	`english_level_id` text NOT NULL,
	`student_id` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`cycle_id`) REFERENCES `school_cycles`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`english_level_id`) REFERENCES `english_levels`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `english_enrollments_active_student_uidx` ON `english_level_enrollments` (`cycle_id`,`student_id`) WHERE "english_level_enrollments"."is_active" = 1;--> statement-breakpoint
CREATE TABLE `english_levels` (
	`id` text PRIMARY KEY NOT NULL,
	`cycle_id` text NOT NULL,
	`name` text NOT NULL,
	`level` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`cycle_id`) REFERENCES `school_cycles`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "english_levels_level_check" CHECK("english_levels"."level" IN ('secundaria', 'preparatoria'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `english_levels_cycle_name_level_uidx` ON `english_levels` (`cycle_id`,`name`,`level`);--> statement-breakpoint
CREATE TABLE `grade_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`submission_id` text NOT NULL,
	`cycle_id` text NOT NULL,
	`term_id` text NOT NULL,
	`student_id` text NOT NULL,
	`official_group_id` text NOT NULL,
	`subject_id` text NOT NULL,
	`teacher_id` text NOT NULL,
	`english_level_id` text,
	`absences` integer,
	`participation` real,
	`project` real,
	`assignments` real,
	`exam` real,
	`final_grade` real,
	`scale_confirmed` integer DEFAULT false NOT NULL,
	`status` text NOT NULL,
	`captured_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`submission_id`) REFERENCES `capture_submissions`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`cycle_id`) REFERENCES `school_cycles`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`term_id`) REFERENCES `terms`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`official_group_id`) REFERENCES `official_groups`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`english_level_id`) REFERENCES `english_levels`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "grade_entries_absences_check" CHECK("grade_entries"."absences" IS NULL OR "grade_entries"."absences" >= 0),
	CONSTRAINT "grade_entries_status_check" CHECK("grade_entries"."status" IN ('pending', 'scale_warning', 'error', 'duplicate', 'ready', 'validated', 'corrected'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `grade_entries_cycle_term_student_subject_uidx` ON `grade_entries` (`cycle_id`,`term_id`,`student_id`,`subject_id`);--> statement-breakpoint
CREATE TABLE `grade_scales` (
	`id` text PRIMARY KEY NOT NULL,
	`academic_level` text NOT NULL,
	`min_grade` real NOT NULL,
	`max_grade` real NOT NULL,
	`decimals_allowed` integer DEFAULT true NOT NULL,
	`suspicious_low_threshold` real,
	CONSTRAINT "grade_scales_level_check" CHECK("grade_scales"."academic_level" IN ('secundaria', 'preparatoria')),
	CONSTRAINT "grade_scales_range_check" CHECK("grade_scales"."max_grade" > "grade_scales"."min_grade")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `grade_scales_academic_level_unique` ON `grade_scales` (`academic_level`);--> statement-breakpoint
CREATE TABLE `official_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`cycle_id` text NOT NULL,
	`name` text NOT NULL,
	`level` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`cycle_id`) REFERENCES `school_cycles`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "official_groups_level_check" CHECK("official_groups"."level" IN ('secundaria', 'preparatoria'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `official_groups_cycle_name_level_uidx` ON `official_groups` (`cycle_id`,`name`,`level`);--> statement-breakpoint
CREATE TABLE `school_cycles` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`start_year` integer NOT NULL,
	`end_year` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	CONSTRAINT "school_cycles_years_check" CHECK("school_cycles"."end_year" >= "school_cycles"."start_year")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `school_cycles_name_unique` ON `school_cycles` (`name`);--> statement-breakpoint
CREATE TABLE `students` (
	`id` text PRIMARY KEY NOT NULL,
	`cycle_id` text NOT NULL,
	`official_group_id` text NOT NULL,
	`list_number` integer NOT NULL,
	`full_name` text NOT NULL,
	`curp` text,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`cycle_id`) REFERENCES `school_cycles`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`official_group_id`) REFERENCES `official_groups`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "students_list_number_check" CHECK("students"."list_number" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `students_group_list_number_uidx` ON `students` (`official_group_id`,`list_number`);--> statement-breakpoint
CREATE TABLE `subjects` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`level` text NOT NULL,
	`is_english` integer DEFAULT false NOT NULL,
	`sort_order` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	CONSTRAINT "subjects_level_check" CHECK("subjects"."level" IN ('secundaria', 'preparatoria'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subjects_name_level_uidx` ON `subjects` (`name`,`level`);--> statement-breakpoint
CREATE TABLE `teacher_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`cycle_id` text NOT NULL,
	`teacher_id` text NOT NULL,
	`subject_id` text NOT NULL,
	`official_group_id` text,
	`english_level_id` text,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`cycle_id`) REFERENCES `school_cycles`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`official_group_id`) REFERENCES `official_groups`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`english_level_id`) REFERENCES `english_levels`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "teacher_assignments_xor_check" CHECK((("teacher_assignments"."official_group_id" IS NOT NULL AND "teacher_assignments"."english_level_id" IS NULL) OR ("teacher_assignments"."official_group_id" IS NULL AND "teacher_assignments"."english_level_id" IS NOT NULL)))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `teacher_assignments_active_group_uidx` ON `teacher_assignments` (`cycle_id`,`subject_id`,`official_group_id`) WHERE "teacher_assignments"."is_active" = 1 AND "teacher_assignments"."official_group_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `teacher_assignments_active_english_uidx` ON `teacher_assignments` (`cycle_id`,`subject_id`,`english_level_id`) WHERE "teacher_assignments"."is_active" = 1 AND "teacher_assignments"."english_level_id" IS NOT NULL;--> statement-breakpoint
CREATE TABLE `teachers` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`full_name` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `teachers_user_id_unique` ON `teachers` (`user_id`);--> statement-breakpoint
CREATE TABLE `terms` (
	`id` text PRIMARY KEY NOT NULL,
	`cycle_id` text NOT NULL,
	`name` text NOT NULL,
	`order` integer NOT NULL,
	`status` text NOT NULL,
	FOREIGN KEY (`cycle_id`) REFERENCES `school_cycles`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "terms_order_check" CHECK("terms"."order" IN (1, 2, 3)),
	CONSTRAINT "terms_status_check" CHECK("terms"."status" IN ('locked', 'active', 'closed'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `terms_cycle_order_uidx` ON `terms` (`cycle_id`,`order`);--> statement-breakpoint
CREATE UNIQUE INDEX `terms_cycle_name_uidx` ON `terms` (`cycle_id`,`name`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text,
	`role` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "users_role_check" CHECK("users"."role" IN ('admin', 'teacher')),
	CONSTRAINT "users_is_active_check" CHECK("users"."is_active" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);