SYSTEM_BLUEPRINT.md (v3.7 – Amended 2026‑07‑16)
TOUT — A Bento‑Grid Life Operating System
This document provides a complete architectural blueprint for rebuilding TOUT as a full‑stack web application. It contains every architectural decision, data contract, API specification, UI flow, and algorithm required to build the MVP. No external references are needed.

Changelog (v3.0 → v3.1, 2026‑07‑16): Row-Level Security (§8, §10) was implemented, then fully reverted — this is a solo, local-dev-only project with no deployment yet, and RLS's complexity (a second DB role, connection-pool-safe transaction wrapping) produced two non-obvious Postgres bugs for protection that app-level `WHERE userId = ...` scoping already provides. §8 and §10 below reflect the current (no-RLS) reality. Full history lives in BUILD_PLAN.md's Amendment section. Revisit RLS before any real deployment with real user data. Also added in this pass: §1 module-system and Node-version notes, §4 timestamp/length-limit notes, §7 established error codes, §2 two files (`jwt.js`, `rateLimit.middleware.js`) that exist but weren't in the original illustrative tree.

Changelog (v3.1 → v3.2, 2026‑07‑16): Micro-tasks 6–10 (Widget/Task/Subtask/Resource/Note/CalendarEvent CRUD APIs) shipped. §2.1 documents the resulting route-file changes (`subtasks.routes.js` added, `notes.routes.js` removed, `calendar.routes.js` remounted at `/api/v1/events`). §7 documents the reorder-exact-match convention and the create+update date-range validation used by CalendarEvent, plus the nested-relation ownership-check pattern used by every Widget-child resource. Per-task decisions (defaults, response shapes, validation edge cases) are recorded inline in BUILD_PLAN.md under each micro-task's "Resolved" note rather than duplicated here.

Changelog (v3.2 → v3.3, 2026‑07‑16): Micro-task 11 (Media Grid Widget API) shipped — full CRUD + reorder under `/widgets/:widgetId/media` and `/media/:id`, matching the Resource widget's established pattern. No blueprint text changed; see BUILD_PLAN.md's Micro-task 11 "Resolved" note for the per-field decisions (editable `source`/`caption` via `PUT`, no `tags` length cap, `alt` stays optional).

Changelog (v3.3 → v3.4, 2026‑07‑16): Micro-task 12 (Sandbox API) shipped, then extended same-day with type-aware `data` shape validation (a follow-up, not part of the original task scope) — `data.url`/`data.source`/`data.startAt`+`data.endAt` are now checked against §6's per-type field expectations when present, via Zod `.superRefine()`. No blueprint text changed; see BUILD_PLAN.md's Micro-task 12 "Resolved" and "Follow-up" notes for the full validation rules and the one known gap (an update that changes `data` without resending `type` skips the check).

Changelog (v3.4 → v3.5, 2026‑07‑16): Micro-task 13 (Global Queries: Today Tasks & Search) shipped, then extended same-day to make `GET /tasks/today` timezone-aware via an optional `?tzOffsetMinutes=` param (a follow-up — the initial cut only compared against UTC day boundaries). §2.1 documents the new `global.routes.js` file this task added, plus a bug found and fixed while building it (a router-level `.use()` at the shared `/api/v1` prefix was turning unmatched-route 404s into 401s). See BUILD_PLAN.md's Micro-task 13 notes for the full detail.

Changelog (v3.5 → v3.6, 2026‑07‑16): Micro-task 14 (Frontend Init & Scaffolding) shipped. §1 gained real design-token values and font choices (previously placeholders) and this task's own "dark mode only" assumption was reversed — light mode ships too. §2.2 documents the resulting frontend scaffold changes (dead `QueryProvider.jsx` removed, `ThemeProvider` made real, `@` alias added, two test-infra gaps fixed).

