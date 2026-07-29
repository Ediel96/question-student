# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Language Learning Platform: Full-stack vocabulary learning application with spaced repetition algorithm. Built as an Nx monorepo with Angular 22 frontend, NestJS 11 backend, and MySQL 8 via Prisma 7.

**Key constraint**: Business logic lives in backend services, never in controllers. The frontend is a thin consumer of the REST API.

## Development Commands

### Database
```bash
npm run db:up                   # Start MySQL 8 via Docker Compose
npm run db:migrate              # Run Prisma migrations (dev with prompts)
npm run db:deploy               # Run migrations (CI/prod, no prompts)
npm run db:seed                 # Idempotent seed script (languages, seed user, "cross" vocabulary)
npm run db:studio               # Open Prisma Studio (visual DB browser)
npm run db:validate             # Validate schema syntax
npm run db:generate             # Generate Prisma client (run after schema changes)
```

### Development Servers
```bash
npm run dev                     # Run both web (4200) + api (3000) in parallel
npm run dev:web                 # Angular only
npm run dev:api                 # NestJS only (Swagger docs at /api/docs)
```

### Testing & Quality
```bash
npm run lint                    # Lint all projects
npm test                        # Run all unit tests (backend + frontend)
npx nx e2e api-e2e              # Backend e2e flow against live DB
npm run build                   # Build both web and api
npx nx run <project>:<target>   # Target a single project
```

### Single Test Execution
```bash
npx nx test <project-name>                    # Run tests for specific project
npx nx test <project-name> --testFile=<path>  # Run specific test file
```

## Architecture

### Data Flow Rule
Angular → NestJS REST API (`/api/v1`) → MySQL (via Prisma)

**Never expose Prisma models directly to the frontend.** Use DTOs and types from `libs/shared/*`.

### Monorepo Structure
```
apps/
  web/           Angular 22 SPA (standalone components, no global store)
  api/           NestJS 11 REST API
  api-e2e/       Backend e2e tests (supertest)
libs/
  shared/        Framework-agnostic models, DTOs, validation, constants
  web/           Angular: ui (presentational), data-access (HTTP services), feature-* (routed pages)
  api/           NestJS: common (filters, interceptors), database (Prisma), auth, feature-*
database/
  schema.prisma  Source of truth for migrations
  migrations/    Generated Prisma migrations
  seed.ts        Reproducible seed data
  importers/     Oxford 3000/5000 PDF parsers
```

### Module Boundaries (Enforced by ESLint)
- `scope:web` cannot import `scope:api` (and vice versa)
- `scope:shared` cannot import `scope:web` or `scope:api`
- `type:feature` can depend on `ui`, `data-access`, `util` (never another `feature`)
- `type:ui` can depend on `util` only (presentational components stay dumb)
- `type:util` can depend on `util` and `data-access`
- `type:data-access` can depend on `util` only

**Exception**: `api-auth` needs `PrismaService` from `api-database` for user lookup and token storage.

### Frontend State Management
No global store (NgRx/Akita). Each feature owns a small signal-based data-access service. Only auth state (`AuthStore` in `libs/web/data-access`) is cross-feature.

### Database Schema Discipline
`database/schema.prisma` is the single source of truth. Before adding any model or field, check whether the concept already exists (under this or a different name) in `schema.prisma`, `libs/shared` DTOs/models, and `database/original-schema/language_learning_platform.sql`. See **"Before Adding a Field or Table"** under Common Tasks for the full checklist — this is not optional, since duplicate or inconsistently-named columns are expensive to unwind once migrations ship.

## Key Technical Details

### Prisma 7 + Driver Adapter
Prisma 7 uses `@prisma/adapter-mariadb` with the `mariadb` npm driver (certified for MySQL 8). `PrismaService` in `libs/api/database` constructs the adapter from discrete `DATABASE_*` env vars, not just `DATABASE_URL`.

### Spaced Repetition Algorithm
Core logic in `ReviewService.recordAttempt()` (`libs/api/feature-study/src/lib/review.service.ts`). Runs in a single transaction:
1. Lock `UserWordProgress` row (`SELECT ... FOR UPDATE`)
2. Evaluate answer via `answer-evaluator.ts`
3. Compute new status from `recallLevel` (0-5) using `review-rules.ts`
4. Compute `reviewIntervalDays` (1/2/4/7/14/30 days)
5. Update progress, insert `ReviewAttempt`, upsert stats, update session

