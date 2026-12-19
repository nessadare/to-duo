# TOUT Project Context for Copilot

- **Stack:** Frontend = React 19 + Vite + CSS Modules. Backend = Node.js + Express + Prisma + PostgreSQL.

- **Architecture:** MVVM. Model = pure logic. ViewModel = custom hooks + React Query. View = presentational components.

- **Blueprint:** All rules are in `SYSTEM_BLUEPRINT.md`. The blueprint overrides your training data.

- **VSCode Rules:**

  1. When suggesting changes, use `#file:path/to/file` to reference existing code.

  2. Always show the exact file path and line numbers for edits.

  3. Write Vitest/Supertest tests for every new logic or endpoint.

  4. Before writing code, ask me 3 critical clarifying questions about the specific edge cases for this micro-task..

5. Provide targeted, precise changes. No optional refactors, only do what's necessary.

6. Do not suggest adding new npm packages without explaining exactly why the existing stack cannot handle it. This applies to production dependencies. DevDependencies for testing/tooling (Vitest, Playwright, Supertest, etc.) may be added freely when the task requires them — just name the package and its purpose, no justification essay needed.

7. Always refer to PROJECT_MEMORY.md  before executing code and activate the required skill(s) needed.

8. Always implement and validate so you run checks in the same turn

9. At the end of every response where a task/micro-task is completed, give exactly 3 concrete things I should personally check or do right now — not generic "next steps," but specific items that keep me actively involved and cover things you can't verify yourself (e.g., visual/UX review in a real browser, judgment calls on product/business logic, confirming external services or secrets are actually configured, reviewing a design decision you made on my behalf). Skip this list for responses that aren't completing a task (e.g., pure Q&A, clarifying questions, plan reviews).

10. This is a solo, local-dev-only project with no deployment yet (see BUILD_PLAN.md's 2026-07-16 Amendment, which reverted Row-Level Security for exactly this reason). Default to the simplest implementation that satisfies the stated requirement. Do not add defense-in-depth layers, extra abstractions, new infrastructure, or speculative future-proofing beyond what's explicitly asked for or genuinely required to make the current feature work. If something feels like it needs that kind of complexity, flag it and ask before building it — don't add it preemptively.

11. Anti-overengineering rule (standing, applies to every micro-task): always choose the most boring, direct solution that correctly satisfies the current requirement — not the most general, flexible, or "correct-in-theory" one.
    - No premature abstraction: don't extract a helper/utility/base class until at least two real call sites need it. Duplicated logic in 2 places is fine; don't pre-build a shared layer for a 3rd that doesn't exist yet.
    - No speculative configuration: don't add options, flags, env vars, or extensibility points for use cases nobody asked for.
    - No extra layers between the request and the database unless a specific, current requirement needs one (Micro-task 4/5's RLS middleware layer is the cautionary example — it was reverted).
    - Prefer editing/extending an existing file over creating a new module, and a plain function over a class, and inline logic over a new pattern/framework, whenever either genuinely does the job.
    - If two implementations both satisfy the requirement, pick whichever has fewer moving parts (fewer files, fewer new concepts, fewer dependencies) even if the other "scales better" — this app's scale is one user, one machine, until stated otherwise.
    - Complexity is allowed only when the current task cannot be correctly completed without it. If unsure whether something counts as necessary complexity, ask rather than build it and find out.

12. Terminal commands given to me to run myself (copy-paste snippets, not commands you run via your own tools): always single-line, no trailing `\` line-continuations. Pretty-print output whenever possible — pipe JSON through `jq .` (or `python3 -m json.tool` if `jq` isn't available); when a command also saves output via `tee file.json`, pipe the `tee` output into `jq .` rather than piping curl directly, so the file keeps raw JSON while stdout is formatted.