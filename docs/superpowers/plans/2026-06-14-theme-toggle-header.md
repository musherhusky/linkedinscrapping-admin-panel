# Header Refresh + Theme Toggle (light/dark scaffolding) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a light/dark theme toggle and a Refresh button to the Dashboard and Posts headers, in a consistent order. Only the *scaffolding* for dark mode is built (Tailwind class strategy + a persisted `theme` state that toggles a `dark` class on `<html>`); no dark styles are written yet.

**Architecture:** A shared `useTheme` hook persists `theme` in `localStorage` and toggles `document.documentElement.classList` `dark`; `initTheme()` runs once in `main.jsx` to apply it before render (no flash). A reusable `ThemeToggle` button uses the hook. Tailwind is switched to `darkMode: 'class'` so future `dark:` variants work. The Dashboard gains a Refresh button (calling its existing `loadRaw`); both headers place controls as: **[tab control] [theme toggle] [Refresh]**, Refresh furthest right.

**Tech Stack:** React 18 + Vite, react-i18next, Tailwind. No test runner — verified with `npm run build` + the preview server.

**Explicit scope (from the request):**
- Build the *possibility* of dark mode only — do NOT add any `dark:` styles or a dark palette. Clicking the toggle flips the `dark` class on `<html>` and persists, but the UI stays visually light until dark styles are added later.
- Header order, right-aligned, left→right:
  - **Dashboard:** period buttons (24h/7d/30d/90d) → theme toggle → Refresh.
  - **Posts:** filters toggle → view-type toggle → theme toggle → Refresh.
- Dashboard currently has NO Refresh button — add one (wired to `loadRaw`).

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `tailwind.config.js` | Enable class-based dark mode (`darkMode: 'class'`) | Modify |
| `src/hooks/useTheme.js` | Theme state + persistence + apply `dark` class; `initTheme()` for startup | Create |
| `src/components/ThemeToggle.jsx` | Reusable sun/moon toggle button | Create |
| `src/main.jsx` | Call `initTheme()` before render | Modify |
| `src/i18n/locales/en.json` | `common.refresh`, `common.toggleTheme` | Modify |
| `src/i18n/locales/es.json` | Same, Spanish | Modify |
| `src/components/DashboardTab.jsx` | Add Refresh + ThemeToggle to header actions | Modify |
| `src/components/PostsTab.jsx` | Insert ThemeToggle before Refresh in header actions | Modify |

---

## Task 1: Theme scaffolding (Tailwind + hook + startup) + i18n

**Files:**
- Modify: `tailwind.config.js`
- Create: `src/hooks/useTheme.js`
- Modify: `src/main.jsx`
- Modify: `src/i18n/locales/en.json`
- Modify: `src/i18n/locales/es.json`

- [ ] **Step 1: Enable class-based dark mode in Tailwind**

In `tailwind.config.js`, add a `darkMode` key. Replace:

```js
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
```

with:

```js
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
```

- [ ] **Step 2: Create the theme hook**

Create `src/hooks/useTheme.js`:

```js
import { useState, useEffect } from 'react';

// Apply the theme by toggling the `dark` class on <html> (Tailwind class strategy).
function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'dark') root.classList.add('dark');
  else root.classList.remove('dark');
}

// Read the persisted theme, defaulting to 'light'.
export function getInitialTheme() {
  try { return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light'; }
  catch { return 'light'; }
}

// Called once at startup (main.jsx) so the class is set before first paint.
export function initTheme() {
  applyTheme(getInitialTheme());
}

// Hook: current theme + a persisting toggle.
export function useTheme() {
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => { applyTheme(theme); }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', next); } catch { /* ignore */ }
      return next;
    });
  };

  return { theme, toggleTheme };
}
```

- [ ] **Step 3: Apply the theme at startup**

In `src/main.jsx`, replace:

```js
import './i18n/index.js'
import App from './App.jsx'
import './index.css'
```

with:

```js
import './i18n/index.js'
import { initTheme } from './hooks/useTheme.js'
import App from './App.jsx'
import './index.css'

initTheme()
```

- [ ] **Step 4: Add i18n keys to en.json**

In `src/i18n/locales/en.json`, inside the existing `"common"` object, add:

