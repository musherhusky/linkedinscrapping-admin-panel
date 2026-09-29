# Entity Screens (Empresas/Personas/Listas/Logs/Stats) → Tokens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the design-system migration by tokenizing the own markup of the five entity screens — `EmpresasTab`, `PersonasTab`, `ListasTab`, `LogsTab`, `StatsTab` — so the whole app is on tokens and dark-ready.

**Architecture:** Apply ONE ordered find→replace class mapping to each file (prefixed/specific rules first to avoid clobbering). Neutral grays → ink/mut/panel/line tokens; semantic colours map to `--good` (green: active/insert), `--warn` (orange: import warnings), `--bad` (red: errors/delete), and `--acc` (blue accents in Listas/Stats), using `color-mix` for tinted backgrounds/borders. Shared `ui.jsx` primitives already tokenized. No logic/structure changes.

**Tech Stack:** React 18 + Vite + Tailwind (design tokens). No test runner — verified with `npm run build` + per-file grep + preview (screens need auth; build/grep are the practical checks).

**Scope:** The five files' own markup. `STATUS.label` i18n is separate.

---

## The mapping (used by every file)

Apply these globally, IN ORDER, per file:

```
# prefixed (hover/focus) — first
1.  hover:bg-green-200    →  hover:bg-[color-mix(in_srgb,var(--good)_28%,transparent)]
2.  hover:bg-red-200      →  hover:bg-[color-mix(in_srgb,var(--bad)_28%,transparent)]
3.  hover:bg-red-100      →  hover:bg-[color-mix(in_srgb,var(--bad)_18%,transparent)]
4.  hover:bg-red-50       →  hover:bg-[color-mix(in_srgb,var(--bad)_10%,transparent)]
5.  hover:bg-gray-200     →  hover:bg-line2
6.  hover:bg-gray-100     →  hover:bg-panel2
7.  hover:bg-gray-50      →  hover:bg-panel2
8.  hover:text-gray-700   →  hover:text-ink
9.  hover:text-gray-600   →  hover:text-ink
10. hover:text-red-600    →  hover:text-bad
11. hover:text-blue-600   →  hover:text-acc
12. hover:border-gray-300 →  hover:border-line2
13. focus:ring-blue-500   →  focus:ring-acc
# semantic 100-level fills — before 50-level
14. bg-green-100  →  bg-[color-mix(in_srgb,var(--good)_18%,transparent)]
15. bg-red-100    →  bg-[color-mix(in_srgb,var(--bad)_18%,transparent)]
16. bg-gray-200   →  bg-line2
17. bg-gray-100   →  bg-panel2
# semantic 50 bg / 200 border / text
18. bg-green-50      →  bg-[color-mix(in_srgb,var(--good)_10%,transparent)]
19. border-green-200 →  border-[color-mix(in_srgb,var(--good)_30%,transparent)]
20. text-green-800   →  text-good
21. text-green-700   →  text-good
22. text-green-600   →  text-good
23. bg-orange-50      →  bg-[color-mix(in_srgb,var(--warn)_10%,transparent)]
24. border-orange-200 →  border-[color-mix(in_srgb,var(--warn)_30%,transparent)]
25. text-orange-700   →  text-warn
26. text-orange-600   →  text-warn
27. bg-red-50      →  bg-[color-mix(in_srgb,var(--bad)_10%,transparent)]
28. border-red-200 →  border-[color-mix(in_srgb,var(--bad)_30%,transparent)]
29. text-red-700   →  text-bad
30. text-red-600   →  text-bad
31. text-red-500   →  text-bad
# accent blue
32. bg-blue-600    →  bg-acc
33. bg-blue-50     →  bg-acc-soft
34. text-blue-700  →  text-acc-deep
35. text-blue-600  →  text-acc
36. border-blue-600 → border-acc
# neutrals — last
37. bg-white        →  bg-panel
38. border-gray-300 →  border-line
39. border-gray-200 →  border-line
40. border-gray-100 →  border-line
41. divide-gray-100 →  divide-line
42. text-gray-900   →  text-ink
43. text-gray-800   →  text-ink
44. text-gray-700   →  text-ink2
45. text-gray-600   →  text-ink2
46. text-gray-500   →  text-mut
47. text-gray-400   →  text-mut
```

