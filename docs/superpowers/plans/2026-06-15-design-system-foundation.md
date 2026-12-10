# Pulse Clipping Design System — Foundation (Tokens + Primitives) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lay the foundation of the Pulse Clipping design system in our app — global CSS design tokens (light/dark) wired into Tailwind, the new fonts, and the primitive components (Button, Input, Toggle, Tile) plus the closely-related primitives (Select, Caps label, Badge, Alert, Progress).

**Architecture:** Define all design tokens as CSS custom properties in `index.css` under `:root` (light) and `.dark` (dark), and map them into `tailwind.config.js` as colors / radii / shadows / fonts so components use utilities like `bg-panel text-ink border-line rounded-tile`. Dark mode reuses the existing `.dark` class strategy and `useTheme` hook. Tokens and fonts apply **globally from the start** (per decision) — existing screens immediately pick up the new font and app background while keeping their current Tailwind grays until they are migrated later. New primitives live in a new `src/components/ds/` folder; the legacy `src/components/ui.jsx` class-strings are left untouched so existing screens keep working.

**Tech Stack:** React 18 + Vite, Tailwind (class dark mode already enabled), Google Fonts (Space Grotesk + JetBrains Mono). No test runner — verified with `npm run build` + the preview (the global token/font change is visible on the login screen without auth).

**Decisions locked in:**
- Tokens integrated as **Tailwind theme tokens** (`extend.colors`/`borderRadius`/`boxShadow`/`fontFamily`) backed by CSS variables.
- **Global from the start:** fonts + tokens applied app-wide now; existing screens may look "half-migrated" until restyled in later phases (accepted).
- Scope here = **foundation only** (tokens + primitives). Screens (Dashboard/Posts/Config layouts) are later phases, not in this plan.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/index.css` | Load fonts; define `:root`/`.dark` token variables; global body; scrollbar | Modify |
| `tailwind.config.js` | Map tokens → Tailwind colors/radii/shadows/fonts | Modify |
| `src/components/ds/Button.jsx` | Primary / ghost / danger button | Create |
| `src/components/ds/Input.jsx` | Text field | Create |
| `src/components/ds/Toggle.jsx` | On/off switch | Create |
| `src/components/ds/Tile.jsx` | Card/tile base | Create |
| `src/components/ds/Select.jsx` | Select with chevron | Create |
| `src/components/ds/Caps.jsx` | Uppercase caps label | Create |
| `src/components/ds/Badge.jsx` | Pill tag/badge | Create |
| `src/components/ds/Alert.jsx` | info/ok/warn/err alert | Create |
| `src/components/ds/Progress.jsx` | Progress bar | Create |
| `src/components/ds/index.js` | Barrel re-export | Create |

---

## Task 1: Design tokens + fonts + Tailwind mapping

**Files:**
- Modify: `src/index.css`
- Modify: `tailwind.config.js`

- [ ] **Step 1: Replace `src/index.css` with the token foundation**

Replace the entire current `src/index.css` with:

```css
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');

@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  /* configurable accent source */
  --ct-acc: #4A80C4;
  --ct-rad: 14px;

  /* light theme (default) */
  --bg: #EEF1F6;
  --panel: #FFFFFF;
  --panel2: #F3F6FA;
  --line: #E2E7EF;
  --line2: #D4DBE6;
  --ink: #0F1522;
  --ink2: #46505F;
  --mut: #8A93A3;

  --acc: var(--ct-acc);
  --acc-h: #7AAAD8;
  --acc-soft: #C8DDF4;
  --acc-deep: #1A4D8F;
  --acc-fill: #4A80C4;
  --acc-fill-h: #7AAAD8;

  --cy: #7AAAD8;
  --good: #0E9F6E;
  --bad: #DC2626;
  --warn: #D97706;
  --tile-sh: 0 1px 3px rgba(15, 21, 34, .05);

  /* semantic type badges + reactions (used by later screens) */
  --tag-empresa: #1A4D8F;
  --tag-persona: #8B5CF6;
  --tag-viral: #F97316;
  --rx-recommend: #4A80C4;
  --rx-celebrate: #0F8A5F;
  --rx-support: #7C3AED;
  --rx-love: #D64550;
  --rx-interest: #D98324;
  --rx-funny: #0E94A8;
}

