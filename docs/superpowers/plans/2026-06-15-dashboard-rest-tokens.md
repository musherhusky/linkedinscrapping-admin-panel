# Dashboard (rest) → Design System Tokens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish migrating the Dashboard to the design system: the weekly chart, activity heatmap, trending topics, top authors, featured posts, filter dropdowns, loading skeleton, and error state — all to design tokens so they are on-brand and dark-mode-ready. (KPI row already migrated.)

**Architecture:** Apply an exhaustive token class-mapping across `DashboardTab.jsx` plus concrete edits for the non-trivial colour spots (recharts fills/ticks, heatmap `color-mix` intensity on `--acc`, featured-post semantic badges, trending bar, filter-dropdown active state, error box), and rewrite the small `ActivityHeatmap.jsx`. No layout/grid or logic changes.

**Tech Stack:** React 18 + Vite + Tailwind (design tokens), recharts. No test runner — verified with `npm run build` + the node smoke test + preview (dashboard needs auth; build/console + mock are the practical checks).

**Scope:** Dashboard display components + controls. Out of scope: the shared legacy `PageHeader` (cross-cutting, separate step), the Posts and Config screens, and any layout/bento restructure.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/components/ActivityHeatmap.jsx` | Tokenized card + `color-mix` intensity on `--acc` | Modify (rewrite) |
| `src/components/DashboardTab.jsx` | Token mapping + chart/list/dropdown/skeleton/error retone | Modify |

---

## Task 1: ActivityHeatmap → tokens

**Files:**
- Modify: `src/components/ActivityHeatmap.jsx`

- [ ] **Step 1: Replace the ENTIRE file with:**

```jsx
import { useTranslation } from 'react-i18next';

// Single-letter weekday labels, Monday first (index matches heatmap row order).
const DAY_LETTERS_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_LETTERS_ES = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Accent intensity steps (handoff: N in [0,22,45,70,100]). Empty cells use panel2.
const LEVELS = [22, 45, 70, 100];

function cellColor(count, max) {
  if (!count || max <= 0) return 'var(--panel2)';
  const idx = Math.min(LEVELS.length - 1, Math.round((LEVELS.length - 1) * (count / max)));
  return `color-mix(in srgb, var(--acc) ${LEVELS[idx]}%, transparent)`;
}

