# Dashboard KPI Row → Design System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the Dashboard's first-row KPI cards to the design system: token colours (theme-aware / dark-ready), tile styling, JetBrains Mono KPI values (32px, per handoff), a caps label, and a token-coloured sparkline. First step of the broader Dashboard visual migration.

**Architecture:** Retone `TrendBadge` and `KpiCard` in `DashboardTab.jsx` to design tokens (`bg-panel`/`border-line`/`rounded-tile`/`shadow-tile`, `text-ink/mut`, `text-good/bad`), use the `Caps` primitive for the label and `font-mono`/`.ct-mono` for the value, and switch the sparkline stroke to CSS-var colours so it follows the theme. No layout/grid change; no logic change.

**Tech Stack:** React 18 + Vite + Tailwind (design tokens), `ds` primitives. No test runner — verified with `npm run build` + preview (dashboard needs auth; mock + build/console are the practical checks).

**Scope:** KPI row only (`TrendBadge` + `KpiCard`). The chart, heatmap, trending topics, top authors, featured posts, filter dropdowns and the shared legacy `PageHeader` are later steps.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/components/DashboardTab.jsx` | `Caps` import; tokenized `TrendBadge` + `KpiCard` (mono value, tile, token sparkline) | Modify |

---

## Task 1: Tokenize the KPI cards

**Files:**
- Modify: `src/components/DashboardTab.jsx`

- [ ] **Step 1: Import the `Caps` primitive**

Find:
```jsx
import { buildActivitySeries, buildActivityHeatmap, buildKpiTrends } from '../lib/activitySeries';
```
Add after it:
```jsx
import { Caps } from './ds';
```

- [ ] **Step 2: Tokenize `TrendBadge`**

Replace the whole current component:
```jsx
function TrendBadge({ value, suffix = '%' }) {
  if (value == null) return null;
  const abs = Math.abs(value);
  if (value > 0) return (
    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-green-600">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7"/></svg>
      +{abs}{suffix}
    </span>
  );
  if (value < 0) return (
    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-red-500">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
      {abs}{suffix}
    </span>
  );
  return <span className="text-xs font-medium text-gray-400">→ 0</span>;
}
```
with:
```jsx
function TrendBadge({ value, suffix = '%' }) {
  if (value == null) return null;
  const abs = Math.abs(value);
  if (value > 0) return (
    <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-good">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7"/></svg>
      +{abs}{suffix}
    </span>
  );
  if (value < 0) return (
    <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-bad">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
      {abs}{suffix}
    </span>
  );
  return <span className="text-[11.5px] font-medium text-mut">→ 0</span>;
}
```

- [ ] **Step 3: Tokenize `KpiCard` (tile + caps + mono value + token sparkline)**

Replace the whole current component:
```jsx
function KpiCard({ icon, label, value, trend, trendSuffix, subtitle, series }) {
  // Direction: prefer the card's trend %, fall back to the series slope.
  const dir = trend != null
    ? Math.sign(trend)
    : (series && series.length > 1 ? Math.sign(series[series.length - 1] - series[0]) : 0);
  const stroke = dir > 0 ? '#10b981' : dir < 0 ? '#ef4444' : '#9ca3af';
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-gray-400">{icon}</span>
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</p>
      </div>
      <p className="text-3xl font-semibold text-gray-900 leading-none mb-2">{value}</p>
      <div className="flex items-center gap-2">
        <TrendBadge value={trend} suffix={trendSuffix} />
        {subtitle && <span className="text-xs text-gray-400">{subtitle}</span>}
      </div>
      <Sparkline data={series} color={stroke} />
    </div>
  );
}
```
with:
```jsx
function KpiCard({ icon, label, value, trend, trendSuffix, subtitle, series }) {
  // Direction: prefer the card's trend %, fall back to the series slope.
  const dir = trend != null
    ? Math.sign(trend)
    : (series && series.length > 1 ? Math.sign(series[series.length - 1] - series[0]) : 0);
  const stroke = dir > 0 ? 'var(--good)' : dir < 0 ? 'var(--bad)' : 'var(--mut)';
  return (
    <div className="bg-panel border border-line rounded-tile shadow-tile px-[22px] py-5">
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-mut">{icon}</span>
        <Caps>{label}</Caps>
      </div>
      <p className="font-mono ct-mono text-[32px] font-semibold text-ink leading-none mb-2">{value}</p>
      <div className="flex items-center gap-2">
        <TrendBadge value={trend} suffix={trendSuffix} />
        {subtitle && <span className="text-[11px] text-mut">{subtitle}</span>}
      </div>
      <Sparkline data={series} color={stroke} />
    </div>
  );
}
```

- [ ] **Step 4: Verify build + smoke test**

```bash
npm run build && node scripts/check-activity-series.mjs
```
Expected: build succeeds and prints `activitySeries OK`.

- [ ] **Step 5: Commit**

```bash
git add src/components/DashboardTab.jsx
git commit -m "feat(ds): migrate dashboard KPI cards to tokens + mono values"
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

Start/reuse the dev server; `preview_console_logs` level `error` → only pre-existing Supabase auth-refresh noise. Dashboard needs auth; if unavailable, rely on build + a mock. (Logged in: the 4 KPI cards show panel tiles, mono 32px values, caps labels, a `+/-%` trend in green/red, and the sparkline coloured to match — all theme-aware in dark mode.)

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- KPI cards on tokens / dark-ready → `KpiCard` uses `bg-panel`/`border-line`/`rounded-tile`/`shadow-tile`/`text-ink`/`text-mut`; sparkline stroke uses `var(--good|bad|mut)`.
- JetBrains Mono 32px value (handoff) → `font-mono ct-mono text-[32px] font-semibold`.
- Caps label, token trend colours → `Caps` + `TrendBadge` `text-good/bad/mut`.

**2. Placeholder scan** — full component code provided; verification has exact commands + expected output.

**3. Type/name consistency**
- `Caps` imported from `./ds`; tokens (`bg-panel`, `border-line`, `rounded-tile`, `shadow-tile`, `text-ink/mut`, `text-good/bad`, `font-mono`) exist from the foundation phase; `.ct-mono` exists in `index.css`.
- `Sparkline` unchanged (still takes a `color` prop); `KpiCard` now passes a CSS-var colour, which SVG `stroke` accepts.
- `TrendBadge`/`KpiCard` keep the same props and call sites in the KPI grid — no caller changes needed.

**Known scope limits (YAGNI):**
- Only the KPI row is migrated. The chart (recharts fills), heatmap (color-mix on `--acc`), trending/top-authors/featured cards, filter dropdowns, and the shared legacy `PageHeader` remain on the old palette until their own steps — they still render (light) and will be tokenized next.
- `Avatar` and chart colours untouched here.