```json
    "refresh": "Refresh",
    "toggleTheme": "Toggle light/dark theme",
```

- [ ] **Step 5: Add i18n keys to es.json**

In `src/i18n/locales/es.json`, inside `"common"`:

```json
    "refresh": "Actualizar",
    "toggleTheme": "Cambiar tema claro/oscuro",
```

- [ ] **Step 6: Verify JSON parses + build**

Run:
```bash
node -e 'require("./src/i18n/locales/en.json");require("./src/i18n/locales/es.json");console.log("JSON OK")' && npm run build 2>&1 | tail -1
```
Expected: `JSON OK` then a successful build line.

- [ ] **Step 7: Commit**

```bash
git add tailwind.config.js src/hooks/useTheme.js src/main.jsx src/i18n/locales/en.json src/i18n/locales/es.json
git commit -m "feat: add dark-mode scaffolding (theme hook, class strategy, startup init)"
```

---

## Task 2: ThemeToggle component

**Files:**
- Create: `src/components/ThemeToggle.jsx`

- [ ] **Step 1: Create the component**

Create `src/components/ThemeToggle.jsx`. It shows a moon in light mode (click → go dark) and a sun in dark mode (click → go light). Styling matches the existing secondary/icon buttons:

```jsx
import { useTranslation } from 'react-i18next';
import { useTheme } from '../hooks/useTheme';

export default function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      onClick={toggleTheme}
      aria-label={t('common.toggleTheme')}
      title={t('common.toggleTheme')}
      aria-pressed={isDark}
      className="inline-flex items-center justify-center p-1.5 rounded-md border border-gray-300 bg-white text-gray-600 hover:bg-gray-50 transition-colors"
    >
      {isDark ? (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/>
        </svg>
      ) : (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
        </svg>
      )}
    </button>
  );
}
```

- [ ] **Step 2: Verify build**

Run:
```bash
npm run build
```
Expected: build succeeds (component not yet imported anywhere; confirms it parses).

- [ ] **Step 3: Commit**

```bash
git add src/components/ThemeToggle.jsx
git commit -m "feat: add reusable ThemeToggle button"
```

---

## Task 3: Dashboard header — add Refresh + ThemeToggle

**Files:**
- Modify: `src/components/DashboardTab.jsx`

Reference points: imports at lines 6-7 (`PageHeader`, `PeriodButtons`); the `loadRaw` async function already exists; the header actions currently render only `<PeriodButtons value={periodKey} onChange={setPeriodKey} />`.

- [ ] **Step 1: Add `btn`, `Icon`, and `ThemeToggle` imports**

Replace:

```jsx
import { supabase } from '../supabaseClient';
import { PageHeader } from './ui.jsx';
import PeriodButtons from './PeriodButtons';
```

with:

```jsx
import { supabase } from '../supabaseClient';
import { btn, Icon, PageHeader } from './ui.jsx';
import PeriodButtons from './PeriodButtons';
import ThemeToggle from './ThemeToggle';
```

- [ ] **Step 2: Replace the header actions**

Replace:

```jsx
        actions={
          <PeriodButtons value={periodKey} onChange={setPeriodKey} />
        }
```

with:

```jsx
        actions={
          <div className="flex items-center gap-2">
            <PeriodButtons value={periodKey} onChange={setPeriodKey} />
            <ThemeToggle />
            <button onClick={loadRaw} className={btn.secondary}>
              <Icon.Refresh />
              <span className="hidden sm:inline">{t('common.refresh')}</span>
            </button>
          </div>
        }
```

- [ ] **Step 3: Verify build**

Run:
```bash
npm run build
```
Expected: build succeeds, no errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/DashboardTab.jsx
git commit -m "feat: add Refresh and theme toggle to dashboard header"
```

---

## Task 4: Posts header — insert ThemeToggle before Refresh

**Files:**
- Modify: `src/components/PostsTab.jsx`

Reference: the header `actions` currently render `[Filtros toggle] [view-toggle group] [Refresh button]` inside `<div className="flex items-center gap-2">`. We insert `<ThemeToggle />` between the view-toggle group and the Refresh button. Final order: filters toggle → view toggle → theme toggle → Refresh.

- [ ] **Step 1: Import ThemeToggle**

Find the import block:

```jsx
import PeriodButtons from './PeriodButtons';
import { periodHours } from '../lib/periods';
```

and add after it:

```jsx
import ThemeToggle from './ThemeToggle';
```

- [ ] **Step 2: Insert the toggle before the Refresh button**

Find this exact block (the closing of the view-toggle group `</div>` followed by the Refresh button):

```jsx
              </div>
              <button onClick={loadPosts} className={btn.secondary}>
                <Icon.Refresh />
                <span className="hidden sm:inline">{t('posts.refresh')}</span>
              </button>
