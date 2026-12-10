# Shell: Global Topbar (theme + live) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a thin global Topbar to the shell holding global chrome — the theme toggle (moved here from the per-screen headers, so it's available on every screen) and an "EN VIVO / Live" indicator. Each screen keeps its own `PageHeader` (title + screen-specific actions) below.

**Architecture:** Add a desktop Topbar (`hidden md:flex`, 60px, `bg-panel`/`border-line`) in the `Dashboard` shell, right-aligned with a `LiveIndicator` + `ThemeToggle`. Add `ThemeToggle` to the existing mobile top bar too. Remove the now-duplicated `<ThemeToggle />` from `DashboardTab` and `PostsTab` headers (it becomes global). No global search this phase (deferred).

**Tech Stack:** React 18 + Vite + Tailwind (design tokens), react-i18next, existing `ThemeToggle`/`useTheme`. No test runner — verified with `npm run build` + preview (shell needs auth; the login screen + build + console are the practical checks, plus a mock).

**Decisions locked in:**
- Topbar = thin global bar (theme + live); screens keep their `PageHeader` titles/actions. Theme toggle **moves** to the Topbar (removed from Dashboard/Posts headers).
- Global search **omitted** this phase.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/i18n/locales/en.json` / `es.json` | `common.live` label | Modify |
| `src/components/Dashboard.jsx` | Desktop Topbar + LiveIndicator; theme toggle in topbar + mobile bar | Modify |
| `src/components/DashboardTab.jsx` | Remove `ThemeToggle` from header actions | Modify |
| `src/components/PostsTab.jsx` | Remove `ThemeToggle` from header actions | Modify |

---

## Task 1: i18n `common.live`

**Files:**
- Modify: `src/i18n/locales/en.json`
- Modify: `src/i18n/locales/es.json`

- [ ] **Step 1: Add the key inside `common` in en.json** (e.g. after `"toggleTheme"`):

```json
    "live": "Live",
```

- [ ] **Step 2: Add the key inside `common` in es.json**:

```json
    "live": "En vivo",
```

- [ ] **Step 3: Verify JSON parses**

```bash
node -e 'require("./src/i18n/locales/en.json");require("./src/i18n/locales/es.json");console.log("JSON OK")'
```
Expected: `JSON OK`

- [ ] **Step 4: Commit**

```bash
git add src/i18n/locales/en.json src/i18n/locales/es.json
git commit -m "feat(i18n): add live indicator label"
```

---

## Task 2: Global Topbar in the shell

**Files:**
- Modify: `src/components/Dashboard.jsx`

- [ ] **Step 1: Import `ThemeToggle`**

Find:
```jsx
import LanguageSelector from './LanguageSelector';
import { Caps, Badge } from './ds';
```
Add after it:
```jsx
import ThemeToggle from './ThemeToggle';
```

- [ ] **Step 2: Add a `LiveIndicator` component**

Insert immediately before `export default function Dashboard(`:

```jsx
function LiveIndicator() {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider text-good">
      <span className="w-1.5 h-1.5 rounded-full bg-good shadow-[0_0_8px_var(--good)] animate-pulse" />
      {t('common.live')}
    </span>
  );
}

```

- [ ] **Step 3: Add the desktop Topbar**

Find the start of the content column and the mobile header:
```jsx
      {/* Content */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top bar — mobile */}
```
Insert the desktop Topbar between the opening `<div>` and the mobile header comment:
```jsx
      {/* Content */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Topbar — desktop */}
        <header className="hidden md:flex sticky top-0 z-10 h-[60px] items-center justify-end gap-3 bg-panel border-b border-line px-7">
          <LiveIndicator />
          <ThemeToggle />
        </header>

        {/* Top bar — mobile */}
```

- [ ] **Step 4: Add the theme toggle to the mobile top bar**

Find:
```jsx
          <Logo />
          <span className="ml-auto text-sm font-medium text-ink2">{activeLabel}</span>
        </header>
```
Replace with:
```jsx
          <Logo />
          <span className="ml-auto text-sm font-medium text-ink2">{activeLabel}</span>
          <ThemeToggle />
        </header>
