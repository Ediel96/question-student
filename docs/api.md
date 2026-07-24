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
- **Roles**: `USER` (default) and `ADMIN`. Word-mutation endpoints
  (`POST/PATCH/DELETE /words`) require `ADMIN`.

## Auth (`/auth`) — all public

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `{ username, email, password, displayName?, nativeLanguageId? }` | Returns the created `UserProfile` (no auto-login) |
| POST | `/auth/login` | `{ email, password, rememberMe? }` | Returns `{ accessToken, user }`; sets `HttpOnly` refresh cookie. Rate-limited (5/60s). |
| POST | `/auth/refresh` | — (uses refresh cookie) | Rotates the refresh token; returns a new access token |
| POST | `/auth/logout` | — | Revokes the current refresh token, clears the cookie |
| POST | `/auth/logout-all` | — | **Protected.** Revokes every refresh token for the user |
| POST | `/auth/forgot-password` | `{ email }` | Always 202 with a generic message. Rate-limited (3/60s). In non-production, includes `devResetToken` (no email service is configured — see architecture doc §8) |
| POST | `/auth/reset-password` | `{ token, newPassword }` | Rate-limited (5/60s) |

## Users (`/users/me`) — protected

| Method | Path | Notes |
|---|---|---|
| GET | `/users/me` | Current profile |
| PATCH | `/users/me` | `{ displayName?, nativeLanguageId? }` |
| PATCH | `/users/me/password` | `{ currentPassword, newPassword }` — revokes all refresh tokens |
| GET | `/users/me/sessions` | Active refresh-token sessions (device/IP/created/expires, flags the current one) |
| DELETE | `/users/me/sessions/:id` | Revoke one session |

## Languages (`/languages`, `/users/me/languages`)

| Method | Path | Public? | Notes |
|---|---|---|---|
| GET | `/languages` | yes | All active languages |
| GET | `/users/me/languages` | no | Current user's studied languages + profile settings |
| POST | `/users/me/languages` | no | `{ languageId, targetCefrLevel?, dailyNewWordLimit?, dailyReviewLimit? }` |
| PATCH | `/users/me/languages/:languageId` | no | Update level/limits/active flag |
| DELETE | `/users/me/languages/:languageId` | no | Removes the profile (hard delete) |

## Words (`/words`) and categories (`/categories`)

| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/words` | user | Filters: `languageId, cefrLevel, categoryId, status, search, dueForReview`, paginated |
| GET | `/words/:id` | user | Full detail incl. translations, examples, categories, current user's progress |
| GET | `/words/:id/history` | user | `WordStatusHistory` transitions (status changes only) |
| POST | `/words` | ADMIN | `{ languageId, word, partOfSpeech, ..., categoryIds? }` |
| PATCH | `/words/:id` | ADMIN | Partial update |
| DELETE | `/words/:id` | ADMIN | |
| GET | `/categories` | public | |

`/words/:id/history` (status transitions) is intentionally distinct from
`/progress/words/:wordId/history` (full per-attempt exercise history) —
see architecture doc for the rationale.

## Study (`/study`) and reviews (`/reviews`)

| Method | Path | Notes |
|---|---|---|
| GET | `/study/today?languageId=` | Today's new/review goals, progress so far, due words |
| GET | `/study/next-question?languageId=&wordId=?` | Next due/new word's question. `wordId` bypasses the due-priority queue to practice one specific word (used by the Word Detail "Practice" button) |
| POST | `/study/sessions` | `{ languageId }` — starts a `StudySession` |
| PATCH | `/study/sessions/:id/finish` | Marks it ended |
| POST | `/reviews` | `{ wordId, questionId?, studySessionId?, userAnswer, recallLevel (0-5), responseTimeSeconds? }` — the core transactional endpoint; see architecture doc §5 |

## Progress (`/progress`)

| Method | Path | Mirrors (original SQL) |
|---|---|---|
| GET | `/progress/dashboard?languageId=` | `v_user_language_dashboard` |
| GET | `/progress/timeline?languageId=` | `v_learning_timeline` |
| GET | `/progress/status-distribution?languageId=` | (new, derived from `user_word_progress`) |
| GET | `/progress/exercise-accuracy?languageId=` | (new, derived from `review_attempts`) |
| GET | `/progress/words/:wordId/history` | `v_word_learning_history` |

## Goals (`/goals`)

Standard CRUD, scoped to the current user. `PATCH /goals/:id` accepts a
`status` field (`planned/active/paused/completed/cancelled`) — that's how
pause/reactivate/complete are implemented (no separate action endpoints).

## Health

| Method | Path | Public | Notes |
|---|---|---|---|
| GET | `/health` | yes | Liveness — always 200 if the process is up |
| GET | `/ready` | yes | Readiness — 200 only if a `SELECT 1` against MySQL succeeds, else 503 |