```

Replace it with:

```jsx
              </div>
              <ThemeToggle />
              <button onClick={loadPosts} className={btn.secondary}>
                <Icon.Refresh />
                <span className="hidden sm:inline">{t('posts.refresh')}</span>
              </button>
```

- [ ] **Step 3: Verify build**

Run:
```bash
npm run build
```
Expected: build succeeds, no errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/PostsTab.jsx
git commit -m "feat: add theme toggle to Posts header (before Refresh)"
```

---

## Task 5: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Build + i18n key sanity + dark-class behaviour note**

Run:
```bash
npm run build \
  && node -e 'const en=require("./src/i18n/locales/en.json"),es=require("./src/i18n/locales/es.json");for(const k of ["common.refresh","common.toggleTheme"]){const g=(o)=>k.split(".").reduce((a,p)=>a&&a[p],o);if(g(en)===undefined||g(es)===undefined)throw new Error("missing "+k)}console.log("i18n keys OK")'
```
Expected: build succeeds and prints `i18n keys OK`.

- [ ] **Step 2: Verify in the running preview**

Reuse/start the dev server and check:
- `preview_console_logs` level `error` → expect none.
- `preview_eval` `document.documentElement.classList.contains('dark')` before/after — but the toggle lives in Dashboard/Posts headers (login required). If login is available: click the toggle and confirm `<html>` gains/loses the `dark` class and the choice survives a reload (`localStorage.theme`). The page should look unchanged visually (no dark styles yet) — that is expected. If login is unavailable, state that and rely on the green build + clean console.

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Theme toggle in the header → Task 2 (component) + Tasks 3/4 (placed in Dashboard & Posts headers).
- Only scaffold dark mode, don't build it → Task 1 enables `darkMode: 'class'` + toggles the `dark` class; no `dark:` styles added anywhere.
- Refresh furthest right, then theme, then tab control → Task 3 order `[PeriodButtons][ThemeToggle][Refresh]`; Task 4 order `[filters][view][ThemeToggle][Refresh]`.
- Dashboard had no Refresh; add one → Task 3 Step 2 wires a Refresh button to the existing `loadRaw`.

**2. Placeholder scan** — all code provided in full; verification steps have exact commands + expected output.

**3. Type/name consistency**
- `useTheme()` returns `{ theme, toggleTheme }`, consumed exactly so in `ThemeToggle` (Task 2).
- `initTheme` exported from `src/hooks/useTheme.js` (Task 1 Step 2) and imported in `main.jsx` (Step 3).
- `ThemeToggle` default-exported (Task 2) and default-imported in DashboardTab (Task 3) and PostsTab (Task 4).
- `common.refresh` / `common.toggleTheme` created in Task 1 match `t('common.refresh')` (Dashboard) and `t('common.toggleTheme')` (ThemeToggle).
- Dashboard adds `btn`, `Icon` to its `ui.jsx` import (Task 3 Step 1) since the Refresh button needs them; `loadRaw` and `t` already exist in the component.

**Known scope limits / notes (YAGNI):**
- Clicking the toggle changes nothing visible yet — by design ("prepara la posibilidad"). Dark styling is a future task that adds `dark:` variants across components.
- The theme toggle is placed only in the Dashboard and Posts headers, per the request. The other screens (now under Configuración) have their own `PageHeader`s without it. If a globally-visible toggle is wanted later, the cleaner home is the sidebar next to the language selector — noted, not done here.
- Dashboard keeps using `common.refresh`; Posts keeps its existing `posts.refresh` string (same text) to avoid unrelated churn.
- Each header instance calls `useTheme` independently, which is fine because only one tab mounts at a time; `initTheme()` + `localStorage` keep them consistent across navigation.