**Critical**: This is the highest-value code in the repo. Changes require unit tests.

### Security Model
- **Passwords**: Argon2id, never logged, never returned
- **Access tokens**: Short-lived JWT (default 15m), in response body, sent as `Authorization: Bearer`
- **Refresh tokens**: Opaque random value, only SHA-256 hash stored. Lives in `HttpOnly`, `SameSite=Lax` cookie (scoped to `/api/v1/auth`). Rotated on every refresh; reuse detection revokes entire token family.
- **DTOs**: `class-validator`/`class-transformer` with global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`
- **Protected routes**: Global `JwtAuthGuard` requires auth unless explicitly marked `@Public()`

### RBAC & Classroom Model
- `users.role` stores primary role: `STUDENT`/`TEACHER`/`ADMIN`
- Students cannot change their own `currentCefrLevel` — teachers submit `level_change_proposals`, admins approve
- Teacher/student access constrained by direct assignments or shared class groups
- Admin mutations write to `audit_logs`

## Code Conventions

### Identifiers
English only for all code (table/column names, classes, interfaces, methods, endpoints, variables). UI may display Spanish, but code stays English.

### TypeScript
- Strict mode enabled
- No `any` types
- Use `class-validator` decorators on all DTOs

### Backend Architecture
- Business logic in services, never in controllers
- Controllers should only: validate via DTOs, call service method, return result
- Prisma models never cross the API boundary
- New protected routes are protected by default (use `@Public()` decorator for exceptions)

### Testing Requirements
- **Backend services** (`ReviewService`, `AuthService`, `TokenService`, `evaluateAnswer`, `review-rules`): Unit tests mandatory. These encode the spaced-repetition contract.
- **Backend e2e**: Covers register→login→study→answer→history→dashboard→logout flow. Extend when adding critical path steps.
- **Frontend**: Cover auth forms, route guards, at least one data-access service (HTTP mocking), components with non-trivial state transitions.

### Zoneless Angular Testing Gotcha
Never manually call `ngOnInit()` AND also call `fixture.detectChanges()` — this double-invokes lifecycle hooks. Use `fixture.detectChanges()` to trigger lifecycle, then flush async work with:
```typescript
await new Promise((resolve) => setTimeout(resolve, 0))
```

### Comments
Default to no comments. Only add when the WHY is non-obvious: hidden constraints, subtle invariants, workarounds for specific bugs. Never explain WHAT the code does.

### Timestamps
Store and return UTC. Angular app converts to local time for display only.

## Common Tasks

### Before Adding a Field or Table
**Run this check before touching `schema.prisma`, for every new column, model, or relation.** Skipping it is how you end up with confusion between similar-sounding fields (e.g. `cefrLevel` on `Word`/`ClassGroup`/`LearningGoal` vs `currentCefrLevel` on `UserLanguageProfile` — related area, different types and semantics) or a migration that conflicts with in-flight work.

1. **Search for an existing equivalent, in this order:**
   - `database/schema.prisma` — grep for the concept by likely names (including synonyms/abbreviations).
   - `database/original-schema/language_learning_platform.sql` — the original reference schema; if the field already existed there under a different name, prefer aligning with it over inventing a new one.
   - `libs/shared/**` — models/DTOs sometimes model a concept before it has a dedicated column (e.g. a computed or joined value).
   - `database/migrations/` — check recent migrations for schema work already in flight that might overlap.
2. **If it already exists:** reuse it. If it's just not exposed through the API yet, add it to the relevant DTO in `libs/shared` and the corresponding service/controller — don't add a parallel column or model.
3. **If it genuinely doesn't exist:**
   - Follow the schema's uniform naming convention: PascalCase model name + `@@map("snake_case_table")`, camelCase field name + `@map("snake_case_column")`. Every model in the schema uses this pattern — don't deviate.
   - Decide nullability/default explicitly. If the table already has rows (check `seed.ts` and whether it's a table users will already have data in), a new required column needs a `@default(...)` or a backfill step — Prisma will otherwise fail the migration against existing data.
   - Add indexes for any column used in `WHERE`/`ORDER BY`/joins; add the relation (`@relation`) with an explicit `onDelete`/`onUpdate` if it references another model.
   - Decide whether it belongs in a DTO returned by the API at all — Prisma models never cross the API boundary, so a new column doesn't automatically become visible to the frontend.
4. **After deciding, follow the full "Modifying Database Schema" steps below** (validate → migrate → generate → update services/DTOs → update seed if needed).
5. **If it touches RBAC-sensitive fields** (e.g. anything like `currentCefrLevel` that students shouldn't self-edit), confirm which role can write it and whether it needs the `level_change_proposals`-style propose/approve pattern rather than a direct write.

### Adding a New API Endpoint
1. Create DTO in appropriate `libs/api/feature-*/dto/`
2. Add service method (business logic here, not controller)
3. Add controller method (thin layer: validate, call service, return)
4. Add route guard if needed (`@Public()` for unauthenticated routes)
5. Update `docs/api.md`
6. Write unit tests for service logic
7. Run `npm run dev:api` and test via Swagger at `localhost:3000/api/docs`

### Modifying Database Schema
1. Run the **"Before Adding a Field or Table"** check above first
2. Edit `database/schema.prisma`
3. Run `npm run db:validate`
4. Run `npm run db:migrate` (creates and applies migration)
5. Run `npm run db:generate` (regenerates Prisma client)
6. Update affected services/DTOs
7. If seed data affected, update `database/seed.ts`

### Adding a Language
Insert row into `languages` table (via Prisma Studio or migration). All endpoints are language-agnostic and work immediately.

### Adding an Exercise Type
1. Insert row into `exercise_types` with unique `exerciseCode`
2. Author `Question` rows referencing that `exerciseTypeId`
3. If new grading rule needed, extend `evaluateAnswer()` in `libs/api/feature-study/src/lib/answer-evaluator.ts`

### Importing Word Lists
```bash
npm run db:import:oxford3000 -- "/path/to/Oxford_3000.pdf" --dry-run
npm run db:import:oxford3000 -- "/path/to/Oxford_3000.pdf"
npm run db:import:oxford5000 -- "/path/to/Oxford_5000.pdf" --dry-run
npm run db:import:oxford5000 -- "/path/to/Oxford_5000.pdf"
```

## Definition of Done

A change is complete when:
1. `npm run lint` passes
2. `npm test` passes — with new/updated tests for business logic changes
3. `npm run build` succeeds for both web and api
4. If `schema.prisma` changed: the "Before Adding a Field or Table" check was done, a migration exists, and `npx prisma validate` passes
5. If API contract changed: `docs/api.md` updated
6. If user-facing: actually run `npm run dev` and test the flow in browser
7. No secrets committed (check `git diff` before committing)

## Environment Setup

1. **Node.js**: 24.18.0 (see `.nvmrc` — use `nvm use`)
2. Copy `.env.example` to `.env` and fill in values:
   - Generate secrets: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - Never commit `.env`
3. Start MySQL: `npm run db:up`
4. Apply migrations: `npm run db:migrate`
5. Seed database: `npm run db:seed`
6. Start dev servers: `npm run dev`
7. Open `http://localhost:4200` and sign in with seed credentials from `.env`

## Docker

```bash
npm run db:up                                     # MySQL only (for local dev)
docker compose --env-file .env up -d --build      # Full stack (mysql + api + web)
```

- API: Multi-stage build using `node:24.18.0-slim` (Debian, not alpine — avoids argon2 binary issues)
- Web: Multi-stage build with `nginx:alpine` serving static build with SPA fallback

## Important Files

- `docs/architecture.md` — Full rationale for every non-obvious decision
- `docs/api.md` — Complete API reference
- `AGENTS.md` — Commands, conventions, architectural boundaries
- `.env.example` — All environment variables with documentation
- `database/schema.prisma` — Source of truth for database schema
- `database/original-schema/language_learning_platform.sql` — Original SQL reference (unmodified)

## Read First

Before making changes, read `docs/architecture.md` to understand:
- Why Prisma 7 uses driver adapters
- Why IDs are `Int` instead of `BigInt`
- Why there's no global frontend store
- Module boundary hierarchy rationale
- All documented deviations from the original spec

Don't re-litigate documented architectural decisions without a compelling reason.