Per-file verification grep (run after each file):
```bash
grep -nE "gray-[0-9]|blue-[0-9]|green-[0-9]|red-[0-9]|amber-[0-9]|purple-[0-9]|orange-[0-9]|bg-white" src/components/<File>.jsx || echo "no legacy palette classes"
```

---

## Task 1: EmpresasTab + PersonasTab

**Files:**
- Modify: `src/components/EmpresasTab.jsx`
- Modify: `src/components/PersonasTab.jsx`

These two share the same structure (lists, single/bulk add forms, bulk-import preview with green/orange/red category blocks, active/delete buttons, pagination text).

- [ ] **Step 1: Apply the full ordered mapping to `EmpresasTab.jsx`**, then grep → expect `no legacy palette classes`.
- [ ] **Step 2: Apply the full ordered mapping to `PersonasTab.jsx`**, then grep → expect `no legacy palette classes`.
- [ ] **Step 3: Build**

```bash
npm run build
```
Expected: build succeeds.

- [ ] **Step 4: Commit**

```bash
git add src/components/EmpresasTab.jsx src/components/PersonasTab.jsx
git commit -m "feat(ds): tokenize Empresas and Personas screens"
```

---

## Task 2: ListasTab + LogsTab + StatsTab

**Files:**
- Modify: `src/components/ListasTab.jsx`
- Modify: `src/components/LogsTab.jsx`
- Modify: `src/components/StatsTab.jsx`

- [ ] **Step 1: Apply the full ordered mapping to `ListasTab.jsx`**, then grep → expect `no legacy palette classes`.
- [ ] **Step 2: Apply the full ordered mapping to `LogsTab.jsx`**, then grep → expect `no legacy palette classes`.
- [ ] **Step 3: Apply the full ordered mapping to `StatsTab.jsx`**, then grep → expect `no legacy palette classes`.
- [ ] **Step 4: Build**

```bash
npm run build
```
Expected: build succeeds.

- [ ] **Step 5: Commit**

```bash
git add src/components/ListasTab.jsx src/components/LogsTab.jsx src/components/StatsTab.jsx
git commit -m "feat(ds): tokenize Listas, Logs and Stats screens"
```

---

## Task 3: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Build + smoke test + global grep**

```bash
npm run build \
  && node scripts/check-activity-series.mjs \
  && grep -REn "gray-[0-9]|blue-[0-9]|green-[0-9]|red-[0-9]|amber-[0-9]|purple-[0-9]|orange-[0-9]|bg-white" src/components/EmpresasTab.jsx src/components/PersonasTab.jsx src/components/ListasTab.jsx src/components/LogsTab.jsx src/components/StatsTab.jsx || echo "all five screens clean"
```
Expected: build succeeds, `activitySeries OK`, `all five screens clean`.

- [ ] **Step 2: Preview check**

Start/reuse the dev server; `preview_console_logs` level `error` → only pre-existing Supabase auth-refresh noise. Screens need auth; rely on build + grep otherwise.

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- All five screens' own markup retoned → the single ordered mapping covers every colour found in the scoping grep (grays, green active/insert, orange import warnings, red errors/delete, blue accents). Per-file greps + the Task 3 global grep prove none remain.

**2. Placeholder scan** — the mapping is exhaustive and explicit; ordering notes prevent prefixed-variant clobbering; verification has exact commands + expected output.

**3. Type/name consistency**
- All target tokens (`bg-panel/panel2`, `border-line/line2`, `text-ink/ink2/mut`, `bg-acc/acc-soft`, `text-acc/acc-deep`, `text-good/bad/warn`, `divide-line`, `focus:ring-acc`, the `color-mix` tints) exist from the foundation phase (`--good/--bad/--warn/--acc` in `:root`).
- No structural/logic changes; shared `ui.jsx` primitives untouched; `STATUS.label` untouched.

**Known scope limits (YAGNI):**
- Green/red 100-level button fills use 18%/28% `color-mix` tints (active toggle, delete) — a deliberate, consistent mapping of the old solid `*-100/200` chips.
- `STATUS.label` i18n and any layout/bento restructure remain separate.
- After this, the app has no remaining legacy-palette classes in screen components (the design-system colour migration is complete; future polish = typography/spacing/bento layouts per the handoff).
