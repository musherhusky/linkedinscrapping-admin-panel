# Period Filter Buttons (24h/7d/30d/90d) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Dashboard period `<select>` with a horizontal segmented button group (24h/7d/30d/90d) and add the same button group to the Posts filter column, where 24h drives hour-bucketed activity instead of day-of-week.

**Architecture:** Extract a shared period config (`src/lib/periods.js`), a pure activity-series builder (`src/lib/activitySeries.js`), and a reusable `PeriodButtons` component. Dashboard switches its `days:number` state to `periodKey:string`, queries by an hours offset, and asks `computeDashboard` for `'day'` or `'hour'` granularity. Posts wires the same buttons to prefill its existing `dateFrom`/`dateTo` calendar range.

**Tech Stack:** React 18 + Vite (`"type":"module"`), react-i18next, recharts, Tailwind. No test runner installed — the one piece of real logic (`buildActivitySeries`) is a pure ESM function verified with a standalone `node` script; all UI wiring is verified with `npm run build` + the running preview server.

**Decisions locked in (from brainstorming):**
- Period set is **24h / 7d / 30d / 90d** (24h replaces the old 14d; the 7/14/30/90 `<select>` goes away).
- When 24h is selected, the activity chart **bins by hour** (24 buckets) instead of day-of-week.
- Posts gets the same buttons **inside the filter column**; they prefill the existing calendar range.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/lib/periods.js` | Canonical list of periods + hours lookup + default | Create |
| `src/lib/activitySeries.js` | Pure function: posts → chart series, by day or hour | Create |
| `src/components/PeriodButtons.jsx` | Reusable horizontal segmented control | Create |
| `scripts/check-activity-series.mjs` | Standalone node smoke test for the pure function | Create |
| `src/i18n/locales/en.json` | `period.*`, `posts.period`, `dashboard.chart.titleHourly` keys | Modify |
| `src/i18n/locales/es.json` | Same keys, Spanish | Modify |
| `src/components/DashboardTab.jsx` | Use `periodKey`, hours query, granularity, new buttons | Modify |
| `src/components/PostsTab.jsx` | Period buttons section in `FilterPanel` | Modify |

---

## Task 1: Shared period config + i18n keys

**Files:**
- Create: `src/lib/periods.js`
- Modify: `src/i18n/locales/en.json`
- Modify: `src/i18n/locales/es.json`

- [ ] **Step 1: Create the period config module**

Create `src/lib/periods.js`:

```js
// Canonical period options shared by Dashboard and Posts.
// Add a new period here and it appears in every PeriodButtons instance.
export const PERIODS = [
  { key: '24h', hours: 24 },
  { key: '7d',  hours: 24 * 7 },
  { key: '30d', hours: 24 * 30 },
  { key: '90d', hours: 24 * 90 },
];

export const DEFAULT_PERIOD = '30d';

export function periodHours(key) {
  const found = PERIODS.find((p) => p.key === key);
  return found ? found.hours : 24 * 30; // fallback: 30d
}
```

- [ ] **Step 2: Add the `period.*` button labels to en.json**

In `src/i18n/locales/en.json`, add a new top-level `"period"` object immediately before the existing `"login"` block (after the `"nav"` block's closing `},`):

```json
  "period": {
    "24h": "24h",
    "7d": "7d",
    "30d": "30d",
    "90d": "90d"
  },
```

- [ ] **Step 3: Add the matching labels to es.json**

In `src/i18n/locales/es.json`, add the identical block in the same position (the labels are unit abbreviations, identical in both languages):

```json
  "period": {
    "24h": "24h",
    "7d": "7d",
    "30d": "30d",
    "90d": "90d"
  },
```

- [ ] **Step 4: Add the Posts section label + hourly chart title to en.json**

In `src/i18n/locales/en.json`, inside the existing `"posts"` object, add a `"period"` key (e.g. after `"dateRange": "Publish date",`):

```json
    "period": "Period",
```

Then inside the existing `"dashboard"."chart"` object, which currently is:

```json
    "chart": {
      "title": "Weekly Activity",
      "posts": "Posts",
      "reactions": "Reactions"
    },
