# Architecture

## 1. Overview

Language Learning Platform is an Nx monorepo with two deployable apps:

- **`apps/web`** — Angular 22 standalone-component SPA. Talks only to the
  NestJS REST API, never to MySQL directly.
- **`apps/api`** — NestJS 11 REST API (`/api/v1`). Owns all business logic
  and is the only component with a database connection.

Shared code lives in `libs/`, split by scope (`shared`, `web`, `api`) and
type (`ui`, `data-access`, `feature-*`, `common`, `auth`, `database`). Nx
module-boundary lint rules enforce that `web` libs cannot import `api` libs
and vice versa, and that `feature` libs cannot be imported by other
`feature` libs (only by the app shell).

## 2. Monorepo tree

```text
language-learning-platform/
├── apps/
│   ├── web/                          # Angular SPA
│   └── api/                          # NestJS API
│       └── api-e2e/                  # supertest e2e suite
├── libs/
│   ├── shared/
│   │   ├── models/                   # cross-cutting TS types (enums, entities-as-seen-by-clients)
│   │   ├── api-contracts/            # request/response DTO shapes shared by web+api
│   │   ├── validation/               # shared validation constants/regex (password rules, etc.)
│   │   └── constants/                # CEFR levels, recall scale, learning statuses, routes
│   ├── web/
│   │   ├── ui/                       # presentational components (stat card, progress bar, app shell)
│   │   ├── data-access/              # HttpClient services, auth state, interceptors support
│   │   ├── feature-auth/
│   │   ├── feature-dashboard/
│   │   ├── feature-study/
│   │   ├── feature-vocabulary/
│   │   ├── feature-progress/
│   │   ├── feature-goals/
│   │   ├── feature-languages/
│   │   └── feature-profile/
│   └── api/
│       ├── common/                   # exception filter, interceptors, decorators, pagination
│       ├── database/                 # PrismaModule/PrismaService (driver adapter wiring)
│       ├── auth/                     # guards, strategies, token service, password hashing
│       ├── feature-languages/
│       ├── feature-words/
│       ├── feature-study/
│       ├── feature-progress/
│       ├── feature-goals/
│       └── feature-users/
├── database/
│   ├── original-schema/              # SQL source of truth (unmodified)
│   ├── migrations/                   # symlinked/copied Prisma migrations for reference
│   └── diagrams/                     # ERD export
├── docs/
├── .github/workflows/ci.yml
├── AGENTS.md
├── .env.example
├── .gitignore
├── docker-compose.yml
├── nx.json
├── package.json
└── README.md
```

Deviation from the spec's illustrative tree: the spec's tree does not show
`apps/api/api-e2e`; it is added because Nx's Nest generator scaffolds e2e as
a sibling project, which is what spec §14 asks for ("pruebas e2e").

## 3. Toolchain & version decisions

Full matrix in `docs/implementation-plan.md` §1. Two decisions worth
expanding on:

### 3.1 Prisma 7 + `@prisma/adapter-mariadb`

Prisma 7 removed the bundled Rust query engine binaries in favor of a
JS query compiler paired with a driver adapter. There is no
`@prisma/adapter-mysql` package — Prisma's official MySQL documentation
points at `@prisma/adapter-mariadb`, because the `mariadb` npm driver speaks
the MySQL wire protocol and is certified against MySQL 8. `PrismaService`
(`libs/api/database`) constructs a `PrismaMariaDb` adapter from discrete
`DATABASE_*` env vars (host/port/user/password/database) rather than a single
`DATABASE_URL`, since that is the adapter's constructor shape; `DATABASE_URL`
is still kept in `.env` for tooling that expects it (Prisma CLI migrate
commands) and parsed into the same fields at startup.

### 3.2 TypeScript pinned to 5.9.3, not 7.x

`typescript@7` is now `latest` on npm (a Go-based rewrite), but
`ts-jest@29`'s peer range is `>=4.3 <7`. Since Jest/ts-jest is the test
runner for both apps, TS is pinned to the newest version inside that range.

## 4. Security model

- Passwords hashed with **Argon2id** (`argon2` package, cost params from
  `ARGON2_MEMORY_COST` / `ARGON2_TIME_COST` / `ARGON2_PARALLELISM`), never
  logged, never returned by any endpoint.
- **Access tokens**: short-lived JWT (`JWT_ACCESS_EXPIRES_IN`, default
  `15m`), returned in the JSON response body, sent by the SPA as
  `Authorization: Bearer`.
- **Refresh tokens**: opaque random value, only its SHA-256 hash is stored
  in `refresh_tokens`. The raw value is set as an `HttpOnly`, `SameSite=Lax`
  cookie (`Secure` when `NODE_ENV=production`) — never in `localStorage`.
  `POST /auth/refresh` rotates the token: the old row is marked `revokedAt`
  and a new row/cookie is issued. Reuse of an already-revoked token revokes
  the entire token family for that user (replay-detection).