.dark {
  --bg: #0D1117;
  --panel: #151B24;
  --panel2: #10151D;
  --line: #222B38;
  --line2: #33405366;
  --ink: #E8EDF4;
  --ink2: #B7C2D0;
  --mut: #7E8A9B;

  --acc: #7AAAD8;
  --acc-h: #C8DFF4;
  --acc-soft: color-mix(in srgb, #4A80C4 24%, transparent);
  --acc-deep: #C8DFF4;
  --acc-fill: #1A4D8F;
  --acc-fill-h: #4A80C4;

  --cy: #7AAAD8;
  --good: #34D399;
  --bad: #F87171;
  --tile-sh: none;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: 'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  background-color: var(--bg);
  color: var(--ink);
}

.ct-mono { font-variant-numeric: tabular-nums; }

/* custom scrollbar */
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-thumb { background: var(--line2); border-radius: 6px; }
::-webkit-scrollbar-track { background: transparent; }
```

- [ ] **Step 2: Map tokens into `tailwind.config.js`**

Replace the entire current `tailwind.config.js` with:

```js
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Space Grotesk', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        bg: 'var(--bg)',
        panel: 'var(--panel)',
        panel2: 'var(--panel2)',
        line: 'var(--line)',
        line2: 'var(--line2)',
        ink: 'var(--ink)',
        ink2: 'var(--ink2)',
        mut: 'var(--mut)',
        acc: {
          DEFAULT: 'var(--acc)',
          h: 'var(--acc-h)',
          soft: 'var(--acc-soft)',
          deep: 'var(--acc-deep)',
          fill: 'var(--acc-fill)',
          'fill-h': 'var(--acc-fill-h)',
        },
        cy: 'var(--cy)',
        good: 'var(--good)',
        bad: 'var(--bad)',
        warn: 'var(--warn)',
      },
      borderRadius: {
        tile: 'var(--ct-rad)',
        btn: '9px',
        input: '9px',
        nav: '10px',
      },
      boxShadow: {
        tile: 'var(--tile-sh)',
      },
    },
  },
  plugins: [],
}
```

(These are added under `extend`, so Tailwind's default `gray`/`blue`/etc. remain available for the not-yet-migrated screens.)

- [ ] **Step 3: Verify build**

Run:
```bash
npm run build
```
Expected: build succeeds, no errors.

- [ ] **Step 4: Verify the global change in the preview (no auth needed)**

The login screen renders without auth, so the new font + `--bg` are visible there. Start/reuse the dev server:
- `preview_console_logs` level `error` → expect none (ignore any pre-existing Supabase `Invalid Refresh Token` auth-noise).
- `preview_screenshot` of the login page → confirm Space Grotesk is applied and the background is the light `#EEF1F6`.

- [ ] **Step 5: Commit**

```bash
git add src/index.css tailwind.config.js
git commit -m "feat(ds): add design-system tokens, fonts and Tailwind token mapping"
```

---

## Task 2: Core primitives — Button, Input, Toggle, Tile

**Files:**
- Create: `src/components/ds/Button.jsx`
- Create: `src/components/ds/Input.jsx`
- Create: `src/components/ds/Toggle.jsx`
- Create: `src/components/ds/Tile.jsx`

- [ ] **Step 1: Create `src/components/ds/Button.jsx`**

