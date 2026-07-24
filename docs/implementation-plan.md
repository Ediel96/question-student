# Implementation Plan — Language Learning Platform

This plan translates `PROMPT_CODEX_LANGUAGE_LEARNING_PLATFORM.md` and
`database/original-schema/language_learning_platform.sql` into an executable,
phased build. Each phase ends with a validation step; nothing is marked done
without having actually run that validation.

## 0. Inputs reviewed

- `PROMPT_CODEX_LANGUAGE_LEARNING_PLATFORM.md` (full spec, 19 sections).
- `database/original-schema/language_learning_platform.sql` (980 lines): table
  DDL, seed data, 5 views, and `sp_record_review` stored procedure. This is
  the functional source of truth for the data model and the spaced-repetition
  algorithm. The stored procedure logic is ported to a NestJS
  `ReviewService.recordAttempt()` running inside a single Prisma transaction
  (spec §13 explicitly allows/expects translating SQL logic into backend
  services rather than keeping it in the database).

## 1. Toolchain decision (verified against the npm registry on 2026-07-23)

| Tool | Version pinned | Why |
|---|---|---|
| Node.js | 24.18.0 ("Krypton", Active LTS) | `@angular/core@22` requires `^24.15.0`; local Node was 24.11.1 so a matching LTS was installed via `nvm` and pinned in `.nvmrc`. |
| npm | 11.16.0 | Bundled with Node 24.18.0. |
| Nx | 23.1.0 | Latest stable; drives the monorepo. |
| Angular | 22.0.8 (`@angular/cli`, `@angular/core`, `@angular/material`, `@angular/cdk` all 22.x) | Latest stable, standalone-components-first. |
| NestJS | 11.1.28 (`@nestjs/core`/`common`/`platform-express`), CLI 11.0.24 | Latest stable major, compatible with `@nx/nest@23.1.0` (`>=10 <12`). |
| Prisma | 7.9.0 (`prisma`, `@prisma/client`, `@prisma/adapter-mariadb`) | Latest stable major. Prisma 7 removed the bundled Rust query engine; a JS driver adapter is now mandatory. There is no `@prisma/adapter-mysql` — Prisma's own docs direct MySQL users to `@prisma/adapter-mariadb` (the `mariadb` npm driver is wire-protocol compatible with MySQL 8). Documented as a deliberate decision in `docs/architecture.md`. |
| TypeScript | 5.9.3 | `typescript@7.x` (the new native/Go port) is out but `ts-jest@29` peer-depends on `typescript >=4.3 <7`, so TS 7 is not yet viable with the chosen test runner. 5.9.3 is the newest version inside that constraint. |
| MySQL | 8.0 (Docker `mysql:8.0`) | Matches `database/original-schema` header comment. |
| Auth | `argon2@0.45.1` (Argon2id), `@nestjs/jwt@11`, `passport-jwt@4`, `@nestjs/passport@11` | Per spec §7. |
| Security middleware | `helmet@8.3.0`, `@nestjs/throttler@6.5.0`, `cookie-parser@1.4.7` | Per spec §7. |
| Validation | `class-validator@0.15.1`, `class-transformer@0.5.1` | Global `ValidationPipe`. |
| API docs | `@nestjs/swagger@11.4.6` | Per spec §8. |
| Charts | `chart.js@4.5.1`, `ng2-charts@10.0.0` | Per spec §9/§10. |
| Test runners | Jest (`@nx/jest@23.1.0`) for both apps' unit tests, `supertest@7.2.2` for API e2e | Spec §3 asks for "the recommended runner compatible with installed versions"; Jest is Nx's first-class default and works uniformly across Angular and Nest projects. |

No paid/external services are introduced.

## 2. Monorepo tree (final)

See `docs/architecture.md` §2 for the authoritative tree with rationale per
directory. Summary: `apps/{web,api}`, `libs/shared/{models,api-contracts,validation,constants}`,
`libs/web/{ui,data-access,feature-*}`, `libs/api/{common,auth,database,feature-*}`,
`database/{original-schema,migrations,diagrams}`, `docs/`, `.github/workflows/`.

## 3. Phases

1. **Docs & decisions** — this file + `docs/architecture.md`.
2. **Monorepo scaffolding** — `git init`, Nx workspace, apps, libs, module
   boundary tags/rules, root scripts, `.env.example`, `.gitignore`,
   `docker-compose.yml` skeleton.
3. **Data model** — Prisma schema translated from the SQL DDL, initial
   migration run against a Dockerized MySQL 8, reproducible seed script.
4. **Backend core infra** — bootstrap, config module, Prisma service (driver
   adapter wiring), global exception filter (spec §8 error shape),
   correlation-id middleware, pagination helper, `/health` and `/ready`.
5. **Backend auth** — register/login/refresh/logout/logout-all/forgot/reset,
   Argon2id, JWT access + rotating refresh, hashed refresh tokens, HttpOnly
   cookie, rate limiting, lockout, guards, `@CurrentUser()`.
6. **Backend domain modules** — languages, user language profiles, words
   (+translations, categories, examples), exercise types, questions/options,
   goals, user profile/sessions.
7. **Backend study/review engine** — `StudySession`, `ReviewService.recordAttempt()`
   as one Prisma transaction (mirrors `sp_record_review`), `/study/*`,
   `/reviews`, `/progress/*` dashboard queries (mirrors the 5 SQL views).
8. **Backend tests + Swagger** — unit tests for auth and the review state
   machine/intervals/mastery/isolation, e2e flow (register → login → add
   English → study today → answer "cross" → history → dashboard → logout),
   full OpenAPI docs.
9. **Frontend scaffolding** — standalone Angular app, core (auth, guards,
   interceptors, layout), shared/ui, design tokens, Material, light/dark
   theme, responsive shell.
10. **Frontend features** — login, register, dashboard, study today, exercise
    player, vocabulary list, word detail/history, progress charts, goals,
    languages, profile/security.
11. **Frontend tests** — auth forms, route guard, API service, dashboard,
    exercise player, word detail, error handling.
12. **Docker** — MySQL 8 with volume + healthcheck, `api`/`web` services,
    env wiring, dev CORS.
13. **CI** — `.github/workflows/ci.yml`: checkout, Node setup, `npm ci`,
    lint, test, build, `prisma validate`. No auto-deploy.
14. **Documentation** — README, `docs/api.md`, `docs/database.md`,
    `docs/ui-flows.md`, Mermaid diagrams, `AGENTS.md`, `TODO.md` if anything
    is left incomplete.
15. **Final validation** — clean install, lint, test, build (web + api),
    `prisma migrate deploy`, seed, manual smoke test of auth + study flow.
    Results reported verbatim; nothing claimed without having run it.

## 4. Validation performed after each phase

Documented inline in commit-equivalent notes and in the final summary message
to the user; raw command output is not fabricated or assumed.