Changelog (v3.6 → v3.7, 2026‑07‑16): Micro-task 15 (Bento Layout Engine) shipped TDD-first per its own requirement, then §5 step 6a was amended after the fact — add_tile now always joins the expanded grid (first open 1x1 slot), never the collapsed row, even when collapsed tiles exist. Originally add_tile was appended to the end of the collapsed row when one existed, but since it always uses expanded-tile dimensions (step 6b), that made it visibly taller than the collapsed tiles beside it. §5 step 7's totalHeight formula also now explicitly includes add_tile's own bottom, since it can exceed the height of whatever row it's placed in.

Changelog (v3.7 → v3.8, 2026‑07‑17): Micro-task 16 (Frontend API Client & Data Layer) shipped. `shared/lib/api.client.js` grew from a GET-only stub into the full wrapper (`apiGet`/`apiPost`/`apiPut`/`apiDelete`, `ApiError`, 401-triggered logout) described in §9's own text. §9's React Query key list is updated below to mark `['tiles']`/`['tile', tileId]`/`['tasks', widgetId]` as implemented (Tile and Task mutations included); no new keys were added beyond what was already planned there. See BUILD_PLAN.md's Micro-task 16 "Resolved" note for the full decision log (retry policy, token storage key, scope boundary vs. Phase 4 widgets).


1. Technology Stack
Layer
Technology / Library
Version
Purpose
Frontend
React
19
UI framework


Vite
7
Build tool & dev server


Framer Motion
12
Animations (spring transitions, modals)


Zustand
5
UI state (modals, active lens, drag state)


React Query (TanStack Query)
5
Server state (fetching, caching, mutations)


CSS Modules
-
Component‑scoped styling (with CSS custom properties for tokens)
Backend
Node.js
20 LTS
Runtime


Express
4
Web framework


Prisma
6
ORM (schema management, migrations, type‑safe queries)


PostgreSQL
15+
Relational database


Zod
3
Request validation


bcrypt
5
Password hashing


jsonwebtoken (JWT)
9
Authentication tokens


express-rate-limit
7
Rate limiting


cors
2
Cross‑origin resource sharing
Dev/Env
Docker (optional for DB)
-
Run PostgreSQL locally without native install


dotenv
16
Environment variables

Notes (added v3.1): "Node.js 20 LTS" above is not strictly pinned — develop against whatever Node version is actually installed locally (confirmed working on Node 26.5.0); no `engines` enforcement. Backend module system is CommonJS (`require`/`module.exports`) throughout, no `"type": "module"` — this wasn't specified originally but was decided in Micro-task 1 to match the already-scaffolded files.

Notes (added v3.6, Micro-task 14 — design tokens, previously undefined placeholders): `void`/`base`/`surface`/`gold` now have real hex values, keyed per theme (both light and dark ship in the MVP, not dark-only):
- Dark: `void #0F0E0C`, `base #1A1816`, `surface #262320`, `gold #D4A24C`.
- Light: `void #FDFBF7`, `base #F5F1EA`, `surface #ECE6DB`, `gold #D4A24C` (same accent hex in both themes — not re-tuned for light-background contrast; flagged for a future accessibility pass before this ships for real).
- Text color isn't one of the 4 named tokens but is needed for legibility — it's the *other* theme's `void` value (dark theme text = light's void `#FDFBF7`; light theme text = dark's void `#0F0E0C`), avoiding a 5th token.
- Fonts: body `DM Sans`, display `Playfair Display`, mono `JetBrains Mono` — loaded via Google Fonts `<link>` tags in `index.html` (a live network dependency, not self-hosted; acceptable for local dev, revisit if this ever needs to work offline).
- Theme selection persists to `localStorage` (`tout-theme` key) via `ThemeProvider`, falling back to `prefers-color-scheme` when nothing is stored. Applied via a `data-theme` attribute on `<html>`, consumed by CSS custom properties in `shared/styles/global.css`.



2. Project Structure (Solo Developer Layout)
project-root/

├── backend/

│   ├── src/

│   │   ├── routes/               # Express route handlers (auth, tiles, widgets, etc.)

│   │   │   ├── auth.routes.js

│   │   │   ├── tiles.routes.js

