-- Multilingual Language Learning Platform
-- MySQL 8.0+
-- Passwords must be hashed with Argon2id or bcrypt in the backend.
-- Never store or compare plain-text passwords.

DROP DATABASE IF EXISTS language_learning_platform;
CREATE DATABASE language_learning_platform
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE language_learning_platform;

-- ============================================================
-- CORE TABLES
-- ============================================================

CREATE TABLE languages (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    language_code VARCHAR(10) NOT NULL UNIQUE,
    language_name VARCHAR(100) NOT NULL UNIQUE,
    native_name VARCHAR(100) NOT NULL,
    writing_system VARCHAR(100),
    text_direction ENUM('ltr','rtl') NOT NULL DEFAULT 'ltr',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(120),
    native_language_id BIGINT UNSIGNED NULL,
    email_verified_at DATETIME NULL,
    password_changed_at DATETIME NULL,
    last_login_at DATETIME NULL,
    failed_login_attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    locked_until DATETIME NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (native_language_id)
        REFERENCES languages(id)
        ON DELETE SET NULL
);

CREATE TABLE user_language_profiles (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    language_id BIGINT UNSIGNED NOT NULL,
    current_cefr_level ENUM('A0','A1','A2','B1','B2','C1','C2')
        NOT NULL DEFAULT 'A0',
    target_cefr_level ENUM('A1','A2','B1','B2','C1','C2') NULL,
    daily_new_word_limit SMALLINT UNSIGNED NOT NULL DEFAULT 10,
    daily_review_limit SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    started_at DATE NOT NULL DEFAULT (CURRENT_DATE),
    last_activity_at DATETIME NULL,
    total_study_minutes INT UNSIGNED NOT NULL DEFAULT 0,
    current_study_streak INT UNSIGNED NOT NULL DEFAULT 0,
    longest_study_streak INT UNSIGNED NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uq_user_language (user_id, language_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (language_id) REFERENCES languages(id) ON DELETE CASCADE
);

CREATE TABLE learning_goals (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    language_id BIGINT UNSIGNED NOT NULL,
    goal_name VARCHAR(180) NOT NULL,
    target_word_count INT UNSIGNED NOT NULL,
    start_date DATE NOT NULL,
    target_date DATE NOT NULL,
    daily_new_word_target SMALLINT UNSIGNED NOT NULL,
    daily_review_target SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    target_cefr_level ENUM('A1','A2','B1','B2','C1','C2') NULL,
    status ENUM('planned','active','paused','completed','cancelled')
        NOT NULL DEFAULT 'planned',
    completed_at DATETIME NULL,
    notes TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (language_id) REFERENCES languages(id) ON DELETE CASCADE,
    CONSTRAINT chk_goal_dates CHECK (target_date >= start_date),
    CONSTRAINT chk_target_word_count CHECK (target_word_count > 0)
);

CREATE TABLE words (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    language_id BIGINT UNSIGNED NOT NULL,
    word VARCHAR(150) NOT NULL,
    lemma VARCHAR(150),
    part_of_speech VARCHAR(40) NOT NULL,
    pronunciation VARCHAR(180),
    phonetic_alphabet VARCHAR(30) DEFAULT 'IPA',
    definition_in_target_language TEXT,
    cefr_level ENUM('A1','A2','B1','B2','C1','C2') NULL,
    frequency_rank INT UNSIGNED NULL,
    source_name VARCHAR(150),
    source_reference VARCHAR(500),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_language_word_pos (
        language_id, word, part_of_speech
    ),
    FOREIGN KEY (language_id) REFERENCES languages(id) ON DELETE CASCADE
);

CREATE TABLE word_translations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    word_id BIGINT UNSIGNED NOT NULL,
    translation_language_id BIGINT UNSIGNED NOT NULL,
    meaning TEXT NOT NULL,
    usage_note TEXT,
    is_primary BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE,
    FOREIGN KEY (translation_language_id)
        REFERENCES languages(id) ON DELETE CASCADE
);

