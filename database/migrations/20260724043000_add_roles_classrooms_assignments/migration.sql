ALTER TABLE `users`
  MODIFY `role` ENUM('USER', 'STUDENT', 'TEACHER', 'ADMIN') NOT NULL DEFAULT 'STUDENT';

UPDATE `users` SET `role` = 'STUDENT' WHERE `role` = 'USER';

ALTER TABLE `users`
  MODIFY `role` ENUM('STUDENT', 'TEACHER', 'ADMIN') NOT NULL DEFAULT 'STUDENT';

ALTER TABLE `questions`
  ADD COLUMN `created_by_user_id` INTEGER NULL,
  ADD COLUMN `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

CREATE TABLE `user_role_memberships` (
  `user_id` INTEGER NOT NULL,
  `role` ENUM('STUDENT', 'TEACHER', 'ADMIN') NOT NULL,
  `is_primary` BOOLEAN NOT NULL DEFAULT false,
  `assigned_by_user_id` INTEGER NULL,
  `assigned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_role_memberships_assigner` (`assigned_by_user_id`),
  PRIMARY KEY (`user_id`, `role`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `user_role_memberships` (`user_id`, `role`, `is_primary`, `assigned_at`)
SELECT `id`, `role`, true, `created_at` FROM `users`;

CREATE TABLE `teacher_students` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `teacher_id` INTEGER NOT NULL,
  `student_id` INTEGER NOT NULL,
  `language_id` INTEGER NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `assigned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_teacher_students_student` (`student_id`, `is_active`),
  UNIQUE INDEX `uq_teacher_student_language` (`teacher_id`, `student_id`, `language_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `class_groups` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(150) NOT NULL,
  `language_id` INTEGER NOT NULL,
  `cefr_level` ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2') NULL,
  `description` TEXT NULL,
  `created_by_user_id` INTEGER NOT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  INDEX `idx_class_groups_language` (`language_id`, `is_active`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `class_group_students` (
  `class_group_id` INTEGER NOT NULL,
  `student_id` INTEGER NOT NULL,
  `joined_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_class_group_students_student` (`student_id`),
  PRIMARY KEY (`class_group_id`, `student_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `class_group_teachers` (
  `class_group_id` INTEGER NOT NULL,
  `teacher_id` INTEGER NOT NULL,
  `joined_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_class_group_teachers_teacher` (`teacher_id`),
  PRIMARY KEY (`class_group_id`, `teacher_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `exercise_assignments` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `question_id` INTEGER NOT NULL,
  `assigned_by_user_id` INTEGER NOT NULL,
  `class_group_id` INTEGER NULL,
  `title` VARCHAR(180) NOT NULL,
  `instructions` TEXT NULL,
  `starts_at` DATETIME(3) NULL,
  `due_at` DATETIME(3) NULL,
  `status` ENUM('draft', 'active', 'closed', 'cancelled') NOT NULL DEFAULT 'draft',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  INDEX `idx_assignments_creator_status` (`assigned_by_user_id`, `status`),
  INDEX `idx_assignments_group` (`class_group_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `exercise_assignment_students` (
  `assignment_id` INTEGER NOT NULL,
  `student_id` INTEGER NOT NULL,
  `assigned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `completed_at` DATETIME(3) NULL,
  `score` DECIMAL(5, 2) NULL,
  `attempt_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `feedback` TEXT NULL,
  INDEX `idx_assignment_students_student` (`student_id`, `completed_at`),
  PRIMARY KEY (`assignment_id`, `student_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `cefr_level_requirements` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `language_id` INTEGER NOT NULL,
  `from_level` ENUM('A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2') NOT NULL,
  `to_level` ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2') NOT NULL,
  `minimum_accuracy` DECIMAL(5, 2) NOT NULL DEFAULT 80,
  `minimum_mastered` INTEGER UNSIGNED NOT NULL DEFAULT 0,
  `minimum_reviews` INTEGER UNSIGNED NOT NULL DEFAULT 0,
  `configured_by_user_id` INTEGER NOT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  UNIQUE INDEX `uq_level_requirement_transition` (`language_id`, `from_level`, `to_level`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `level_change_proposals` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `student_id` INTEGER NOT NULL,
  `language_id` INTEGER NOT NULL,
  `proposed_by_user_id` INTEGER NOT NULL,
  `reviewed_by_user_id` INTEGER NULL,
  `from_level` ENUM('A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2') NOT NULL,
  `to_level` ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2') NOT NULL,
  `status` ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
  `rationale` TEXT NULL,
  `decision_note` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `decided_at` DATETIME(3) NULL,
  INDEX `idx_level_proposals_student` (`student_id`, `language_id`, `status`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `audit_logs` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `actor_user_id` INTEGER NULL,
  `action` VARCHAR(100) NOT NULL,
  `entity_type` VARCHAR(100) NOT NULL,
  `entity_id` VARCHAR(100) NULL,
  `changes` JSON NULL,
  `ip_address` VARCHAR(45) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_audit_logs_actor` (`actor_user_id`, `created_at`),
  INDEX `idx_audit_logs_entity` (`entity_type`, `entity_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `user_role_memberships`
  ADD CONSTRAINT `user_role_memberships_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `user_role_memberships_assigned_by_user_id_fkey` FOREIGN KEY (`assigned_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `teacher_students`
  ADD CONSTRAINT `teacher_students_teacher_id_fkey` FOREIGN KEY (`teacher_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `teacher_students_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `teacher_students_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `class_groups`
  ADD CONSTRAINT `class_groups_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `class_groups_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `class_group_students`
  ADD CONSTRAINT `class_group_students_class_group_id_fkey` FOREIGN KEY (`class_group_id`) REFERENCES `class_groups` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `class_group_students_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `class_group_teachers`
  ADD CONSTRAINT `class_group_teachers_class_group_id_fkey` FOREIGN KEY (`class_group_id`) REFERENCES `class_groups` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `class_group_teachers_teacher_id_fkey` FOREIGN KEY (`teacher_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `questions`
  ADD CONSTRAINT `questions_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `exercise_assignments`
  ADD CONSTRAINT `exercise_assignments_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `questions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `exercise_assignments_assigned_by_user_id_fkey` FOREIGN KEY (`assigned_by_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `exercise_assignments_class_group_id_fkey` FOREIGN KEY (`class_group_id`) REFERENCES `class_groups` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `exercise_assignment_students`
  ADD CONSTRAINT `exercise_assignment_students_assignment_id_fkey` FOREIGN KEY (`assignment_id`) REFERENCES `exercise_assignments` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `exercise_assignment_students_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `cefr_level_requirements`
  ADD CONSTRAINT `cefr_level_requirements_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `cefr_level_requirements_configured_by_user_id_fkey` FOREIGN KEY (`configured_by_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `level_change_proposals`
  ADD CONSTRAINT `level_change_proposals_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `level_change_proposals_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `level_change_proposals_proposed_by_user_id_fkey` FOREIGN KEY (`proposed_by_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `level_change_proposals_reviewed_by_user_id_fkey` FOREIGN KEY (`reviewed_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `audit_logs`
  ADD CONSTRAINT `audit_logs_actor_user_id_fkey` FOREIGN KEY (`actor_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