│   │   │   ├── widgets.routes.js

│   │   │   ├── tasks.routes.js

│   │   │   ├── subtasks.routes.js  # added v3.2: PUT/DELETE /subtasks/:id (no create-parent context needed at that point, same reasoning as widgets.routes.js)

│   │   │   ├── resources.routes.js

│   │   │   ├── calendar.routes.js  # mounted at /api/v1/events (v3.2), not /api/v1/calendar — file/controller names kept for continuity, see §2.1

│   │   │   ├── media.routes.js

│   │   │   └── sandbox.routes.js

│   │   ├── controllers/          # Business logic (called by routes)

│   │   │   ├── auth.controller.js

│   │   │   ├── tiles.controller.js

│   │   │   └── ... (one per route file)

│   │   ├── middleware/           # Auth, validation, error handling

│   │   │   ├── auth.middleware.js

│   │   │   ├── rateLimit.middleware.js  # added v3.1: authenticated 500/min tier, keyed by req.userId

│   │   │   ├── validation.middleware.js

│   │   │   └── error.middleware.js

│   │   ├── lib/                  # Prisma client, utilities

│   │   │   ├── prisma.js

│   │   │   ├── jwt.js            # added v3.1: sign/verify helpers, 7-day expiry

│   │   │   └── dateHelpers.js

│   │   └── app.js               # Express app setup (cors, json, routes)

│   ├── prisma/

│   │   └── schema.prisma         # Database schema (tables, relations, indexes)

│   ├── .env.example              # Environment variables template

│   ├── package.json

│   └── docker-compose.dev.yml    # Optional: runs PostgreSQL only

│

├── frontend/

│   ├── src/

│   │   ├── app/

│   │   │   ├── AppShell.jsx

│   │   │   └── providers/        # AuthProvider, ThemeProvider, QueryClientProvider

│   │   ├── features/

│   │   │   ├── tiles/

│   │   │   │   ├── model/        # tile.model.js, tile.selectors.js, tile.api.js

│   │   │   │   ├── viewmodel/    # useTilesViewModel.js

│   │   │   │   └── view/         # DashboardView.jsx, BentoTile.jsx, AddTileCard.jsx

│   │   │   ├── lenses/           # (same MVVM structure)

│   │   │   ├── sandbox/          # (same MVVM structure)

│   │   │   ├── widgets/

│   │   │   │   ├── task/         # model/, viewmodel/ (useTaskWidgetViewModel), view/

│   │   │   │   ├── resource/

│   │   │   │   ├── note/

│   │   │   │   ├── calendar/

│   │   │   │   └── mediagrid/

│   │   │   ├── command-palette/

│   │   │   └── modals/           # TileExpandedOverlay, CreateTileModal, etc.

│   │   ├── shared/

│   │   │   ├── ui/               # Button, Input, Chip, Icon, etc.

│   │   │   ├── constants/        # tokens.js (colors, spacing), grid.js (COLS, GAP)

│   │   │   ├── lib/              # api.client.js, layoutEngine.js, dateHelpers.js

│   │   │   └── styles/           # global.css (CSS custom properties)

│   │   ├── hooks/                # useKeyboardShortcuts.js, useDrag.js

│   │   └── contexts/             # DragContext.jsx, AuthContext.jsx

│   ├── .env.example

│   ├── package.json

│   └── vite.config.js

2.1 Route-file changes since v3.1 (added v3.2, Micro-tasks 6–10): `notes.routes.js` was deleted along with its `app.js` mount — Note is 1:1 with Widget and the spec never gives it a standalone id-based endpoint (unlike Task/Resource/CalendarEvent), so the file was dead scaffold once `notes.controller.js`'s `getNote`/`upsertNote` were wired up under `widgets.routes.js` instead (`GET/PUT /widgets/:widgetId/note`). `subtasks.routes.js` was added as a new top-level mount (`/api/v1/subtasks`, PUT/DELETE by id) — Subtask creation is nested (`POST /tasks/:id/subtasks`) but update/delete don't need the parent Task in the URL once you have the subtask's own id, the same reasoning already applied to `/widgets/:id` vs. `/tiles/:tileId/widgets`. `calendar.routes.js`/`calendar.controller.js` keep their v3.1 file names, but the actual mount is `/api/v1/events` (not `/api/v1/calendar`) — the resource path in this document's own spec (§ route list below) was always `/events`; the scaffold's mount name was corrected to match it during Micro-task 10, no route path itself changed.