export default function ActivityHeatmap({ data }) {
  const { t, i18n } = useTranslation();
  const dayLetters = i18n.language === 'es' ? DAY_LETTERS_ES : DAY_LETTERS_EN;
  const { rows, max, nBands, singleRow } = data;

  return (
    <div className="bg-panel rounded-tile border border-line shadow-tile p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-ink mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-mut" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        {t('dashboard.heatmap.title')}
      </h2>

      <div className="flex-1 flex flex-col justify-center">
        <div className="space-y-1">
          {rows.map((row, ri) => (
            <div key={ri} className="flex items-center gap-2">
              <span className="w-4 shrink-0 text-[11px] text-mut font-medium text-center">
                {singleRow ? '' : dayLetters[ri]}
              </span>
              <div className="flex-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${nBands}, minmax(0, 1fr))` }}>
                {row.cells.map((count, ci) => (
                  <div
                    key={ci}
                    className="rounded-md h-7"
                    style={{ backgroundColor: cellColor(count, max) }}
                    title={count > 0 ? `${count}` : ''}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Hour axis: 00h … 12h … 23h */}
        <div className="flex items-center gap-2 mt-2">
          <span className="w-4 shrink-0" />
          <div className="flex-1 flex justify-between text-[11px] text-mut">
            <span>00 h</span>
            <span>12 h</span>
            <span>23 h</span>
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Build**

```bash
npm run build
```
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add src/components/ActivityHeatmap.jsx
git commit -m "feat(ds): tokenize activity heatmap (accent color-mix intensity)"
```

---

## Task 2: DashboardTab — token mapping + special-case retone

**Files:**
- Modify: `src/components/DashboardTab.jsx`

This task covers everything in `DashboardTab.jsx` EXCEPT the already-migrated `TrendBadge`/`KpiCard`/`Sparkline` (leave those as-is).

- [ ] **Step 1: Apply this exhaustive class mapping across the file**

Replace every occurrence (these are the only colours used by the remaining components — `Avatar` uses an inline style, leave it):

| Find (class) | Replace with |
|---|---|
| `bg-white` | `bg-panel` |
| `border-gray-200` | `border-line` |
| `border-gray-100` | `border-line` |
| `divide-gray-50` | `divide-line` |
| `text-gray-900` | `text-ink` |
| `text-gray-800` | `text-ink` |
| `text-gray-700` | `text-ink2` |
| `text-gray-600` | `text-ink2` |
| `text-gray-500` | `text-mut` |
| `text-gray-400` | `text-mut` |
| `bg-gray-100` | `bg-panel2` |
| `hover:bg-gray-50` | `hover:bg-panel2` |
| `text-green-600` | `text-good` |
| `text-green-700` | `text-good` |
| `text-red-500` | `text-bad` |
| `text-red-600` | `text-bad` |

Do NOT touch: the `var(--good|bad|mut)` strings already in `KpiCard`, `Avatar`'s inline `backgroundColor`, or recharts/ChartTooltip/badge colours (handled in the following steps).

- [ ] **Step 2: Skeleton → token**

Find:
```jsx
function Skeleton({ className }) {
  return <div className={`bg-gray-100 rounded animate-pulse ${className}`} />;
}
```
Replace with:
```jsx
function Skeleton({ className }) {
  return <div className={`bg-panel2 rounded animate-pulse ${className}`} />;
}
```
(If Step 1 already turned `bg-gray-100` into `bg-panel2` here, leave it — this just confirms the result.)

- [ ] **Step 3: FilterDropdown — active state, count badge, focus rings, checkbox accent**

In `FilterDropdown`, replace the trigger button's class expression:
```jsx
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm transition-colors ${
          hasActive ? 'bg-blue-50 border-blue-300 text-blue-700 font-medium'
                    : 'bg-white border-gray-300 text-gray-600 hover:border-gray-400'
        }`}>
```
with:
```jsx
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-nav border text-sm transition-colors ${
          hasActive ? 'bg-acc-soft border-[color-mix(in_srgb,var(--acc)_40%,transparent)] text-acc-deep font-medium'
                    : 'bg-panel border-line text-ink2 hover:border-line2'
        }`}>
```
Replace the count badge:
```jsx
          <span className="bg-blue-600 text-white text-xs font-semibold rounded-full w-4 h-4 flex items-center justify-center">
```
with:
```jsx
          <span className="bg-acc text-white text-xs font-semibold rounded-full w-4 h-4 flex items-center justify-center">
```
Replace the dropdown panel container:
```jsx
        <div className="absolute top-full left-0 mt-1 z-30 w-60 bg-white border border-gray-200 rounded-lg shadow-lg py-1">
```
with:
```jsx
        <div className="absolute top-full left-0 mt-1 z-30 w-60 bg-panel border border-line rounded-tile shadow-lg py-1">
```
Replace the search input:
```jsx
                className="w-full text-xs border border-gray-200 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"/>
```
with:
```jsx
                className="w-full text-xs bg-panel2 text-ink border border-line rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-acc"/>
```
Replace the checkbox:
```jsx
                  <input type="checkbox" checked={selected.includes(o.value)} onChange={() => toggle(o.value)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"/>
```
with:
```jsx
                  <input type="checkbox" checked={selected.includes(o.value)} onChange={() => toggle(o.value)}
                    className="rounded border-line accent-acc focus:ring-acc"/>
```

- [ ] **Step 4: ChartTooltip + WeeklyChart recharts colours**

`ChartTooltip` container — find:
```jsx
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm px-3 py-2 text-xs">
      <p className="font-medium text-gray-700 mb-1">{label}</p>
```
with (Step 1 may already have swapped the grays; ensure it reads):
```jsx
    <div className="bg-panel border border-line rounded-lg shadow-sm px-3 py-2 text-xs">
      <p className="font-medium text-ink2 mb-1">{label}</p>
```
In `WeeklyChart`, replace the recharts colour props:
```jsx
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f3f4f6"/>
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false}/>
                <YAxis yAxisId="posts"     orientation="left"  tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} width={24} allowDecimals={false}/>
                <YAxis yAxisId="reactions" orientation="right" tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} width={36}/>
                <Tooltip content={<ChartTooltip />}/>
                <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 11, paddingTop: 8 }}/>
                <Bar yAxisId="posts"     dataKey="posts"     name={t('dashboard.chart.posts')}     fill="#2563eb" radius={[3,3,0,0]}/>
                <Bar yAxisId="reactions" dataKey="reactions" name={t('dashboard.chart.reactions')} fill="#bfdbfe" radius={[3,3,0,0]}/>
```
with:
```jsx
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--line)"/>
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--mut)' }} axisLine={false} tickLine={false}/>
                <YAxis yAxisId="posts"     orientation="left"  tick={{ fontSize: 10, fill: 'var(--mut)' }} axisLine={false} tickLine={false} width={24} allowDecimals={false}/>
                <YAxis yAxisId="reactions" orientation="right" tick={{ fontSize: 10, fill: 'var(--mut)' }} axisLine={false} tickLine={false} width={36}/>
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'color-mix(in srgb, var(--acc) 8%, transparent)' }}/>
                <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 11, paddingTop: 8 }}/>
                <Bar yAxisId="posts"     dataKey="posts"     name={t('dashboard.chart.posts')}     fill="var(--acc)" radius={[3,3,0,0]}/>
                <Bar yAxisId="reactions" dataKey="reactions" name={t('dashboard.chart.reactions')} fill="var(--cy)" radius={[3,3,0,0]}/>
