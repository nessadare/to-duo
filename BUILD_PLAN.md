# BUILD_PLAN.md — TOUT Micro-Task Plan (v2, corrected)

This is the authoritative execution plan for building TOUT.

## Amendment (2026-07-16): Row-Level Security removed

Micro-task 2's RLS policies and Micro-task 4's RLS session-var wiring were
built, then **fully reverted** (migration `20260716020038_remove_rls`,
`backend/prisma/migrations/`). Reasoning: this is a solo, local-dev-only
project with no deployment yet, and RLS added real complexity — a second
non-superuser DB role just to make policies enforce at all, transaction-wrapped
queries for connection-pool safety — that produced two non-obvious Postgres
bugs (superuser bypass; a `current_setting` NULL-vs-empty-string reset quirk)
for protection that app-level `WHERE userId = ...` filtering already provides.

**Current protection model:** every controller scopes its own queries by
`req.userId` explicitly, and every endpoint has a dedicated cross-user-
isolation test. There is no database-enforced second layer. `req.db`,
`rls.middleware.js`, and the `tout_app` role no longer exist — controllers use
the plain shared client from `src/lib/prisma.js` directly.

**Revisit before any real deployment** with real user data, while the schema
is still small — bolting RLS onto a bigger codebase later is more work than
doing it now would have been.

**Standing rule for everything after this point:** default to the simplest
implementation that satisfies the stated requirement. Don't add defense-in-
depth layers, abstractions, or infrastructure beyond what's explicitly asked
for or genuinely required to make a feature work — flag the idea and ask
first instead of building it preemptively.

## Frontend Conventions Reference

Living list of every React Query key and Zustand store field now lives in
`SYSTEM_BLUEPRINT.md` §9 (next to the state-management table it already
belongs with), not here — same pattern as §7's established error-code list.
Append to it there the moment a Phase 3+ micro-task actually adds a new key
or field.

---

## Phase 0: Test Infrastructure

### Micro-task 0: Test Environment & Utility Setup (Backend + Frontend)
**Context:** Foundation for all later TDD work. Not covered by the blueprint —
this is standard engineering setup.