```jsx
const VARIANTS = {
  primary: 'bg-acc-fill text-white hover:bg-acc-fill-h',
  ghost:   'bg-panel border border-line text-ink2 hover:border-line2 hover:text-ink',
  danger:  'bg-transparent text-bad hover:bg-[color-mix(in_srgb,var(--bad)_10%,transparent)]',
};

export default function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-[7px] px-[15px] py-2 rounded-btn text-[12.5px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${VARIANTS[variant] || VARIANTS.primary} ${className}`}
      {...props}
    />
  );
}
```

- [ ] **Step 2: Create `src/components/ds/Input.jsx`**

```jsx
export default function Input({ className = '', ...props }) {
  return (
    <input
      className={`w-full bg-panel2 text-ink border border-line rounded-input px-3 py-[9px] text-[13px] placeholder:text-mut focus:outline-none focus:border-acc focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_16%,transparent)] transition ${className}`}
      {...props}
    />
  );
}
```

- [ ] **Step 3: Create `src/components/ds/Toggle.jsx`**

```jsx
export default function Toggle({ checked = false, onChange, disabled = false, 'aria-label': ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange?.(!checked)}
      className={`relative inline-block w-[38px] h-[22px] rounded-full transition-colors ${checked ? 'bg-acc' : 'bg-line2'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <span
        className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.3)] transition-[left] duration-150 ${checked ? 'left-[19px]' : 'left-[3px]'}`}
      />
    </button>
  );
}
```

- [ ] **Step 4: Create `src/components/ds/Tile.jsx`**

```jsx
export default function Tile({ className = '', children, ...props }) {
  return (
    <div
      className={`bg-panel border border-line rounded-tile shadow-tile px-[22px] py-5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
```

- [ ] **Step 5: Verify build**

Run:
```bash
npm run build
```
Expected: build succeeds, no errors. (This is the key check that Tailwind compiles the token utilities and the arbitrary `color-mix`/shadow values.)

- [ ] **Step 6: Commit**

```bash
git add src/components/ds/Button.jsx src/components/ds/Input.jsx src/components/ds/Toggle.jsx src/components/ds/Tile.jsx
git commit -m "feat(ds): add core primitives — Button, Input, Toggle, Tile"
```

---

## Task 3: Supporting primitives — Select, Caps, Badge, Alert, Progress + barrel

**Files:**
- Create: `src/components/ds/Select.jsx`
- Create: `src/components/ds/Caps.jsx`
- Create: `src/components/ds/Badge.jsx`
- Create: `src/components/ds/Alert.jsx`
- Create: `src/components/ds/Progress.jsx`
- Create: `src/components/ds/index.js`

- [ ] **Step 1: Create `src/components/ds/Select.jsx`**

```jsx
export default function Select({ className = '', children, ...props }) {
  return (
    <div className="relative inline-block">
      <select
        className={`appearance-none bg-panel2 text-ink border border-line rounded-input pl-3 pr-8 py-[9px] text-[13px] min-w-[140px] focus:outline-none focus:border-acc focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_16%,transparent)] transition ${className}`}
        {...props}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-mut text-xs">▾</span>
    </div>
  );
}
```

- [ ] **Step 2: Create `src/components/ds/Caps.jsx`**

```jsx
export default function Caps({ className = '', children }) {
  return (
    <span className={`text-[10.5px] font-semibold tracking-[.16em] uppercase text-mut ${className}`}>
      {children}
    </span>
  );
}
```

- [ ] **Step 3: Create `src/components/ds/Badge.jsx`**

```jsx
export default function Badge({ className = '', children }) {
  return (
    <span className={`inline-flex items-center text-[10px] font-bold tracking-[.1em] uppercase px-[9px] py-[3px] rounded-full bg-acc-soft text-acc-deep ${className}`}>
      {children}
    </span>
  );
}
```

- [ ] **Step 4: Create `src/components/ds/Alert.jsx`**

```jsx
const VARIANTS = {
  info: 'text-acc-deep border-acc bg-[color-mix(in_srgb,var(--acc)_8%,transparent)]',
  ok:   'text-good border-good bg-[color-mix(in_srgb,var(--good)_10%,transparent)]',
  warn: 'text-warn border-warn bg-[color-mix(in_srgb,var(--warn)_10%,transparent)]',
  err:  'text-bad border-bad bg-[color-mix(in_srgb,var(--bad)_10%,transparent)]',
};

export default function Alert({ variant = 'info', className = '', children }) {
  return (
    <div className={`px-[14px] py-3 rounded-[10px] border text-[12.5px] ${VARIANTS[variant] || VARIANTS.info} ${className}`}>
      {children}
    </div>
  );
}
```

- [ ] **Step 5: Create `src/components/ds/Progress.jsx`**

```jsx
export default function Progress({ value = 0, className = '' }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-[7px] rounded-full bg-panel2 overflow-hidden ${className}`}>
      <div className="h-full bg-acc rounded-full transition-[width] duration-200" style={{ width: `${pct}%` }} />
    </div>
  );
}
```

- [ ] **Step 6: Create the barrel `src/components/ds/index.js`**

```js
export { default as Button } from './Button';
export { default as Input } from './Input';
export { default as Toggle } from './Toggle';
export { default as Tile } from './Tile';
export { default as Select } from './Select';
export { default as Caps } from './Caps';
export { default as Badge } from './Badge';
export { default as Alert } from './Alert';
export { default as Progress } from './Progress';
```

- [ ] **Step 7: Verify build**

Run:
```bash
npm run build
```
Expected: build succeeds, no errors.

- [ ] **Step 8: Commit**

```bash
git add src/components/ds/
git commit -m "feat(ds): add supporting primitives — Select, Caps, Badge, Alert, Progress + barrel"
```

---

## Task 4: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Build + confirm token classes compile**

Run:
```bash
npm run build && grep -Rl "bg-acc-fill\|rounded-tile\|text-ink" src/components/ds | head
```
Expected: build succeeds; grep lists the new primitive files (confirms the token utilities are referenced).

- [ ] **Step 2: Visual check in preview (no auth needed)**

Start/reuse the dev server; `preview_screenshot` the login page → Space Grotesk font + `#EEF1F6` background applied; `preview_console_logs` level `error` → only (if any) the pre-existing Supabase auth refresh noise, nothing from this change. Toggling theme (if reachable) flips `.dark` and the token values. If a deeper visual check of the primitives is wanted, that comes when a screen first consumes them (later phase).

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- CSS tokens (light + dark) → Task 1 Step 1 (`:root` + `.dark` variables, all handoff tokens incl. accent, radius, shadow, semantic + reaction colors).
- Tokens usable as Tailwind utilities → Task 1 Step 2 (`extend.colors/borderRadius/boxShadow/fontFamily`).
- Fonts (Space Grotesk + JetBrains Mono) → Task 1 Step 1 (`@import` + body font + `font-mono`/`.ct-mono`).
- Primitive components requested (botones, inputs, toggles, tiles) → Task 2; plus Select/Caps/Badge/Alert/Progress (Task 3) to round out the primitive layer.
- Light/dark via existing `.dark` strategy → tokens defined under `:root`/`.dark`; works with the existing `useTheme` hook.