CREATE TABLE categories (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    color VARCHAR(20)
);

CREATE TABLE word_categories (
    word_id BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (word_id, category_id),
    FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

CREATE TABLE examples (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    word_id BIGINT UNSIGNED NOT NULL,
    sentence TEXT NOT NULL,
    translation_language_id BIGINT UNSIGNED NULL,
    translated_sentence TEXT,
    context VARCHAR(100),
    example_type ENUM('simple','daily','personal','formal','other')
        NOT NULL DEFAULT 'simple',
    created_by_user_id BIGINT UNSIGNED NULL,
    audio_url VARCHAR(500),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE,
    FOREIGN KEY (translation_language_id)
        REFERENCES languages(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by_user_id)
        REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- EXERCISES
-- ============================================================

CREATE TABLE exercise_types (
    id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    exercise_code VARCHAR(50) NOT NULL UNIQUE,
    exercise_name VARCHAR(100) NOT NULL,
    description TEXT,
    requires_audio BOOLEAN NOT NULL DEFAULT FALSE,
    requires_manual_review BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE questions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    word_id BIGINT UNSIGNED NOT NULL,
    exercise_type_id SMALLINT UNSIGNED NOT NULL,
    question_language_id BIGINT UNSIGNED NULL,
    question_text TEXT NOT NULL,
    correct_answer TEXT NULL,
    accepted_answers JSON NULL,
    explanation TEXT,
    answer_evaluation_strategy ENUM(
        'exact',
        'case_insensitive',
        'contains_lemma',
        'manual',
        'semantic'
    ) NOT NULL DEFAULT 'case_insensitive',
    audio_url VARCHAR(500),
    difficulty TINYINT UNSIGNED NOT NULL DEFAULT 3,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE,
    FOREIGN KEY (exercise_type_id)
        REFERENCES exercise_types(id) ON DELETE RESTRICT,
    FOREIGN KEY (question_language_id)
        REFERENCES languages(id) ON DELETE SET NULL,
    CONSTRAINT chk_question_difficulty CHECK (difficulty BETWEEN 1 AND 5)
);

CREATE TABLE question_options (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    question_id BIGINT UNSIGNED NOT NULL,
    option_text TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL DEFAULT FALSE,
    display_order SMALLINT UNSIGNED NOT NULL DEFAULT 1,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);

-- ============================================================
-- CURRENT PROGRESS AND COMPLETE HISTORY
-- ============================================================

CREATE TABLE user_word_progress (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    word_id BIGINT UNSIGNED NOT NULL,
    learning_status ENUM(
        'new',
        'not_recognized',
        'recognized',
        'understood',
        'recalled',
        'used',
        'mastered'
    ) NOT NULL DEFAULT 'new',
    difficulty TINYINT UNSIGNED NOT NULL DEFAULT 3,
    first_seen_at DATETIME NULL,
    first_studied_at DATETIME NULL,
    last_review_at DATETIME NULL,
    next_review_at DATETIME NULL,
    mastered_at DATETIME NULL,
    total_reviews INT UNSIGNED NOT NULL DEFAULT 0,
    correct_reviews INT UNSIGNED NOT NULL DEFAULT 0,
    incorrect_reviews INT UNSIGNED NOT NULL DEFAULT 0,
    current_correct_streak INT UNSIGNED NOT NULL DEFAULT 0,
    longest_correct_streak INT UNSIGNED NOT NULL DEFAULT 0,
    ease_factor DECIMAL(4,2) NOT NULL DEFAULT 2.50,
    review_interval_days INT UNSIGNED NOT NULL DEFAULT 0,
    personal_note TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_word (user_id, word_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE,
    CONSTRAINT chk_progress_difficulty CHECK (difficulty BETWEEN 1 AND 5)
);

CREATE TABLE study_sessions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    language_id BIGINT UNSIGNED NOT NULL,
    started_at DATETIME NOT NULL,
    ended_at DATETIME NULL,
    new_words_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    reviewed_words_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    correct_answers SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    incorrect_answers SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    notes TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (language_id) REFERENCES languages(id) ON DELETE CASCADE,
    CONSTRAINT chk_session_dates
        CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE TABLE review_attempts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    word_id BIGINT UNSIGNED NOT NULL,
    question_id BIGINT UNSIGNED NULL,
    study_session_id BIGINT UNSIGNED NULL,
    reviewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    user_answer TEXT,
    correct_answer TEXT,
    result ENUM('correct','incorrect','partial') NOT NULL,
    response_time_seconds DECIMAL(7,2) NULL,
    recall_level TINYINT UNSIGNED NOT NULL,
    status_before VARCHAR(30) NULL,
    status_after VARCHAR(30) NOT NULL,
    next_review_at DATETIME NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE SET NULL,
    FOREIGN KEY (study_session_id)
        REFERENCES study_sessions(id) ON DELETE SET NULL,
    CONSTRAINT chk_recall_level CHECK (recall_level BETWEEN 0 AND 5)
);

CREATE TABLE word_status_history (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    word_id BIGINT UNSIGNED NOT NULL,
    old_status VARCHAR(30) NULL,
    new_status VARCHAR(30) NOT NULL,
    reason VARCHAR(255),
    changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE
);

CREATE TABLE daily_learning_stats (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    language_id BIGINT UNSIGNED NOT NULL,
    goal_id BIGINT UNSIGNED NULL,
    progress_date DATE NOT NULL,
    new_words_studied SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    words_recognized SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    words_understood SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    words_mastered SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    words_reviewed SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    correct_answers SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    incorrect_answers SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    study_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    UNIQUE KEY uq_daily_user_language (
        user_id, language_id, progress_date
    ),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (language_id) REFERENCES languages(id) ON DELETE CASCADE,
    FOREIGN KEY (goal_id) REFERENCES learning_goals(id) ON DELETE SET NULL
);

CREATE TABLE password_reset_tokens (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_words_language_level
    ON words (language_id, cefr_level);

CREATE INDEX idx_words_lookup
    ON words (word, language_id);

CREATE INDEX idx_progress_due
    ON user_word_progress (user_id, next_review_at);

CREATE INDEX idx_progress_status
    ON user_word_progress (user_id, learning_status);

CREATE INDEX idx_attempts_user_date
    ON review_attempts (user_id, reviewed_at);

CREATE INDEX idx_attempts_word_date
    ON review_attempts (user_id, word_id, reviewed_at);

CREATE INDEX idx_status_history_user_word
    ON word_status_history (user_id, word_id, changed_at);

-- ============================================================
-- SEED DATA
-- ============================================================

INSERT INTO languages (
    language_code, language_name, native_name,
    writing_system, text_direction
) VALUES
('es','Spanish','Español','Latin','ltr'),
('en','English','English','Latin','ltr'),
('fr','French','Français','Latin','ltr'),
('de','German','Deutsch','Latin','ltr'),
('it','Italian','Italiano','Latin','ltr'),
('pt','Portuguese','Português','Latin','ltr'),
('zh','Chinese','中文','Chinese characters','ltr'),
('ja','Japanese','日本語','Kanji, Hiragana and Katakana','ltr'),
('ar','Arabic','العربية','Arabic','rtl');

INSERT INTO exercise_types (
    exercise_code, exercise_name, description,
    requires_audio, requires_manual_review
) VALUES
('target_to_native','Target language to native language',
 'Translate into the user native language.',FALSE,FALSE),
('native_to_target','Native language to target language',
 'Translate into the language being studied.',FALSE,FALSE),
('fill_in_the_blank','Fill in the blank',
 'Complete a sentence using the correct word.',FALSE,FALSE),
('multiple_choice','Multiple choice',
 'Choose the correct answer.',FALSE,FALSE),
('context_meaning','Meaning in context',
 'Identify meaning from context.',FALSE,FALSE),
('conjugation','Conjugation',
 'Use the correct grammatical form.',FALSE,FALSE),
('sentence_ordering','Sentence ordering',
 'Put fragments in the correct order.',FALSE,FALSE),
('matching','Matching',
 'Match words with meanings or related forms.',FALSE,FALSE),
('spelling','Spelling',
 'Write the correct spelling.',TRUE,FALSE),
('listening','Listening',
 'Listen and identify or write the answer.',TRUE,FALSE),
('pronunciation','Pronunciation',
 'Record and evaluate pronunciation.',TRUE,TRUE),
('sentence_writing','Sentence writing',
 'Write an original sentence using the target word.',FALSE,TRUE);

INSERT INTO categories (name, description, color) VALUES
('daily_life','Vocabulary used in everyday situations','#9B59B6'),
('work','Vocabulary related to jobs and professional life','#3498DB'),
('education','Vocabulary related to study and learning','#2ECC71'),
('travel','Vocabulary related to travel and transport','#F39C12'),
('technology','Vocabulary related to computers and technology','#1ABC9C');

-- Replace this placeholder with a real Argon2id or bcrypt hash.
INSERT INTO users (
    username, email, password_hash, display_name,
    native_language_id, email_verified_at
)
SELECT
    'student01',
    'student01@example.com',
    'REPLACE_WITH_A_REAL_ARGON2ID_OR_BCRYPT_HASH',
    'Student 01',
    id,
    NOW()
FROM languages
WHERE language_code = 'es';

INSERT INTO user_language_profiles (
    user_id, language_id, current_cefr_level,
    target_cefr_level, daily_new_word_limit, daily_review_limit
)
SELECT
    u.id, l.id, 'A1', 'B2', 15, 45
FROM users u
JOIN languages l ON l.language_code = 'en'
WHERE u.username = 'student01';

INSERT INTO learning_goals (
    user_id, language_id, goal_name, target_word_count,
    start_date, target_date, daily_new_word_target,
    daily_review_target, target_cefr_level, status, notes
)
SELECT
    u.id,
    l.id,
    'Learn 3,000 core English words',
    3000,
    CURRENT_DATE,
    DATE_ADD(CURRENT_DATE, INTERVAL 200 DAY),
    15,
    45,
    'B2',
    'active',
    'Study 15 new words and review 45 words every day.'
FROM users u
JOIN languages l ON l.language_code = 'en'
WHERE u.username = 'student01';

-- ============================================================
-- SAMPLE VOCABULARY: CROSS
-- ============================================================

INSERT INTO words (
    language_id, word, lemma, part_of_speech,
    pronunciation, definition_in_target_language,
    cefr_level, source_name
)
SELECT
    id,
    'cross',
    'cross',
    'verb',
    '/krɒs/',
    'to go from one side of something to the other',
    'A2',
    'Core vocabulary'
FROM languages
WHERE language_code = 'en';

INSERT INTO word_translations (
    word_id, translation_language_id,
    meaning, usage_note, is_primary
)
SELECT
    w.id,
    es.id,
    'cruzar; atravesar',
    'Common combinations: cross the street, cross the road, cross a bridge.',
    TRUE
FROM words w
JOIN languages en ON en.id = w.language_id
JOIN languages es ON es.language_code = 'es'
WHERE en.language_code = 'en'
  AND w.word = 'cross'
  AND w.part_of_speech = 'verb';

INSERT INTO examples (
    word_id, sentence, translation_language_id,
    translated_sentence, context, example_type
)
SELECT
    w.id,
    'Look both ways before you cross the road.',
    es.id,
    'Mira hacia ambos lados antes de cruzar la carretera.',
    'daily_life',
    'daily'
FROM words w
JOIN languages en ON en.id = w.language_id
JOIN languages es ON es.language_code = 'es'
WHERE en.language_code = 'en'
  AND w.word = 'cross'
  AND w.part_of_speech = 'verb';

INSERT INTO questions (
    word_id, exercise_type_id, question_language_id,
    question_text, correct_answer, accepted_answers,
    explanation, answer_evaluation_strategy, difficulty
)
SELECT
    w.id,
    et.id,
    en.id,
    'Look both ways before you ___ the road.',
    'cross',
    JSON_ARRAY('cross'),
    '"Cross the road" means to move from one side to the other.',
    'case_insensitive',
    2
FROM words w
JOIN languages en ON en.id = w.language_id
JOIN exercise_types et ON et.exercise_code = 'fill_in_the_blank'
WHERE en.language_code = 'en'
  AND w.word = 'cross'
  AND w.part_of_speech = 'verb';

INSERT INTO question_options (
    question_id, option_text, is_correct, display_order
)
SELECT id, 'cross', TRUE, 1
FROM questions
WHERE question_text = 'Look both ways before you ___ the road.';

INSERT INTO question_options (
    question_id, option_text, is_correct, display_order
)
SELECT id, 'arrive', FALSE, 2
FROM questions
WHERE question_text = 'Look both ways before you ___ the road.';

INSERT INTO question_options (
    question_id, option_text, is_correct, display_order
)
SELECT id, 'travel', FALSE, 3
FROM questions
WHERE question_text = 'Look both ways before you ___ the road.';

INSERT INTO question_options (
    question_id, option_text, is_correct, display_order
)
SELECT id, 'stop', FALSE, 4
FROM questions
WHERE question_text = 'Look both ways before you ___ the road.';

INSERT INTO user_word_progress (
    user_id, word_id, learning_status, difficulty,
    first_seen_at, first_studied_at, next_review_at
)
SELECT
    u.id,
    w.id,
    'understood',
    2,
    NOW(),
    NOW(),
    DATE_ADD(NOW(), INTERVAL 1 DAY)
FROM users u
JOIN words w ON w.word = 'cross'
JOIN languages l ON l.id = w.language_id
WHERE u.username = 'student01'
  AND l.language_code = 'en'
  AND w.part_of_speech = 'verb';

INSERT INTO word_status_history (
    user_id, word_id, old_status, new_status, reason
)
SELECT
    u.id,
    w.id,
    NULL,
    'understood',
    'Word added to the user learning list.'
FROM users u
JOIN words w ON w.word = 'cross'
JOIN languages l ON l.id = w.language_id
WHERE u.username = 'student01'
  AND l.language_code = 'en'
  AND w.part_of_speech = 'verb';

-- ============================================================
-- DASHBOARD VIEWS
-- ============================================================

CREATE OR REPLACE VIEW v_user_language_dashboard AS
SELECT
    u.id AS user_id,
    u.username,
    l.id AS language_id,
    l.language_name,
    ulp.current_cefr_level,
    ulp.target_cefr_level,
    COUNT(uwp.id) AS total_words_started,
    SUM(uwp.learning_status IN (
        'recognized','understood','recalled','used','mastered'
    )) AS words_recognized_or_better,
    SUM(uwp.learning_status IN (
        'understood','recalled','used','mastered'
    )) AS words_understood_or_better,
    SUM(uwp.learning_status = 'mastered') AS mastered_words,
    SUM(
        uwp.next_review_at IS NULL
        OR uwp.next_review_at <= NOW()
    ) AS reviews_due,
    COALESCE(SUM(uwp.total_reviews),0) AS total_reviews,
    COALESCE(SUM(uwp.correct_reviews),0) AS correct_reviews,
    ROUND(
        100.0 * COALESCE(SUM(uwp.correct_reviews),0)
        / NULLIF(COALESCE(SUM(uwp.total_reviews),0),0),
        2
    ) AS accuracy_percentage,
    ulp.total_study_minutes,
    ulp.current_study_streak,
    ulp.longest_study_streak
FROM users u
JOIN user_language_profiles ulp ON ulp.user_id = u.id
JOIN languages l ON l.id = ulp.language_id
LEFT JOIN words w ON w.language_id = l.id
LEFT JOIN user_word_progress uwp
    ON uwp.user_id = u.id
   AND uwp.word_id = w.id
GROUP BY
    u.id, u.username, l.id, l.language_name,
    ulp.current_cefr_level, ulp.target_cefr_level,
    ulp.total_study_minutes,
    ulp.current_study_streak,
    ulp.longest_study_streak;

CREATE OR REPLACE VIEW v_words_due_for_review AS
SELECT
    uwp.user_id,
    u.username,
    l.id AS language_id,
    l.language_name,
    w.id AS word_id,
    w.word,
    w.part_of_speech,
    w.cefr_level,
    uwp.learning_status,
    uwp.difficulty,
    uwp.total_reviews,
    uwp.correct_reviews,
    uwp.current_correct_streak,
    uwp.next_review_at
FROM user_word_progress uwp
JOIN users u ON u.id = uwp.user_id
JOIN words w ON w.id = uwp.word_id
JOIN languages l ON l.id = w.language_id
WHERE uwp.next_review_at IS NULL
   OR uwp.next_review_at <= NOW();

CREATE OR REPLACE VIEW v_goal_progress AS
SELECT
    lg.id AS goal_id,
    lg.user_id,
    u.username,
    lg.language_id,
    l.language_name,
    lg.goal_name,
    lg.target_word_count,
    lg.start_date,
    lg.target_date,
    lg.status,
    COUNT(DISTINCT uwp.word_id) AS words_started,
    COUNT(DISTINCT CASE
        WHEN uwp.learning_status = 'mastered'
        THEN uwp.word_id
    END) AS words_mastered,
    GREATEST(
        lg.target_word_count -
        COUNT(DISTINCT CASE
            WHEN uwp.learning_status = 'mastered'
            THEN uwp.word_id
        END),
        0
    ) AS words_remaining,
    ROUND(
        100.0 * COUNT(DISTINCT CASE
            WHEN uwp.learning_status = 'mastered'
            THEN uwp.word_id
        END)
        / NULLIF(lg.target_word_count,0),
        2
    ) AS completion_percentage,
    DATEDIFF(lg.target_date,CURRENT_DATE) AS days_remaining
FROM learning_goals lg
JOIN users u ON u.id = lg.user_id
JOIN languages l ON l.id = lg.language_id
LEFT JOIN words w ON w.language_id = lg.language_id
LEFT JOIN user_word_progress uwp
    ON uwp.user_id = lg.user_id
   AND uwp.word_id = w.id
GROUP BY
    lg.id, lg.user_id, u.username, lg.language_id,
    l.language_name, lg.goal_name, lg.target_word_count,
    lg.start_date, lg.target_date, lg.status;

CREATE OR REPLACE VIEW v_learning_timeline AS
SELECT
    dls.user_id,
    u.username,
    dls.language_id,
    l.language_name,
    dls.progress_date,
    dls.new_words_studied,
    dls.words_reviewed,
    dls.words_mastered,
    dls.correct_answers,
    dls.incorrect_answers,
    dls.study_minutes,
    SUM(dls.new_words_studied) OVER (
        PARTITION BY dls.user_id, dls.language_id
        ORDER BY dls.progress_date
    ) AS cumulative_new_words,
    SUM(dls.words_mastered) OVER (
        PARTITION BY dls.user_id, dls.language_id
        ORDER BY dls.progress_date
    ) AS cumulative_mastered_words
FROM daily_learning_stats dls
JOIN users u ON u.id = dls.user_id
JOIN languages l ON l.id = dls.language_id;

CREATE OR REPLACE VIEW v_word_learning_history AS
SELECT
    ra.user_id,
    u.username,
    l.language_name,
    w.word,
    w.part_of_speech,
    ra.reviewed_at,
    ra.user_answer,
    ra.correct_answer,
    ra.result,
    ra.response_time_seconds,
    ra.recall_level,
    ra.status_before,
    ra.status_after,
    ra.next_review_at
FROM review_attempts ra
JOIN users u ON u.id = ra.user_id
JOIN words w ON w.id = ra.word_id
JOIN languages l ON l.id = w.language_id;

-- ============================================================
-- BUSINESS LOGIC PROCEDURE
-- ============================================================

DELIMITER $$

CREATE PROCEDURE sp_record_review (
    IN p_user_id BIGINT UNSIGNED,
    IN p_word_id BIGINT UNSIGNED,
    IN p_question_id BIGINT UNSIGNED,
    IN p_study_session_id BIGINT UNSIGNED,
    IN p_user_answer TEXT,
    IN p_correct_answer TEXT,
    IN p_result VARCHAR(20),
    IN p_response_time_seconds DECIMAL(7,2),
    IN p_recall_level TINYINT UNSIGNED
)
BEGIN
    DECLARE v_old_status VARCHAR(30);
    DECLARE v_new_status VARCHAR(30);
    DECLARE v_total_reviews INT UNSIGNED;
    DECLARE v_current_streak INT UNSIGNED;
    DECLARE v_new_streak INT UNSIGNED;
    DECLARE v_longest_streak INT UNSIGNED;
    DECLARE v_interval_days INT UNSIGNED;
    DECLARE v_next_review_at DATETIME;
    DECLARE v_language_id BIGINT UNSIGNED;
    DECLARE v_mastered_increment SMALLINT UNSIGNED DEFAULT 0;

    IF p_recall_level > 5 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Recall level must be between 0 and 5.';
    END IF;

    IF p_result NOT IN ('correct','incorrect','partial') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid review result.';
    END IF;

    START TRANSACTION;

    SELECT
        learning_status,
        total_reviews,
        current_correct_streak,
        longest_correct_streak
    INTO
        v_old_status,
        v_total_reviews,
        v_current_streak,
        v_longest_streak
    FROM user_word_progress
    WHERE user_id = p_user_id
      AND word_id = p_word_id
    FOR UPDATE;

    SELECT language_id
    INTO v_language_id
    FROM words
    WHERE id = p_word_id;

    SET v_new_status = CASE
        WHEN p_recall_level <= 1 THEN 'not_recognized'
        WHEN p_recall_level = 2 THEN 'recognized'
        WHEN p_recall_level = 3 THEN 'understood'
        WHEN p_recall_level = 4 THEN 'recalled'
        WHEN p_recall_level = 5 AND v_total_reviews >= 4 THEN 'mastered'
        WHEN p_recall_level = 5 THEN 'used'
        ELSE v_old_status
    END;

    SET v_interval_days = CASE
        WHEN p_recall_level <= 1 THEN 1
        WHEN p_recall_level = 2 THEN 2
        WHEN p_recall_level = 3 THEN 4
        WHEN p_recall_level = 4 THEN 7
        WHEN p_recall_level = 5 AND v_total_reviews < 4 THEN 14
        WHEN p_recall_level = 5 THEN 30
        ELSE 1
    END;

    SET v_next_review_at =
        DATE_ADD(NOW(), INTERVAL v_interval_days DAY);

    SET v_new_streak = CASE
        WHEN p_result = 'correct' THEN v_current_streak + 1
        ELSE 0
    END;

    SET v_longest_streak =
        GREATEST(v_longest_streak, v_new_streak);

    IF v_old_status <> 'mastered'
       AND v_new_status = 'mastered' THEN
        SET v_mastered_increment = 1;
    END IF;

    INSERT INTO review_attempts (
        user_id, word_id, question_id, study_session_id,
        user_answer, correct_answer, result,
        response_time_seconds, recall_level,
        status_before, status_after, next_review_at
    ) VALUES (
        p_user_id, p_word_id, p_question_id, p_study_session_id,
        p_user_answer, p_correct_answer, p_result,
        p_response_time_seconds, p_recall_level,
        v_old_status, v_new_status, v_next_review_at
    );

    UPDATE user_word_progress
    SET
        learning_status = v_new_status,
        last_review_at = NOW(),
        next_review_at = v_next_review_at,
        mastered_at = CASE
            WHEN v_new_status = 'mastered'
            THEN COALESCE(mastered_at,NOW())
            ELSE mastered_at
        END,
        total_reviews = total_reviews + 1,
        correct_reviews = correct_reviews
            + CASE WHEN p_result = 'correct' THEN 1 ELSE 0 END,
        incorrect_reviews = incorrect_reviews
            + CASE WHEN p_result = 'incorrect' THEN 1 ELSE 0 END,
        current_correct_streak = v_new_streak,
        longest_correct_streak = v_longest_streak,
        review_interval_days = v_interval_days
    WHERE user_id = p_user_id
      AND word_id = p_word_id;

    IF v_old_status <> v_new_status THEN
        INSERT INTO word_status_history (
            user_id, word_id, old_status,
            new_status, reason
        ) VALUES (
            p_user_id,
            p_word_id,
            v_old_status,
            v_new_status,
            CONCAT(
                'Recall level: ', p_recall_level,
                '; result: ', p_result
            )
        );
    END IF;

    INSERT INTO daily_learning_stats (
        user_id, language_id, progress_date,
        words_reviewed, words_mastered,
        correct_answers, incorrect_answers
    ) VALUES (
        p_user_id,
        v_language_id,
        CURRENT_DATE,
        1,
        v_mastered_increment,
        CASE WHEN p_result = 'correct' THEN 1 ELSE 0 END,
        CASE WHEN p_result = 'incorrect' THEN 1 ELSE 0 END
    )
    ON DUPLICATE KEY UPDATE
        words_reviewed = words_reviewed + 1,
        words_mastered = words_mastered + v_mastered_increment,
        correct_answers = correct_answers
            + CASE WHEN p_result = 'correct' THEN 1 ELSE 0 END,
        incorrect_answers = incorrect_answers
            + CASE WHEN p_result = 'incorrect' THEN 1 ELSE 0 END;

    UPDATE user_language_profiles
    SET last_activity_at = NOW()
    WHERE user_id = p_user_id
      AND language_id = v_language_id;

    COMMIT;
END$$

DELIMITER ;

-- ============================================================
-- USEFUL QUERIES
-- ============================================================

-- Authentication lookup:
-- SELECT id, username, email, password_hash, is_active, locked_until
-- FROM users
-- WHERE email = 'student01@example.com'
-- LIMIT 1;

-- Dashboard:
-- SELECT * FROM v_user_language_dashboard
-- WHERE username = 'student01';

-- Words due:
-- SELECT * FROM v_words_due_for_review
-- WHERE username = 'student01'
--   AND language_name = 'English'
-- ORDER BY next_review_at, difficulty DESC;

-- Full history of "cross":
-- SELECT * FROM v_word_learning_history
-- WHERE username = 'student01'
--   AND word = 'cross'
-- ORDER BY reviewed_at;

-- Timeline:
-- SELECT * FROM v_learning_timeline
-- WHERE username = 'student01'
--   AND language_name = 'English'
-- ORDER BY progress_date;

-- Goal:
-- SELECT * FROM v_goal_progress
-- WHERE username = 'student01'
--   AND language_name = 'English';

-- Example review call:
-- CALL sp_record_review(
--     1, 1, 1, NULL,
--     'cross', 'cross',
--     'correct', 3.20, 4
-- );
