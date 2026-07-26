# API Reference

Base URL: `http://localhost:3000/api/v1` (dev). Interactive docs (always
up to date, generated from the same decorators as this file summarizes):
`http://localhost:3000/api/docs`.

## Conventions

- **Auth**: `Authorization: Bearer <accessToken>` header. Every route
  requires it by default (global `JwtAuthGuard`) except those explicitly
  marked `@Public()` — see the table below.
- **Pagination** (list endpoints): request `?page=1&pageSize=20`; response
  shape:
  ```json
  { "data": [...], "meta": { "page": 1, "pageSize": 20, "total": 100, "totalPages": 5 } }
  ```
- **Errors**: every error path goes through one global filter, always this
  shape:
  ```json
  {
    "statusCode": 400,
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid.",
    "details": [],
    "timestamp": "2026-07-23T21:00:00.000Z",
    "path": "/api/v1/example"
  }
  ```
- **Timestamps**: stored and returned in UTC. The Angular app converts to
  local time for display only.
- **Roles**: `STUDENT` (default), `TEACHER`, and `ADMIN`. The JWT strategy
  reloads the primary role from the database on every request, so a role,
  lock, or deactivation change takes effect immediately. The
  `user_role_memberships` table preserves additional memberships for a
  future multi-role authorization mode; authorization currently uses only
  the single primary `users.role`.

## Auth (`/auth`) — all public

| Method | Path                    | Body                                                             | Notes                                                                                                                                                           |
| ------ | ----------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/auth/register`        | `{ username, email, password, displayName?, nativeLanguageId? }` | Returns the created `UserProfile` (no auto-login)                                                                                                               |
| POST   | `/auth/login`           | `{ email, password, rememberMe? }`                               | Returns `{ accessToken, user }`; sets `HttpOnly` refresh cookie. Rate-limited (5/60s).                                                                          |
| POST   | `/auth/refresh`         | — (uses refresh cookie)                                          | Rotates the refresh token; returns a new access token                                                                                                           |
| POST   | `/auth/logout`          | —                                                                | Revokes the current refresh token, clears the cookie                                                                                                            |
| POST   | `/auth/logout-all`      | —                                                                | **Protected.** Revokes every refresh token for the user                                                                                                         |
| POST   | `/auth/forgot-password` | `{ email }`                                                      | Always 202 with a generic message. Rate-limited (3/60s). In non-production, includes `devResetToken` (no email service is configured — see architecture doc §8) |
| POST   | `/auth/reset-password`  | `{ token, newPassword }`                                         | Rate-limited (5/60s)                                                                                                                                            |

## Users (`/users/me`) — protected

| Method | Path                     | Notes                                                                            |
| ------ | ------------------------ | -------------------------------------------------------------------------------- |
| GET    | `/users/me`              | Current profile                                                                  |
| PATCH  | `/users/me`              | `{ displayName?, nativeLanguageId? }`                                            |
| PATCH  | `/users/me/password`     | `{ currentPassword, newPassword }` — revokes all refresh tokens                  |
| GET    | `/users/me/sessions`     | Active refresh-token sessions (device/IP/created/expires, flags the current one) |
| DELETE | `/users/me/sessions/:id` | Revoke one session                                                               |

## Languages (`/languages`, `/users/me/languages`)

| Method | Path                              | Public? | Notes                                                                                                               |
| ------ | --------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------- |
| GET    | `/languages`                      | yes     | All active languages                                                                                                |
| GET    | `/users/me/languages`             | no      | Current user's studied languages + profile settings                                                                 |
| POST   | `/users/me/languages`             | no      | `{ languageId, targetCefrLevel?, dailyNewWordLimit?, dailyReviewLimit? }`; the initial current level is always `A1`. Daily values are recommended goals, not access limits |
| PATCH  | `/users/me/languages/:languageId` | no      | Update target level, recommended daily goals, or active flag. The current CEFR level cannot be changed here.         |
| DELETE | `/users/me/languages/:languageId` | no      | Removes the profile (hard delete)                                                                                   |

## Words (`/words`) and categories (`/categories`)

| Method | Path                  | Role   | Notes                                                                                                                                         |
| ------ | --------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/words`              | user   | Filters: `languageId, cefrLevel, categoryId, status, search, dueForReview`, paginated                                                         |
| GET    | `/words/:id`          | user   | Full detail incl. translations, examples, categories, current user's progress                                                                 |
| GET    | `/words/:id/history`  | user   | `WordStatusHistory` transitions (status changes only)                                                                                         |
| GET    | `/words/:id/progress` | user   | Current user's learning status, accuracy, review totals, and next review date; student CEFR access is enforced                                |
| POST   | `/words`              | ADMIN  | `{ languageId, word, partOfSpeech, senseLabel?, ..., categoryIds? }`; `senseLabel` distinguishes meanings sharing spelling and part of speech |
| PATCH  | `/words/:id`          | ADMIN  | Partial update                                                                                                                                |
| DELETE | `/words/:id`          | ADMIN  |                                                                                                                                               |
| GET    | `/categories`         | public |                                                                                                                                               |

