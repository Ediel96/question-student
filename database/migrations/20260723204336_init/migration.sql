-- CreateTable
CREATE TABLE `languages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `language_code` VARCHAR(10) NOT NULL,
    `language_name` VARCHAR(100) NOT NULL,
    `native_name` VARCHAR(100) NOT NULL,
    `writing_system` VARCHAR(100) NULL,
    `text_direction` ENUM('ltr', 'rtl') NOT NULL DEFAULT 'ltr',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `languages_language_code_key`(`language_code`),
    UNIQUE INDEX `languages_language_name_key`(`language_name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(80) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `display_name` VARCHAR(120) NULL,
    `native_language_id` INTEGER NULL,
    `role` ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
    `email_verified_at` DATETIME(3) NULL,
    `password_changed_at` DATETIME(3) NULL,
    `last_login_at` DATETIME(3) NULL,
    `failed_login_attempts` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_username_key`(`username`),
    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_language_profiles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `language_id` INTEGER NOT NULL,
    `current_cefr_level` ENUM('A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2') NOT NULL DEFAULT 'A0',
    `target_cefr_level` ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2') NULL,
    `daily_new_word_limit` SMALLINT UNSIGNED NOT NULL DEFAULT 10,
    `daily_review_limit` SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    `started_at` DATE NOT NULL DEFAULT (curdate()),
    `last_activity_at` DATETIME(3) NULL,
    `total_study_minutes` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `current_study_streak` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `longest_study_streak` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `uq_user_language`(`user_id`, `language_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `learning_goals` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `language_id` INTEGER NOT NULL,
    `goal_name` VARCHAR(180) NOT NULL,
    `target_word_count` INTEGER UNSIGNED NOT NULL,
    `start_date` DATE NOT NULL,
    `target_date` DATE NOT NULL,
    `daily_new_word_target` SMALLINT UNSIGNED NOT NULL,
    `daily_review_target` SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    `target_cefr_level` ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2') NULL,
    `status` ENUM('planned', 'active', 'paused', 'completed', 'cancelled') NOT NULL DEFAULT 'planned',
    `completed_at` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `words` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `language_id` INTEGER NOT NULL,
    `word` VARCHAR(150) NOT NULL,
    `lemma` VARCHAR(150) NULL,
    `part_of_speech` VARCHAR(40) NOT NULL,
    `pronunciation` VARCHAR(180) NULL,
    `phonetic_alphabet` VARCHAR(30) NULL DEFAULT 'IPA',
    `definition_in_target_language` TEXT NULL,
    `cefr_level` ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2') NULL,
    `frequency_rank` INTEGER UNSIGNED NULL,
    `source_name` VARCHAR(150) NULL,
    `source_reference` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_words_language_level`(`language_id`, `cefr_level`),
    INDEX `idx_words_lookup`(`word`, `language_id`),
    UNIQUE INDEX `uq_language_word_pos`(`language_id`, `word`, `part_of_speech`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `word_translations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `word_id` INTEGER NOT NULL,
    `translation_language_id` INTEGER NOT NULL,
    `meaning` TEXT NOT NULL,
    `usage_note` TEXT NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `categories` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `color` VARCHAR(20) NULL,

    UNIQUE INDEX `categories_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `word_categories` (
    `word_id` INTEGER NOT NULL,
    `category_id` INTEGER NOT NULL,

    PRIMARY KEY (`word_id`, `category_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `examples` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `word_id` INTEGER NOT NULL,
    `sentence` TEXT NOT NULL,
    `translation_language_id` INTEGER NULL,
    `translated_sentence` TEXT NULL,
    `context` VARCHAR(100) NULL,
    `example_type` ENUM('simple', 'daily', 'personal', 'formal', 'other') NOT NULL DEFAULT 'simple',
    `created_by_user_id` INTEGER NULL,
    `audio_url` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `exercise_types` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `exercise_code` VARCHAR(50) NOT NULL,
    `exercise_name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `requires_audio` BOOLEAN NOT NULL DEFAULT false,
    `requires_manual_review` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `exercise_types_exercise_code_key`(`exercise_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `questions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `word_id` INTEGER NOT NULL,
    `exercise_type_id` INTEGER NOT NULL,
    `question_language_id` INTEGER NULL,
    `question_text` TEXT NOT NULL,
    `correct_answer` TEXT NULL,
    `accepted_answers` JSON NULL,
    `explanation` TEXT NULL,
    `answer_evaluation_strategy` ENUM('exact', 'case_insensitive', 'contains_lemma', 'manual', 'semantic') NOT NULL DEFAULT 'case_insensitive',
    `audio_url` VARCHAR(500) NULL,
    `difficulty` TINYINT NOT NULL DEFAULT 3,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `question_options` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `question_id` INTEGER NOT NULL,
    `option_text` TEXT NOT NULL,
    `is_correct` BOOLEAN NOT NULL DEFAULT false,
    `display_order` SMALLINT UNSIGNED NOT NULL DEFAULT 1,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_word_progress` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `word_id` INTEGER NOT NULL,
    `learning_status` ENUM('new', 'not_recognized', 'recognized', 'understood', 'recalled', 'used', 'mastered') NOT NULL DEFAULT 'new',
    `difficulty` TINYINT NOT NULL DEFAULT 3,
    `first_seen_at` DATETIME(3) NULL,
    `first_studied_at` DATETIME(3) NULL,
    `last_review_at` DATETIME(3) NULL,
    `next_review_at` DATETIME(3) NULL,
    `mastered_at` DATETIME(3) NULL,
    `total_reviews` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `correct_reviews` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `incorrect_reviews` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `current_correct_streak` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `longest_correct_streak` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `ease_factor` DECIMAL(4, 2) NOT NULL DEFAULT 2.50,
    `review_interval_days` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `personal_note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_progress_due`(`user_id`, `next_review_at`),
    INDEX `idx_progress_status`(`user_id`, `learning_status`),
    UNIQUE INDEX `uq_user_word`(`user_id`, `word_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `study_sessions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `language_id` INTEGER NOT NULL,
    `started_at` DATETIME(3) NOT NULL,
    `ended_at` DATETIME(3) NULL,
    `new_words_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `reviewed_words_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `correct_answers` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `incorrect_answers` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `notes` TEXT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `review_attempts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `word_id` INTEGER NOT NULL,
    `question_id` INTEGER NULL,
    `study_session_id` INTEGER NULL,
    `reviewed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `user_answer` TEXT NULL,
    `correct_answer` TEXT NULL,
    `result` ENUM('correct', 'incorrect', 'partial') NOT NULL,
    `response_time_seconds` DECIMAL(7, 2) NULL,
    `recall_level` TINYINT NOT NULL,
    `status_before` VARCHAR(30) NULL,
    `status_after` VARCHAR(30) NOT NULL,
    `next_review_at` DATETIME(3) NULL,

    INDEX `idx_attempts_user_date`(`user_id`, `reviewed_at`),
    INDEX `idx_attempts_word_date`(`user_id`, `word_id`, `reviewed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `word_status_history` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `word_id` INTEGER NOT NULL,
    `old_status` VARCHAR(30) NULL,
    `new_status` VARCHAR(30) NOT NULL,
    `reason` VARCHAR(255) NULL,
    `changed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_status_history_user_word`(`user_id`, `word_id`, `changed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `daily_learning_stats` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `language_id` INTEGER NOT NULL,
    `goal_id` INTEGER NULL,
    `progress_date` DATE NOT NULL,
    `new_words_studied` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `words_recognized` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `words_understood` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `words_mastered` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `words_reviewed` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `correct_answers` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `incorrect_answers` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `study_minutes` SMALLINT UNSIGNED NOT NULL DEFAULT 0,

    UNIQUE INDEX `uq_daily_user_language`(`user_id`, `language_id`, `progress_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refresh_tokens` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `family_id` VARCHAR(36) NOT NULL,
    `token_hash` VARCHAR(255) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,
    `revoked_at` DATETIME(3) NULL,
    `user_agent` VARCHAR(255) NULL,
    `ip_address` VARCHAR(45) NULL,

    UNIQUE INDEX `refresh_tokens_token_hash_key`(`token_hash`),
    INDEX `idx_refresh_tokens_user`(`user_id`),
    INDEX `idx_refresh_tokens_family`(`family_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `password_reset_tokens` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `token_hash` VARCHAR(255) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `password_reset_tokens_token_hash_key`(`token_hash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_native_language_id_fkey` FOREIGN KEY (`native_language_id`) REFERENCES `languages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_language_profiles` ADD CONSTRAINT `user_language_profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_language_profiles` ADD CONSTRAINT `user_language_profiles_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learning_goals` ADD CONSTRAINT `learning_goals_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learning_goals` ADD CONSTRAINT `learning_goals_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `words` ADD CONSTRAINT `words_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `word_translations` ADD CONSTRAINT `word_translations_word_id_fkey` FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `word_translations` ADD CONSTRAINT `word_translations_translation_language_id_fkey` FOREIGN KEY (`translation_language_id`) REFERENCES `languages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `word_categories` ADD CONSTRAINT `word_categories_word_id_fkey` FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `word_categories` ADD CONSTRAINT `word_categories_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `examples` ADD CONSTRAINT `examples_word_id_fkey` FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `examples` ADD CONSTRAINT `examples_translation_language_id_fkey` FOREIGN KEY (`translation_language_id`) REFERENCES `languages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `examples` ADD CONSTRAINT `examples_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `questions` ADD CONSTRAINT `questions_word_id_fkey` FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `questions` ADD CONSTRAINT `questions_exercise_type_id_fkey` FOREIGN KEY (`exercise_type_id`) REFERENCES `exercise_types`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `questions` ADD CONSTRAINT `questions_question_language_id_fkey` FOREIGN KEY (`question_language_id`) REFERENCES `languages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `question_options` ADD CONSTRAINT `question_options_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_word_progress` ADD CONSTRAINT `user_word_progress_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_word_progress` ADD CONSTRAINT `user_word_progress_word_id_fkey` FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_sessions` ADD CONSTRAINT `study_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_sessions` ADD CONSTRAINT `study_sessions_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `review_attempts` ADD CONSTRAINT `review_attempts_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `review_attempts` ADD CONSTRAINT `review_attempts_word_id_fkey` FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `review_attempts` ADD CONSTRAINT `review_attempts_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `review_attempts` ADD CONSTRAINT `review_attempts_study_session_id_fkey` FOREIGN KEY (`study_session_id`) REFERENCES `study_sessions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `word_status_history` ADD CONSTRAINT `word_status_history_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `word_status_history` ADD CONSTRAINT `word_status_history_word_id_fkey` FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `daily_learning_stats` ADD CONSTRAINT `daily_learning_stats_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `daily_learning_stats` ADD CONSTRAINT `daily_learning_stats_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `daily_learning_stats` ADD CONSTRAINT `daily_learning_stats_goal_id_fkey` FOREIGN KEY (`goal_id`) REFERENCES `learning_goals`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `password_reset_tokens` ADD CONSTRAINT `password_reset_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
