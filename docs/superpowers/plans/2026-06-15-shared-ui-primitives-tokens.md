# Shared `ui.jsx` Primitives → Design Tokens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tokenize the shared legacy primitives in `src/components/ui.jsx` (`PageHeader`, `btn`, `input`, `card`, `STATUS`, `Spinner`, `Pagination`, `EmptyState`). Because every screen (Posts, Config sub-screens, Logs, Stats, Lists, Companies, People) consumes these, retoning this one file propagates the design system across all of them at once.

**Architecture:** Rewrite `ui.jsx` swapping the hardcoded gray/blue/green/red Tailwind classes for design tokens (`bg-panel`/`panel2`, `border-line`/`line2`, `text-ink`/`ink2`/`mut`, `bg-acc-fill`/`acc-fill-h`, `text-acc`/`text-bad`/`text-good`, `rounded-btn`/`input`/`tile`, `shadow-tile`, `border-l-good`/`bad`/`line2`, `accent`-style focus rings via `focus:ring-acc`). No API/signature changes — same exports, same props — so no call sites change.

**Tech Stack:** React 18 + Vite + Tailwind (design tokens). No test runner — verified with `npm run build` + preview (most screens need auth; build + grep + login screen are the practical checks).

**Scope:** `ui.jsx` only. The `STATUS.label` strings stay as-is (their i18n is a separate concern). Screen-specific markup that uses raw Tailwind grays directly (not via these primitives) is migrated in its own per-screen step (Posts/Config).

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/components/ui.jsx` | Shared primitives on design tokens | Modify (rewrite) |

---

## Task 1: Tokenize `ui.jsx`

**Files:**
- Modify: `src/components/ui.jsx`

- [ ] **Step 1: Replace the ENTIRE contents of `src/components/ui.jsx` with:**

```jsx
// ── Shared primitives (design-system tokens) ─────────────────────────────────

export function PageHeader({ title, meta, actions }) {
  return (
    <div className="flex items-start justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold text-ink leading-tight">{title}</h1>
        {meta && <p className="text-sm text-mut mt-0.5">{meta}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export const btn = {
  primary:   'inline-flex items-center gap-1.5 px-3 py-1.5 bg-acc-fill text-white text-sm font-medium rounded-btn hover:bg-acc-fill-h transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
  secondary: 'inline-flex items-center gap-1.5 px-3 py-1.5 border border-line bg-panel text-ink2 text-sm font-medium rounded-btn hover:border-line2 hover:text-ink transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
  ghost:     'inline-flex items-center gap-1.5 px-3 py-1.5 text-ink2 text-sm font-medium rounded-btn hover:bg-panel2 transition-colors',
  danger:    'inline-flex items-center gap-1.5 px-3 py-1.5 text-bad text-sm font-medium rounded-btn hover:bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] transition-colors',
  icon:      'p-1.5 rounded-btn text-mut hover:text-ink hover:bg-panel2 transition-colors',
};

export const input =
  'w-full px-3 py-1.5 bg-panel2 text-ink border border-line rounded-input text-sm placeholder:text-mut focus:outline-none focus:ring-1 focus:ring-acc focus:border-acc transition-colors';

export const card = 'bg-panel rounded-tile border border-line shadow-tile';

export const STATUS = {
  sent:      { dot: 'bg-good', badge: 'bg-[color-mix(in_srgb,var(--good)_12%,transparent)] text-good', border: 'border-l-good',  label: 'Enviado'  },
  extracted: { dot: 'bg-mut',  badge: 'bg-panel2 text-ink2',                                          border: 'border-l-line2', label: 'Extraído' },
  failed:    { dot: 'bg-bad',  badge: 'bg-[color-mix(in_srgb,var(--bad)_12%,transparent)] text-bad',  border: 'border-l-bad',   label: 'Error'    },
};

// SVG icons (w-4 h-4)
export const Icon = {
  Refresh: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
    </svg>
  ),
  Plus: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/>
    </svg>
  ),
  Filter: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 4h18M7 10h10M11 16h2"/>
    </svg>
  ),
  ChevronDown: () => (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/>
    </svg>
  ),
  X: () => (
    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
    </svg>
  ),
};

export function Spinner() {
  return <div className="w-5 h-5 rounded-full border-2 border-line border-t-acc animate-spin" />;
}

export function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.extracted;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${s.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-1">
      <button onClick={() => onPage(Math.max(0, page - 1))} disabled={page === 0}
        className="px-2.5 py-1.5 text-sm text-ink2 rounded-btn border border-line hover:bg-panel2 disabled:opacity-40 transition-colors">
        ‹
      </button>
      <span className="px-3 py-1.5 text-sm text-ink2">
        {page + 1} / {totalPages}
      </span>
      <button onClick={() => onPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}
        className="px-2.5 py-1.5 text-sm text-ink2 rounded-btn border border-line hover:bg-panel2 disabled:opacity-40 transition-colors">
        ›
      </button>
    </div>
  );
}

export function EmptyState({ message, action }) {
  return (
    <div className="bg-panel rounded-tile border border-line py-16 flex flex-col items-center gap-3">
      <p className="text-sm text-mut">{message}</p>
      {action && (
        <button onClick={action.onClick} className="text-sm text-acc hover:underline">
          {action.label}
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify build + no legacy palette remains**

```bash
npm run build
grep -nE "gray-[0-9]|blue-[0-9]|green-[0-9]|red-[0-9]|bg-white" src/components/ui.jsx || echo "no legacy palette classes"
```
Expected: build succeeds, `no legacy palette classes`.

- [ ] **Step 3: Commit**

```bash
git add src/components/ui.jsx
git commit -m "feat(ds): tokenize shared ui primitives (PageHeader, btn, input, card, status, etc.)"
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

Start/reuse the dev server; `preview_console_logs` level `error` → only pre-existing Supabase auth-refresh noise. The login screen (no auth) uses `input`/`btn`? It uses its own markup, but a successful build + clean console confirm compilation; logged in, Posts/Config/Logs buttons, inputs, cards, pagination, empty states and status badges all render on tokens (and in dark mode).

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- PageHeader + all shared primitives tokenized → Task 1 (single rewrite).
- Propagates to all screens via the shared exports → no call-site changes needed (same exports/props).

**2. Placeholder scan** — full file provided; verification has exact commands + expected output.

**3. Type/name consistency**
- All exports unchanged: `PageHeader`, `btn` (primary/secondary/ghost/danger/icon), `input`, `card`, `STATUS` (sent/extracted/failed with `dot`/`badge`/`border`/`label`), `Icon`, `Spinner`, `StatusBadge`, `Pagination`, `EmptyState` — same shapes, so `DashboardTab`/`PostsTab`/`ConfigTab`/`LogsTab`/etc. keep working.
- Tokens used (`bg-panel/panel2`, `border-line/line2`, `text-ink/ink2/mut`, `bg-acc-fill`, `bg-acc-fill-h` via `hover:bg-acc-fill-h`, `text-acc/good/bad`, `bg-good/mut/bad`, `border-l-good/bad/line2`, `rounded-btn/input/tile`, `shadow-tile`, `focus:ring-acc`) all exist from the foundation phase.
- `STATUS.label` Spanish strings intentionally unchanged (i18n is separate).

**Known scope limits (YAGNI):**
- `card` gains `shadow-tile` to match the tile look (subtle in light, none in dark) — a deliberate, consistent change.
- Screen-internal markup that uses raw Tailwind grays directly (e.g. some bespoke bits in Posts/Config beyond these primitives) is retoned in the per-screen steps.
- `STATUS.label` i18n and any per-screen layout/bento work remain separate.
