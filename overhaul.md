# UI/UX Audit — Widget Views

## 1. Summary of cross-cutting issues

**No shared button/icon-button component.** At least five different visual idioms exist for what's conceptually the same "small icon action" across widgets: Task's `.actionBtn` (padded, hover-bg) vs `.iconBtn` (opacity-only), Resource's bare-text `.noteBtn`/`.deleteBtn` (no padding, no hit-area), MediaGrid's `.favBtn`/`.deleteBtn` (opacity-only, no background), Calendar's `.navBtn`/`.deleteBtn` (its own copy of Task's iconBtn pattern). None share a class or token.

**Hover-to-reveal is used inconsistently, and in two widgets it's not reachable without a mouse at all.** Task gates priority/date/note/delete behind `opacity:0` → `:hover`/`:focus-within` (keyboard is technically OK via focus-within, touch is not). MediaGrid's delete button is opacity-gated with **no** `:focus-within` fallback — unreachable by keyboard or touch. Resource's delete button is the worst case: it's not even rendered into the DOM unless a `mouseenter` event fires (`{hovered && <button>}`), so on a touchscreen a resource can never be deleted. Calendar, by contrast, never hides its delete button at all — same action, four different behaviors.

**Hardcoded colors instead of existing tokens.** `rgba(255,255,255,0.55)` for muted/secondary text is repeated ~10+ times across Resource, MediaGrid, and Calendar, even though `var(--color-muted)` / `var(--color-secondary)` are already used correctly for the identical role in Task and Note. If a theme (e.g. the light palette in `tokens.js`) is ever switched on, these hardcoded values won't track it.

**No `:focus-visible` styling almost anywhere.** Only Note's `.formatButton` has one. Several rules explicitly set `outline: none` with nothing to replace it (Task `.actionBtn`, Resource `.starBtn`). Two widgets (Resource's `pillStyle()`, MediaGrid's `layoutButtonStyle()`) build buttons as inline `style` objects, which means hover/focus states can't be expressed in CSS at all — those buttons have zero interactive feedback.

**Destructive actions don't look destructive.** Only Resource's delete button gets a red hover color (`#ff6464`); Task, MediaGrid, and Calendar all style "delete" identically to non-destructive actions like "expand" or "favorite," with no confirmation step anywhere.

**Empty states are four different patterns, and two widgets have none.** Resource alone has two competing empty-state styles depending on `readOnly`. Calendar has two more (`.empty` vs `.dayPanelEmpty`). Task and MediaGrid render nothing when empty.

**No shared decision on "boxed card" vs "borderless list."** Note and Calendar wrap themselves in a bordered, radius'd container; Task, Resource, and MediaGrid don't. `WidgetRenderer`'s `.widgetFrame` (the one shared wrapper) applies zero visual styling, so this is left to each widget individually rather than being a deliberate, enforced choice.

**"Add new item" has three different UI philosophies**: Task's always-visible inline row, Resource/MediaGrid's collapsible dashed-border trigger, and Calendar's permanently-visible 3-field form.

---

## 2. Per-widget findings

### Task Widget
| Issue | Detail | Fix |
|---|---|---|
| Expanded-edit alignment | `.taskRow` is `align-items:center`; when editing with the multi-line `.editInputExpanded` (min-height 48px), checkbox/handle/actions float mid-box instead of aligning to the first line | Add a modifier (`align-items:flex-start`) applied when `editing && isExpanded` |
| Expanded add-row alignment | Same problem in `.addRow` with `.addInputExpanded` (56px) — Date/Today buttons center against a 2-line textarea | Add `align-items:flex-end` variant when `isExpanded` |
| Duplicated expand/recurrence markup | Rendered twice: once with `.iconBtn` (readOnly-only), once with `.actionBtn` inside `.hoverActions` (editable-only) — same control, two looks | Single render path, independent of `readOnly` |
| `.hoverActions` opacity:0 default | Priority/date/note/delete are invisible until hover — unreachable on touch | Keep a low-but-nonzero default opacity; add `@media (hover:none)` fallback |
| Drag handle visibility | Controlled by React `onMouseEnter`/`onMouseLeave` state, not CSS — never appears on touch | No fallback exists for touch reordering |
| No transition on `.meta`/`.metaOverdue`/`.todayBadge` | They snap to hidden while `.hoverActions` fades in — visually mismatched | Add matching `opacity`/`visibility` transition |
| Dead CSS | `.priorityBadge` defined, never used (priority uses `.actionBtn` + inline color) | Remove |
| No empty state | Zero tasks renders nothing above the add-row | Add a message, for consistency with Resource |