```

- [ ] **Step 5: TrendingTopics — bar track + fill**

Find:
```jsx
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${(tp.count / max) * 100}%` }}/>
                  </div>
```
with (track may already be `bg-panel2` from Step 1; set the fill to acc):
```jsx
                  <div className="h-1.5 bg-panel2 rounded-full overflow-hidden">
                    <div className="h-full bg-acc rounded-full transition-all" style={{ width: `${(tp.count / max) * 100}%` }}/>
                  </div>
```

- [ ] **Step 6: FeaturedPosts — semantic badges to tokens**

In `FeaturedPosts`, replace `getBadge`:
```jsx
  const getBadge = (r) => {
    if (r >= 500) return { label: '🔥 VIRAL',     color: 'bg-orange-50 text-orange-600 border border-orange-200' };
    if (r >= 100) return { label: '↑ TRENDING',   color: 'bg-blue-50 text-blue-600 border border-blue-200' };
    if (r >= 30)  return { label: '↗ RISING',     color: 'bg-green-50 text-green-700 border border-green-200' };
    return null;
  };
```
with:
```jsx
  const getBadge = (r) => {
    if (r >= 500) return { label: '🔥 VIRAL',   color: 'text-[var(--tag-viral)] bg-[color-mix(in_srgb,var(--tag-viral)_14%,transparent)]' };
    if (r >= 100) return { label: '↑ TRENDING', color: 'text-acc-deep bg-acc-soft' };
    if (r >= 30)  return { label: '↗ RISING',   color: 'text-good bg-[color-mix(in_srgb,var(--good)_12%,transparent)]' };
    return null;
  };
```

- [ ] **Step 7: Error state box → token**

In the main component's error return, find:
```jsx
      <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-600 flex items-center justify-between">
        <span>{error}</span>
        <button onClick={loadRaw} className="font-medium underline">{t('common.retry', 'Retry')}</button>
      </div>
```
with:
```jsx
      <div className="bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] rounded-tile px-4 py-3 text-sm text-bad flex items-center justify-between">
        <span>{error}</span>
        <button onClick={loadRaw} className="font-medium underline">{t('common.retry', 'Retry')}</button>
      </div>
```

- [ ] **Step 8: Verify build + smoke test + no stray legacy palette**

```bash
npm run build && node scripts/check-activity-series.mjs
grep -nE "gray-[0-9]|blue-[0-9]|green-[0-9]|red-[0-9]|orange-[0-9]|bg-white" src/components/DashboardTab.jsx || echo "no legacy palette classes"
```
Expected: build succeeds, `activitySeries OK`, and `no legacy palette classes` (the `Avatar` inline style and `var(--...)`/`color-mix` arbitrary values are not matched).

- [ ] **Step 9: Commit**

```bash
git add src/components/DashboardTab.jsx
git commit -m "feat(ds): tokenize dashboard chart, lists, filters and states"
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

Start/reuse the dev server; `preview_console_logs` level `error` → only pre-existing Supabase auth-refresh noise. Dashboard needs auth; rely on build + a mock if login is unavailable. (Logged in: chart bars in accent/cy, heatmap in accent intensities, trending/authors/featured + dropdowns all on tokens, working in dark mode.)

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Chart on tokens (`--acc`/`--cy`, `--line`, `--mut`) → Task 2 Step 4.
- Heatmap intensity via `color-mix` on `--acc` (handoff levels) → Task 1.
- Trending bar `--acc` → Step 5; featured semantic badges (viral/trending/rising) → Step 6; filter dropdown active `acc-soft`/`acc-deep` + accent checkbox → Step 3; error box → Step 7; skeleton/cards/text via the mapping → Step 1/2.

**2. Placeholder scan** — the generic gray swaps use an exhaustive explicit mapping; every non-trivial colour has concrete before/after. Verification greps for leftover legacy palette classes.

**3. Type/name consistency**
- Tokens used (`bg-panel`, `border-line`, `text-ink/ink2/mut`, `text-good/bad`, `bg-acc`, `bg-acc-soft`, `text-acc-deep`, `rounded-tile/nav`, `accent-acc`, `var(--cy/acc/line/mut/tag-viral)`) all exist from the foundation phase (`--tag-viral` defined in `:root`).
- Already-migrated `KpiCard`/`TrendBadge`/`Sparkline` are explicitly left untouched.
- recharts accepts `var(...)`/`color-mix(...)` strings for `fill`/`stroke`/`tick.fill`/`cursor.fill` (SVG-rendered).

**Known scope limits (YAGNI):**
- The shared legacy `PageHeader` (title) stays on its current style — cross-cutting, migrated in its own step.
- `Avatar` keeps its generated solid colour (inline style) — intentional, not a palette token.
- No grid/bento restructure; only colour/theme retone of existing components.