- `POST /auth/logout` revokes the current refresh token; `POST
/auth/logout-all` revokes every non-revoked token for the user (also
  triggered automatically on password change).
- **Rate limiting**: `@nestjs/throttler` on `/auth/login`,
  `/auth/forgot-password`, `/auth/reset-password`.
- **Account lockout**: `failedLoginAttempts` increments on bad password;
  after a configurable threshold, `lockedUntil` is set and login is refused
  until it passes, independent of rate limiting.
- **Password reset**: `/auth/forgot-password` always returns a generic 202
  response regardless of whether the email exists (no user enumeration). A
  reset token is generated only if the user exists, and only its hash is
  stored in `password_reset_tokens` with an expiry.
- `helmet()` for HTTP headers, global `ValidationPipe({ whitelist: true,
forbidNonWhitelisted: true, transform: true })`, class-validator DTOs on
  every input boundary, CORS restricted to `WEB_ORIGIN`.
- Logs are structured (Nest's logger) and never include request bodies for
  `/auth/*` routes or any field named `password`/`token`.

## 5. Learning/review algorithm

Ported 1:1 from `sp_record_review` in the original SQL into
`ReviewService.recordAttempt()` (`libs/api/feature-study`), run inside a
single `prisma.$transaction`:

1. Validate the calling user owns/has access to the word's language (via an
   active `UserLanguageProfile`).
2. Read the current `UserWordProgress` row (created lazily on first exposure
   if missing) — Prisma/MySQL row locking is achieved with
   `SELECT ... FOR UPDATE` via `queryRaw` inside the transaction, matching
   the stored procedure's explicit lock.
3. Evaluate the submitted answer against the `Question`'s
   `answerEvaluationStrategy`.
4. Insert an immutable `ReviewAttempt` row.
5. Compute `newStatus` from `recallLevel` (0–5) using the same table as the
   SQL procedure (`not_recognized`/`recognized`/`understood`/`recalled`/
   `used`/`mastered`, with `mastered` only reachable once `totalReviews >= 4`
   going into the attempt — i.e. never on the very first exposure).
6. Compute `reviewIntervalDays` from `recallLevel` using the same bands
   (1 / 2 / 4 / 7 / 14 / 30 days).
7. Update `UserWordProgress` (status, streaks, ease bookkeeping, counters,
   `nextReviewAt`).
8. Insert `WordStatusHistory` only if the status actually changed.
9. Upsert `DailyLearningStat` for `(user, language, today)`.
10. Update `UserLanguageProfile.lastActivityAt`.
11. Update the owning `StudySession` counters.
12. Commit.

This mirrors the spec's §6 twelve-step list exactly. Unit tests cover each
branch (see `docs/implementation-plan.md` phase 8).

## 6. API conventions

- Prefix `/api/v1`.
- Success list responses: `{ data, meta: { page, pageSize, total,
totalPages } }`.
- Errors: `{ statusCode, code, message, details, timestamp, path }`,
  produced by a single global `AllExceptionsFilter` so every error path is
  consistent.
- All timestamps stored and returned in UTC; the Angular app converts to
  local time for display only.

## 7. Frontend state approach

No global store library (NgRx/Akita) is introduced. Each `feature-*` lib
owns a small `data-access` service using Angular `signals` for local/feature
state and `HttpClient` + RxJS for I/O; auth state (current user, access
token presence) is the only cross-feature state and lives in
`libs/web/data-access` as a single injectable `AuthStore` service backed by
a signal. This is justified because the app has no complex derived/shared
state graphs — each screen's data is independently fetched from its own API
endpoint — so a full store adds ceremony without solving a real problem
(spec §9 explicitly asks to justify global state only if used).

## 8. Deviations log

Any point where an implementation decision was made without an explicit
spec answer is recorded here as it happens, so nothing is a silent
judgment call.

- **Prisma driver adapter** (§3.1 above) — not a deviation from intent, but
  a mechanical consequence of picking latest-stable Prisma; documented since
  it changes how `DATABASE_URL` is consumed.
- **Integer primary keys instead of `BIGINT UNSIGNED`** — the original SQL
  uses `BIGINT UNSIGNED` for every PK/FK. The Prisma schema
  (`database/schema.prisma`) uses `Int` (MySQL `INT UNSIGNED`) instead, so
  IDs stay JSON-serializable without `BigInt` handling throughout the API,
  DTOs, and Angular app. `INT UNSIGNED` supports ~4.29 billion rows per
  table, far beyond MVP scale.
- **Sense-specific word uniqueness** — the source schema keyed words by
  `(language, word, part of speech)`, which cannot represent entries such as
  “bank (money)” at A1 and “bank (river)” at B1. `Word.senseLabel` extends
  that key so CEFR metadata and later definitions remain attached to the
  correct lexical sense.