`/words/:id/history` (status transitions) is intentionally distinct from
`/progress/words/:wordId/history` (full per-attempt exercise history) —
see architecture doc for the rationale.

Students only receive words from active language profiles at or below their
current CEFR level. Teachers and administrators can query the complete
catalog.

Word creation, update, and deletion are enforced server-side as `ADMIN`-only.
`STUDENT` and `TEACHER` requests receive `403 Forbidden`, independently of
which controls are visible in the Angular application. Review submissions also
verify that the word is available at the student's current CEFR level and that
the active question belongs to that word.

## Classrooms and teacher assignments (`/classrooms`)

| Method | Path                                                                 | Role                    | Notes                                                                    |
| ------ | -------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------ |
| GET    | `/classrooms/students`                                               | TEACHER, ADMIN          | Teachers see only directly assigned students or students in their groups |
| GET    | `/classrooms/students/:id/progress`                                  | TEACHER, ADMIN          | Per-language level and word progress; assignment ownership is enforced   |
| POST   | `/classrooms/groups`                                                 | TEACHER, ADMIN          | Create a language/CEFR class group                                       |
| GET    | `/classrooms/groups`                                                 | TEACHER, ADMIN          | Teachers see only groups they belong to                                  |
| POST   | `/classrooms/groups/:id/students`                                    | TEACHER, ADMIN          | Add an active STUDENT to an accessible group                             |
| POST   | `/classrooms/questions`                                              | TEACHER, ADMIN          | Create an owned exercise question                                        |
| PATCH  | `/classrooms/questions/:id`                                          | TEACHER, ADMIN          | Teachers may modify only their own questions                             |
| DELETE | `/classrooms/questions/:id`                                          | TEACHER, ADMIN          | Teachers may delete only their own questions                             |
| POST   | `/classrooms/assignments`                                            | TEACHER, ADMIN          | Assign a question to students and/or a class group, with start/due dates |
| GET    | `/classrooms/assignments`                                            | STUDENT, TEACHER, ADMIN | Scoped to the student, teacher author, or global administrator           |
| PATCH  | `/classrooms/assignments/:assignmentId/students/:studentId/feedback` | TEACHER, ADMIN          | Score and written feedback; teachers may grade only their assignments    |
| POST   | `/classrooms/level-proposals`                                        | TEACHER, ADMIN          | Propose a CEFR transition for an accessible student                      |

## Administration (`/admin`) — ADMIN only

