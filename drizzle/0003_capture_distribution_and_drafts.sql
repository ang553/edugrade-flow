ALTER TABLE `capture_submissions` ADD `participation_max` real;--> statement-breakpoint
ALTER TABLE `capture_submissions` ADD `project_max` real;--> statement-breakpoint
ALTER TABLE `capture_submissions` ADD `assignments_max` real;--> statement-breakpoint
ALTER TABLE `capture_submissions` ADD `exam_max` real;--> statement-breakpoint
ALTER TABLE `capture_submissions` ADD `updated_at` text;--> statement-breakpoint
UPDATE `capture_submissions`
SET
	`participation_max` = 2,
	`project_max` = 2.5,
	`assignments_max` = 2.5,
	`exam_max` = 3,
	`updated_at` = COALESCE(`submitted_at`, '2026-01-15T10:00:00.000Z')
WHERE `participation_max` IS NULL
	AND `project_max` IS NULL
	AND `assignments_max` IS NULL
	AND `exam_max` IS NULL
	AND (
		SELECT sub.`level`
		FROM `teacher_assignments` ta
		JOIN `subjects` sub ON sub.`id` = ta.`subject_id`
		WHERE ta.`id` = `capture_submissions`.`assignment_id`
	) = 'secundaria'
	AND NOT EXISTS (
		SELECT 1
		FROM `grade_entries` ge
		WHERE ge.`submission_id` = `capture_submissions`.`id`
			AND (
				(ge.`participation` IS NOT NULL AND ge.`participation` > 2.0001)
				OR (ge.`project` IS NOT NULL AND ge.`project` > 2.5001)
				OR (ge.`assignments` IS NOT NULL AND ge.`assignments` > 2.5001)
				OR (ge.`exam` IS NOT NULL AND ge.`exam` > 3.0001)
			)
	);--> statement-breakpoint
UPDATE `capture_submissions`
SET
	`participation_max` = 25,
	`project_max` = 25,
	`assignments_max` = 25,
	`exam_max` = 25,
	`updated_at` = COALESCE(`submitted_at`, '2026-01-15T10:00:00.000Z')
WHERE `participation_max` IS NULL
	AND `project_max` IS NULL
	AND `assignments_max` IS NULL
	AND `exam_max` IS NULL
	AND (
		SELECT sub.`level`
		FROM `teacher_assignments` ta
		JOIN `subjects` sub ON sub.`id` = ta.`subject_id`
		WHERE ta.`id` = `capture_submissions`.`assignment_id`
	) = 'preparatoria'
	AND NOT EXISTS (
		SELECT 1
		FROM `grade_entries` ge
		WHERE ge.`submission_id` = `capture_submissions`.`id`
			AND (
				(ge.`participation` IS NOT NULL AND ge.`participation` > 25.0001)
				OR (ge.`project` IS NOT NULL AND ge.`project` > 25.0001)
				OR (ge.`assignments` IS NOT NULL AND ge.`assignments` > 25.0001)
				OR (ge.`exam` IS NOT NULL AND ge.`exam` > 25.0001)
			)
	);--> statement-breakpoint
CREATE TRIGGER `trg_capture_submissions_dist_bi`
BEFORE INSERT ON `capture_submissions`
FOR EACH ROW
BEGIN
	SELECT
		CASE
			WHEN (
				NEW.participation_max IS NOT NULL
				OR NEW.project_max IS NOT NULL
				OR NEW.assignments_max IS NOT NULL
				OR NEW.exam_max IS NOT NULL
			)
			AND (
				NEW.participation_max IS NULL
				OR NEW.project_max IS NULL
				OR NEW.assignments_max IS NULL
				OR NEW.exam_max IS NULL
				OR typeof(NEW.participation_max) NOT IN ('integer', 'real')
				OR typeof(NEW.project_max) NOT IN ('integer', 'real')
				OR typeof(NEW.assignments_max) NOT IN ('integer', 'real')
				OR typeof(NEW.exam_max) NOT IN ('integer', 'real')
				OR NEW.participation_max < 0
				OR NEW.project_max < 0
				OR NEW.assignments_max < 0
				OR NEW.exam_max < 0
			)
			THEN RAISE(ABORT, 'DISTRIBUTION_INVALID: Los cuatro puntajes máximos deben ser números mayores o iguales a cero.')
		END;
	SELECT
		CASE
			WHEN NEW.participation_max IS NOT NULL
				AND NEW.project_max IS NOT NULL
				AND NEW.assignments_max IS NOT NULL
				AND NEW.exam_max IS NOT NULL
				AND ABS(
					(NEW.participation_max + NEW.project_max + NEW.assignments_max + NEW.exam_max)
					- COALESCE(
						(
							SELECT gs.max_grade
							FROM teacher_assignments ta
							JOIN subjects sub ON sub.id = ta.subject_id
							JOIN grade_scales gs ON gs.academic_level = sub.level
							WHERE ta.id = NEW.assignment_id
						),
						CASE (
							SELECT sub.level
							FROM teacher_assignments ta
							JOIN subjects sub ON sub.id = ta.subject_id
							WHERE ta.id = NEW.assignment_id
						)
							WHEN 'secundaria' THEN 10.0
							WHEN 'preparatoria' THEN 100.0
							ELSE NULL
						END
					)
				) > 0.0001
			THEN RAISE(ABORT, 'DISTRIBUTION_SUM_MISMATCH: La suma de puntajes máximos no coincide con la escala del nivel educativo.')
		END;
