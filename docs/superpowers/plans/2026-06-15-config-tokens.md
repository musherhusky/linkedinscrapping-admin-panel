# Configuración Screen → Design Tokens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the Configuración screen to design tokens — `ConfigTab.jsx` (own Toggle, setting rows, plan-status alert, sync-hours, message boxes) and `ConfigSection.jsx` (the submenu nav). On-brand and dark-ready.

**Architecture:** Whole-string replacements for the alert/message colour combos and the custom `Toggle` (so the multi-class semantic blocks map cleanly), then a generic ordered gray mapping for the rest. `ConfigSection`'s nav gets the accent active-state + neutral text tokens. Shared `ui.jsx` primitives already tokenized. No logic/structure changes.

**Tech Stack:** React 18 + Vite + Tailwind (design tokens). No test runner — verified with `npm run build` + grep + preview (needs auth; build/grep are the practical checks).

**Scope:** `ConfigTab.jsx` + `ConfigSection.jsx`. The entity sub-screens (Empresas/Personas/Listas/Logs/Stats) own markup and `STATUS.label` i18n are separate steps.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/components/ConfigTab.jsx` | Toggle, plan-status alert, message boxes, rows → tokens | Modify |
| `src/components/ConfigSection.jsx` | Submenu nav → tokens | Modify |

---

## Task 1: ConfigTab → tokens

**Files:**
- Modify: `src/components/ConfigTab.jsx`

- [ ] **Step 1: Toggle — token track + ring**

Find:
```jsx
        disabled ? 'opacity-40 cursor-not-allowed' : 'focus:ring-2 focus:ring-blue-500 focus:ring-offset-2'
      } ${checked && !disabled ? 'bg-blue-600' : 'bg-gray-200'}`}>
```
Replace with:
```jsx
        disabled ? 'opacity-40 cursor-not-allowed' : 'focus:ring-2 focus:ring-acc focus:ring-offset-2'
      } ${checked && !disabled ? 'bg-acc' : 'bg-line2'}`}>
```

- [ ] **Step 2: PlanStatus alert variants (whole-string replacements)**

Replace each `colorClass` string:

`'bg-blue-50 border-blue-200 text-blue-800'` → `'bg-[color-mix(in_srgb,var(--acc)_8%,transparent)] border-[color-mix(in_srgb,var(--acc)_30%,transparent)] text-acc-deep'` (occurs twice — the initial default and the `trialing` branch)

`'bg-green-50 border-green-200 text-green-800'` → `'bg-[color-mix(in_srgb,var(--good)_10%,transparent)] border-[color-mix(in_srgb,var(--good)_30%,transparent)] text-good'`

`'bg-amber-50 border-amber-200 text-amber-800'` → `'bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] border-[color-mix(in_srgb,var(--warn)_30%,transparent)] text-warn'`

`'bg-gray-50 border-gray-200 text-gray-600'` → `'bg-panel2 border-line text-ink2'`

`'bg-red-50 border-red-200 text-red-700'` → `'bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad'`

- [ ] **Step 3: Error / success message boxes (whole-string)**

Find:
```jsx
      {error   && <div className="px-3 py-2.5 rounded-md bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>}
      {success && <div className="px-3 py-2.5 rounded-md bg-green-50 border border-green-200 text-green-700 text-sm">{success}</div>}
```
Replace with:
```jsx
      {error   && <div className="px-3 py-2.5 rounded-md bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad text-sm">{error}</div>}
      {success && <div className="px-3 py-2.5 rounded-md bg-[color-mix(in_srgb,var(--good)_10%,transparent)] border border-[color-mix(in_srgb,var(--good)_30%,transparent)] text-good text-sm">{success}</div>}
```

- [ ] **Step 4: Generic gray mapping (apply across the file, in this order)**

```
1. text-red-600        →  text-bad        (the standalone sync-hours error <p>)
2. bg-white            →  bg-panel
3. border-gray-200     →  border-line
4. divide-gray-100     →  divide-line
5. text-gray-900       →  text-ink
6. text-gray-600       →  text-ink2
7. text-gray-500       →  text-mut
8. text-gray-400       →  text-mut
```
(The alert/message reds/greens are already gone from Step 2/3, so rule 1 only hits the remaining standalone `text-red-600`.)

- [ ] **Step 5: Verify build + no residual legacy palette**

```bash
npm run build
grep -nE "gray-[0-9]|blue-[0-9]|green-[0-9]|red-[0-9]|amber-[0-9]|purple-[0-9]|bg-white" src/components/ConfigTab.jsx || echo "no legacy palette classes"
```
Expected: build succeeds, `no legacy palette classes`.

- [ ] **Step 6: Commit**

```bash
git add src/components/ConfigTab.jsx
git commit -m "feat(ds): tokenize ConfigTab (toggle, plan status, settings, messages)"
```

---

## Task 2: ConfigSection → tokens

**Files:**
- Modify: `src/components/ConfigSection.jsx`

- [ ] **Step 1: Apply this ordered mapping across the file**

```
1. hover:bg-gray-50   →  hover:bg-panel2
2. bg-blue-50         →  bg-acc-soft
3. text-blue-700      →  text-acc-deep
4. text-blue-600      →  text-acc
5. text-blue-500      →  text-acc
6. text-gray-700      →  text-ink2
7. text-gray-400      →  text-mut
8. border-gray-200    →  border-line
9. bg-white           →  bg-panel
```

- [ ] **Step 2: Verify build + no residual legacy palette**

```bash
npm run build
grep -nE "gray-[0-9]|blue-[0-9]|green-[0-9]|red-[0-9]|bg-white" src/components/ConfigSection.jsx || echo "no legacy palette classes"
```
Expected: build succeeds, `no legacy palette classes`.

- [ ] **Step 3: Commit**

```bash
git add src/components/ConfigSection.jsx
git commit -m "feat(ds): tokenize Configuración submenu nav"
```

---

## Task 3: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Build + smoke test**

```bash
npm run build && node scripts/check-activity-series.mjs
```
Expected: build succeeds; `activitySeries OK`.

- [ ] **Step 2: Preview check**

Start/reuse the dev server; `preview_console_logs` level `error` → only pre-existing Supabase auth-refresh noise. Config needs auth; rely on build + grep otherwise. (Logged in: the Config submenu active item in accent, toggles in accent, plan-status alert and save messages in their semantic token colours, all dark-ready.)

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Toggle → `bg-acc`/`bg-line2`/`focus:ring-acc` (Task 1 Step 1).
- Plan-status alert (5 variants) + save/error messages → semantic token combos (Steps 2–3).
- Setting rows / sync-hours / containers grays → tokens (Step 4).
- Submenu nav active accent + neutral text → Task 2.

**2. Placeholder scan** — concrete find→replace for every spot; ordering notes prevent clobbering; greps verify nothing legacy remains.

**3. Type/name consistency**
- Tokens used (`bg-acc/acc-soft`, `text-acc/acc-deep`, `bg-line2`, `text-ink/ink2/mut`, `border-line`, `divide-line`, `text-good/bad/warn`, `focus:ring-acc`, the `color-mix` combos) all exist from the foundation phase (`--warn` in `:root`).
- No structural/logic changes; shared `ui.jsx` (`PageHeader`, `btn`, `input`, `Spinner`) already tokenized and untouched here.

**Known scope limits (YAGNI):**
- The four `color-mix` alert combos are inlined per variant (no shared `Alert` component swap) to keep this a pure retone with no structural change — the `ds/Alert` adoption can come later.
- Entity sub-screens (Empresas/Personas/Listas/Logs/Stats) own markup and `STATUS.label` i18n are separate steps.
