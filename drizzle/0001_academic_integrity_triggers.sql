CREATE TRIGGER `trg_english_enrollments_bi`
BEFORE INSERT ON `english_level_enrollments`
FOR EACH ROW
BEGIN
	SELECT
		CASE
			WHEN (
				SELECT og.level
				FROM students s
				JOIN official_groups og ON og.id = s.official_group_id
				WHERE s.id = NEW.student_id
			) != (
				SELECT el.level
				FROM english_levels el
				WHERE el.id = NEW.english_level_id
			)
			THEN RAISE(ABORT, 'ENGLISH_LEVEL_MISMATCH: El nivel educativo del alumno no coincide con el nivel de inglés.')
		END;
	SELECT
		CASE
			WHEN (
				SELECT s.cycle_id
				FROM students s
				WHERE s.id = NEW.student_id
			) != NEW.cycle_id
			OR (
				SELECT el.cycle_id
				FROM english_levels el
				WHERE el.id = NEW.english_level_id
			) != NEW.cycle_id
			THEN RAISE(ABORT, 'CYCLE_MISMATCH: El ciclo escolar de la inscripción en inglés no coincide.')
		END;
END;
--> statement-breakpoint
CREATE TRIGGER `trg_english_enrollments_bu`
BEFORE UPDATE ON `english_level_enrollments`
FOR EACH ROW
BEGIN
	SELECT
		CASE
			WHEN (
				SELECT og.level
				FROM students s
				JOIN official_groups og ON og.id = s.official_group_id
				WHERE s.id = NEW.student_id
			) != (
				SELECT el.level
				FROM english_levels el
				WHERE el.id = NEW.english_level_id
			)
			THEN RAISE(ABORT, 'ENGLISH_LEVEL_MISMATCH: El nivel educativo del alumno no coincide con el nivel de inglés.')
		END;
	SELECT
		CASE
			WHEN (
				SELECT s.cycle_id
				FROM students s
				WHERE s.id = NEW.student_id
			) != NEW.cycle_id
			OR (
				SELECT el.cycle_id
				FROM english_levels el
				WHERE el.id = NEW.english_level_id
			) != NEW.cycle_id
			THEN RAISE(ABORT, 'CYCLE_MISMATCH: El ciclo escolar de la inscripción en inglés no coincide.')
		END;
END;
--> statement-breakpoint
CREATE TRIGGER `trg_teacher_assignments_bi`
BEFORE INSERT ON `teacher_assignments`
FOR EACH ROW
BEGIN
	SELECT
		CASE
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 0
				AND (NEW.official_group_id IS NULL OR NEW.english_level_id IS NOT NULL)
			THEN RAISE(ABORT, 'ASSIGNMENT_XOR_VIOLATION: Materia ordinaria exige grupo oficial y prohíbe nivel de inglés.')
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 1
				AND (NEW.english_level_id IS NULL OR NEW.official_group_id IS NOT NULL)
			THEN RAISE(ABORT, 'ASSIGNMENT_XOR_VIOLATION: Materia Inglés exige nivel de inglés y prohíbe grupo oficial.')
		END;
	SELECT
		CASE
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 0
				AND (SELECT og.level FROM official_groups og WHERE og.id = NEW.official_group_id) != (SELECT sub.level FROM subjects sub WHERE sub.id = NEW.subject_id)
			THEN RAISE(ABORT, 'ASSIGNMENT_LEVEL_MISMATCH: El nivel de la materia ordinaria no coincide con el del grupo oficial.')
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 0
				AND (SELECT og.cycle_id FROM official_groups og WHERE og.id = NEW.official_group_id) != NEW.cycle_id
			THEN RAISE(ABORT, 'CYCLE_MISMATCH: El ciclo de la asignación ordinaria no coincide con el del grupo oficial.')
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 1
				AND (SELECT el.level FROM english_levels el WHERE el.id = NEW.english_level_id) != (SELECT sub.level FROM subjects sub WHERE sub.id = NEW.subject_id)
			THEN RAISE(ABORT, 'ASSIGNMENT_LEVEL_MISMATCH: El nivel de Inglés no coincide con el del nivel transversal.')
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 1
				AND (SELECT el.cycle_id FROM english_levels el WHERE el.id = NEW.english_level_id) != NEW.cycle_id
			THEN RAISE(ABORT, 'CYCLE_MISMATCH: El ciclo de la asignación de Inglés no coincide con el del nivel de inglés.')
		END;