**2. Placeholder scan** — every code block is complete; verification steps have exact commands + expected output. No TBD.

**3. Type/name consistency**
- Tailwind token names used in primitives (`bg-acc-fill`, `bg-panel`, `text-ink`, `border-line`, `bg-line2`, `text-mut`, `text-acc-deep`, `bg-acc-soft`, `rounded-btn/input/tile`, `shadow-tile`, `text-warn`/`border-warn`) all exist in the Task 1 Tailwind config.
- `acc` color is a scale object with `DEFAULT/h/soft/deep/fill/fill-h` → utilities `acc`, `acc-h`, `acc-soft`, `acc-deep`, `acc-fill`, `acc-fill-h` resolve.
- Arbitrary values use Tailwind underscore syntax (`color-mix(in_srgb,var(--acc)_16%,transparent)`); build step verifies they compile.
- Barrel (`ds/index.js`) re-exports exactly the 9 created components by their default exports.

**Known scope / notes (YAGNI):**
- Existing screens are NOT migrated here; they keep their current Tailwind grays/blues but inherit the new global font and `--bg` (the accepted "global from the start" trade-off). Migrating Sidebar/Topbar/Dashboard/Posts/Config to the new primitives + bento layouts are separate later plans.
- The legacy `src/components/ui.jsx` (`btn`, `input`, `card`, `STATUS`) is left intact so nothing breaks; it will be retired during screen migration.
- Accent is swappable via `--ct-acc` (light) — full 3-option accent theming + the `--ct-rad` slider from the handoff's "tweaks" are a later enhancement, not built here.
- No unit tests: these are presentational primitives with no logic worth unit-testing; verification is build + visual. (`Progress` clamps its value, the only logic, trivially.)