```

- [ ] **Step 5: Verify build**

```bash
npm run build
```
Expected: build succeeds, no errors.

- [ ] **Step 6: Commit**

```bash
git add src/components/Dashboard.jsx
git commit -m "feat(ds): add global topbar with theme toggle and live indicator"
```

---

## Task 3: Remove the per-screen theme toggle (now global)

**Files:**
- Modify: `src/components/DashboardTab.jsx`
- Modify: `src/components/PostsTab.jsx`

- [ ] **Step 1: DashboardTab — remove the toggle from header actions**

Find:
```jsx
          <div className="flex items-center gap-2">
            <PeriodButtons value={periodKey} onChange={setPeriodKey} />
            <ThemeToggle />
            <button onClick={loadRaw} className={btn.secondary}>
```
Replace with:
```jsx
          <div className="flex items-center gap-2">
            <PeriodButtons value={periodKey} onChange={setPeriodKey} />
            <button onClick={loadRaw} className={btn.secondary}>
```

- [ ] **Step 2: DashboardTab — remove the now-unused import**

Find and delete this line:
```jsx
import ThemeToggle from './ThemeToggle';
```

- [ ] **Step 3: PostsTab — remove the toggle from header actions**

Find (the `<ThemeToggle />` between the view-toggle group's `</div>` and the Refresh button):
```jsx
              </div>
              <ThemeToggle />
              <button onClick={loadPosts} className={btn.secondary}>
```
Replace with:
```jsx
              </div>
              <button onClick={loadPosts} className={btn.secondary}>
```

- [ ] **Step 4: PostsTab — remove the now-unused import**

Find and delete this line:
```jsx
import ThemeToggle from './ThemeToggle';
```

- [ ] **Step 5: Verify build + no leftover per-screen toggles**

```bash
npm run build
grep -n "ThemeToggle" src/components/DashboardTab.jsx src/components/PostsTab.jsx || echo "no per-screen ThemeToggle"
```
Expected: build succeeds; grep prints `no per-screen ThemeToggle`.

- [ ] **Step 6: Commit**

```bash
git add src/components/DashboardTab.jsx src/components/PostsTab.jsx
git commit -m "refactor: drop per-screen theme toggle (now in global topbar)"
```

---

## Task 4: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Build + i18n + grep**

```bash
npm run build \
  && node -e 'const en=require("./src/i18n/locales/en.json"),es=require("./src/i18n/locales/es.json");if(!en.common.live||!es.common.live)throw new Error("missing common.live");console.log("i18n OK")' \
  && (grep -q "ThemeToggle" src/components/Dashboard.jsx && echo "topbar has ThemeToggle")
```
Expected: build succeeds, `i18n OK`, `topbar has ThemeToggle`.

- [ ] **Step 2: Preview check**

Start/reuse the dev server; `preview_console_logs` level `error` → only pre-existing Supabase auth-refresh noise. Shell needs auth; if unavailable, rely on build + a mock. (Logged in: confirm the theme toggle now lives in the top-right Topbar, the "Live" pill shows with a pulsing dot, and Dashboard/Posts headers no longer show their own toggle.)

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Thin global Topbar (theme + live), screens keep PageHeaders → Task 2 (desktop header with `LiveIndicator` + `ThemeToggle`).
- Theme toggle moved to global → Task 2 (added to topbar + mobile bar) + Task 3 (removed from Dashboard/Posts headers).
- No global search → not included.

**2. Placeholder scan** — all code complete; verification has exact commands + expected output.

**3. Type/name consistency**
- `ThemeToggle` default-imported in `Dashboard.jsx` (Task 2 Step 1) and removed from the two screens (Task 3 Steps 2/4); Task 3 Step 5 greps to confirm no per-screen references remain.
- `LiveIndicator` defined and used only within `Dashboard.jsx`.
- `common.live` created in Task 1 matches `t('common.live')` in `LiveIndicator`.
- Tokens used (`bg-panel`, `border-line`, `text-good`, `bg-good`, `shadow-[0_0_8px_var(--good)]`) exist from the foundation phase.

**Known scope limits (YAGNI):**
- Topbar left side is intentionally empty (no section title) since screens keep their `PageHeader` titles — avoids duplication, per the chosen "thin global bar".
- Global search, notifications, and the handoff's secondary dashboard tabs are deferred to later phases.
- The "Live" indicator is decorative (no real-time socket); it reflects the app's existing 30s auto-refresh ethos.
- Theme toggle on mobile sits in the existing mobile top bar; EN VIVO is desktop-only to save space.