**Action:**
- **Backend:** Install `vitest`, `supertest`, `cross-env` (all devDependencies
  — nothing here duplicates a package already in blueprint §1's table).
  Create `backend/vitest.config.js` (`environment: 'node'`) and
  `backend/vitest.config.integration.js` (plain `.js`, not `.ts`). Create
  `backend/test/setup.js` that loads `.env.test` via `dotenv`. Add scripts:
  `"test:unit": "vitest"`, `"test:integration": "cross-env NODE_ENV=test vitest --config vitest.config.integration.js"`.
  The `test:integration` script must run `prisma migrate deploy` against
  `DATABASE_URL_TEST` before invoking Vitest.
- **Frontend:** Install `@testing-library/react`, `@testing-library/jest-dom`,
  `@testing-library/user-event`, `vitest`, `jsdom`. Create
  `frontend/vitest.config.js` (`environment: 'jsdom'`). Create
  `frontend/test/setup.js` extending `expect` with jest-dom matchers, and
  stub `window.matchMedia` + `ResizeObserver` globally (needed later for the
  layout engine and any responsive components).

**Constraints:**
- Test DB is fully isolated via `DATABASE_URL_TEST` in `.env.test` — never
  point integration tests at the dev `DATABASE_URL`.
- Backend integration tests use `beforeAll`/`afterAll` to truncate all tables
  between runs (not per-test, to keep the suite fast; individual tests must
  not depend on ordering).

**Testing Requirements:** One backend smoke test (`expect(1).toBe(1)` inside
a real `describe` block using the configured environment) and one frontend
smoke test (same, under `jsdom`), proving both runners and configs work
end-to-end before any real code is written.

**Before coding, ask me 3 clarifying questions about:** the exact
`DATABASE_URL_TEST` connection string (same Docker Postgres instance on a
different DB name, or a second container?); confirming Vitest-only (no Jest)
across both packages; and whether the truncate-between-runs strategy should
also reset Postgres sequences/identity columns.

---

## Phase 1: Backend Foundation (Database & Auth)

### Micro-task 1: Project Initialization & Backend Skeleton
**Context:** Blueprint §1 (Stack), §2 (Structure), §3 (Env Vars), §7 (Error
Format), §10 (Security — CORS, helmet, rate limiting), §11 (Local Dev).

**Action:** Populate `backend/package.json` with the exact dependencies from
§1 (Express, Prisma, Zod, bcrypt, jsonwebtoken, cors, dotenv,
express-rate-limit) plus the test tooling from Micro-task 0. Build out
`src/app.js`: `express.json()`, `cors()` scoped to `CLIENT_URL`, `helmet()`
(§10 — currently missing from the scaffold), the general rate limiter
(`windowMs: 60_000, max: 100`, per §10), `GET /health`, and the global error
handler returning the §7 JSON shape. Keep `prisma/schema.prisma` as
datasource + generator boilerplate only — no models yet (that's Micro-task 2).

**Constraints:**
- **CommonJS throughout** (`require`/`module.exports`) — matches the existing
  scaffold; no `"type": "module"`.
- `if (!process.env.JWT_SECRET) throw new Error("Missing JWT_SECRET")` at the
  top of `app.js`.
- Error handler must catch all errors (sync + `next(err)`) and always return
  the exact §7 shape, including on 404s from unmatched routes.
- Only the **general** 100/min limiter goes in here. The 500/min
  **authenticated** tier depends on `req.userId` existing, so it's added in
  Micro-task 4, not here.

**Testing Requirements:** Supertest test hitting `GET /health` → `200`.
Supertest test hitting an intentionally-erroring route → assert response
matches the exact §7 error shape.

**Before coding, ask me 3 clarifying questions about:** the local dev port
(keep `5000` from §3, or change it?); whether `CLIENT_URL` should be a single
origin or support multiple dev origins (e.g. `localhost` + `127.0.0.1`); and
whether `NODE_ENV` should be read from `.env` or only ever passed via
`cross-env` on the command line.

---

### Micro-task 2: Database Schema (Prisma Models)
> **[Reverted, see Amendment above]** This task originally also built RLS SQL.
> That's gone — `prisma/schema.prisma`'s 10 models are the part that stands.

**Context:** Blueprint §4 (Database Schema) — the complete model list, fields,
relations, and indexes are fully specified there; nothing here is invented.

**Action:** Write the complete `prisma/schema.prisma` with all 10 models
(`User`, `Tile`, `Widget`, `Task`, `Subtask`, `ResourceItem`, `Note`,
`CalendarEvent`, `MediaItem`, `SandboxItem`) exactly as defined in §4,
including every `@relation`, `@@index`, and `@default(cuid())`. Generate the
initial migration. **This is the only micro-task that touches RLS SQL** —
hand-edit the generated `migration.sql` to add, wrapped in idempotent
`DO $$ ... END $$` blocks: `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` plus
SELECT/INSERT/UPDATE/DELETE policies scoped to
`current_setting('app.current_user_id')::text = "userId"` (or the
appropriate join path for child tables) on every user-owned table.

**Constraints:**
- `ON DELETE CASCADE` on every foreign key, per §4.
- `Note.widgetId` is `@unique` (1:1 relationship).
- Skip `reminder_minutes` (gated by `FF_REMINDERS`, §12) and any "Ghosts"
  fields (gated by `FF_GAP_FILL`, §12) — neither flag is on.

**Testing Requirements:** Integration test that runs `prisma migrate deploy`
against the test DB and queries `pg_policies` to assert the expected policies
exist per table. Integration test that Prisma Client connects and successfully
runs `findMany()` against the empty `User` table.

**Before coding, ask me 3 clarifying questions about:** UTC-vs-local timestamp
handling in Prisma vs. Postgres defaults; VARCHAR/text length limits for
freeform fields (`Task.text`, `Note.content`, etc. — §4 doesn't specify max
lengths); and whether RLS policies should also cover `Subtask` via a join to
its parent `Task.widgetId → Tile.userId` path or need a denormalized
`userId` column for simpler policy SQL.

---

### Micro-task 3: Authentication API (Register & Login)
**Context:** Blueprint §8 (Authentication Flow).

**Action:** `src/controllers/auth.controller.js` + `src/routes/auth.routes.js`.
Implement `POST /auth/register` (bcrypt hash, create user, issue JWT) and
`POST /auth/login` (bcrypt compare, issue JWT) exactly per §8. Zod schemas for
both bodies. JWT utility in `src/lib/jwt.js` using `JWT_SECRET`.

**Constraints:**
- bcrypt salt rounds = 10, per §8.
- JWT expiry = 7 days exactly, per §8.
- Response shape is exactly `{ user: { id, email }, token }`, per §8.
- No auth middleware yet (Micro-task 4).

**Testing Requirements:** Supertest: register success / duplicate email (409)
/ invalid email format (400); login success / wrong password (401) / missing
email (400). Truncate the users table between tests.

**Before coding, ask me 3 clarifying questions about:** minimum password
length/complexity (§8 says "min 8 chars" — any additional complexity rules?);
whether email uniqueness should be case-insensitive (`LOWER(email)` unique
index) or exact-match; and what the 409 conflict's error `code` value should
be (§7 doesn't enumerate a specific code for this case).

---

### Micro-task 4: Authentication Middleware, RLS Session Wiring & Authenticated Rate Limit
> **[RLS portion reverted, see Amendment above]** `auth.middleware.js` and the
> authenticated rate limiter stand as built. `rls.middleware.js` and `req.db`
> were deleted — controllers use the plain `src/lib/prisma.js` client.

**Context:** Blueprint §8 (Authentication Flow), §10 (Security — RLS session
var, authenticated rate-limit tier).

**Action:** `src/middleware/auth.middleware.js`: extract `Authorization:
Bearer <token>`, verify with `JWT_SECRET`, attach `req.userId`. Add a
follow-on middleware that runs `SET app.current_user_id = <userId>` via
`prisma.$executeRaw` before any protected-route handler runs — this feeds the
RLS policies **already created in Micro-task 2**, it does not create new
policies. Add the second rate limiter (500/min) and apply it only on routes
behind `auth.middleware.js`.

**Constraints:**
- Missing/invalid token → 401 in the exact §7 shape.
- The `SET app.current_user_id` call must run before any query in a
  protected route, every time — no per-route opt-out.
- Do not touch `prisma/schema.prisma` or `migration.sql` in this task; RLS
  policies are already in place from Micro-task 2.

**Testing Requirements:** Unit tests for the JWT utility (valid / expired /
malformed token). Integration tests for a dummy `GET /protected` route: 401
with no token, 200 with a valid token. Integration test that
`SELECT current_setting('app.current_user_id')` inside a protected route
returns the correct `userId`. Integration test confirming the authenticated
limiter's higher ceiling (e.g. mock/lower the limit in test config and assert
authenticated requests survive past the general 100 cap).

**Before coding, ask me 3 clarifying questions about:** whether an expired
token should return a distinct error `code` (e.g. `TOKEN_EXPIRED`) vs. a
generic `UNAUTHORIZED` for malformed ones; whether the RLS session var should
be reset/cleared at the end of each request (connection pooling concern); and
what identifier the authenticated rate limiter should key on (`req.userId` vs
IP) to prevent one user from starving others on a shared connection.

---

## Phase 2: Core CRUD API (Tiles, Widgets, Widget Data)

> Every task below implements **new spec — not in blueprint, defined here**
> for the exact routes/behaviors, since `SYSTEM_BLUEPRINT.md` doesn't include
> a route-by-route API spec section. The DB shape they operate on **is**
> blueprint-defined (§4).

### Micro-task 5: Tile CRUD API
**Context:** New spec, built against the `Tile` model in §4.

**Action:** `GET /tiles`, `POST /tiles`, `GET /tiles/:id` (with `include:
widgets`), `PUT /tiles/:id`, `DELETE /tiles/:id`.

**Constraints:**
- All routes behind `auth.middleware.js`; scope every query to `req.userId`.
- Zod: `w` ∈ [1,3], `h` ∈ [1,2], `tags` optional `string[]`.

**Testing Requirements:** New user → `GET /tiles` is `[]`. `POST` creates and
returns the full object. `PUT` updates `pinned`/`tags`. `DELETE` on a
non-existent tile → 404. Cross-user access to another user's tile → 404 via
the controller's own `WHERE userId = ...` scoping (RLS reverted, see
Amendment — this app-level check is now the only protection).

**Before coding, ask me 3 clarifying questions about:** default values for
`pinned` (false?), `order` (append to end vs. 0?), and `color` (§4's "Lessons
Learned" note says default `#2A2A2A` if not provided — confirm that still
holds); and whether `createdAt`/`updatedAt` should be included in API
responses.

---

### Micro-task 6: Widget Base API
**Context:** New spec, built against the `Widget` model in §4.

**Action:** `POST /tiles/:tileId/widgets`, `PUT /widgets/:id`,
`DELETE /widgets/:id`.

**Constraints:**
- `type` must be one of `'task' | 'resource' | 'note' | 'calendar' |
  'mediagrid'`.
- Verify the requesting user owns the parent `Tile` before any write.
- This route only creates/updates/deletes the base `Widget` row — no nested
  data (tasks, notes, etc.) here.

**Testing Requirements:** Create widget under owned tile → row exists. Update
`order` → persisted. Delete → cascade removes child rows (assert child tables
empty). Create on another user's tile → 404 (matching Micro-task 5's
established pattern: a non-owned resource looks identical to a non-existent
one, so ownership is never confirmed to a non-owner via status code alone).