END;
--> statement-breakpoint
CREATE TRIGGER `trg_teacher_assignments_bu`
BEFORE UPDATE ON `teacher_assignments`
FOR EACH ROW
BEGIN
	SELECT
		CASE
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 0
				AND (NEW.official_group_id IS NULL OR NEW.english_level_id IS NOT NULL)
			THEN RAISE(ABORT, 'ASSIGNMENT_XOR_VIOLATION: Materia ordinaria exige grupo oficial y prohíbe nivel de inglés.')
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 1
				AND (NEW.english_level_id IS NULL OR NEW.official_group_id IS NOT NULL)
			THEN RAISE(ABORT, 'ASSIGNMENT_XOR_VIOLATION: Materia Inglés exige nivel de inglés y prohíbe grupo oficial.')
		END;
	SELECT
		CASE
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 0
				AND (SELECT og.level FROM official_groups og WHERE og.id = NEW.official_group_id) != (SELECT sub.level FROM subjects sub WHERE sub.id = NEW.subject_id)
			THEN RAISE(ABORT, 'ASSIGNMENT_LEVEL_MISMATCH: El nivel de la materia ordinaria no coincide con el del grupo oficial.')
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 0
				AND (SELECT og.cycle_id FROM official_groups og WHERE og.id = NEW.official_group_id) != NEW.cycle_id
			THEN RAISE(ABORT, 'CYCLE_MISMATCH: El ciclo de la asignación ordinaria no coincide con el del grupo oficial.')
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 1
				AND (SELECT el.level FROM english_levels el WHERE el.id = NEW.english_level_id) != (SELECT sub.level FROM subjects sub WHERE sub.id = NEW.subject_id)
			THEN RAISE(ABORT, 'ASSIGNMENT_LEVEL_MISMATCH: El nivel de Inglés no coincide con el del nivel transversal.')
			WHEN (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 1
				AND (SELECT el.cycle_id FROM english_levels el WHERE el.id = NEW.english_level_id) != NEW.cycle_id
			THEN RAISE(ABORT, 'CYCLE_MISMATCH: El ciclo de la asignación de Inglés no coincide con el del nivel de inglés.')
		END;
END;
--> statement-breakpoint
CREATE TRIGGER `trg_grade_entries_bi`
BEFORE INSERT ON `grade_entries`
FOR EACH ROW
BEGIN
	SELECT
		CASE
			WHEN (SELECT s.official_group_id FROM students s WHERE s.id = NEW.student_id) != NEW.official_group_id
			THEN RAISE(ABORT, 'OFFICIAL_GROUP_MISMATCH: El grupo oficial de la calificación debe coincidir con el grupo oficial del alumno.')
			WHEN (SELECT s.cycle_id FROM students s WHERE s.id = NEW.student_id) != NEW.cycle_id
			THEN RAISE(ABORT, 'CYCLE_MISMATCH: El ciclo escolar de la calificación no coincide con el del alumno.')
			WHEN (SELECT og.level FROM official_groups og WHERE og.id = NEW.official_group_id) != (SELECT sub.level FROM subjects sub WHERE sub.id = NEW.subject_id)
			THEN RAISE(ABORT, 'GRADE_LEVEL_MISMATCH: El nivel educativo del grupo oficial no coincide con el de la materia.')
			WHEN NEW.english_level_id IS NOT NULL
				AND (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 0
			THEN RAISE(ABORT, 'GRADE_ENGLISH_MISMATCH: Una materia ordinaria no debe incluir nivel de inglés.')
			WHEN NEW.english_level_id IS NOT NULL
				AND (SELECT el.level FROM english_levels el WHERE el.id = NEW.english_level_id) != (SELECT og.level FROM official_groups og WHERE og.id = NEW.official_group_id)
			THEN RAISE(ABORT, 'ENGLISH_LEVEL_MISMATCH: El nivel de inglés de la calificación no coincide con el nivel del alumno.')
		END;
END;
--> statement-breakpoint
CREATE TRIGGER `trg_grade_entries_bu`
BEFORE UPDATE ON `grade_entries`
FOR EACH ROW
BEGIN
	SELECT
		CASE
			WHEN (SELECT s.official_group_id FROM students s WHERE s.id = NEW.student_id) != NEW.official_group_id
			THEN RAISE(ABORT, 'OFFICIAL_GROUP_MISMATCH: El grupo oficial de la calificación debe coincidir con el grupo oficial del alumno.')
			WHEN (SELECT s.cycle_id FROM students s WHERE s.id = NEW.student_id) != NEW.cycle_id
			THEN RAISE(ABORT, 'CYCLE_MISMATCH: El ciclo escolar de la calificación no coincide con el del alumno.')
			WHEN (SELECT og.level FROM official_groups og WHERE og.id = NEW.official_group_id) != (SELECT sub.level FROM subjects sub WHERE sub.id = NEW.subject_id)
			THEN RAISE(ABORT, 'GRADE_LEVEL_MISMATCH: El nivel educativo del grupo oficial no coincide con el de la materia.')
			WHEN NEW.english_level_id IS NOT NULL
				AND (SELECT sub.is_english FROM subjects sub WHERE sub.id = NEW.subject_id) = 0
			THEN RAISE(ABORT, 'GRADE_ENGLISH_MISMATCH: Una materia ordinaria no debe incluir nivel de inglés.')
			WHEN NEW.english_level_id IS NOT NULL
				AND (SELECT el.level FROM english_levels el WHERE el.id = NEW.english_level_id) != (SELECT og.level FROM official_groups og WHERE og.id = NEW.official_group_id)
			THEN RAISE(ABORT, 'ENGLISH_LEVEL_MISMATCH: El nivel de inglés de la calificación no coincide con el nivel del alumno.')
		END;
END;
