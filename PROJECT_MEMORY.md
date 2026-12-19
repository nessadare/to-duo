Skills

# PROJECT_MEMORY.md (Copilot Persistent Context)

*Last Updated: 7/16/26*

## 1. Core File Paths (Absolute references)
- **Backend Entry:** `/backend/src/app.js`
- **Prisma Client:** `/backend/src/lib/prisma.js`
- **Auth Middleware:** `/backend/src/middleware/auth.middleware.js`
- **Shared UI Primitives:** `/frontend/src/shared/ui/`
- **Layout Engine:** `/frontend/src/shared/lib/layoutEngine.js`

## 2. Architecture Patterns (Decision Log)
- **Server State:** Use React Query hooks (`useQuery`, `useMutation`) in the ViewModels. **Do NOT** pass `onUpdate` callbacks for data persistence.
- **UI State:** Use Zustand for modals, active lens, and drag state.
- **Testing:** Write Supertest for API routes and Vitest for pure layout functions. Always place `.test.js` files next to the implementation.

## 3. Naming Conventions Established
- **Models:** CamelCase (e.g., `task.model.js`).
- **ViewModels:** Prefixed with `use` (e.g., `useTaskWidgetViewModel.js`).
- **Tests:** Suffixed with `.test.js`.

## 4. Confirmed Edge-Case Handlers
- **Data isolation:** No RLS. Every controller scopes its own Prisma queries with `WHERE userId = req.userId` (or the equivalent nested relation filter for Widget-child resources). A non-owned resource returns 404, never 403 — it must look identical to a truly non-existent one.
- **Dates:** Store all timestamps in UTC in PostgreSQL. Convert to local timezone on the frontend.
- **Default Tile Color:** If not provided, default to `#2A2A2A`.

---

## 5. AI Skills & Expertise (The Behavioral Playbook)

To maximize accuracy, apply these specialized skill sets when writing specific parts of the codebase. *Reference these skills in your prompts (e.g., "Use your Backend API Expert skill to implement this").*

### Skill A: Backend API & Prisma Expert
**Use this for:** Micro-tasks 1-13 (Database, Routes, Controllers).
**Rules:**
- **Prisma:** Use `$transaction` for operations that modify multiple tables (e.g., `clearCompleted`). Always use `include` for nested returns, but avoid over-fetching; prefer `select` for performance.
- **Zod Validation:** Always call `.strict()` on schemas to reject unexpected fields. Validate `url` strings with `z.string().url()`.
- **Error Handling:** Never use `try/catch` inside controllers to send responses directly. Always call `next(error)` to forward to the global error handler (Section 7 of Blueprint).

### Skill B: React MVVM & UI Specialist
**Use this for:** Micro-tasks 14-23 (React components, Views, ViewModels).
**Rules:**
- **ViewModels:** Extract all API calls and state logic into custom hooks. Keep components "dumb" (they receive `props` and call `callbacks`).
- **CSS Modules:** Use `styles.className` consistently. Do not use inline `style={{}}` for complex layouts—move them to the module file.
- **Framer Motion:** Use `motion.div` with `layoutId` for shared-element transitions (e.g., expanding tiles). Use `AnimatePresence` only for mounting/unmounting modals.
- **Accessibility:** All interactive elements (`button`, `input`) must have an `aria-label` if the text is not visible.

### Skill C: Test-Driven Development (TDD) Specialist
**Use this for:** Writing unit/integration tests alongside implementation.
**Rules:**
- **Unit (Vitest):** `vi.mock()` does not intercept plain `require()` calls in this project's Vitest config — confirmed by repro in Micro-task 7. Use `vi.spyOn()` directly on the real (unconnected) Prisma client instance's methods instead. There is no Axios in this project (dropped in Micro-task 14; the frontend uses native `fetch`).
- **API Integration (Supertest):** Truncate the test database in `beforeAll`/`afterAll`, not `beforeEach` — keeps the suite fast; write tests so they don't depend on ordering. Test the *response body structure* exactly as defined in Section 7 of the blueprint.
- **UI (React Testing Library):** Prefer `screen.getByRole` over `getByTestId` for queries. Use `userEvent` (from `@testing-library/user-event`) instead of `fireEvent` for simulating clicks and typing.
- **Coverage:** Ensure every route has at least 1 "happy path" and 1 "error path" test.

### Skill D: Layout & Algorithm Debugger
**Use this for:** The `computeBentoLayout` engine and grid rendering.
**Rules:**
- **Idempotence:** The function must return the exact same output for the same inputs. No reliance on `Math.random()` or `Date.now()` inside the layout logic.
- **Edge Cases:** Test `containerWidth` less than 600px (fallback to min width). Ensure the `__add_tile__` disappears if no tiles exist.
- **Performance:** Use `for` loops over `forEach` for the occupancy grid to maximize speed in pure functions.

### Skill E: Debugging & Error Resolution
**Use this for:** Troubleshooting terminal errors and CI/CD failures.
**Rules:**
1. **If a Prisma type/field error:** Run `npx prisma generate` first — this project is plain CommonJS JS (no TypeScript), but Prisma Client's generated shape still needs regenerating after a schema change.
2. **If 401 error:** Verify `req.userId` exists in the controller and that every query is scoped by it (there is no 403 in this app — a non-owned resource returns 404, see Section 4).
3. **If React infinite loop:** Ensure `useCallback` or `useMemo` has the correct dependency array. Remove objects passed as dependencies (use primitive values or `useRef`).
4. **Never guess:** If you don't see the error immediately, ask Copilot: *"Read the full stack trace and identify the exact line number. Explain why that line fails given the variable types."*

---

## 6. "Lessons Learned" (Avoid hallucinated mistakes)
- *This backend is plain CommonJS JavaScript, not TypeScript — no `interface`/`any` concerns apply.*
- *Prisma `upsert` requires a `create` and `update` branch – do not use `update: {}` without fields.*
- *In Supertest, `app.js` only calls `app.listen()` when run directly (`require.main === module`), so tests never start a real server to close. Instead call `prisma.$disconnect()` in `afterAll` to release the connection pool.*
- *When creating a new widget via API, do NOT insert child data (tasks, notes) in the same request. Use separate endpoints.*
- *Running integration test files in parallel can exhaust Postgres connections (each file gets its own Prisma pool). `vitest.config.integration.js` sets `fileParallelism: false` to avoid this — an acceptable tradeoff for a solo local-dev project with one test DB.*