# Posts Screen → Design System Tokens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the Posts screen's own markup (`src/components/PostsTab.jsx`) to design tokens — the filter rail/calendar, status & period sections, post cards (list + grid), source/repost badges, chips, dropdown/search inputs, and pagination chrome — so Posts is fully on-brand and dark-mode-ready.

**Architecture:** Apply an ordered find→replace class mapping to `PostsTab.jsx` (more-specific/prefixed variants first so they aren't clobbered by base replacements). Generic grays → neutral tokens; accent blues → `acc`/`acc-soft`/`acc-deep`; the purple "person" badge → `--tag-persona`; the amber "repost" badge → `--warn`. Shared `btn`/`input` (already tokenized in `ui.jsx`) are untouched. No logic/markup-structure changes — only class strings.

**Tech Stack:** React 18 + Vite + Tailwind (design tokens). No test runner — verified with `npm run build` + a grep for residual legacy palette + preview (Posts needs auth; build/grep are the practical checks).

**Scope:** `PostsTab.jsx` only. `STATUS.label` i18n and any layout/bento restructure are separate.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/components/PostsTab.jsx` | All own markup retoned to tokens | Modify |

---

## Task 1: Apply the token mapping to PostsTab

**Files:**
- Modify: `src/components/PostsTab.jsx`

- [ ] **Step 1: Apply these find→replace rules IN ORDER**

Apply each as a global replace across `src/components/PostsTab.jsx`, **top to bottom** (prefixed/specific rules first so base-token rules don't alter them):

```
1.  hover:border-gray-300   →  hover:border-line2
2.  hover:bg-gray-100       →  hover:bg-panel2
3.  hover:bg-gray-50        →  hover:bg-panel2
4.  hover:text-gray-700     →  hover:text-ink
5.  hover:text-gray-600     →  hover:text-ink
6.  hover:text-blue-600     →  hover:text-acc
7.  focus:ring-blue-500     →  focus:ring-acc
8.  bg-blue-600             →  bg-acc
9.  bg-blue-50              →  bg-acc-soft
10. text-blue-700           →  text-acc-deep
11. text-blue-600           →  text-acc
12. border-blue-600         →  border-acc
13. border-blue-500         →  border-acc
14. border-blue-200         →  border-[color-mix(in_srgb,var(--acc)_30%,transparent)]
15. bg-purple-50            →  bg-[color-mix(in_srgb,var(--tag-persona)_14%,transparent)]
16. text-purple-700         →  text-[var(--tag-persona)]
17. bg-amber-50             →  bg-[color-mix(in_srgb,var(--warn)_12%,transparent)]
18. text-amber-700          →  text-warn
19. bg-white                →  bg-panel
20. bg-gray-100             →  bg-panel2
21. bg-gray-200             →  bg-line2
22. border-gray-200         →  border-line
23. border-gray-100         →  border-line
24. border-gray-300         →  border-line
25. text-gray-900           →  text-ink
26. text-gray-700           →  text-ink2
27. text-gray-600           →  text-ink2
28. text-gray-500           →  text-mut
29. text-gray-400           →  text-mut
```

Notes:
- Rules 1–7 (prefixed) run before their base color rules so e.g. `hover:text-gray-700` becomes `hover:text-ink` (not `hover:text-ink2`).
- Rule 13 `border-blue-500` also fixes `focus:border-blue-500` (shared suffix) → `focus:border-acc`.
- Do NOT touch the `input`/`btn`/`STATUS` imports from `ui.jsx` (already tokenized), nor any `var(--...)`/`color-mix(...)` already present.

- [ ] **Step 2: Verify build + no residual legacy palette**

```bash
npm run build
grep -nE "gray-[0-9]|blue-[0-9]|green-[0-9]|red-[0-9]|amber-[0-9]|purple-[0-9]|orange-[0-9]|bg-white" src/components/PostsTab.jsx || echo "no legacy palette classes"
```
Expected: build succeeds, `no legacy palette classes`.

- [ ] **Step 3: Sanity-check the accent/semantic spots**

```bash
grep -nE "bg-acc|text-acc-deep|tag-persona|text-warn" src/components/PostsTab.jsx | head
```
Expected: shows the calendar selection / active filter pills (`bg-acc`/`bg-acc-soft`/`text-acc-deep`), the person badge (`tag-persona`) and the repost badge (`text-warn`) — confirming the semantic mappings landed.

- [ ] **Step 4: Commit**

```bash
git add src/components/PostsTab.jsx
git commit -m "feat(ds): tokenize Posts screen (filters, calendar, cards, badges)"
```

---

## Task 2: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Build + smoke test**

```bash
npm run build && node scripts/check-activity-series.mjs
```
Expected: build succeeds; `activitySeries OK`.

- [ ] **Step 2: Preview check**

Start/reuse the dev server; `preview_console_logs` level `error` → only pre-existing Supabase auth-refresh noise. Posts needs auth; rely on build + grep if login is unavailable. (Logged in: the filter rail, calendar (selected day in accent, range in `acc-soft`), period buttons, post cards, person/company/repost badges, chips and pagination all render on tokens and in dark mode.)

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- All Posts own markup retoned → ordered mapping covers every legacy class found (grays, accent blues, purple person, amber repost); Step 2 greps to prove none remain.
- Accent/semantic correctness → calendar/active states use `bg-acc`/`bg-acc-soft`/`text-acc-deep`; person → `--tag-persona`; repost → `--warn` (Step 3 sanity grep).

**2. Placeholder scan** — the mapping is exhaustive and explicit; verification has exact commands + expected output. The ordering note prevents prefixed-variant clobbering.

**3. Type/name consistency**
- All target tokens (`bg-panel/panel2`, `border-line/line2`, `text-ink/ink2/mut`, `bg-acc/acc-soft`, `text-acc/acc-deep`, `text-warn`, `var(--tag-persona)`, `focus:ring-acc`) exist from the foundation phase (`--tag-persona`/`--warn` defined in `:root`).
- No structural/JSX or logic changes; shared `ui.jsx` primitives already tokenized; `STATUS.label` untouched.

**Known scope limits (YAGNI):**
- `STATUS.label` i18n and any bento/layout restructure of Posts are separate.
- Config and the remaining screens' own markup (beyond shared primitives) are later steps.
- `bg-gray-200` (a thin repost-comment divider) maps to `bg-line2` — intentional.