2.1.1 Route-file changes since v3.4 (added v3.5, Micro-task 13): a new top-level `global.routes.js` was added, mounted at the shared `/api/v1` prefix for `GET /tasks/today` and `GET /search` — its two routes apply `authMiddleware`/`authRateLimiter` per-route rather than via a router-level `.use()`, because that prefix overlaps every other route in the app; a blanket `.use()` there was tried first and broke the "unmatched route → 404" contract by forcing a 401 on any unauthenticated request to a nonexistent `/api/v1/*` path.

2.2 Frontend scaffold changes since v3.2 (added v3.6, Micro-task 14): `QueryProvider.jsx` was deleted — a duplicate of `QueryClientProvider.jsx` (the one `AppShell.jsx` actually imports) that nothing referenced; dead scaffold cruft, not a v3.1 structure change. `ThemeProvider.jsx` moved from a pass-through stub to a real implementation (`useTheme()` hook, `localStorage` persistence, `prefers-color-scheme` fallback — see §1's v3.6 notes above). `tokens.js` restructured from a single flat `colors` object to theme-keyed `tokens.dark`/`tokens.light` plus a `fonts` map. `@` → `/src` alias added to both `vite.config.js` and the mirrored `vitest.config.js` (Vite and Vitest resolve independently; the alias has to be declared in both or component test imports using `@/...` fail). `index.html` gained Google Fonts `<link>` tags. Two test-infra gaps surfaced and were fixed in `frontend/test/setup.js`, alongside the existing `matchMedia`/`ResizeObserver` stubs: Node's own newer built-in `localStorage` global was shadowing jsdom's working one and throwing under test (fixed with an in-memory stub); and RTL wasn't auto-cleaning up between tests since `vitest.config.js` doesn't set `globals: true` (fixed with an explicit `afterEach(cleanup)`).


3. Environment Variables
Backend (.env)
PORT=5000

DATABASE_URL="postgresql://postgres:password@localhost:5432/tout_db?schema=public"

JWT_SECRET="your-secure-secret-key"

CLIENT_URL="http://localhost:5173"          # For CORS

FF_GAP_FILL="false"                         # Feature flag

FF_REMINDERS="false"
Frontend (.env)
VITE_API_URL="http://localhost:5000/api/v1"

VITE_FF_GAP_FILL="false"

VITE_FF_REMINDERS="false"


4. Database Schema (Prisma Definition)
Below is the Prisma schema representation. All tables include createdAt and updatedAt with @default(now()) and @updatedAt.

model User {

  id        String   @id @default(cuid())

  email     String   @unique

  password  String   // bcrypt hash

  createdAt DateTime @default(now())

  updatedAt DateTime @updatedAt

  tiles     Tile[]

  sandbox   SandboxItem[]

}

model Tile {

  id        String   @id @default(cuid())

  userId    String

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  title     String

  emoji     String?

  color     String?

  tags      String[] // PostgreSQL array

  pinned    Boolean  @default(false)

  w         Int      @default(1) // 1-3

  h         Int      @default(1) // 1-2

  order     Int      @default(0)

  createdAt DateTime @default(now())

  updatedAt DateTime @updatedAt

  widgets   Widget[]

  @@index([userId])

  @@index([userId, tags])

}

model Widget {

  id        String   @id @default(cuid())

  tileId    String

  tile      Tile     @relation(fields: [tileId], references: [id], onDelete: Cascade)

  title     String

  type      String   // 'task' | 'resource' | 'note' | 'calendar' | 'mediagrid'

  order     Int      @default(0)

  createdAt DateTime @default(now())

  updatedAt DateTime @updatedAt

  tasks      Task[]

  resources  ResourceItem[]

  note       Note?

  events     CalendarEvent[]

  mediaItems MediaItem[]

  @@index([tileId])

  @@index([tileId, order])

}

model Task {

  id         String   @id @default(cuid())

  widgetId   String

  widget     Widget   @relation(fields: [widgetId], references: [id], onDelete: Cascade)

  text       String

  done       Boolean  @default(false)

  today      Boolean  @default(false) // set true on creation

  priority   String?  // 'high' | 'medium' | 'low'

  dueDate    DateTime? // date only (use DateTime for Prisma, but cast to date)

  recurrence String?  // 'daily' | 'weekly'

  note       String?  // parent task note

  order      Int      @default(0)

  createdAt  DateTime @default(now())

  updatedAt  DateTime @updatedAt

  subtasks   Subtask[]

  @@index([widgetId])

  @@index([dueDate])

  @@index([done])

}

model Subtask {

  id        String   @id @default(cuid())

  taskId    String

  task      Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)

  text      String

  done      Boolean  @default(false)

  dueDate   DateTime?

  note      String?

  order     Int      @default(0)

  createdAt DateTime @default(now())

  updatedAt DateTime @updatedAt

  @@index([taskId])

}

