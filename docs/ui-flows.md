# UI Flows

Screen-by-screen reference for the Angular app. Routes are lazy-loaded
(`apps/web/src/app/app.routes.ts`); private routes are wrapped in
`ShellContainer` (sidebar + header) and guarded by `authGuard`.

## Role-aware authentication

The login form never asks the user to choose a role. NestJS reads the primary
role from `users.role`, includes it in the authenticated user response, and
Angular routes the session accordingly:

- `STUDENT` → `/dashboard`, with study, vocabulary, progress, goals, and
  language navigation.
- `TEACHER` → `/workspace`.
- `ADMIN` → `/workspace`.

Angular route guards prevent `TEACHER` and `ADMIN` accounts from opening
student-only learning routes. These client-side checks complement, but do not
replace, the NestJS role guards.

## Layout

Desktop: permanent role-filtered left sidebar plus a sticky top header
(theme toggle, user menu). Mobile (`Breakpoints.Handset`, via CDK
`BreakpointObserver`): the sidebar becomes an overlay drawer opened by a
hamburger button. Implemented in `libs/web/ui`'s `AppShellComponent`
(presentational only — see architecture doc §7 for why it doesn't touch
`web-data-access` directly; `apps/web/src/app/layout/shell.container.ts`
wires the real auth/theme state into it).

## Public routes

### `/login`

Email, password (show/hide toggle), "remember session" checkbox,
"Forgot password?" link, inline error banner on failure, link to register.
On success: stores the access token and role in `AuthStore`, then navigates
students to `/dashboard` and teachers or administrators to `/workspace`.

### `/register`

Username, display name, email, native language (select, populated from
`GET /languages`), password + confirm (client-side pattern match against
the same `PASSWORD_STRENGTH_PATTERN` the backend enforces, from
`libs/shared/validation`), inline success/error state. Does **not**
auto-login — redirects to `/login` after a short delay, matching the
spec's explicit e2e flow (register, then login as separate steps).

### `/forgot-password`

Email only. Always shows the same generic confirmation message (no
enumeration). In non-production, also surfaces `devResetToken` inline
since no email service is configured (see architecture doc §8).

## Private routes

### `/dashboard`

Language switcher in the header. Stat cards (words started, mastered,
reviews due, accuracy), streak + study time, active goal's progress bar,
a Chart.js line chart (cumulative new words / cumulative mastered words),
and a "Continue studying" CTA to `/study`.

### `/study` (Study Today)

New-words and reviews progress bars against the day's goals, estimated
time remaining, a chip list of words currently due, "Continue studying"
button — navigates to `/study/exercise`.

### `/study/exercise` (Exercise Player)

Reads `languageId` (required) and `wordId` (optional override) from query
params. Flow:

1. **Answering** — question text + either multiple-choice buttons or a
   free-text input, depending on whether the question has options.
2. **Rating** — after answering, the user self-rates recall (0-5) *before*
   the server call. (A deliberate reordering vs. the spec's mock, which
   shows correctness before the rating — the single `POST /reviews`
   contract carries both the answer and the recall level together, so
   asking for both before the one server round-trip is the natural fit;
   see architecture doc §8.)
3. **Result** — shows Correct/Partial/Incorrect, the question's
   explanation, the next review date, and buttons to move to the next word
   or finish the session.

### `/vocabulary` (Vocabulary List)

Filters: search, status, category, "due for review" toggle (language
comes from the shared switcher). Paginated card list: word, part of
speech, pronunciation, primary translation, current status. Clicking a
card opens Word Detail.

### `/vocabulary/:id` (Word Detail + History)

Word, pronunciation, definition, translations (with usage notes),
examples (with translations), category chips, current progress (status,
review counts, streak, next review), a "Practice" button (routes to the
Exercise Player with this specific `wordId`), and a chronological history
list of every review attempt (exercise type, correct/incorrect, status
transition). Combines the spec's separate "Word Detail" and "Word History"
mocks into one page — see architecture doc §8.

### `/progress`

Three Chart.js panels: status distribution (doughnut), accuracy by
exercise type (bar), study minutes per day (bar) — all for the
header-selected language.

### `/goals`

List of goal cards (name, target, daily targets, days remaining, notes)
with pause/reactivate/complete/delete actions. An inline form (toggled by
"New goal") creates one: language, name, target word count, start/target
date (Material datepicker), daily new-word/review targets, notes.

### `/languages`

Add a language (select from ones not yet studied) and, per studied
language, edit current/target CEFR level and daily new-word/review limits
inline, or remove it.

### `/profile` (Profile & Security)

Combined per the spec's single "Profile" nav entry: edit display
name/native language; change password (revokes all other sessions on
success); list of active sessions (device, created date, "this device"
flag) with per-session revoke and a "log out of all devices" action.

## Design tokens

`apps/web/src/styles.scss` defines the palette (blue primary, purple
secondary, green/red/orange for correct/error/pending), spacing scale,
radii, and typography as CSS custom properties, plus an Angular Material
M3 theme (`mat.define-theme`) using the same blue/violet palettes. Light
and dark themes are both defined; `ThemeService`
(`apps/web/src/app/core/theme.service.ts`) toggles a `data-theme` attribute
on `<html>`, persisted to `localStorage`, defaulting to the OS
`prefers-color-scheme`.