| Method | Path                               | Notes                                                                                        |
| ------ | ---------------------------------- | -------------------------------------------------------------------------------------------- |
| GET    | `/admin/users`                     | Users, primary role, memberships, status, lock and last login                                |
| PATCH  | `/admin/users/:id/role`            | Assign `STUDENT`, `TEACHER`, or `ADMIN` as primary role                                      |
| PATCH  | `/admin/users/:id/status`          | Activate or deactivate an account; deactivation revokes sessions                             |
| PATCH  | `/admin/users/:id/lock`            | Lock or unlock an account; locking revokes sessions                                          |
| DELETE | `/admin/users/:id`                 | Delete an account; self-deletion and removal of the last admin are rejected                  |
| POST   | `/admin/teacher-students`          | Create/reactivate a teacher-student relation, optionally per language                        |
| POST   | `/admin/class-groups/:id/teachers` | Add a teacher to a class group                                                               |
| POST   | `/admin/level-requirements`        | Upsert accuracy, mastered-word, and review requirements for a CEFR transition                |
| PATCH  | `/admin/level-proposals/:id`       | Approve/reject a proposal; approval changes the student's current CEFR level transactionally |
| GET    | `/admin/audit-logs`                | Most recent 200 administrative audit records                                                 |

## Study (`/study`) and reviews (`/reviews`)

| Method | Path                                        | Notes                                                                                                                                                                                       |
| ------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/study/today?languageId=`                  | Exact current-CEFR plan: level totals/progress, today's learned/advanced/mastered counts, pending reviews, and question-ready scheduled words                                               |
| GET    | `/study/next-question?languageId=&wordId=?&mode=?` | Next question from the current CEFR level. `mode=balanced` prioritizes due reviews and then new words, `mode=new` requests unstarted words, and `mode=review` permits optional practice even when nothing is due. Daily goals never block this endpoint. `wordId` targets any accessible level. A1/A2 translations return four options without exposing which one is correct |
| POST   | `/study/sessions`                           | `{ languageId }` — starts a `StudySession`                                                                                                                                                  |
| PATCH  | `/study/sessions/:id/finish`                | Marks it ended                                                                                                                                                                              |
| POST   | `/reviews`                                  | `{ wordId, questionId?, studySessionId?, userAnswer, recallLevel (0-5), responseTimeSeconds? }` — returns result, correct answer, and explanation after evaluation; see architecture doc §5 |

## Progress (`/progress`)

| Method | Path                                        | Mirrors (original SQL)                                   |
| ------ | ------------------------------------------- | -------------------------------------------------------- |
| GET    | `/progress/dashboard?languageId=`           | Summary scoped to the student's exact current CEFR level |
| GET    | `/progress/timeline?languageId=`            | `v_learning_timeline`                                    |
| GET    | `/progress/status-distribution?languageId=` | (new, derived from `user_word_progress`)                 |
| GET    | `/progress/exercise-accuracy?languageId=`   | (new, derived from `review_attempts`)                    |
| GET    | `/progress/words/:wordId/history`           | `v_word_learning_history`                                |

## Goals (`/goals`)

| Method | Path                                                 | Notes                                                                                                                                      |
| ------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/goals?languageId=`                                 | Goals owned by the current user, including selected words, exercise types, and questions                                                   |
| GET    | `/goals/catalog?languageId=&search=&page=&pageSize=` | Question-ready words and exercise types from the student's exact current CEFR level                                                        |
| POST   | `/goals`                                             | Creates a personalized goal. Requires `wordIds` plus at least one `exerciseTypeId` or `questionId`, schedule, targets, and study frequency |
| GET    | `/goals/:id`                                         | Goal detail scoped to the owner                                                                                                            |
| PATCH  | `/goals/:id`                                         | Updates goal metadata/status (`planned/active/paused/completed/cancelled`)                                                                 |
| DELETE | `/goals/:id`                                         | Deletes the goal and its selection relations                                                                                               |

`POST /study/sessions` accepts optional `goalId`. For goal practice,
`GET /study/next-question` accepts `goalId` and `sessionId`; it returns only
selected questions or selected exercise types for the goal's words and skips
questions already answered during that session.

## Health

| Method | Path      | Public | Notes                                                                 |
| ------ | --------- | ------ | --------------------------------------------------------------------- |
| GET    | `/health` | yes    | Liveness — always 200 if the process is up                            |
| GET    | `/ready`  | yes    | Readiness — 200 only if a `SELECT 1` against MySQL succeeds, else 503 |