### Resource Widget
| Issue | Detail | Fix |
|---|---|---|
| Delete button not touch-reachable | Only rendered when `hovered` (JS state, mouse-only) — not just hidden, literally absent from the DOM | Render always; hide via CSS with a `:focus-within` fallback |
| Inline-`style` pills | `pillStyle()` sort pills have no hover/focus state at all | Convert to a CSS class |
| Two empty states for one condition | `.emptyStateBox` (dashed, italic) vs `.emptyReadOnly` (plain italic), different copy | Converge on one visual pattern |
| Manual truncation | `.readOnlyNote` slices at 60 chars + `"..."` instead of CSS `line-clamp`/ellipsis (used correctly in Note) | Use CSS truncation |
| Hardcoded muted color | `rgba(255,255,255,0.55)` used ~7 times instead of `var(--color-muted)` | Swap to token |
| Hover border gets *less* contrast | `.card:hover` moves border from `#353535` → `#2a2a2a` (the app's default low-contrast border), opposite of the "hover increases emphasis" pattern used elsewhere | Brighten border on hover instead |
| Favicon failure has no fallback glyph | `onError` just hides the image, leaving a gap | Swap in a placeholder icon |

### Note Widget
| Issue | Detail | Fix |
|---|---|---|
| Dead CSS | `.emptyButton` defined, unused in JSX | Remove |
| Truncation with no cue | `.preview` uses `-webkit-line-clamp:4` with no fade/"Read more" affordance — no indication there's more text | Add a fade-out gradient or expand control |
| Low-visibility save state | "Unsaved" uses the same muted grey as ordinary metadata (word count) rather than a warning color | Give "Unsaved" its own color |
| Slash menu has no arrow-key nav | Enter always applies the *first* filtered match; no way to pick among others, no selected-item highlight | Add arrow-key selection state |
| Formatting toolbar has no active/pressed state | Can't tell if cursor is inside bold/italic | Lower priority — reasonable simplification, but inconsistent with other widgets' toggle patterns |
| Heaviest container styling of all five widgets | Own bordered/radius'd box + `:focus-within` glow, unlike Task/Resource/MediaGrid | Confirm this is intentional, not drift |

### Calendar Widget
| Issue | Detail | Fix |
|---|---|---|
| User-facing "Deprecated" label | `viewMode` toggle ships with a button literally labeled "Deprecated," and it's the *default* selected view | Remove the toggle or relabel — looks like leftover dev state |
| Always-visible add form | 3-field form (title + 2 datetime inputs) has no collapse, unlike Resource/MediaGrid's dashed-trigger pattern | Consider collapsing to match |
| Unstyled native datetime picker icon | `.dateInput` themes background/border/padding but not the browser's calendar-icon affordance, which may render low-contrast on dark backgrounds | Style `::-webkit-calendar-picker-indicator` or provide a custom icon overlay |
| Today + Selected day style collision | `.dayCell[data-today="true"]` and `[data-selected="true"]` both set background; source order means "today" always wins, so a selected-and-today cell loses its "selected" indication | Combine into a compound state or add a secondary indicator (e.g. ring) |
| Delete button never hover-gated | Inconsistent with Task/Resource/MediaGrid's approach to the same action | Decide on one model app-wide |
| Two empty-state copies | `.empty` ("No events") vs `.dayPanelEmpty` ("Nothing here yet.") for the same condition | Converge |

### Media Grid Widget
| Issue | Detail | Fix |
|---|---|---|
| Delete button unreachable without a mouse | Opacity-gated by `.cell:hover` only — no `:focus-within` at all | Add focus fallback |
| Inline-`style` layout pills | `layoutButtonStyle()` — same issue as Resource's `pillStyle()`, no hover/focus feedback | Convert to CSS class |
| Star glyph width jitter | `☆`/`★` swap has no fixed width reserved | Fix width on `.favBtn` |
| Hidden submit button | `<button type="submit" hidden />` — only way to submit is Enter, and it behaves differently per field (textarea vs input) | Add a visible submit affordance |
| Shuffle button visually identical to mode toggles | Shares `layoutButtonStyle()` with the persistent Grid/List/Masonry toggle despite being a one-off action, not a mode | Give it a distinct visual treatment |

### Shared components (WidgetHeader / WidgetRenderer)
- `.headerDashboard` is defined in CSS but never applied in JSX — dead class; the "dashboard" spacing is actually hardcoded into `.stack` instead.
- The colored badge uses inline `style` + custom properties for its color/hover-bg, a different theming mechanism than the `data-active`/`data-*` attribute pattern used elsewhere (Calendar, Resource).
- `WidgetRenderer.module.css`'s `.widgetFrame` carries zero shared visual styling (no padding/border/radius/background) — this is the root cause of the "boxed vs. borderless" inconsistency above, since nothing forces a shared decision.

---

## 3. Prioritized list

**Quick wins**
1. Add `:focus-visible` outlines wherever `outline:none` currently has no replacement (Task, Resource `.starBtn`, Calendar `.navBtn`/`.dayCell`).
2. Add a hover-none / focus-within fallback to every currently mouse-only hidden action (Task `.hoverActions`, MediaGrid `.deleteBtn`); make Resource's delete button always-rendered rather than conditionally mounted.
3. Replace hardcoded `rgba(255,255,255,0.55)` with existing `var(--color-muted)`/`var(--color-secondary)` tokens.
4. Give destructive buttons one shared red hover treatment across all four widgets that have delete actions.
5. Remove dead CSS: `.priorityBadge` (Task), `.emptyButton` (Note), `.headerDashboard` (WidgetHeader).
6. Fix/relabel Calendar's "Deprecated" toggle.
7. Fix MediaGrid's star-glyph width jitter; add a transition to Task's meta/badge opacity.

**Larger overhauls**
1. Build one shared icon-button class/component (size, radius, hover, focus-visible, disabled) and migrate all five widgets onto it.
2. Standardize the hover/reveal-vs-always-visible model for per-item actions, with a guaranteed touch/keyboard path, and apply it uniformly.
3. Standardize the "add new item" pattern (pick one of: inline row / collapsible trigger / form) across widgets.
4. Convert Resource's and MediaGrid's inline-`style` pill toggles into one shared CSS pill component.
5. Decide "boxed card" vs "borderless list" at the `WidgetRenderer` level so it's enforced, not opted into per widget.
6. Build one shared empty-state pattern (icon/message/CTA) and apply it to all five widgets, including the two that currently have none.