- **CHECK constraints enforced in application code, not SQL** — Prisma's
  schema language has no CHECK constraint syntax. Range/date-ordering rules
  (`recallLevel` 0–5, `difficulty` 1–5, `targetDate >= startDate`,
  `targetWordCount > 0`) are enforced by class-validator DTOs and domain
  services instead, consistent with the architecture rule that business
  rules live in backend services, not the database.
- **RBAC and classroom model** — `users.role` stores exactly one primary
  `STUDENT`/`TEACHER`/`ADMIN` role. `user_role_memberships` mirrors that
  role and can hold additional memberships, but the guard intentionally
  authorizes only the primary role until multi-role behavior is explicitly
  enabled. Teacher/student access is constrained by direct assignments or
  shared class groups. Administrative mutations and global vocabulary
  changes write `audit_logs`.
- **Controlled CEFR progression** — students can modify targets and study
  limits but not `currentCefrLevel`. Teachers submit
  `level_change_proposals`; only an administrator decision updates the
  profile. Requirements are configurable per language and transition in
  `cefr_level_requirements`.
- **Personalized goals keep a CEFR snapshot** — `learning_goals.cefr_level`
  records the student's current level when the goal is created. Goal words,
  exercise types, and explicit questions use normalized join tables rather
  than JSON so foreign keys prevent orphaned practice content. A
  `study_session.goal_id` links every goal-driven practice run to its plan.
- **Daily study values are recommendations** — the legacy database names
  `daily_new_word_limit` and `daily_review_limit` are retained for migration
  compatibility, but neither value blocks question generation. An active
  learning goal's daily targets take precedence for progress display, while
  `balanced`, `new`, and `review` study modes let students continue freely.
- **`user_language_profiles.started_at` default** — the original SQL uses
  `DEFAULT (CURRENT_DATE)`. Prisma's `@default(now())` on a `@db.Date`
  column generates a `CURRENT_TIMESTAMP`-style default that MySQL rejects
  for `DATE` columns; fixed with `@default(dbgenerated("(curdate())"))`,
  which produces the same effective default as the original SQL.
- **Module boundary hierarchy**: `type:util` libs (`api-common`, `api-auth`) are allowed to
  depend on `type:data-access` (`api-database`), in addition to other
  `type:util` libs. `api-auth` needs `PrismaService` directly (user lookup,
  refresh-token storage), so a strict `util → util only` rule was
  unworkable; the ESLint `@nx/enforce-module-boundaries` config in
  `eslint.config.mjs` reflects this. Full allowed hierarchy:
  `type:app` → anything; `type:feature` → `ui`/`data-access`/`util`;
  `type:ui` → `util`; `type:util` → `util`/`data-access`; `type:data-access` → `util`.
- **Docker base image: `node:24.18.0-slim` (Debian), not `alpine`** — avoids
  musl-vs-glibc native-addon mismatches for `argon2`'s prebuilt binary.
  Multi-stage build: a `builder` stage (with `python3`/`make`/`g++` for any
  native rebuild fallback) runs `prisma generate` + `nx build`, then
  installs only the webpack-bundle's runtime dependencies; the `runtime`
  stage copies just that output, keeping the final API image lean.
- **`apps/api/Dockerfile` explicitly installs `@prisma/client` and
  `mariadb`** in addition to whatever Nx's `generatePackageJson` detects.
  That auto-detection walks the Nx project graph, which doesn't see through
  the TS path alias into `database/generated/client` (a file outside any
  Nx project), so it silently omits both packages even though they're
  required at runtime by the generated Prisma client / driver adapter.
  Caught by actually running the built image against MySQL, not just by a
  successful `docker build`.
- **`apps/web` is served by nginx** (not `nx serve` in production) via a
  small multi-stage build: `nx build web` in a Node builder stage, then
  only the static `dist/apps/web/browser` output is copied into an
  `nginx:alpine` runtime stage with a SPA fallback (`try_files ... /index.html`).
- **Prisma schema/migrations location matches the spec tree literally**:
  `database/schema.prisma`, `database/migrations/`, and a gitignored
  generated client at `database/generated/client`. `libs/api/database`
  holds only the NestJS-side `PrismaService`/`PrismaModule` that wraps the
  generated client with the driver adapter.

## 9. Diagrama de la base de datos

El diagrama ERD de la base de datos se genera automáticamente desde
`database/schema.prisma` como fuente de verdad.

**Diagrama actualizado**: [`docs/erd.svg`](./erd.svg)

El diagrama se regenera automáticamente al ejecutar:

```bash
npm run db:generate
```

Ese comando corre `prisma generate`, que ejecuta tanto el generador del
cliente Prisma como `prisma-erd-generator`. Por lo tanto, cualquier cambio
en `database/schema.prisma` seguido de `npm run db:generate` mantiene el
diagrama sincronizado con el esquema real.

El archivo `docs/erd.svg` está commiteado en el repositorio para que sea
visible en GitHub sin necesidad de ejecutar nada localmente.