model ResourceItem {

  id          String   @id @default(cuid())

  widgetId    String

  widget      Widget   @relation(fields: [widgetId], references: [id], onDelete: Cascade)

  url         String

  title       String?

  description String?   // subtitle

  notes       String?   // personal annotation

  rating      Int?      // 1-5

  tag         String?

  read        Boolean  @default(false)

  favorite    Boolean  @default(false)

  order       Int      @default(0)

  createdAt   DateTime @default(now())

  updatedAt   DateTime @updatedAt

  @@index([widgetId])

}

model Note {

  id        String   @id @default(cuid())

  widgetId  String   @unique

  widget    Widget   @relation(fields: [widgetId], references: [id], onDelete: Cascade)

  title     String?

  content   String?   // Markdown or plain text

  color     String?   // background tint token

  createdAt DateTime @default(now())

  updatedAt DateTime @updatedAt

}

model CalendarEvent {

  id          String   @id @default(cuid())

  widgetId    String

  widget      Widget   @relation(fields: [widgetId], references: [id], onDelete: Cascade)

  title       String

  startAt     DateTime

  endAt       DateTime

  allDay      Boolean  @default(false)

  location    String?

  description String?

  color       String?

  recurrence  String?  // 'daily' | 'weekly' | 'monthly'

  order       Int      @default(0)

  createdAt   DateTime @default(now())

  updatedAt   DateTime @updatedAt

  @@index([widgetId])

  @@index([startAt])

}

model MediaItem {

  id        String   @id @default(cuid())

  widgetId  String

  widget    Widget   @relation(fields: [widgetId], references: [id], onDelete: Cascade)

  title     String?

  source    String?   // URL (image/video)

  caption   String?

  alt       String?   // accessibility

  tags      String[]

  favorite  Boolean  @default(false)

  order     Int      @default(0)

  createdAt DateTime @default(now())

  updatedAt DateTime @updatedAt

  @@index([widgetId])

}

model SandboxItem {

  id        String   @id @default(cuid())

  userId    String

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  type      String   // 'task' | 'link' | 'note' | 'resource' | 'mediagrid' | 'calendar'

  text      String

  data      Json?    // extra fields (e.g., { url: "..." })

  tags      String[]

  createdAt DateTime @default(now())

  updatedAt DateTime @updatedAt

  @@index([userId])

}

Notes (added v3.1): every `DateTime` field above is `@db.Timestamptz(3)` in the actual `schema.prisma`, not Prisma's default timezone-less `timestamp` — Postgres normalizes `timestamptz` to UTC internally regardless of session timezone, which is what "store UTC, convert client-side" actually requires. No max-length constraints are enforced at the DB layer on freeform text fields (`Task.text`, `Note.content`, etc.) — Prisma's default `String` maps to unbounded Postgres `text`; any length limits are app-level (Zod), not schema-level.


