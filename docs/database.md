# Database Reference

Source of truth for the schema: [`database/schema.prisma`](../database/schema.prisma).
Original functional reference (kept unmodified):
[`database/original-schema/language_learning_platform.sql`](../database/original-schema/language_learning_platform.sql).
Deviations between the two, and why, are logged in
[`architecture.md`](architecture.md) §8.

## Tables

| Table                            | Purpose                                                                                                                                                                      |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `languages`                      | Supported languages (seeded: es, en, fr, de, it, pt, zh, ja, ar)                                                                                                             |
| `users`                          | Accounts. `password_hash` is Argon2id; `role` is the single primary `STUDENT`/`TEACHER`/`ADMIN` role                                                                         |
| `user_role_memberships`          | Role memberships retained separately so multi-role authorization can be enabled later without changing the account model                                                     |
| `teacher_students`               | Direct, optionally language-specific teacher-to-student assignments                                                                                                          |
| `class_groups`                   | Language/CEFR classes created by teachers or administrators                                                                                                                  |
| `class_group_students`           | Many-to-many students in class groups                                                                                                                                        |
| `class_group_teachers`           | Many-to-many teachers in class groups                                                                                                                                        |
| `user_language_profiles`         | Per-user, per-language settings (CEFR levels, recommended daily goals, streaks)                                                                                              |
| `learning_goals`                 | User-defined vocabulary targets with a date range                                                                                                                            |
| `words`                          | Vocabulary entries. Unique per `(language_id, word, part_of_speech, sense_label)` so the same spelling and grammatical category can retain distinct meanings and CEFR levels |
| `word_translations`              | Translations of a word into any language, not just the user's native one                                                                                                     |
| `categories` / `word_categories` | Tagging (daily_life, work, education, travel, technology, ...)                                                                                                               |
| `examples`                       | Example sentences, optionally translated                                                                                                                                     |
| `exercise_types`                 | Configurable exercise catalog (not a hardcoded enum — new exercise types are just new rows)                                                                                  |
| `questions` / `question_options` | Authored exercise content per word                                                                                                                                           |
| `exercise_assignments`           | Teacher/admin activities with ownership, group, start/due dates, and lifecycle status                                                                                        |
| `exercise_assignment_students`   | Per-student assignment completion, score, attempts, and feedback                                                                                                             |
| `cefr_level_requirements`        | Administrator-defined accuracy, mastery, and review thresholds for level transitions                                                                                         |
| `level_change_proposals`         | Teacher proposals and administrator decisions for controlled CEFR progression                                                                                                |
| `audit_logs`                     | Immutable record of important administrative and global-content mutations                                                                                                    |
| `user_word_progress`             | Current spaced-repetition state per (user, word) — unique constraint enforced                                                                                                |
| `study_sessions`                 | Start/end + counters for one study session                                                                                                                                   |
| `review_attempts`                | **Immutable** history of every answer ever submitted                                                                                                                         |
| `word_status_history`            | Every status transition a word went through, per user                                                                                                                        |
| `daily_learning_stats`           | Daily aggregates per (user, language) — powers the dashboard/timeline charts                                                                                                 |
| `refresh_tokens`                 | Hashed rotating refresh tokens (not in the original SQL — added for auth, see architecture doc §4)                                                                           |
| `password_reset_tokens`          | Hashed, single-use, expiring reset tokens                                                                                                                                    |

## Learning status state machine

```text
new -> not_recognized -> recognized -> understood -> recalled -> used -> mastered
```

A word is only `mastered` once it has **4 or more prior reviews** and the
current answer scores recall level 5 — never on the first exposure. Every
transition is logged to `word_status_history`.

## Spaced-repetition rules

Recall level (0-5, self-reported by the user after answering) drives both
the new status and the next review interval. Ported 1:1 from the original
`sp_record_review` stored procedure into
`ReviewService.recordAttempt()` (`libs/api/feature-study`):

| Recall level                  | New status       | Interval |
| ----------------------------- | ---------------- | -------- |
| 0-1                           | `not_recognized` | 1 day    |
| 2                             | `recognized`     | 2 days   |
| 3                             | `understood`     | 4 days   |
| 4                             | `recalled`       | 7 days   |
| 5, fewer than 4 prior reviews | `used`           | 14 days  |
| 5, 4+ prior reviews           | `mastered`       | 30 days  |

## Views → backend queries

The original SQL's views and stored procedure were **not** carried over as
raw SQL objects. Each was translated into a Prisma-backed NestJS service
method, per spec §13 ("traduce la lógica principal a servicios
transaccionales"):

| Original SQL object         | Backend equivalent                                                                |
| --------------------------- | --------------------------------------------------------------------------------- |
| `v_user_language_dashboard` | `ProgressService.dashboard()` → `GET /progress/dashboard`                         |
| `v_words_due_for_review`    | `StudyService.today()` / `.nextQuestion()`                                        |
| `v_goal_progress`           | `GoalsService` + `DashboardPageComponent`'s client-side goal-progress computation |
| `v_learning_timeline`       | `ProgressService.timeline()` → `GET /progress/timeline`                           |
| `v_word_learning_history`   | `ProgressService.wordHistory()` → `GET /progress/words/:wordId/history`           |
| `sp_record_review`          | `ReviewService.recordAttempt()` → `POST /reviews` (single Prisma transaction)     |

## Notable schema decisions

- **`Int` (unsigned INT) primary keys, not `BIGINT UNSIGNED`.** Keeps every
  ID JSON-serializable without `BigInt` handling anywhere in the stack.
  `INT UNSIGNED` supports ~4.29B rows/table — far beyond MVP scale.
- **CHECK constraints live in application code**, not SQL — Prisma's
  schema language has no CHECK syntax, and the architecture already
  mandates business rules live in backend services. E.g. `targetDate >=
startDate` and `targetWordCount > 0` are validated in `GoalsService`,
  matching the original `chk_goal_dates` / `chk_target_word_count`.
- **Prisma driver adapter**: Prisma 7 has no bundled query engine; MySQL
  access goes through `@prisma/adapter-mariadb` (the `mariadb` npm driver
  is wire-protocol compatible with MySQL 8 — there is no
  `@prisma/adapter-mysql`). See architecture doc §3.1.
- Row-level locking for the review transaction
  (`SELECT ... FOR UPDATE`, matching the original procedure) is done via
  `tx.$queryRaw` inside `prisma.$transaction()`, since Prisma's high-level
  API has no native `FOR UPDATE` support.

## Migrations

Location: `database/migrations/` (matches the spec's tree literally — see
architecture doc §8). Generate a new one after editing
`database/schema.prisma`:

```bash
npm run db:migrate     # dev: creates + applies a migration, regenerates the client
npm run db:deploy      # CI/prod: applies pending migrations only, no prompts
```