END;--> statement-breakpoint
CREATE TRIGGER `trg_capture_submissions_dist_bu`
BEFORE UPDATE ON `capture_submissions`
FOR EACH ROW
BEGIN
	SELECT
		CASE
			WHEN (
				NEW.participation_max IS NOT NULL
				OR NEW.project_max IS NOT NULL
				OR NEW.assignments_max IS NOT NULL
				OR NEW.exam_max IS NOT NULL
			)
			AND (
				NEW.participation_max IS NULL
				OR NEW.project_max IS NULL
				OR NEW.assignments_max IS NULL
				OR NEW.exam_max IS NULL
				OR typeof(NEW.participation_max) NOT IN ('integer', 'real')
				OR typeof(NEW.project_max) NOT IN ('integer', 'real')
				OR typeof(NEW.assignments_max) NOT IN ('integer', 'real')
				OR typeof(NEW.exam_max) NOT IN ('integer', 'real')
				OR NEW.participation_max < 0
				OR NEW.project_max < 0
				OR NEW.assignments_max < 0
				OR NEW.exam_max < 0
			)
			THEN RAISE(ABORT, 'DISTRIBUTION_INVALID: Los cuatro puntajes máximos deben ser números mayores o iguales a cero.')
		END;
	SELECT
		CASE
			WHEN NEW.participation_max IS NOT NULL
				AND NEW.project_max IS NOT NULL
				AND NEW.assignments_max IS NOT NULL
				AND NEW.exam_max IS NOT NULL
				AND ABS(
					(NEW.participation_max + NEW.project_max + NEW.assignments_max + NEW.exam_max)
					- COALESCE(
						(
							SELECT gs.max_grade
							FROM teacher_assignments ta
							JOIN subjects sub ON sub.id = ta.subject_id
							JOIN grade_scales gs ON gs.academic_level = sub.level
							WHERE ta.id = NEW.assignment_id
						),
						CASE (
							SELECT sub.level
							FROM teacher_assignments ta
							JOIN subjects sub ON sub.id = ta.subject_id
							WHERE ta.id = NEW.assignment_id
						)
							WHEN 'secundaria' THEN 10.0
							WHEN 'preparatoria' THEN 100.0
							ELSE NULL
						END
					)
				) > 0.0001
			THEN RAISE(ABORT, 'DISTRIBUTION_SUM_MISMATCH: La suma de puntajes máximos no coincide con la escala del nivel educativo.')
		END;
END;--> statement-breakpoint
CREATE TRIGGER `trg_grade_entries_dist_bi`
BEFORE INSERT ON `grade_entries`
FOR EACH ROW
BEGIN
	SELECT
		CASE
			WHEN (SELECT cs.participation_max FROM capture_submissions cs WHERE cs.id = NEW.submission_id) IS NOT NULL
				AND (
					(NEW.participation IS NOT NULL AND NEW.participation > (SELECT cs.participation_max FROM capture_submissions cs WHERE cs.id = NEW.submission_id) + 0.0001)
					OR (NEW.project IS NOT NULL AND NEW.project > (SELECT cs.project_max FROM capture_submissions cs WHERE cs.id = NEW.submission_id) + 0.0001)
					OR (NEW.assignments IS NOT NULL AND NEW.assignments > (SELECT cs.assignments_max FROM capture_submissions cs WHERE cs.id = NEW.submission_id) + 0.0001)
					OR (NEW.exam IS NOT NULL AND NEW.exam > (SELECT cs.exam_max FROM capture_submissions cs WHERE cs.id = NEW.submission_id) + 0.0001)
				)
			THEN RAISE(ABORT, 'CRITERION_MAX_EXCEEDED: El puntaje obtenido supera el máximo configurado para su criterio.')
		END;
END;--> statement-breakpoint
CREATE TRIGGER `trg_grade_entries_dist_bu`
BEFORE UPDATE ON `grade_entries`
FOR EACH ROW
BEGIN
	SELECT
		CASE
			WHEN (SELECT cs.participation_max FROM capture_submissions cs WHERE cs.id = NEW.submission_id) IS NOT NULL
				AND (
					(NEW.participation IS NOT NULL AND NEW.participation > (SELECT cs.participation_max FROM capture_submissions cs WHERE cs.id = NEW.submission_id) + 0.0001)
					OR (NEW.project IS NOT NULL AND NEW.project > (SELECT cs.project_max FROM capture_submissions cs WHERE cs.id = NEW.submission_id) + 0.0001)
					OR (NEW.assignments IS NOT NULL AND NEW.assignments > (SELECT cs.assignments_max FROM capture_submissions cs WHERE cs.id = NEW.submission_id) + 0.0001)
					OR (NEW.exam IS NOT NULL AND NEW.exam > (SELECT cs.exam_max FROM capture_submissions cs WHERE cs.id = NEW.submission_id) + 0.0001)
				)
			THEN RAISE(ABORT, 'CRITERION_MAX_EXCEEDED: El puntaje obtenido supera el máximo configurado para su criterio.')
		END;
END;