5. Layout Engine Algorithm
The frontend uses a custom packing algorithm to position tiles absolutely inside a container.

Constants (from shared/constants/grid.js):

COLS = 4
COL_GAP = 20 (px)
ROW_GAP = 20 (px)
EXPANDED_H = 270 (px)
COLLAPSED_H = 48 (px)
PADDING = 32 (px)

Inputs:

tiles: Array of tile objects (with id, w, h, pinned, tags)
activeLens: Array of tag strings (or empty)
containerWidth: number (px)

Output:

A Map<id, Rect> where Rect = { left, top, width, height, collapsed: boolean }
Plus a special __height__ entry with { height: totalHeight } for grid sizing.

Algorithm (pseudo‑code):

1. Separate tiles into expanded and collapsed sets:

   expanded = tiles.filter(t => t.pinned || activeLens.length === 0 || t.tags.some(tag => activeLens.includes(tag)))

   collapsed = tiles.filter(t => !expanded.includes(t))

2. Sort expanded tiles: pinned first, then by order property.

3. Initialize an occupancy grid (50 rows × COLS columns) with false (empty).

4. For each tile in expanded:

     a. Find the first (row, col) where a rectangle of width=t.w, height=t.h fits (all cells false).

     b. Mark those cells as occupied.

     c. Compute rect:

        colW = (containerWidth - PADDING*2 - (COLS-1)*COL_GAP) / COLS

        left = PADDING + col * (colW + COL_GAP)

        top = row * (EXPANDED_H + ROW_GAP)

        width = t.w * colW + (t.w - 1) * COL_GAP

        height = t.h * EXPANDED_H + (t.h - 1) * ROW_GAP

        rect.collapsed = false.

5. For collapsed tiles:

     a. If there are any collapsed tiles, start a new row at the bottom.

     b. Lay them out in a horizontal row, wrapping if they exceed container width.

     c. Each collapsed rect:

        width = colW (single column)

        height = COLLAPSED_H

        collapsed = true

6. Place the "Add Tile" (+ NEW TILE) card:

     a. Find the first available 1x1 slot in the main (expanded) grid, respecting existing expanded tiles — regardless of whether any tiles are currently collapsed. (Amended v3.7, 2026-07-16: originally read "if there are collapsed tiles, place it at the end of the collapsed row"; changed because add_tile always uses expanded-tile dimensions per 6c below, so appending it to the collapsed row made it visibly taller than its row-mates. It now always joins the expanded grid instead.)

     b. Its rect uses the same dimensions as a 1x1 expanded tile.

     c. Special id: "add_tile".

7. totalHeight = max(bottom of expanded tiles, bottom of collapsed tiles, bottom of add_tile) + PADDING. (Amended v3.7, 2026-07-16: add_tile's own bottom is now included — since it can be taller than the row it's placed in per step 6, omitting it could clip its card.)

Memoisation: The frontend wraps this in useMemo with dependencies [tiles, activeLens, containerWidth].


6. Sandbox Drag‑and‑Drop Merge Logic
When a user drags a sandbox item onto a tile:

Identify the sandbox item (via dragPayloadRef containing serialized item data).
Determine the target widget type:
If item.type === 'link' → target type = 'resource'
If item.type === 'task' → target type = 'task'
If item.type === 'note' → target type = 'note'
If item.type === 'mediagrid' → target type = 'mediagrid'
If item.type === 'calendar' → target type = 'calendar'
Find or create a widget in the tile:
Look for an existing widget with type === targetType.
If found, merge the item into that widget's data:
For task: add a new task with text = item.text, today = true.
For resource: add a new resource item with url = item.data.url (or item.text), title = item.text.
For note: replace the note's content with item.text (or append).
For mediagrid: add a new media item with title = item.text, source = item.data.source.
For calendar: add a new event with title = item.text, using item.data.startAt/endAt if available.
If not found, create a new widget of targetType in the tile, with title = item.type (e.g., "Tasks") and add the item as its first entry.
Remove the item from the sandbox (API call to DELETE /sandbox/:id).
Trigger a ripple feedback on the tile (brief border highlight).


