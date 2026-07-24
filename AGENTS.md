# AGENTS.md

Instructions for any human or AI agent working in this repository.

## Commands

```bash
npm install                     # install (Node 24.18.0 — see .nvmrc)
npm run db:up                   # MySQL 8 via Docker Compose
npm run db:migrate              # prisma migrate dev
npm run db:deploy               # prisma migrate deploy (no prompts, CI/prod)
npm run db:seed                 # prisma db seed (idempotent)
npm run db:studio               # visual DB browser
npm run dev                     # serve web (4200) + api (3000) together
npm run dev:web / npm run dev:api
npm run lint                    # nx run-many -t lint
npm test                        # nx run-many -t test (unit, all projects)
npx nx e2e api-e2e               # backend e2e against a live DB
npm run build                   # nx run-many -t build -p web api
npx nx run <project>:<target>    # target a single project (see nx show projects)
```

## Conventions

- **English only** for identifiers: table/column names, classes,
  interfaces, methods, endpoints, variables. The UI may display Spanish
  copy but code stays in English. (This mirrors the original SQL and the
  spec's explicit requirement.)
- **TypeScript strict mode is on** (`tsconfig.base.json`). No `any`.
- **Business logic lives in backend services**, never in controllers.
  Controllers should only: validate via DTOs, call a service method,
  return its result.
- **Prisma models never cross the API boundary.** Frontend code only sees
  types from `libs/shared/models` / `libs/shared/api-contracts`, or DTOs
  the backend controllers return.
- **DTOs use `class-validator`/`class-transformer`.** The global
  `ValidationPipe` has `whitelist: true, forbidNonWhitelisted: true` — any
  field not declared on a DTO is silently stripped or (if unknown)
  rejected.
- **New protected routes are protected by default.** The global
  `JwtAuthGuard` requires auth on every route unless explicitly marked
  `@Public()`. Don't forget the decorator on new public endpoints (health
  checks, auth flows) or forget to *omit* it on ones that must stay
  private.
- **Timestamps: UTC on the backend, converted to local time only for
  display** in the Angular app.
- **No comments explaining *what* code does** — name things clearly
  instead. Comments are for non-obvious *why* (a workaround, a subtle
  invariant, a decision that isn't obvious from the code alone).

## Architectural boundaries (enforced by ESLint)

`@nx/enforce-module-boundaries` in `eslint.config.mjs` enforces:

- `scope:web` libs cannot import `scope:api` libs, and vice versa.
- `scope:shared` libs cannot import `scope:web`/`scope:api` (must stay
  framework-agnostic — no Angular or NestJS imports there).
- `type:app` → can depend on anything.
- `type:feature` → can depend on `ui`, `data-access`, `util` (never on
  another `feature` — the app shell is the only thing allowed to compose
  features).
- `type:ui` → can depend on `util` only (presentational libs stay dumb;
  they take inputs/outputs, they don't inject data-access services).
- `type:util` → can depend on `util` and `data-access` (the one exception:
  `api-auth` genuinely needs `PrismaService` from `api-database` — see
  architecture doc §8 for why this exception exists).
- `type:data-access` → can depend on `util` only.

If a new lib needs a dependency the graph doesn't allow, that's usually a
sign it's in the wrong layer — reconsider before loosening the rule.

## Definition of done

A change is done when:

1. `npm run lint` passes for every affected project.
2. `npm test` passes for every affected project — and if you touched
   business logic (especially `ReviewService`, `AuthService`,
   `TokenService`), there's a new or updated unit test covering the
   change, not just a manual check.
3. `npm run build` succeeds for both `web` and `api`.
4. If you touched `database/schema.prisma`, there's a corresponding
   migration (`npm run db:migrate`) and `npx prisma validate` passes.
5. If you touched an API contract, `docs/api.md` is updated to match.
6. If you touched user-facing behavior, you've actually run the app (`npm
   run dev`) and clicked through the affected flow — don't claim a UI
   change works without having seen it render.
7. No secrets, real or fake-but-realistic, are committed. Check `git diff`
   before committing if you touched `.env`-adjacent files.

## Test requirements

- **Backend business logic** (`ReviewService`, `AuthService`,
  `TokenService`, `evaluateAnswer`, `review-rules`): unit tests are
  mandatory, not optional. These are the highest-value tests in the repo —
  they encode the spaced-repetition contract.
- **Backend e2e** (`apps/api-e2e`): covers the full
  register→login→study→answer→history→dashboard→logout flow against a
  real database. Extend it when you add a new step to that critical path.
- **Frontend**: at minimum, cover auth forms, route guards, one data-access
  service (HTTP mocking via `HttpTestingController`), and any component
  with non-trivial state transitions (the exercise player's
  answering→rating→result phases are a good example). Don't rely on
  snapshot tests alone.
- **Zoneless Angular test gotcha**: never manually call `ngOnInit()` *and
  also* call `fixture.detectChanges()` — Angular's own lifecycle invokes
  `ngOnInit` on the first `detectChanges()` call regardless, so doing both
  double-invokes it and produces flaky, timing-dependent failures. Trigger
  it once via `fixture.detectChanges()`, then flush pending async work with
  `await new Promise((resolve) => setTimeout(resolve, 0))` (a macrotask
  flush — more reliable than counting `await Promise.resolve()` hops or
  relying on `fixture.whenStable()`, which doesn't reliably track raw
  jest-mocked promises in zoneless mode), then `detectChanges()` again.

## Sensitive files — never commit real values into these

- `.env` (git-ignored; `.env.example` documents the shape with placeholders)
- Anything under `database/generated/` (regenerated via `npx prisma
  generate`; git-ignored)
- Any file containing a JWT secret, cookie secret, or database password

## Instructions for future agents

- Read `docs/architecture.md` first — it has the full rationale for every
  non-obvious decision (Prisma 7's driver-adapter requirement, the `Int`
  vs `BigInt` ID choice, the module-boundary hierarchy, why there's no
  global frontend store). Don't re-litigate a decision that's already
  documented there without a real reason.
- `docs/implementation-plan.md` has the phase-by-phase build history if
  you need to understand *how* something was built, not just *what* it
  does.
- If you hit a genuine ambiguity the spec doesn't resolve, make a
  reasonable call, apply it consistently, and add an entry to
  architecture.md §8 (deviations log) — don't block on asking unless it's
  truly a judgment call only the user can make (see `TODO.md` for the
  standard of what warrants stopping vs. deciding).