```

change it to add an hourly title:

```json
    "chart": {
      "title": "Weekly Activity",
      "titleHourly": "Hourly Activity",
      "posts": "Posts",
      "reactions": "Reactions"
    },
```

- [ ] **Step 5: Add the same two keys to es.json**

In `src/i18n/locales/es.json`, inside `"posts"` (after `"dateRange": "Fecha publicación",`):

```json
    "period": "Período",
```

And change `"dashboard"."chart"` to:

```json
    "chart": {
      "title": "Actividad Semanal",
      "titleHourly": "Actividad por Hora",
      "posts": "Posts",
      "reactions": "Reacciones"
    },
```

- [ ] **Step 6: Verify both JSON files still parse**

Run:
```bash
node -e 'require("./src/i18n/locales/en.json");require("./src/i18n/locales/es.json");console.log("JSON OK")'
```
Expected output: `JSON OK`

- [ ] **Step 7: Commit**

```bash
git add src/lib/periods.js src/i18n/locales/en.json src/i18n/locales/es.json
git commit -m "feat: add shared period config and i18n labels for period buttons"
```

---

## Task 2: Pure activity-series builder (with node smoke test)

**Files:**
- Create: `src/lib/activitySeries.js`
- Create: `scripts/check-activity-series.mjs`

- [ ] **Step 1: Write the failing smoke test**

Create `scripts/check-activity-series.mjs`:

```js
import assert from 'node:assert/strict';
import { buildActivitySeries } from '../src/lib/activitySeries.js';

// Reactions accessor matching DashboardTab.totalReactions (likes fallback).
const reacts = (p) => (Array.isArray(p.reactions)
  ? p.reactions.reduce((s, r) => s + (r.count || 0), 0)
  : (p.likes || 0));

const DAY_LABELS  = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOUR_LABELS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);

// --- day granularity: Monday-first ordering, last bucket is Sunday ---
const monday = new Date('2026-06-08T10:00:00'); // a Monday
const sunday = new Date('2026-06-14T12:00:00'); // the following Sunday
const daySeries = buildActivitySeries(
  [{ fecha_post: monday.toISOString(), likes: 3 },
   { fecha_post: sunday.toISOString(), likes: 5 }],
  'day', DAY_LABELS, reacts,
);
assert.equal(daySeries.length, 7, 'day series has 7 buckets');
assert.equal(daySeries[0].day, 'Mon', 'first bucket is Monday');
assert.equal(daySeries[0].posts, 1, 'Monday has 1 post');
assert.equal(daySeries[6].day, 'Sun', 'last bucket is Sunday');
assert.equal(daySeries[6].posts, 1, 'Sunday has 1 post');
assert.equal(daySeries[6].reactions, 5, 'Sunday reactions summed');

// --- hour granularity: 24 buckets indexed by getHours() ---
const at14 = new Date('2026-06-12T14:30:00');
const hourSeries = buildActivitySeries(
  [{ fecha_post: at14.toISOString(), reactions: [{ count: 2 }, { count: 4 }] }],
  'hour', HOUR_LABELS, reacts,
);
assert.equal(hourSeries.length, 24, 'hour series has 24 buckets');
assert.equal(hourSeries[14].day, '14:00', 'bucket 14 labelled 14:00');
assert.equal(hourSeries[14].posts, 1, 'hour 14 has 1 post');
assert.equal(hourSeries[14].reactions, 6, 'hour 14 reactions summed from array');

// --- bad dates are skipped, not crashed on ---
const safe = buildActivitySeries([{ fecha_post: 'not-a-date', likes: 9 }], 'day', DAY_LABELS, reacts);
assert.equal(safe.reduce((s, b) => s + b.posts, 0), 0, 'invalid date contributes no posts');