7. API Error Response Format
All error responses follow this structure:

{

  "error": {

    "code": "VALIDATION_ERROR",

    "message": "Invalid input data",

    "details": [

      { "field": "email", "issue": "Required" }

    ]

  }

}

Common HTTP status codes:

200 – Success
201 – Created
400 – Bad Request (validation)
401 – Unauthorized (missing/invalid token)
404 – Not Found (also used for "exists but not yours" — see note below)
429 – Too Many Requests
500 – Internal Server Error

Note (added v3.1): 403 (originally listed here as "does not own resource") is not used in practice — accessing another user's resource returns 404, identical to a truly non-existent one, so a non-owner is never told the resource exists at all. Established `error.code` values so far: `VALIDATION_ERROR` (400), `MISSING_TOKEN` / `INVALID_TOKEN` / `TOKEN_EXPIRED` (401, auth middleware), `EMAIL_ALREADY_EXISTS` (409, register), `INVALID_CREDENTIALS` (401, login — same code for "no such user" and "wrong password", deliberately, to avoid user enumeration), `NOT_FOUND` (404), `INTERNAL_SERVER_ERROR` (500, default fallback). Keep new codes consistent with this list rather than inventing near-duplicates.

Notes (added v3.2, Micro-tasks 6–10): no new error codes were introduced — every new validation failure below reuses `VALIDATION_ERROR` (400). Two conventions were established and reused across every ordered child-list endpoint (Task, ResourceItem, CalendarEvent):
- **Reorder is exact-match-only.** `POST /widgets/:widgetId/{tasks,resources,events}/reorder` takes `{ taskIds | resourceIds | eventIds: [] }` and 400s (`VALIDATION_ERROR`) unless the submitted id list is exactly the widget's current set (same size, same members) — a partial list is rejected rather than given partial-reorder semantics, since leaving omitted items' `order` untouched-but-interleaved is ambiguous. Order values are then recalculated via `prisma.$transaction` as `taskIds.map((id, index) => ...update order: index)`.
- **Date-range validation covers both create and update.** `CalendarEvent`'s `endAt > startAt` constraint (§5's "Constraints") is enforced at create via a Zod `.refine()` on the full object, and at update via a controller-level check that merges the incoming partial body with the existing row before comparing — necessary because a `PUT` may send only one of `startAt`/`endAt`, and Zod alone can't see the unchanged field.

Widget-scoped ownership checks (Task/ResourceItem/Note/CalendarEvent, all children of Widget rather than directly of User) use a nested Prisma relation filter rather than a separate lookup — e.g. `prisma.task.findFirst({ where: { id, widget: { tile: { userId } } } })` — one query walks Task → Widget → Tile → User and returns null (→ 404) if the chain doesn't resolve to the requesting user, matching the same "non-owned looks like non-existent" rule §7 already establishes for direct-child resources.


8. Authentication Flow (JWT)
Register (POST /auth/register):

Validate email format and password strength (min 8 chars).
Hash password with bcrypt (salt rounds = 10).
Create user in DB.
Generate JWT (expires in 7 days) with payload { userId, email }.
Return { user: { id, email }, token }.

Login (POST /auth/login):

Find user by email.
Compare password with bcrypt.
If valid, generate JWT and return.

Protected Routes:

Middleware extracts token from Authorization: Bearer <token>.
Verifies token with JWT_SECRET.
Attaches req.userId to the request.
Every controller query is explicitly scoped with WHERE userId = req.userId — this is the only data-isolation mechanism (updated v3.1; RLS was built then reverted, see Changelog above).

Logout: Client discards token; no server state.


