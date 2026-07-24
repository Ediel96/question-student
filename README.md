# Language Learning Platform

A full-stack web application for learning vocabulary in English (and, by
design, any other language) using spaced repetition. Multi-user, secure
authentication, learning goals, configurable exercise types, and complete
per-word history and progress statistics.

Built as an Nx monorepo: **Angular 22** (standalone components) on the
frontend, **NestJS 11** on the backend, **MySQL 8** via **Prisma 7**.

## Table of contents

- [Architecture](#architecture)
- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Docker](#docker)
- [Database: migrations & seed](#database-migrations--seed)
- [Running the apps](#running-the-apps)
- [Tests](#tests)
- [Project structure](#project-structure)
- [Main API endpoints](#main-api-endpoints)
- [Diagrams](#diagrams)
- [Security decisions](#security-decisions)
- [How to add a language](#how-to-add-a-language)
- [How to add an exercise type](#how-to-add-an-exercise-type)
- [How to import a word list](#how-to-import-a-word-list)
- [Contributing](#contributing)

## Architecture

See [`docs/architecture.md`](docs/architecture.md) for the full write-up
(monorepo tree, toolchain version decisions, security model, the
spaced-repetition algorithm, and every deliberate deviation from the
original SQL schema). See [`docs/implementation-plan.md`](docs/implementation-plan.md)
for the phased build plan this project was implemented against.

In short:

- Angular talks **only** to the NestJS REST API (`/api/v1`) — never
  directly to MySQL.
- Business logic lives in backend domain services, not controllers.
- Prisma models are never exposed directly to the frontend; DTOs and
  `libs/shared/*` contracts sit in between.
- No global frontend store (NgRx/etc.) — each feature owns a small
  signal-based data-access service; see architecture doc §7 for why.

## Requirements

| Tool                    | Version                                   |
| ----------------------- | ----------------------------------------- |
| Node.js                 | 24.18.0 ("Krypton" LTS) — see `.nvmrc`    |
| npm                     | 11.x (bundled with Node 24.18)            |
| Docker + Docker Compose | for MySQL (and optionally the full stack) |

Using [nvm](https://github.com/nvm-sh/nvm)? Run `nvm use` in the repo root
to pick up `.nvmrc` automatically.

## Quick start

```bash
git clone <this-repo>
cd language-learning-platform
nvm use                      # Node 24.18.0
cp .env.example .env         # fill in real values — see below
npm install
npm run db:up                # starts MySQL 8 via Docker Compose
npm run db:migrate           # applies migrations to a fresh database
npm run db:seed              # reproducible seed data (languages, "cross", seed user, ...)
npm run dev                  # serves Angular (4200) + NestJS (3000) together
```

Then open <http://localhost:4200> and sign in with the seed credentials you
set in `.env` (`SEED_USER_EMAIL` / `SEED_USER_PASSWORD`).

## Environment variables

Copy `.env.example` to `.env` and fill in real values — **never commit
`.env`** (it's git-ignored). `.env.example` documents every variable; the
important ones:

| Variable                                                | Purpose                                                                             |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `DATABASE_URL`, `DATABASE_HOST/PORT/USER/PASSWORD/NAME` | MySQL connection (see architecture doc §3.1 for why both forms exist)               |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`               | JWT signing secrets — use long random values, never reuse the repo's example values |
| `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`       | Token lifetimes (default `15m` / `7d`)                                              |
| `COOKIE_SECRET`                                         | Signs the refresh-token cookie                                                      |
| `ARGON2_MEMORY_COST/TIME_COST/PARALLELISM`              | Argon2id hashing cost parameters                                                    |
| `ACCOUNT_LOCKOUT_THRESHOLD/MINUTES`                     | Failed-login lockout policy                                                         |
| `THROTTLE_TTL_SECONDS/LIMIT`                            | Rate limiting                                                                       |
| `API_PORT`, `WEB_ORIGIN`                                | API port and allowed CORS origin                                                    |
| `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`                 | Dev seed user credentials — hashed at seed time, never stored in the repo           |

Generate strong random secrets, e.g.:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Docker

`docker-compose.yml` defines three services: `mysql`, `api`, `web`.

```bash
npm run db:up          # just MySQL, for local `nx serve` development
docker compose --env-file .env up -d --build   # full stack (mysql + api + web)
```

- `mysql`: MySQL 8.0 with a persistent named volume and a healthcheck.
- `api`: multi-stage build (`apps/api/Dockerfile`) — `node:24.18.0-slim`,
  builds via Nx, installs only runtime dependencies into the final image.
- `web`: multi-stage build (`apps/web/Dockerfile`) — Angular production
  build served by `nginx:alpine` with SPA fallback routing
  (`apps/web/nginx.conf`).

Both images were built and independently smoke-tested (health check, live
MySQL connection, real login, static asset + SPA-route serving). See
[`TODO.md`](TODO.md) for the one open item: a full 3-container
`docker compose up` wasn't exercised on this machine due to an unrelated,
pre-existing Docker Desktop port-allocation bug — the images and compose
config themselves are verified working.

## Database: migrations & seed

Schema source of truth: [`database/schema.prisma`](database/schema.prisma),
translated from [`database/original-schema/language_learning_platform.sql`](database/original-schema/language_learning_platform.sql)
(kept unmodified as a functional reference — see `docs/database.md`).

```bash
npm run db:migrate     # prisma migrate dev — creates/updates migrations, applies them
npm run db:deploy      # prisma migrate deploy — applies pending migrations only (CI/prod)
npm run db:seed        # prisma db seed — reproducible: languages, exercise types,
                        # categories, seed user, "cross" vocabulary + full review history
npm run db:import:oxford3000 -- "/path/to/Oxford_3000.pdf" --dry-run
npm run db:import:oxford5000 -- "/path/to/Oxford_5000.pdf" --dry-run
npm run db:studio      # prisma studio — visual DB browser
npm run db:validate    # prisma validate — schema syntax check
```

The seed is idempotent: re-running `npm run db:seed` skips re-creating the
sample vocabulary if it already exists.

## Running the apps

```bash
npm run dev             # web + api together
npm run dev:web         # Angular only  ()
npm run dev:api         # NestJS only   (http://localhost:3000/api/v1)
```

Swagger/OpenAPI docs: <http://localhost:3000/api/docs>.

## Tests

```bash
npm run lint             # nx run-many -t lint
npm test                 # nx run-many -t test (all unit tests, backend + frontend)
npx nx e2e api-e2e        # backend end-to-end flow against a live DB
                          # (register → login → add language → study → answer
                          #  "cross" → history → dashboard → logout)
npm run build             # nx run-many -t build -p web api
```

## Project structure

```text
apps/
  web/            Angular SPA
  api/            NestJS API
  api-e2e/        supertest e2e suite
libs/
  shared/         models, api-contracts, validation, constants (used by both apps)
  web/            ui, data-access, feature-* (Angular)
  api/            common, database, auth, feature-* (NestJS)
database/
  original-schema/  the original SQL reference (unmodified)
  schema.prisma      Prisma schema (source of truth for migrations)
  migrations/         generated Prisma migrations
  seed.ts             reproducible seed script
docs/               architecture, implementation plan, API reference, DB reference, UI flows
.github/workflows/  CI
```

Full rationale for this layout: [`docs/architecture.md`](docs/architecture.md) §2.

## Main API endpoints

Full reference: [`docs/api.md`](docs/api.md) and the live Swagger UI.

```text
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/refresh
POST   /api/v1/auth/logout
POST   /api/v1/auth/logout-all
POST   /api/v1/auth/forgot-password
POST   /api/v1/auth/reset-password

GET    /api/v1/users/me
PATCH  /api/v1/users/me
PATCH  /api/v1/users/me/password
GET    /api/v1/users/me/sessions
DELETE /api/v1/users/me/sessions/:id

GET    /api/v1/languages
GET    /api/v1/users/me/languages
POST   /api/v1/users/me/languages
PATCH  /api/v1/users/me/languages/:languageId
DELETE /api/v1/users/me/languages/:languageId

GET    /api/v1/words
GET    /api/v1/words/:id
GET    /api/v1/words/:id/history
POST   /api/v1/words           (ADMIN)
PATCH  /api/v1/words/:id       (ADMIN)
DELETE /api/v1/words/:id       (ADMIN)
GET    /api/v1/categories

GET    /api/v1/study/today
GET    /api/v1/study/next-question
POST   /api/v1/study/sessions
PATCH  /api/v1/study/sessions/:id/finish
POST   /api/v1/reviews

GET    /api/v1/progress/dashboard
GET    /api/v1/progress/timeline
GET    /api/v1/progress/status-distribution
GET    /api/v1/progress/exercise-accuracy
GET    /api/v1/progress/words/:wordId/history

GET    /api/v1/goals
POST   /api/v1/goals
GET    /api/v1/goals/:id
PATCH  /api/v1/goals/:id
DELETE /api/v1/goals/:id

GET    /api/v1/health
GET    /api/v1/ready
```

## Diagrams

### General architecture

```mermaid
flowchart LR
    subgraph Browser
        A[Angular SPA]
    end
    subgraph Server
        B[NestJS REST API /api/v1]
        C[(MySQL 8)]
    end
    A -- "HTTPS / JSON, Bearer + HttpOnly cookie" --> B
    B -- "Prisma 7 + adapter-mariadb" --> C
```

### Simplified entity-relationship diagram

```mermaid
erDiagram
    USER ||--o{ USER_LANGUAGE_PROFILE : has
    USER ||--o{ LEARNING_GOAL : sets
    USER ||--o{ USER_WORD_PROGRESS : tracks
    USER ||--o{ REVIEW_ATTEMPT : submits
    USER ||--o{ REFRESH_TOKEN : owns
    LANGUAGE ||--o{ WORD : contains
    LANGUAGE ||--o{ USER_LANGUAGE_PROFILE : studied_as
    WORD ||--o{ WORD_TRANSLATION : has
    WORD ||--o{ EXAMPLE : has
    WORD ||--o{ QUESTION : has
    WORD ||--o{ USER_WORD_PROGRESS : progress_for
    QUESTION ||--o{ QUESTION_OPTION : has
    QUESTION ||--o{ REVIEW_ATTEMPT : answered_in
    USER_WORD_PROGRESS ||--o{ WORD_STATUS_HISTORY : logs
```

### Login flow

```mermaid
sequenceDiagram
    participant U as User
    participant W as Angular
    participant A as NestJS /auth
    participant D as MySQL

    U->>W: submit email + password
    W->>A: POST /auth/login
    A->>D: find user, verify Argon2id hash
    alt valid credentials
        A->>D: reset failedLoginAttempts, create RefreshToken (hash only)
        A-->>W: 200 { accessToken, user } + Set-Cookie (HttpOnly refresh_token)
        W->>W: store accessToken in memory (AuthStore)
    else invalid credentials
        A->>D: increment failedLoginAttempts (lock after threshold)
        A-->>W: 401 generic "Invalid email or password"
    end
```

### Review / spaced-repetition flow

```mermaid
sequenceDiagram
    participant U as User
    participant W as Exercise Player
    participant R as ReviewService
    participant D as MySQL

    U->>W: answer + self-rated recall (0-5)
    W->>R: POST /reviews
    R->>D: BEGIN TRANSACTION
    R->>D: lock UserWordProgress (SELECT ... FOR UPDATE)
    R->>R: evaluate answer -> result; compute new status + interval
    R->>D: INSERT ReviewAttempt (immutable)
    R->>D: UPDATE UserWordProgress
    R->>D: INSERT WordStatusHistory (only if status changed)
    R->>D: UPSERT DailyLearningStat
    R->>D: UPDATE UserLanguageProfile (streak, lastActivityAt)
    R->>D: UPDATE StudySession counters
    R->>D: COMMIT
    R-->>W: { result, statusAfter, nextReviewAt, correctAnswer }
```

## Security decisions

Full detail: [`docs/architecture.md`](docs/architecture.md) §4. Summary:

- Passwords: **Argon2id**, never logged, never returned by any endpoint.
- Access tokens: short-lived JWT, returned in the response body (not a
  cookie) — the SPA holds it in memory only, never in `localStorage`.
- Refresh tokens: opaque random value; only its **SHA-256 hash** is stored
  server-side. The raw value lives solely in an `HttpOnly`, `SameSite=Lax`
  cookie (`Secure` in production), scoped to `/api/v1/auth`. Rotated on
  every refresh; reuse of an already-rotated token revokes the whole token
  family (theft detection).
- `POST /auth/forgot-password` always returns the same generic response —
  no user enumeration.
- Account lockout after repeated failed logins; rate limiting on
  login/forgot-password/reset-password.
- Global `ValidationPipe` (whitelist + transform), Helmet, CORS restricted
  to `WEB_ORIGIN`, structured logs that never include passwords/tokens.

## How to add a language

1. Insert a row into `languages` (via `POST /words` admin flow is for
   words, not languages — for now, add languages directly via
   `prisma studio` or a migration/seed entry; there's no admin UI for this
   yet, tracked as a natural extension point).
2. That's it — every endpoint (`GET /languages`,
   `POST /users/me/languages`, word/category/exercise CRUD) is
   language-agnostic and works immediately for the new language.

## How to add an exercise type

1. Insert a row into `exercise_types` with a unique `exerciseCode`
   (e.g. `sentence_writing`), a human name, and whether it
   `requiresAudio`/`requiresManualReview`.
2. Author `Question` rows referencing that `exerciseTypeId`. If it's a
   multiple-choice-style exercise, add `QuestionOption` rows.
3. If the answer needs a new grading rule, extend
   `evaluateAnswer()` in `libs/api/feature-study/src/lib/answer-evaluator.ts`
   — it currently supports `exact`, `case_insensitive`, and
   `contains_lemma`, with `manual`/`semantic` falling back to
   case-insensitive matching as a documented MVP simplification (see
   architecture doc §8).

## How to import a word list

The Oxford 3000 and its Oxford 5000 additional B2-C1 list can be imported
directly with idempotent database scripts:

```bash
npm run db:import:oxford3000 -- "/absolute/path/to/Oxford_3000.pdf" --dry-run
npm run db:import:oxford3000 -- "/absolute/path/to/Oxford_3000.pdf"
npm run db:import:oxford5000 -- "/absolute/path/to/Oxford_5000.pdf" --dry-run
npm run db:import:oxford5000 -- "/absolute/path/to/Oxford_5000.pdf"
```

The import stores only data supported by the document: headword, part of
speech, lexical sense, CEFR level, and source attribution. It deliberately
does not invent definitions, translations, pronunciation, examples, audio,
or frequency ranks. Re-running it skips records already present.

`POST /words` (ADMIN) remains available for individual additions and
optional category links.

## Contributing

- Read [`AGENTS.md`](AGENTS.md) first — commands, conventions,
  architectural boundaries, and definition of done.
- Run `npm run lint && npm test && npm run build` before opening a PR.
- Keep business logic in backend services, not controllers; keep the
  frontend a thin consumer of the REST API.
- Never commit `.env` or any real secret.
