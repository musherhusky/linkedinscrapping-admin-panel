# KPI Evolution Sparklines — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a small evolution sparkline to each of the 4 KPI cards in the dashboard's first row (Posts, Reactions, Comments, Shares). The line is green when the metric trends up and red when it trends down.

**Architecture:** A pure helper `buildKpiTrends(posts, hours, totalReactions, now?)` buckets the current-period posts chronologically (24 hourly buckets for the 24h period, otherwise one bucket per day) and returns a numeric series per metric. A tiny `Sparkline` SVG component renders a normalized polyline. `KpiCard` gains a `series` prop and draws the sparkline, colored by trend direction (the card's `trend` %, falling back to the series slope).

**Tech Stack:** React 18 + Vite, Tailwind, recharts (already present, not needed here — the sparkline is a hand-rolled SVG `<polyline>` to stay lightweight across 4 cards). The pure helper is covered by the existing node smoke test (`scripts/check-activity-series.mjs`); UI verified with `npm run build` + preview.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/lib/activitySeries.js` | Add `buildKpiTrends` (chronological per-metric series) | Modify |
| `scripts/check-activity-series.mjs` | Unit cases for `buildKpiTrends` | Modify |
| `src/components/DashboardTab.jsx` | `Sparkline` component, `KpiCard` `series` prop, compute trends, pass to cards | Modify |

---

## Task 1: `buildKpiTrends` pure helper + tests

**Files:**
- Modify: `src/lib/activitySeries.js`
- Modify: `scripts/check-activity-series.mjs`

- [ ] **Step 1: Write the failing test cases**

In `scripts/check-activity-series.mjs`, update the import line:

```js
import { buildActivitySeries, buildActivityHeatmap } from '../src/lib/activitySeries.js';
```

to:

```js
import { buildActivitySeries, buildActivityHeatmap, buildKpiTrends } from '../src/lib/activitySeries.js';
```

Then add these cases immediately before the final `console.log('activitySeries OK');` line:

```js
// --- buildKpiTrends: daily buckets across a 7-day window, fixed `now` ---
const DAY = 86400000;
const NOW = new Date('2026-06-14T12:00:00Z').getTime();
const kpi = buildKpiTrends(
  [
    // ~1 day ago -> last bucket (index 6)
    { fecha_post: new Date(NOW - 1 * DAY).toISOString(), comments: 2, shares: 1, likes: 5 },
    { fecha_post: new Date(NOW - 1 * DAY).toISOString(), comments: 3, shares: 0, reactions: [{ count: 4 }, { count: 1 }] },
    // ~6 days ago -> first bucket (index 0)
    { fecha_post: new Date(NOW - 6 * DAY).toISOString(), comments: 1, shares: 7, likes: 9 },
    // older than the window -> ignored
    { fecha_post: new Date(NOW - 30 * DAY).toISOString(), comments: 99, shares: 99, likes: 99 },
    // bad date -> ignored
    { fecha_post: 'nope', comments: 1 },
  ],
  24 * 7,
  reacts,
  NOW,
);
assert.equal(kpi.posts.length, 7, 'kpi series has 7 daily buckets for 7d');
assert.equal(kpi.posts[6], 2, 'two posts in the last bucket');
assert.equal(kpi.posts[0], 1, 'one post in the first bucket');
assert.equal(kpi.comments[6], 5, 'comments summed in last bucket (2+3)');
assert.equal(kpi.shares[0], 7, 'shares in first bucket');
assert.equal(kpi.reactions[6], 10, 'reactions in last bucket (5 likes + 4+1 array)');
assert.equal(kpi.posts.reduce((a, b) => a + b, 0), 3, 'out-of-window and bad-date posts excluded');

// --- buildKpiTrends: 24h window uses 24 hourly buckets ---
const kpiHour = buildKpiTrends([], 24, reacts, NOW);
assert.equal(kpiHour.posts.length, 24, '24h window -> 24 buckets');
assert.equal(kpiHour.comments.length, 24, 'all metric series present for 24h');
```

(The `reacts` accessor is already defined near the top of this test file.)

- [ ] **Step 2: Run the test to confirm it fails**

Run:
```bash
node scripts/check-activity-series.mjs
```
Expected: failure — `buildKpiTrends is not a function` (or an import error).

- [ ] **Step 3: Implement `buildKpiTrends`**

In `src/lib/activitySeries.js`, append at the end of the file:

```js
// Chronological per-metric series for the KPI sparklines.
//
// hours        -> length of the current period (e.g. 24, 24*7, 24*30, 24*90).
//                 <= 24 produces 24 hourly buckets; otherwise one bucket per day.
// totalReactions -> accessor (post) => number, injected to keep this pure.
// now          -> current time in ms (injectable for tests; defaults to Date.now()).
//
// Returns { posts:number[], reactions:number[], comments:number[], shares:number[] }
// in chronological order (oldest bucket first), with empty buckets as 0.
export function buildKpiTrends(posts, hours, totalReactions, now = Date.now()) {
  const useHour = hours <= 24;
  const bucketMs = useHour ? 3600000 : 86400000;
  const nBuckets = useHour ? 24 : Math.max(1, Math.round(hours / 24));
  const start = now - nBuckets * bucketMs;
  const mk = () => Array(nBuckets).fill(0);
  const series = { posts: mk(), reactions: mk(), comments: mk(), shares: mk() };

  posts.forEach((p) => {
    const ts = new Date(p.fecha_post || p.created_at).getTime();
    if (isNaN(ts) || ts < start) return;
    let idx = Math.floor((ts - start) / bucketMs);
    if (idx < 0) idx = 0;
    if (idx >= nBuckets) idx = nBuckets - 1;
    series.posts[idx] += 1;
    series.reactions[idx] += totalReactions(p);
    series.comments[idx] += (p.comments || 0);
    series.shares[idx] += (p.shares || 0);
  });

  return series;
}
```

- [ ] **Step 4: Run the test to confirm it passes**

Run:
```bash
node scripts/check-activity-series.mjs
```
Expected: `activitySeries OK`

- [ ] **Step 5: Commit**

```bash
git add src/lib/activitySeries.js scripts/check-activity-series.mjs
git commit -m "feat: add buildKpiTrends chronological series for KPI sparklines"
```

---

## Task 2: Sparkline in the KPI cards

**Files:**
- Modify: `src/components/DashboardTab.jsx`

Reference points: import on line 8 (`buildActivitySeries, buildActivityHeatmap`); `totalReactions` module-level helper (line ~20); `KpiCard` component (lines 70-84); `periodHours` already imported from `../lib/periods`; `heatmap` useMemo (~line 573); the 4 `<KpiCard>` usages (lines 628-648).

- [ ] **Step 1: Import `buildKpiTrends`**

Replace:

```jsx
import { buildActivitySeries, buildActivityHeatmap } from '../lib/activitySeries';
```

with:

```jsx
import { buildActivitySeries, buildActivityHeatmap, buildKpiTrends } from '../lib/activitySeries';
```

- [ ] **Step 2: Add a `Sparkline` component and extend `KpiCard`**

Replace the entire current `KpiCard`:

```jsx
function KpiCard({ icon, label, value, trend, trendSuffix, subtitle }) {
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
    </div>
  );
}
```

with:

```jsx
function Sparkline({ data, color }) {
  if (!data || data.length < 2 || data.every(v => v === 0)) return null;
  const w = 100, h = 28;
  const max = Math.max(...data), min = Math.min(...data);
  const range = (max - min) || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - 1 - ((v - min) / range) * (h - 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-7 mt-3" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5}
        vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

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

- [ ] **Step 3: Compute the trend series in the component**

Find the `heatmap` memo:

```jsx
  const heatmap = useMemo(
    () => buildActivityHeatmap(filteredCurr, granularity),
    [filteredCurr, granularity],
  );
```

and add immediately after it:

```jsx
  const kpiTrends = useMemo(
    () => buildKpiTrends(filteredCurr, periodHours(periodKey), totalReactions),
    [filteredCurr, periodKey],
  );
```

- [ ] **Step 4: Pass each series to its KPI card**

In the KPI grid, add a `series` prop to each card.

Card 1 (posts) — change:
```jsx
          label={t('dashboard.kpis.posts')} value={fmtNum(kpi.posts_count)}
          trend={kpi.posts_change} subtitle={t('dashboard.vsLastPeriod')}
        />
```
to:
```jsx
          label={t('dashboard.kpis.posts')} value={fmtNum(kpi.posts_count)}
          trend={kpi.posts_change} subtitle={t('dashboard.vsLastPeriod')}
          series={kpiTrends.posts}
        />
```

Card 2 (reactions) — change:
```jsx
          label={t('dashboard.kpis.reactions')} value={fmtNum(kpi.reactions_total)}
          trend={kpi.reactions_change} subtitle={t('dashboard.vsLastPeriod')}
        />
```
to:
```jsx
          label={t('dashboard.kpis.reactions')} value={fmtNum(kpi.reactions_total)}
          trend={kpi.reactions_change} subtitle={t('dashboard.vsLastPeriod')}
          series={kpiTrends.reactions}
        />
```

Card 3 (comments) — change:
```jsx
          label={t('dashboard.kpis.comments')} value={fmtNum(kpi.comments_count)}
          trend={kpi.comments_change} subtitle={t('dashboard.vsLastPeriod')}
        />
```
to:
```jsx
          label={t('dashboard.kpis.comments')} value={fmtNum(kpi.comments_count)}
          trend={kpi.comments_change} subtitle={t('dashboard.vsLastPeriod')}
          series={kpiTrends.comments}
        />
```

Card 4 (shares) — change:
```jsx
          label={t('dashboard.kpis.shares')}
          value={fmtNum(kpi.engagement_avg != null ? kpi.engagement_avg : 0)}
          subtitle={t('dashboard.vsLastPeriod')}
        />
```
to:
```jsx
          label={t('dashboard.kpis.shares')}
          value={fmtNum(kpi.engagement_avg != null ? kpi.engagement_avg : 0)}
          subtitle={t('dashboard.vsLastPeriod')}
          series={kpiTrends.shares}
        />
```

- [ ] **Step 5: Verify build + smoke test**

Run:
```bash
npm run build && node scripts/check-activity-series.mjs
```
Expected: build succeeds and prints `activitySeries OK`.

- [ ] **Step 6: Verify in the running preview**

Reuse/start the dev server and check:
- `preview_console_logs` level `error` → expect none.
- If login is available: open the Dashboard and confirm each of the 4 KPI cards shows a small line under the trend text, green when the `+%` is positive and red when negative; switching period (24h/7d/30d/90d) reshapes the lines. If login is unavailable, state that and rely on the green build + passing smoke test.

- [ ] **Step 7: Commit**

```bash
git add src/components/DashboardTab.jsx
git commit -m "feat: add evolution sparkline to dashboard KPI cards (green up / red down)"
```

---

## Task 3: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Build + smoke test**

Run:
```bash
npm run build && node scripts/check-activity-series.mjs
```
Expected: build succeeds and prints `activitySeries OK`.

- [ ] **Step 2: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Sparkline on each first-row KPI → Task 2 `Sparkline` + Step 4 adds `series` to all 4 cards.
- Green up / red down → Task 2 `KpiCard` computes `dir` from `trend` (red/green/gray) and passes the color to `Sparkline`.
- Evolution over the selected period → Task 1 `buildKpiTrends` buckets chronologically by hour (24h) or day (7/30/90), recomputed on period change via the `kpiTrends` memo.

**2. Placeholder scan** — all code provided in full; verification has exact commands + expected output; TDD test precedes the implementation.

**3. Type/name consistency**
- `buildKpiTrends(posts, hours, totalReactions, now?)` — same signature in the test (Task 1 Step 1), the impl (Step 3), and the call site `buildKpiTrends(filteredCurr, periodHours(periodKey), totalReactions)` (Task 2 Step 3).
- Returns `{ posts, reactions, comments, shares }`; the four cards read `kpiTrends.posts/reactions/comments/shares` (Task 2 Step 4).
- `KpiCard` gains `series`; `Sparkline({ data, color })` is called with `data={series}` and the computed `color`.
- `totalReactions` and `periodHours` already exist/imported in DashboardTab.

**Known scope limits / notes (YAGNI):**
- The sparkline uses each card's own metric series. Card 4 is labelled "Shares/Compartidos" but its big number currently shows `engagement_avg` (a pre-existing quirk); its sparkline uses the **shares** series to match the label and the example image. If you want the number itself to be shares total, that's a separate one-line change — flagged, not done here.
- Empty/flat series render no line (returns null) rather than a flat bar — avoids a misleading dash on no-data cards.
- The line color encodes only overall direction (up/green, down/red, flat/gray), matching the example image; it does not change color mid-line.
