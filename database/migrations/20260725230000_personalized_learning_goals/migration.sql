ALTER TABLE `learning_goals`
  ADD COLUMN `cefr_level` ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2') NULL,
  ADD COLUMN `study_frequency` ENUM('daily', 'weekdays', 'three_times_week', 'weekly', 'custom') NOT NULL DEFAULT 'daily',
  ADD COLUMN `study_days` JSON NULL;

UPDATE `learning_goals` AS `goal`
INNER JOIN `user_language_profiles` AS `profile`
  ON `profile`.`user_id` = `goal`.`user_id`
  AND `profile`.`language_id` = `goal`.`language_id`
SET `goal`.`cefr_level` =
  CASE
    WHEN `profile`.`current_cefr_level` = 'A0' THEN 'A1'
    ELSE `profile`.`current_cefr_level`
  END;

UPDATE `learning_goals`
SET `cefr_level` = 'A1'
WHERE `cefr_level` IS NULL;

ALTER TABLE `learning_goals`
  MODIFY COLUMN `cefr_level` ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2') NOT NULL;

CREATE TABLE `learning_goal_words` (
  `goal_id` INT NOT NULL,
  `word_id` INT NOT NULL,
  `display_order` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`goal_id`, `word_id`),
  INDEX `idx_learning_goal_words_word` (`word_id`),
  CONSTRAINT `learning_goal_words_goal_id_fkey`
    FOREIGN KEY (`goal_id`) REFERENCES `learning_goals` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `learning_goal_words_word_id_fkey`
    FOREIGN KEY (`word_id`) REFERENCES `words` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `learning_goal_exercise_types` (
  `goal_id` INT NOT NULL,
  `exercise_type_id` INT NOT NULL,
  PRIMARY KEY (`goal_id`, `exercise_type_id`),
  INDEX `idx_learning_goal_exercise_types_type` (`exercise_type_id`),
  CONSTRAINT `learning_goal_exercise_types_goal_id_fkey`
    FOREIGN KEY (`goal_id`) REFERENCES `learning_goals` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `learning_goal_exercise_types_exercise_type_id_fkey`
    FOREIGN KEY (`exercise_type_id`) REFERENCES `exercise_types` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `learning_goal_questions` (
  `goal_id` INT NOT NULL,
  `question_id` INT NOT NULL,
  PRIMARY KEY (`goal_id`, `question_id`),
  INDEX `idx_learning_goal_questions_question` (`question_id`),
  CONSTRAINT `learning_goal_questions_goal_id_fkey`
    FOREIGN KEY (`goal_id`) REFERENCES `learning_goals` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `learning_goal_questions_question_id_fkey`
    FOREIGN KEY (`question_id`) REFERENCES `questions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `study_sessions`
  ADD COLUMN `goal_id` INT NULL,
  ADD INDEX `idx_study_sessions_goal` (`goal_id`),
  ADD CONSTRAINT `study_sessions_goal_id_fkey`
    FOREIGN KEY (`goal_id`) REFERENCES `learning_goals` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