console.log('activitySeries OK');
```

- [ ] **Step 2: Run it to confirm it fails (module does not exist yet)**

Run:
```bash
node scripts/check-activity-series.mjs
```
Expected: failure — `Cannot find module '.../src/lib/activitySeries.js'`.

- [ ] **Step 3: Implement the pure function**

Create `src/lib/activitySeries.js`:

```js
// Build the activity chart series from a list of posts.
//
// granularity 'day'  -> 7 buckets, day-of-week, Monday first, Sunday last.
// granularity 'hour' -> 24 buckets indexed 0..23 by local getHours().
//
// labels        -> array of bucket labels (length 7 for day, 24 for hour),
//                  indexed by getDay()/getHours() BEFORE the Monday-first
//                  reorder applied to the day case.
// totalReactions -> accessor (post) => number, passed in to keep this pure.
export function buildActivitySeries(posts, granularity, labels, totalReactions) {
  if (granularity === 'hour') {
    const bins = Array.from({ length: 24 }, (_, h) => ({ day: labels[h], posts: 0, reactions: 0 }));
    posts.forEach((p) => {
      const d = new Date(p.fecha_post || p.created_at);
      if (isNaN(d)) return;
      const h = d.getHours();
      bins[h].posts++;
      bins[h].reactions += totalReactions(p);
    });
    return bins;
  }

  // day-of-week, indexed by getDay() (0 = Sunday)
  const byDow = Array.from({ length: 7 }, (_, i) => ({ day: labels[i], posts: 0, reactions: 0 }));
  posts.forEach((p) => {
    const d = new Date(p.fecha_post || p.created_at);
    if (isNaN(d)) return;
    byDow[d.getDay()].posts++;
    byDow[d.getDay()].reactions += totalReactions(p);
  });
  // reorder to Monday-first, Sunday last
  return [...byDow.slice(1), byDow[0]];
}
```

- [ ] **Step 4: Run the smoke test to confirm it passes**

Run:
```bash
node scripts/check-activity-series.mjs
```
Expected output: `activitySeries OK`

- [ ] **Step 5: Commit**

```bash
git add src/lib/activitySeries.js scripts/check-activity-series.mjs
git commit -m "feat: pure buildActivitySeries with day/hour granularity + node smoke test"
```

---

## Task 3: Reusable PeriodButtons component

**Files:**
- Create: `src/components/PeriodButtons.jsx`

- [ ] **Step 1: Create the component**

Create `src/components/PeriodButtons.jsx`. The segmented styling mirrors the existing filter pills in `LogsTab.jsx` (`bg-gray-100 rounded-md p-0.5`) for visual consistency. `value === null` (no match) simply renders nothing highlighted:

```jsx
import { useTranslation } from 'react-i18next';
import { PERIODS } from '../lib/periods';