**Before coding, ask me 3 clarifying questions about:** whether `POST` should
return the bare `Widget` or the widget with its (empty) nested relations
pre-loaded; whether a tile should have a max widget count enforced here or
left to the frontend; and whether widget `order` is scoped per-tile or global.

**Resolved (2026-07-16):** `POST` returns the bare `Widget` row (no nested
relations — matches `createTile`'s pattern, and relations would be empty
anyway since this endpoint never creates child data). No max widget count is
enforced. `order` is scoped per-tile, auto-incremented the same way
`Tile.order` is (`findFirst` by `tileId`, desc by `order`, `+1`).

---

### Micro-task 7: Task & Subtask API
**Context:** New spec, built against `Task`/`Subtask` in §4.

**Action:** `GET/POST /widgets/:widgetId/tasks`, `PUT/DELETE /tasks/:id`,
`POST /tasks/:id/subtasks`, `PUT/DELETE /subtasks/:id`,
`POST /widgets/:widgetId/tasks/reorder` (`{ taskIds: [] }`),
`POST /widgets/:widgetId/tasks/clear-completed`.

**Constraints:**
- `today: true` set automatically on creation (per §4's model comment).
- `priority` ∈ `[null, 'high', 'medium', 'low']`; `recurrence` ∈
  `[null, 'daily', 'weekly']`.
- `clear-completed` wrapped in `prisma.$transaction`.

**Testing Requirements:** Unit test for the clear-completed transaction logic
(mocked Prisma). Integration: create → `today=true`; toggle `done`; add +
update subtask; reorder → all `order` values recalculated correctly;
clear-completed → only `done=true` rows removed; delete task → subtasks
cascade-deleted.

**Before coding, ask me 3 clarifying questions about:** whether a subtask's
`dueDate` must be ≤ its parent task's `dueDate` or is fully independent;
whether `clear-completed` should return the deleted count in the response
body; and whether `reorder` should validate that the submitted `taskIds`
exactly matches the widget's current task set (reject partial lists) or allow
partial reordering.

**Resolved (2026-07-16):** Subtask `dueDate` is fully independent — no
cross-field validation against the parent task. `clear-completed` returns
`{ deletedCount }`. `reorder` rejects a partial `taskIds` list with 400
`VALIDATION_ERROR`; this exact-match rule became the standing convention
reused by Resource and CalendarEvent's reorder endpoints in Micro-tasks 8/10.
`PUT/DELETE /subtasks/:id` needed a route file the original scaffold didn't
have — added `subtasks.routes.js` as a new top-level mount
(`/api/v1/subtasks`), same reasoning as `/widgets/:id` in Micro-task 6 (update/
delete-by-id don't need the parent in the URL). The dead `GET /api/v1/tasks`
stub (never a real endpoint — the real list route is nested under widgets)
was removed from `tasks.routes.js`.

**Test-infra fixes found while building this task:**
- `test/helpers/createTestUser.js`'s counter-based email (`test-user-N@...`)
  collided across concurrently-running test files once a second file
  (`widgets.integration.test.js`) started using it — both reset the counter
  to 1 and raced for the same email against the shared test DB. Fixed by
  adding a random suffix to the generated email.
- Running the full integration suite in parallel across files intermittently
  threw 500s on `$transaction` calls (reorder/clear-completed) — each test
  file gets its own Prisma connection pool (isolated module registry), and
  enough files running concurrently against one local Postgres instance
  exhausted pooled connections. Fixed with `fileParallelism: false` in
  `vitest.config.integration.js` — acceptable slowdown (~1s → ~4-6s as more
  suites were added) for a solo local-dev project with one test DB.
- `vi.mock()` does not intercept plain `require()` calls in this project's
  Vitest config (confirmed via a minimal repro — mocking `jsonwebtoken` this
  way still ran the real implementation). The clear-completed unit test uses
  `vi.spyOn()` directly on the real (unconnected — `PrismaClient` doesn't
  connect until first query) Prisma client instance's methods instead. Use
  this pattern for future controller unit tests that need to stub Prisma.

---

### Micro-task 8: Resource Widget API
**Context:** New spec, built against `ResourceItem` in §4.

**Action:** Full CRUD + reorder under `/widgets/:widgetId/resources` and
`/resources/:id`.

**Constraints:** `rating` ∈ `[1..5, null]`. `url` validated with
`z.string().url()`.

**Testing Requirements:** Valid URL → 201; invalid URL → 400; `PUT` toggles
`read`/`favorite`; `DELETE` removes; reorder updates all `order` values.

**Before coding, ask me 3 clarifying questions about:** whether `url` is
strictly required on `POST` or can be added later via `PUT`; whether
duplicate URLs within the same widget are allowed or should be rejected
(409); and whether `title`/`description` should be auto-fetched from the URL
(OpenGraph scrape) or left purely user-entered for MVP.

**Resolved (2026-07-16):** `url` is required on `POST`. Duplicate URLs within
the same widget are allowed (no uniqueness check). No OpenGraph scraping —
`title`/`description` are purely user-entered for MVP. Reorder follows the
same exact-match convention established in Micro-task 7 (`resourceIds` must
match the widget's current set exactly).

---

### Micro-task 9: Note Widget API
**Context:** New spec, built against `Note` in §4 (1:1 with `Widget`).

**Action:** `GET /widgets/:widgetId/note`, `PUT /widgets/:widgetId/note`
(Prisma `upsert`).

**Constraints:** Fields: `title`, `content`, `color`. `widgetId` unique.

**Testing Requirements:** `GET` with no note yet → decide a single consistent
behavior (see clarifying question) and test it; `PUT` creates when absent,
updates when present; attempting a second `Note` row for the same `widgetId`
violates the unique constraint.

**Before coding, ask me 3 clarifying questions about:** whether `GET` with no
existing note should return `404` or `200` with `null` (pick one, must be
consistent everywhere else that does optional-single-record fetches, e.g.
future patterns); a max `content` length; and the exact response payload
shape after `PUT` (full note object vs. just `{ success: true }`).

**Resolved (2026-07-16):** `GET` with no note returns `200 { note: null }`
(established as the pattern for future optional-single-record fetches — a
missing 1:1 child is a normal state, not a 404-worthy "not found"). No max
`content` length. `PUT` returns the full `{ note }` object, matching the
`{ tile }`/`{ widget }`/`{ resource }` shape used everywhere else.
Additionally, on first creation (not on subsequent updates) `title` defaults
to `"Untitled"` and `color` is randomly picked from a small placeholder
6-color palette in `notes.controller.js` when the client omits them — per
follow-up request, pending real design tokens from Micro-task 14. The dead
`notes.routes.js` file (and its `app.js` mount) was removed — Note never gets
a standalone id-based endpoint, so once `getNote`/`upsertNote` moved to
`widgets.routes.js` the file had no remaining purpose.

---

### Micro-task 10: Calendar Widget API
**Context:** New spec, built against `CalendarEvent` in §4. `reminder_minutes`
is deferred (`FF_REMINDERS`, §12).

**Action:** Full CRUD + reorder under `/widgets/:widgetId/events` and
`/events/:id`.

**Constraints:** `startAt`/`endAt` ISO 8601; reject if `endAt <= startAt`
(400). `recurrence` ∈ `[null, 'daily', 'weekly', 'monthly']`.

**Testing Requirements:** `endAt` before `startAt` → 400; `allDay=true`
persists; update `location`/`color`; reorder events.

**Before coding, ask me 3 clarifying questions about:** whether all
timestamps are stored/returned in UTC and converted client-side only (per
`PROJECT_MEMORY.md`'s existing decision — confirming, not re-litigating);
the default value for `allDay` (false); and whether overlapping events on the
same widget should be blocked or allowed (calendars normally allow overlap).

**Resolved (2026-07-16):** UTC storage confirmed (unchanged, already backed
by `Timestamptz(3)` columns). `allDay` defaults to `false`. Overlapping
events are allowed — no check. `endAt <= startAt` is rejected at create via a
Zod `.refine()` on the full payload, and at update via a controller-level
check that merges the incoming partial body with the existing row (needed
since a `PUT` may send only one of `startAt`/`endAt`). Reorder follows the
same exact-match convention as Micro-task 7/8. The scaffold had mounted this
resource at `/api/v1/calendar`; corrected the `app.js` mount to
`/api/v1/events` to match this task's own route spec above (`calendar.routes.js`/
`calendar.controller.js` file names kept for continuity).

---

### Micro-task 11: Media Grid Widget API
**Context:** New spec, built against `MediaItem` in §4.

**Action:** Full CRUD + reorder under `/widgets/:widgetId/media` and
`/media/:id`.

**Constraints:** `source` optional but must be a valid URL if present.
`tags: string[]`.

**Testing Requirements:** Create; `PUT` toggles `favorite`; delete; reorder.

**Before coding, ask me 3 clarifying questions about:** whether editing an
existing media item's `source`/`caption` is in scope for MVP or whether
delete-and-recreate is acceptable; a max `tags` array length; and whether
`alt` text should be required when `source` is present (accessibility).

**Resolved (2026-07-16):** `source`/`caption` are fully editable via `PUT`
(not delete-and-recreate) — matches the pattern already used by
Resource/CalendarEvent `PUT`. No max `tags` array length, consistent with §4's
note that no other model enforces array/string length limits. `alt` stays
optional even when `source` is present — no other widget enforces a required
accessibility field server-side today.

---

### Micro-task 12: Sandbox API
**Context:** New spec, built against `SandboxItem` in §4. Merge-into-tile
logic (§6) is explicitly **out of scope** here — this task is storage only.

**Action:** `GET /sandbox`, `POST /sandbox`, `PUT /sandbox/:id`,
`DELETE /sandbox/:id`.

**Constraints:** `data` is a loosely-typed JSON object (`z.record(z.any())` or
similar — not a strict shape, since §6 shows it varies by `type`).

**Testing Requirements:** Create with `data: { url: "..." }`; update
`text`/`tags`; delete; confirm isolation by `userId`.

**Before coding, ask me 3 clarifying questions about:** whether URL-vs-task
type auto-detection happens client-side (frontend regex on paste) or
server-side on `POST` (I'd lean client-side, since it's a UX affordance, not
data integrity — confirm); whether `type` is client-supplied and trusted, or
re-validated server-side against `data`'s shape; and a max `text` length for
sandbox entries.

**Resolved (2026-07-16):** Type auto-detection is a client-side (frontend)
concern, not built in this task. No max `text` length. `type` is initially
trusted as long as it's one of the 6 enum values, with no cross-check against
`data`'s shape — **later revised same day** (see follow-up below) to add
type-aware `data` validation.

**Follow-up (2026-07-16): `data` shape validation added.** Per-type field
checks were added via Zod `.superRefine()` on top of the existing
`.strict()` schemas, mirroring §6's merge-logic field names: `type: 'link' |
'resource'` → `data.url` must be a valid URL *if present* (optional, since
`text` can substitute per §6); `type: 'mediagrid'` → `data.source` must be a
valid URL if present; `type: 'calendar'` → `data.startAt`/`data.endAt` must be
valid dates with `endAt > startAt` if both are present; `type: 'task' |
'note'` have no §6-defined data fields, so any object still passes. Unknown
extra keys inside `data` still pass silently (`.passthrough()`) — `data`
stays loosely-typed per §4's original framing, just no longer *unchecked* on
the fields §6 actually reads. On `PUT` (update), the cross-check against
`type` only runs when `type` is present in the *same* request body — there's
no DB read at the validation-middleware layer to look up an existing item's
type, so an update that changes `data` without resending `type` skips
validation. This is a known, narrow gap: a client could `PUT` a bad
`data.url` onto an existing `link` item without resending `type`, and it
would pass through unvalidated until Micro-task 21's merge logic reads it.

---

### Micro-task 13: Global Queries (Today Tasks & Search)
**Context:** New spec — not in the blueprint at all; this is a net-new
aggregate feature layered on top of the §4 models.

**Action:** `src/controllers/global.controller.js`. `GET /tasks/today`
(tasks where `dueDate = CURRENT_DATE AND done = false`, scoped to
`req.userId`). `GET /search?q=` across `Tile.title`, `Task.text`,
`ResourceItem.title/url`, `Note.content`, `CalendarEvent.title`,
`MediaItem.title` (case-insensitive `contains`), unified response, capped at
20 results per type.

**Constraints:** Every query scoped to `req.userId` — this is the only
isolation mechanism now (RLS reverted, see Amendment). Cap enforced in the
Prisma query (`take: 20`), not post-filtered in JS.

**Testing Requirements:** Task due today → included; due tomorrow → excluded;
keyword match in a tile title → returned; keyword match in a task → returned
with a reference to its parent tile; no matches → `[]`.

**Before coding, ask me 3 clarifying questions about:** result ordering
across types (flat relevance-ranked list vs. grouped-by-type sections — I'd
lean grouped, simpler to implement and render); whether partial-word matching
is required (`contains` already does substring match) or whole-word only;
and whether this feature is actually needed for MVP or can be deferred past
Phase 2, since it's not blueprint-specified.

**Resolved (2026-07-16):** Results are grouped by type (`{ tiles, tasks,
resources, notes, events, mediaItems }`), not a flat relevance-ranked list.
Matching is Prisma's native case-insensitive `contains` (substring, not
whole-word). Both endpoints shipped now rather than deferring search.
Non-Tile results include a nested `widget.tile` reference (id + title) so
the caller knows which tile a match belongs to — a judgment call, since the
blueprint doesn't specify the exact response shape for this reference.

**Follow-up (2026-07-16): `GET /tasks/today` made timezone-aware.** The
initial implementation compared `dueDate` against UTC day boundaries only,
which meant a task due late at night in the caller's local timezone (but
already past midnight UTC, or vice versa) could be silently excluded from or
included in "today" against the user's actual local expectation. Fixed by
accepting an optional `?tzOffsetMinutes=` query param, following
`Date.getTimezoneOffset()`'s convention (UTC = local + offset) — the server
shifts "now" by that offset to find the caller's local calendar day, then
converts that local-day boundary back into a UTC range for the query. No
timezone database needed; DST is handled automatically since the client
always reports its own live offset. Omitted or unparseable → defaults to `0`
(UTC), so existing callers don't break. **The frontend must actually send
this param** (planned for whichever Phase 3+ micro-task builds
`useTodayTasks`) — the fix is inert until that wiring exists.

**Bug found and fixed during this task:** the first cut of
`global.routes.js` applied `authMiddleware`/`authRateLimiter` via a
router-level `.use()`, mounted at the shared `/api/v1` prefix. Since that
prefix overlaps every other route in the app, the `.use()` ran on *every*
`/api/v1/*` request — including genuinely nonexistent ones — turning the
expected 404 into a 401 and breaking the existing `errorFormat.test.js`.
Fixed by moving the middleware to per-route application instead of a blanket
`router.use()`; see §2.1's v3.3 note in SYSTEM_BLUEPRINT.md.

---

## Phase 3: Frontend Foundation (Providers, State, Layout)

### Micro-task 14: Frontend Init & Scaffolding
**Context:** Blueprint §1 (Stack), §2 (Structure). Color tokens (`void, base,
surface, gold`) and font choices (DM Sans / Playfair / JetBrains Mono) are
**new spec — not defined anywhere in the blueprint**; treat as placeholders
until confirmed.

**Action:** Vite + React 19 already scaffolded. Wire `src/main.jsx` with
`QueryClientProvider` + `AuthProvider`. Create
`src/shared/constants/tokens.js` with placeholder values for the palette
until confirmed (see clarifying questions). Configure the `@/` → `/src` Vite
alias.

**Constraints:**
- CSS Modules for all styling (`*.module.css`).
- **No new HTTP client dependency** — `axios` from the old plan is dropped;
  use native `fetch` in Micro-task 16 instead (Node 20+/all evergreen
  browsers support it, and nothing in blueprint §1 lists axios).
- No layout engine yet (Micro-task 15).

**Testing Requirements:** Smoke test rendering bare `AppShell` inside
`QueryClientProvider`, asserts no throw. Test that `tokens.js` exports a
defined `T.gold` (or whatever key naming we settle on).

**Before coding, ask me 3 clarifying questions about:** the actual token
values (hex codes) for `void`/`base`/`surface`/`gold` — none are specified in
the blueprint, so I need real values or a reference design to pull from;
whether dark mode is the only mode for MVP (my assumption, confirm); and
which three fonts to actually import/self-host (`DM Sans`/`Playfair`/
`JetBrains Mono` were mentioned in the original draft — confirm or replace).

**Resolved (2026-07-16):** Warm dark editorial palette chosen for the initial
hex values (see SYSTEM_BLUEPRINT.md §1's v3.3 notes for the exact codes).
**Light mode is also built now, not deferred** — this reverses the task's own
"dark mode only" assumption; `tokens.js` exports theme-keyed `tokens.dark`/
`tokens.light` objects and `ThemeProvider` is a real implementation (toggle +
`localStorage` persistence + `prefers-color-scheme` fallback), not the
pass-through stub originally planned for this task. Fonts confirmed as
originally drafted (DM Sans / Playfair Display / JetBrains Mono), loaded via
Google Fonts `<link>` tags in `index.html` rather than self-hosted — simplest
option, no asset pipeline needed for a solo local-dev project; revisit if
offline support ever matters.

**Cleanup + test-infra fixes found while building this task:**
- `QueryProvider.jsx` was a dead duplicate of `QueryClientProvider.jsx` (the
  one `AppShell.jsx` actually imports) — nothing referenced it; deleted.
- `@` → `/src` alias added to both `vite.config.js` and `vitest.config.js` —
  Vite and Vitest resolve independently, so the alias needs declaring in both
  or `@/...` imports fail only under test.
- Node's own newer built-in `localStorage` global was shadowing jsdom's
  working implementation and throwing under test (`ThemeProvider` needs
  `localStorage`). Fixed with an in-memory stub in `frontend/test/setup.js`,
  same pattern already used there for `matchMedia`/`ResizeObserver`.
- RTL wasn't auto-cleaning up between tests since `vitest.config.js` doesn't
  set `globals: true`. Fixed with an explicit `afterEach(cleanup)` in the
  same setup file.

---

### Micro-task 15: Shared Logic & Bento Layout Engine
**Context:** Blueprint §5 (Layout Engine Algorithm) — fully specified, no
invention needed here.

**Action:** `src/shared/lib/layoutEngine.js`, pure function
`computeBentoLayout(tiles, activeLens, containerWidth)` implementing §5's
algorithm exactly: separate expanded/collapsed, pack expanded tiles via the
50×`COLS` occupancy grid, place `add_tile`, compute `__height__`.

**Constraints:** Pure function — no `window`, no React, no side effects.
Constants (`COLS=4, COL_GAP=20, ROW_GAP=20, EXPANDED_H=270, COLLAPSED_H=48,
PADDING=32`) come from `shared/constants/grid.js` exactly as listed in §5.

**Testing Requirements (TDD, write first):** 4× 1×1 tiles fill one row; 5th
1×1 wraps to row 2; a 3×1 tile plus a 1×1 side-by-side; lens filtering moves
a non-matching, non-pinned tile to the collapsed row; `add_tile` placement
(end of grid or end of collapsed row); pinned tiles stay expanded regardless
of lens; `__height__` matches the true max bottom coordinate.

**Before coding, ask me 3 clarifying questions about:** §5 doesn't say what
happens when a tile's width doesn't fit in the remaining columns of the
current row scan — should it wrap to the next row (first-fit column search
across rows, which is my reading of "find the first row/col where it fits"),
or forcibly place it and overflow the container; how pinned tiles interact
with the collapsed row (can a pinned tile ever end up collapsed — I'd say no,
per your rule that pinned always stays expanded); and whether
`containerWidth < 600px` needs a fallback minimum width, since §5 doesn't
define a breakpoint.

**Resolved (2026-07-16):** A tile that doesn't fit in the remaining columns
of the current row wraps to the next row via a row-major first-fit scan.
Pinned tiles can never end up in the collapsed row. No minimum-width
fallback — `containerWidth` is used exactly as given; a floor isn't in §5's
spec and would be inventing a constraint. Built TDD-first per the task's own
requirement: all 8 tests (4×1×1 fills a row, 5th wraps, 3×1+1×1 side-by-side,
lens filtering to collapsed, pinned stays expanded, `add_tile` placement,
`__height__` correctness) written before `layoutEngine.js`'s implementation.

**Deliberate deviation from §5's literal text:** step 7 says
`totalHeight = max(bottom of expanded, bottom of collapsed) + PADDING`, but
`add_tile` can be taller than its row (step 6b: it always uses 1×1
*expanded* dimensions). Excluding it from the height calc could clip its
card, so its bottom is now included in the max — see
SYSTEM_BLUEPRINT.md §5 step 7.

**Follow-up (2026-07-16): add_tile placement changed after initial build.**
The as-specified behavior (step 6a: append to the end of the collapsed row
when one exists) visually put a full-height add-tile card among
thin collapsed pills. Changed so add_tile always joins the expanded grid via
the same first-fit scan as real tiles, regardless of whether any tiles are
collapsed — the "end of collapsed row" branch was removed entirely. This is
a real spec change, recorded as a blueprint amendment (SYSTEM_BLUEPRINT.md
v3.3 → v3.4, §5 step 6a) rather than just a code change, and the test that
covered the old branch was replaced with one proving the new behavior
(`add_tile` lands next to a real expanded tile even while a collapsed tile
exists elsewhere). **Known follow-on effect, not yet resolved:** `add_tile`'s
position no longer has any relationship to the collapsed row's length — on a
dashboard with many collapsed tiles but few expanded ones, `add_tile` could
end up far from the collapsed row (e.g. top-left of an otherwise-sparse
expanded grid). Revisit once Micro-task 18 renders this for real.

---

### Micro-task 16: Frontend API Client & Data Layer
**Context:** Blueprint §9 (Frontend State Management), routes from Phase 2.

**Action:** `src/shared/lib/api.client.js` using **native `fetch`** (no axios)
wrapped in a small helper that sets `VITE_API_URL` as the base, attaches the
JWT from `localStorage` to `Authorization`, and throws a typed error on
non-2xx responses matching §7's shape. Build React Query hooks: `useTiles`,
`useTile`, `useTasks`, `useResources`, etc., plus reorder/clear-completed
mutation helpers.

**Constraints:**
- A 401 response globally triggers logout (clear `localStorage`, redirect to
  `/login`) — implemented as a shared check inside the fetch wrapper, since
  there's no axios interceptor to hook into.
- Error toasts read directly from the §7 `error.message`/`error.code` shape.
- ViewModels (not this layer) own optimistic-update logic.

**Testing Requirements:** Unit test: mock `localStorage`/`window.location`,
assert a 401 response triggers the logout path. Unit test: `renderHook` with
a mocked `QueryClientProvider`, assert `useTiles` calls the fetch wrapper with
the right URL/headers.

**Before coding, ask me 3 clarifying questions about:** React Query's retry
policy (default 3 retries with backoff, or disable retries for mutations
specifically); confirming optimistic updates live in ViewModels, not here (my
assumption per the constraint above); and whether the fetch wrapper needs an
AbortController-based timeout, since native `fetch` has no built-in one.

**Resolved (2026-07-17):** Queries keep React Query's default retry (3,
backoff); mutations set `retry: false` globally via `QueryClientProvider`'s
`defaultOptions` — a retried GET is safe, a retried POST/PUT/DELETE risks a
duplicate write if the original request actually succeeded server-side but
the response was lost. Optimistic updates are out of scope here and belong in
each feature's ViewModel (e.g. Micro-task 18's `useTilesViewModel`), per the
task's own assumption. No AbortController/timeout — unnecessary complexity
for a solo app hitting `localhost:5000`.

`api.client.js` exports `apiGet`/`apiPost`/`apiPut`/`apiDelete` built on a
shared `request()` helper: attaches `Authorization: Bearer <token>` from
`localStorage` (new key `tout-token`, matching the `tout-theme` convention
from Micro-task 14's `ThemeProvider`) when present, and on any non-2xx throws
a typed `ApiError` (`code`/`message`/`details` lifted straight from §7's
error shape). A `401` additionally clears `tout-token` and calls
`window.location.assign('/login')` — the shared "global logout" trigger,
since there's no axios interceptor to hook this into.

React Query hooks were built for exactly the three query keys already
committed in §9's living list — `useTiles`/`useTile` (`features/tiles/model/
tile.queries.js`) and `useTasks` + its reorder/clear-completed mutations
(`features/widgets/task/model/task.queries.js`) — plus tile create/update/
delete mutations, since Micro-task 18's `useTilesViewModel` needs them.
Resource/Note/Calendar/Media hooks were **not** built now — no widget UI
exists for them yet (that's Phase 4), and building the hooks ahead of the
views that will consume them would be exactly the kind of speculative
work `CONTEXT.md` rule 11 rules out. Each feature's `model/` folder keeps the
existing split: a plain-fetch `*.api.js` file (already established by
`tile.api.js`) plus a new `*.queries.js` file wrapping those calls in
`useQuery`/`useMutation`.

---

### Micro-task 17: Frontend Authentication Pages
**Context:** Blueprint §8 (Auth Flow). Route names, "Remember Me", and
redirect targets are **new spec — not in blueprint**.

**Action:** `AuthContext` (`user`, `login`, `register`, `logout`).
`LoginPage.jsx`/`RegisterPage.jsx` using shared `Button`/`Input` primitives.
On success: store token, set context user, redirect.

**Constraints:** Authenticated users visiting `/login` or `/register` are
redirected away. Styled with the (placeholder, pending Micro-task 14 answers)
token values.

**Testing Requirements:** RTL: fill+submit `LoginPage` calls `login` with
correct credentials (mocked context); `RegisterPage` fill+submit → success +
redirect; `ProtectedRoute` redirects to `/login` when `user` is `null`;
`logout` clears the token and redirects.

**Before coding, ask me 3 clarifying questions about:** the post-login
redirect target (`/dashboard` vs `/`); whether a "Remember Me" checkbox is
needed given the JWT already has a fixed 7-day expiry (I'd lean no — the
token duration is fixed either way); and what should happen on register
success — auto-login, or redirect to `/login` to log in explicitly.

---

### Micro-task 18: Dashboard Core & Tiles ViewModel
**Context:** Blueprint §5 (Layout Engine) for the algorithm; the ViewModel/
View wiring itself is **new spec**.

**Action:** `useTilesViewModel.js`: fetch via `useTiles`, manage `activeLens`
(Zustand per §9), call `computeBentoLayout` with `containerWidth` from a
`ResizeObserver`-backed ref, expose `createTile`/`updateTile`/`deleteTile`.
`DashboardView.jsx`: `motion.div` container mapping layout entries to
`<BentoTile>` (+ `<AddTileCard>` for `add_tile`), `AnimatePresence` for
mount/unmount.

**Constraints:** `<BentoTile>` uses `motion.div` with `animate={{ left, top,
width, height }}` and passes `readOnly={rect.collapsed}` down to whichever
widget view it renders.

**Testing Requirements:** Unit test `useTilesViewModel` with mocked React
Query — setting `activeLens` correctly filters the computed layout. RTL:
`DashboardView` renders a `BentoTile` per tile plus the add-tile card. RTL:
a widget rendered with `readOnly={true}` hides/disables its interactive
controls.

**Before coding, ask me 3 clarifying questions about:** `ResizeObserver`
cleanup (disconnect on unmount — confirming standard practice, not asking
permission); whether `containerWidth` should also react to a `window` resize
event as a fallback if `ResizeObserver` isn't available in the target
browsers (unlikely to matter, but confirm browser support requirements); and
whether widget-type dispatch (`TaskWidgetView` vs `ResourceWidgetView` etc.)
lives in a single `WidgetRenderer` switch component or as a lookup map.

---

## Phase 4: Widgets & UI Interactions

### Micro-task 19: Task Widget Frontend (Full MVVM)
**Context:** New spec — no blueprint section defines widget UI behavior;
built on top of the §4 `Task`/`Subtask` models and the Phase 2 API.

**Action:** `model/task.api.js`, `model/task.selectors.js` (`getProgress`,
`sortByOrder`), `viewmodel/useTaskWidgetViewModel.js`,
`view/TaskWidgetView.jsx` (checkboxes, priority-cycle badges, due-date
picker, recurrence-cycle button, subtask expand/collapse, progress bar,
`readOnly` prop hiding add/delete controls).

**Constraints:** `today` is never user-editable (set server-side on create).
Framer Motion for subtask expand animation. Drag reorder → `onDragEnd` calls
the reorder mutation.

**Testing Requirements:** RTL (mocked ViewModel): `readOnly={false}` shows
"Add Task"; adding a task renders it; checkbox click calls the done-toggle
mutation; priority badge click cycles `none → high → medium → low → none`;
adding a subtask shows its input and persists on save; `readOnly={true}`
hides "Add Task" and disables checkboxes; progress bar math (1 of 2 done =
50%).

**Before coding, ask me 3 clarifying questions about:** inline text editing
UX (double-click-to-edit vs. an explicit edit button/icon — no blueprint
guidance, need a decision); visual feedback for the priority cycle (color-
coded badge text vs. icon swap); and whether subtasks get their own
`readOnly` inheritance from the parent task, or are only ever editable when
the whole widget is.

---

### Micro-task 20: Resource, Note, Calendar, Media Frontend
**Context:** New spec, same pattern as Micro-task 19 applied to the remaining
four widget types.

**Action:** MVVM structure per widget — Resource (read/favorite/rating
toggles, add-resource form), Note (title + content + color, truncated
`readOnly` preview), Calendar (event list with start/end/location/color dot,
add-event modal), Media Grid (CSS grid, background-image tiles, favorite +
delete).

**Constraints:** All four respect `readOnly`. Shared UI primitives
(`Chip`, `Icon`) reused, not reinvented per widget. Mutations invalidate the
correct React Query keys.

**Testing Requirements:** Per widget: create → appears; primary toggle
(read/favorite) → mutation called; Calendar: add with start/end → appears,
delete → removed; Media: add with URL → renders as background image, toggle
favorite; all four: `readOnly={true}` hides add/edit controls.

**Before coding, ask me 3 clarifying questions about:** the placeholder shown
for a Media item with no `source` set; whether Calendar needs a real
mini-month view for MVP or a flat chronological list is sufficient (I'd lean
list-only for MVP, defer month view); and whether Note's `content` should
render as Markdown (needs a sanitizer per blueprint §10) or plain text for
MVP.

---

### Micro-task 21: Sandbox Frontend (Drawer & Drag Logic)
**Context:** Blueprint §6 (Sandbox Merge Logic — fully specified, no
invention needed for the merge rules themselves). Drawer UI/UX is new spec.

**Action:** `SandboxDrawer.jsx` (slide-in), quick-input with client-side
URL-vs-task auto-detection (per the Micro-task 12 decision), `DragContext.jsx`
tracking dragged item data, and the `onDrop` handler on `BentoTile`
implementing §6's exact merge rules (find-or-create widget by target type,
merge data in per §6.4's per-type list, delete the sandbox item, ripple
feedback).

**Constraints:** HTML5 drag-and-drop API (simpler than Framer Motion's drag
for cross-component data transfer, per the original draft's own reasoning —
keeping this call). Ripple/highlight shown while dragging over a valid drop
target.

**Testing Requirements:** RTL: typed text → `POST /sandbox` called; typed URL
→ auto-classified as `type: 'link'`; simulated dragStart/dragOver/drop → the
correct merge API call fires and the sandbox `DELETE` follows; dropping a
Note item onto a tile that already has a Note widget updates (per the
clarifying answer below) rather than duplicating; dropping a Task item onto
a tile with zero widgets creates a new Task widget.

**Before coding, ask me 3 clarifying questions about:** §6 says "replace the
note's content... (or append)" — which one for MVP (I'd default to replace,
simpler and matches "merge into that widget's data" framing, but confirming);
what happens when the target tile has zero widgets of any type for a
non-Note drop (create the first widget of the matching type — is that
correct); and whether the ripple feedback needs to be visually distinct for
"will merge" vs. "will create new widget" so the user knows which will
happen before they drop.

---

### Micro-task 22: Expanded Overlay & Modals
**Context:** New spec — no blueprint section defines the expanded-tile UI.

**Action:** `TileExpandedOverlay.jsx` (editable title/emoji/color/tags/pin,
per-widget detailed editable views, up/down reorder calling
`PUT /widgets/:id`). `CreateTileModal.jsx` (title, widget type, tags) wired
to the `+` button.

**Constraints:** Closes on `Esc` or backdrop click. `AnimatePresence` for
enter/exit. The collapsed `BentoTile` preview shows only the first widget.

**Testing Requirements:** RTL: title edit in overlay → `PUT /tiles/:id`
called; widget reorder arrow → `PUT /widgets/:id` with new order; create-tile
form submit → `POST /tiles` called and the new tile appears (mocked
invalidation); `Esc` closes the modal.

**Before coding, ask me 3 clarifying questions about:** a max widget count
per tile (unbounded, or capped to keep the expanded view usable — I'd
suggest a soft cap like 6, but no blueprint guidance exists); whether editing
a tile's tags should immediately re-run the active lens filter live, or only
take effect after the overlay closes; and whether the "first widget" chosen
for the collapsed preview is always `order: 0` or the most-recently-updated
one.

---

### Micro-task 23: Lenses & Command Palette
**Context:** New spec — no blueprint section defines Lenses or the Command
Palette; both are net-new UI features layered on the `Tile.tags` field in §4.

**Action:** Lens bar rendering all unique tags across tiles; click toggles
`activeLens` in the Zustand tiles-viewmodel state. `CommandPalette.jsx`
(Framer Motion backdrop, static + dynamic (lens) commands, `⌘K`/`Ctrl+K`
trigger, fuzzy/substring search over commands).

**Constraints:** Lens bar recomputes automatically when tile tags change
(derived from the tiles query, not separately cached). `isCommandPaletteOpen`
lives in the same global Zustand store as `activeLens`.

**Testing Requirements:** RTL: tiles with `['Study','Work']` render both
chips; clicking `'Study'` sets `activeLens = ['Study']`; clicking again
toggles it off; palette search for "Study" surfaces a "Filter: Study"
command; "Clear Filters" empties `activeLens`; `⌘K`/`Ctrl+K` opens, `Esc`
closes.

**Before coding, ask me 3 clarifying questions about:** binding both `⌘K`
(Mac) and `Ctrl+K` (Windows/Linux) via a platform check, or one universal
handler that listens for either modifier (simpler, no platform detection
needed — I'd lean this way, confirm); whether lens chips need an individual
`×` to remove without needing a second click on the chip itself; and whether
multiple lenses can be active simultaneously (multi-select) or it's
single-select, since §5's algorithm accepts `activeLens` as an array either
way.

---

## Phase 5: Integration, Testing & Polish

### Micro-task 24: Seed Data & Full E2E Integration Test
**Context:** New spec — validating the whole system built in Phases 0–4.

**Action:** `prisma/seed.js` populating representative sample data (Study/
Work/Personal tiles with mixed widget types). One Playwright E2E spec:
log in seeded user → dashboard renders 4+ tiles → click a lens filter → drag
a sandbox item onto a tile → expand a tile and toggle a task.

**Constraints:**
- **Playwright**, not Cypress — justification: the existing stack
  (Vitest + Supertest) covers unit and API tests only; nothing drives an
  actual browser, which this task's requirement (a real E2E flow) needs.
  This is the one new "framework-category" dependency in the whole plan, and
  it's added because no existing tool covers this surface — satisfying
  `CONTEXT.md` rule 6's justification requirement.
- Seed script uses Prisma Client (not raw SQL) so relation IDs stay correct.
- CI runs `npm run build`, `npm run lint`, and the new `npm run test:e2e`
  (headless).
- No stray `console.log` left in production code paths.

**Testing Requirements:** The E2E spec itself, run headlessly in CI, must
pass consistently (no flakiness from unhandled animation timing — use
Playwright's auto-waiting, not fixed `sleep`s).

**Before coding, ask me 3 clarifying questions about:** whether the E2E test
should seed a JWT directly into `localStorage` to skip the login UI (faster,
less flaky) or exercise the real login form as part of the flow (more
realistic, matches the task's own "logs in the seeded user" step — I'd lean
real login since it's explicitly listed as step 1 of the flow); how the seed
script and E2E test share the same known credentials without hardcoding a
password in source (env var, most likely); and whether this E2E suite runs
against the dev Docker Postgres or a dedicated E2E database, to avoid
clobbering local dev data.