9. Frontend State Management (React Query + Zustand)
Responsibility
Library
Explanation
Server state (tiles, tasks, etc.)
React Query
Fetching, caching, background refetch, optimistic updates via useMutation + onSuccess invalidation.
UI state (modal open/close, active lens, drag state)
Zustand
Simple global store without server coupling.
Form/input local state
useState or useReducer
Inside ViewModels (e.g., newTaskText, dueDatePickerOpen).


React Query Key Structure (living list, added v3.1 — append a line here the
moment a Phase 3+ micro-task actually adds a new key; don't backfill from
memory later. Same purpose as §7's established error-code list: stops one
feature invalidating `['tile-list']` while another fetches `['tiles']`):

['tiles'] – all tiles for user. (implemented: Micro-task 16, `features/tiles/model/tile.queries.js`)
['tile', tileId] – single tile with widgets. (implemented: Micro-task 16, same file)
['tasks', widgetId] – tasks for a specific widget. (implemented: Micro-task 16, `features/widgets/task/model/task.queries.js`)
['resources', widgetId] – resources for a specific widget. (implemented: Micro-task 20, `features/widgets/resource/model/resource.queries.js`)
['note', widgetId] – note for a specific widget (1:1). (implemented: Micro-task 20, `features/widgets/note/model/note.queries.js`)
['events', widgetId] – calendar events for a specific widget. (implemented: Micro-task 20, `features/widgets/calendar/model/calendar.queries.js`)
['media', widgetId] – media items for a specific widget. (implemented: Micro-task 20, `features/widgets/mediagrid/model/mediagrid.queries.js`)
Mutations: useMutation with onSuccess to invalidate relevant queries. Tile
create/update/delete, Task create/update/delete/reorder/clear-completed,
Resource create/update/delete/reorder, Note upsert, CalendarEvent
create/update/delete/reorder, and MediaItem create/update/delete/reorder
mutations are implemented (Micro-tasks 16, 19, 20), each invalidating its own query key.

Zustand Store Fields (living list, added v3.1 — one global UI store per the
table above; append as each field is actually implemented):

activeLens: string[] – tags currently filtering the dashboard. (planned: Micro-task 18)


10. Security & CORS
CORS: Backend allows only CLIENT_URL (from env). credentials: true if using cookies (but we use localStorage, so credentials are not required).
Helmet: Use helmet middleware to set secure HTTP headers.
Rate Limiting: express-rate-limit with windowMs: 60 * 1000, max: 100 for general (unauthenticated routes only), max: 500 for authenticated (keyed by req.userId, not IP).
Data isolation (updated v3.1): no database-level RLS — every controller scopes its own queries by req.userId explicitly, backed by a cross-user-isolation test per endpoint. RLS was implemented (Micro-tasks 2 and 4) then fully reverted (see Changelog above and BUILD_PLAN.md's Amendment) as unnecessary complexity for a solo local-dev project. Revisit before any real deployment with real user data.
XSS Prevention: React escapes output. Backend sanitises rich text (strip <script> tags from note content if not using Markdown). If using Markdown, use a sanitizer like DOMPurify on the frontend before rendering.


11. Local Development Setup (Solo)
Clone repository.
Start PostgreSQL (via native install or docker-compose.dev.yml):

# backend/docker-compose.dev.yml

version: '3.8'

services:

  db:

    image: postgres:15

    environment:

      POSTGRES_USER: postgres

      POSTGRES_PASSWORD: password

      POSTGRES_DB: tout_db

    ports:

      - "5432:5432"

    volumes:

      - postgres_data:/var/lib/postgresql/data

volumes:

  postgres_data:

Run docker-compose -f docker-compose.dev.yml up -d.

Backend:

cd backend

npm install

cp .env.example .env

npx prisma migrate dev --name init

npm run dev

Frontend:

cd frontend

npm install

cp .env.example .env

npm run dev

Access at localhost.


12. Feature Flags (Explicit)
FF_GAP_FILL – if false, do not render the "✦ GAPS" button on tiles; backend ghosts endpoints are not registered.
FF_REMINDERS – if false, do not show reminder_minutes field in calendar UI; do not run notification cron jobs.