export default function PeriodButtons({ value, onChange, className = '' }) {
  const { t } = useTranslation();
  return (
    <div className={`inline-flex bg-gray-100 rounded-md p-0.5 gap-0.5 ${className}`}>
      {PERIODS.map((p) => (
        <button
          key={p.key}
          onClick={() => onChange(p.key)}
          className={`px-2.5 py-1 rounded text-sm font-medium transition-colors ${
            value === p.key
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {t(`period.${p.key}`)}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Verify the build compiles**

Run:
```bash
npm run build
```
Expected: build succeeds (`✓ built in …`), no errors. (The component is not yet imported anywhere; this only confirms it parses.)

- [ ] **Step 3: Commit**

```bash
git add src/components/PeriodButtons.jsx
git commit -m "feat: add reusable PeriodButtons segmented control"
```

---

## Task 4: Wire Dashboard to period buttons + hourly granularity

**Files:**
- Modify: `src/components/DashboardTab.jsx`

Reference points in the current file:
- Imports at top (lines 1-7).
- `DAY_NAMES_EN` / `DAY_NAMES_ES` (lines 376-377).
- `computeDashboard(...)` signature + day-of-week block (lines 379, 390-396).
- State `const [days, setDays] = useState(30);` (line 457).
- Effect `useEffect(() => { loadRaw(); }, [userId, days]);` (line 471).
- Query date math (lines 479-483).
- `dayNames` + `data` memo (lines 563-564).
- The `<select>` in `PageHeader actions` (lines 586-589).
- `<WeeklyChart data={data.weeklyActivity} />` (line 644).
- `WeeklyChart` component definition (lines 201-232).

- [ ] **Step 1: Add imports for the shared modules + hour labels**

In `src/components/DashboardTab.jsx`, replace the import block (lines 6-7):

```jsx
import { supabase } from '../supabaseClient';
import { PageHeader } from './ui.jsx';
```

with:

```jsx
import { supabase } from '../supabaseClient';
import { PageHeader } from './ui.jsx';
import PeriodButtons from './PeriodButtons';
import { DEFAULT_PERIOD, periodHours } from '../lib/periods';
import { buildActivitySeries } from '../lib/activitySeries';
```

- [ ] **Step 2: Add HOUR_LABELS next to the day-name arrays**

Replace lines 376-377:

```jsx
const DAY_NAMES_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAMES_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
```

with:

```jsx
const DAY_NAMES_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAMES_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const HOUR_LABELS  = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);
```

- [ ] **Step 3: Change computeDashboard to take granularity + labels**

Replace the signature line 379:

```jsx
function computeDashboard(curr, prev, currTopics, prevTopics, dayNames) {
```

with:

```jsx
function computeDashboard(curr, prev, currTopics, prevTopics, granularity, labels) {
```

Then replace the day-of-week block (lines 390-396):

```jsx
  // Actividad por día de semana (lunes primero)
  const byDow = Array.from({ length: 7 }, (_, i) => ({ day: dayNames[i], posts: 0, reactions: 0 }));
  curr.forEach(p => {
    const d = new Date(p.fecha_post || p.created_at);
    if (!isNaN(d)) { byDow[d.getDay()].posts++; byDow[d.getDay()].reactions += totalReactions(p); }
  });
  const weeklyActivity = [...byDow.slice(1), byDow[0]];
```

with:

```jsx
  // Actividad: por hora cuando el periodo es 24h, si no por día de semana
  const weeklyActivity = buildActivitySeries(curr, granularity, labels, totalReactions);
```

- [ ] **Step 4: Swap `days` state for `periodKey`**

Replace line 457:

```jsx
  const [days, setDays]         = useState(30);
```

with:

```jsx
  const [periodKey, setPeriodKey] = useState(DEFAULT_PERIOD);
```

- [ ] **Step 5: Update the load effect dependency**

Replace line 471:

```jsx
  useEffect(() => { loadRaw(); }, [userId, days]);
```

with:

```jsx
  useEffect(() => { loadRaw(); }, [userId, periodKey]);
```

- [ ] **Step 6: Change the query date math to an hours offset**

Replace lines 479-483:

```jsx
      const now      = new Date();
      const dateFrom = new Date(now); dateFrom.setDate(now.getDate() - days);
      const datePrev = new Date(dateFrom); datePrev.setDate(dateFrom.getDate() - days);
      const fromISO  = isoDate(dateFrom);
      const prevISO  = isoDate(datePrev);
```

with:

```jsx
      const hours    = periodHours(periodKey);
      const ms       = hours * 60 * 60 * 1000;
      const now      = new Date();
      const dateFrom = new Date(now.getTime() - ms);
      const datePrev = new Date(dateFrom.getTime() - ms);
      const fromISO  = dateFrom.toISOString();
      const prevISO  = datePrev.toISOString();
```

(Full timestamps instead of `isoDate()` date truncation, so 24h is exact. `isoDate` is still used elsewhere — leave it defined.)

- [ ] **Step 7: Derive granularity + labels and pass them to computeDashboard**

Replace lines 563-564:

```jsx
  const dayNames = i18n.language === 'es' ? DAY_NAMES_ES : DAY_NAMES_EN;
  const data = useMemo(() => computeDashboard(filteredCurr, rawPrev, currTopics, prevTopics, dayNames), [filteredCurr, rawPrev, currTopics, prevTopics, dayNames]);
```

with:

```jsx
  const granularity = periodKey === '24h' ? 'hour' : 'day';
  const labels = granularity === 'hour'
    ? HOUR_LABELS
    : (i18n.language === 'es' ? DAY_NAMES_ES : DAY_NAMES_EN);
  const data = useMemo(
    () => computeDashboard(filteredCurr, rawPrev, currTopics, prevTopics, granularity, labels),
    [filteredCurr, rawPrev, currTopics, prevTopics, granularity, labels],
  );
```

- [ ] **Step 8: Replace the `<select>` with horizontal PeriodButtons**

Replace lines 586-589:

```jsx
          <select value={days} onChange={e => setDays(Number(e.target.value))}
            className="text-sm border border-gray-300 rounded-md px-2.5 py-1.5 text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500">
            {[7, 14, 30, 90].map(v => <option key={v} value={v}>{t(`dashboard.period.${v}d`)}</option>)}
          </select>
```

with:

```jsx
          <PeriodButtons value={periodKey} onChange={setPeriodKey} />
```

- [ ] **Step 9: Make the chart title reflect granularity**

Pass `granularity` to the chart. Replace line 644:

```jsx
          <WeeklyChart data={data.weeklyActivity} />
```

with:

```jsx
          <WeeklyChart data={data.weeklyActivity} granularity={granularity} />
```

Then update `WeeklyChart` (lines 201-210). Replace:

```jsx
function WeeklyChart({ data }) {
  const { t } = useTranslation();
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-gray-900 mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/>
        </svg>
        {t('dashboard.chart.title')}
      </h2>
```

with:

```jsx
function WeeklyChart({ data, granularity = 'day' }) {
  const { t } = useTranslation();
  const title = granularity === 'hour' ? t('dashboard.chart.titleHourly') : t('dashboard.chart.title');
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-gray-900 mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/>
        </svg>
        {title}
      </h2>
```

- [ ] **Step 10: Verify build + smoke test**

Run:
```bash
npm run build && node scripts/check-activity-series.mjs
```
Expected: build succeeds and prints `activitySeries OK`. Grep to confirm no leftover `days` references remain in the file:
```bash
grep -n "setDays\|\bdays\b" src/components/DashboardTab.jsx || echo "no stray days refs"
```
Expected: `no stray days refs`.

- [ ] **Step 11: Verify in the running preview**

The dev server is already running (port 3000). Reload and check the dashboard period buttons and that switching to 24h does not error. Using the preview tools:
- `preview_console_logs` level `error` → expect none.
- After logging in (if credentials available) and opening the Dashboard, `preview_snapshot` → confirm four buttons `24h 7d 30d 90d` render and `30d` is highlighted by default.
- If login is not available in the preview, state that explicitly and rely on the successful build + smoke test as the verification for this task.

- [ ] **Step 12: Commit**

```bash
git add src/components/DashboardTab.jsx
git commit -m "feat: dashboard period buttons (24h/7d/30d/90d) with hourly chart for 24h"
```

---

## Task 5: Add period buttons to the Posts filter column

**Files:**
- Modify: `src/components/PostsTab.jsx`

Reference points: `FilterPanel` declares `draftFrom`/`draftTo` state and an `onApply` handler; it has a calendar range section headed by `t('posts.dateRange')`. The buttons go in a new section directly above that calendar, prefilling the same `draftFrom`/`draftTo` (`YYYY-MM-DD` strings in local time). The calendar already builds local date strings via its internal `toDateStr(y, m, d)`.

- [ ] **Step 1: Import the shared period helpers in PostsTab**

In `src/components/PostsTab.jsx`, find the import block:

```jsx
import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import { btn, input, STATUS, Icon, Spinner, StatusBadge, Pagination, EmptyState, PageHeader } from './ui.jsx';
```

and add two imports after it:

```jsx
import PeriodButtons from './PeriodButtons';
import { PERIODS, periodHours } from '../lib/periods';
```

- [ ] **Step 2: Add a local-date helper + period wiring inside FilterPanel**

Inside the `FilterPanel` function, just after its existing `const handleApply = () => onApply(draftFrom, draftTo, draftAuthors, draftListIds);` line, add:

```jsx
  // Quick period buttons -> prefill the calendar range (local YYYY-MM-DD).
  const fmtLocal = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const todayStr = fmtLocal(new Date());
  const periodFromStr = (hours) => fmtLocal(new Date(Date.now() - hours * 60 * 60 * 1000));
  const activePeriod =
    PERIODS.find((p) => draftTo === todayStr && draftFrom === periodFromStr(p.hours))?.key || null;
  const applyPeriod = (key) => {
    setDraftFrom(periodFromStr(periodHours(key)));
    setDraftTo(todayStr);
  };
```

- [ ] **Step 3: Render the period section above the calendar**

In `FilterPanel`'s JSX, find the calendar section opener:

```jsx
        {/* Calendario de rango */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{t('posts.dateRange')}</p>
```

Insert a new period block immediately before that `{/* Calendario de rango */}` comment:

```jsx
        {/* Periodo rápido */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{t('posts.period')}</p>
          <PeriodButtons value={activePeriod} onChange={applyPeriod} className="flex-wrap" />
        </div>

        <div className="border-t border-gray-100" />

```

- [ ] **Step 4: Verify the build compiles**

Run:
```bash
npm run build
```
Expected: build succeeds, no errors.

- [ ] **Step 5: Verify in the running preview**

Reload the preview and check:
- `preview_console_logs` level `error` → expect none.
- If login is available, open Posts, open the filter column, `preview_snapshot` → confirm a `Period` label with the four buttons sits above the date-range calendar, and clicking `7d` fills the range chips with `today-7 → today`. If login is unavailable, say so and rely on the successful build.

- [ ] **Step 6: Commit**

```bash
git add src/components/PostsTab.jsx
git commit -m "feat: add period quick-filter buttons to Posts filter column"
```

---

## Task 6: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Full build + smoke test + key sanity**

Run:
```bash
npm run build \
  && node scripts/check-activity-series.mjs \
  && node -e 'const en=require("./src/i18n/locales/en.json"),es=require("./src/i18n/locales/es.json");for(const k of ["period.24h","period.7d","period.30d","period.90d"]){const g=(o)=>k.split(".").reduce((a,p)=>a&&a[p],o);if(g(en)===undefined||g(es)===undefined)throw new Error("missing "+k)}console.log("i18n keys OK")'
```
Expected: build succeeds, `activitySeries OK`, `i18n keys OK`.

- [ ] **Step 2: Push the branch**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Dashboard buttons 24h/7d/30d/90d, horizontal, in current location → Task 4 steps 8 (replaces `<select>` in `PageHeader actions` with horizontal `PeriodButtons`).
- Posts buttons, same set, inside the filter column → Task 5 step 3.
- 24h drives hour-bucketed chart → Task 2 (`buildActivitySeries` hour branch) + Task 4 steps 3, 7, 9.
- "Ya existe" period in dashboard replaced cleanly → Task 4 steps 4-8 remove `days`/`<select>`; Task 4 step 10 greps for stray `days`.

**2. Placeholder scan** — every code step contains full code; no TBD/“handle edge cases”/“similar to”. Verification steps have exact commands and expected output.

**3. Type/name consistency**
- `periodKey:string` used consistently after Task 4 step 4 (state), step 5 (effect), step 6 (`periodHours`), step 7 (`granularity`), step 8 (buttons).
- `buildActivitySeries(posts, granularity, labels, totalReactions)` — same arg order in the test (Task 2 step 1), the impl (step 3), and the call site (Task 4 step 3).
- `PeriodButtons({ value, onChange, className })` — defined Task 3, called with those exact props in Task 4 step 8 and Task 5 step 3.
- `period.<key>` i18n keys created in Task 1 match `t(\`period.${p.key}\`)` in Task 3.
- `periodHours` imported in both DashboardTab (Task 4 step 1) and PostsTab (Task 5 step 1) from `../lib/periods`.

**Known scope limits (YAGNI):**
- Posts 24h is date-granular (its filter is date-based), so 24h there means "today − 1 day → today", not an exact rolling 24h. Acceptable: the precise hourly window only matters on the Dashboard chart.
- The old `dashboard.period.*` and `nav`-adjacent 14d label stay in the JSON unused; harmless, not worth a removal task.
