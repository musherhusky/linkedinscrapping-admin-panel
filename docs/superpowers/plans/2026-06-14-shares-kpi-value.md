# Align the "Shares" KPI Card to Shares — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the 4th dashboard KPI card (labelled "Shares"/"Compartidos") show the **total shares** and its **change vs the previous period**, instead of the unrelated `engagement_avg` it currently displays — so the card's number, trend %, and sparkline are all consistent (the sparkline already uses the shares series).

**Architecture:** `computeDashboard` already sums `sharesTotal` for the current period; add `prevSharesTotal` and expose `shares_total` + `shares_change` (and drop the now-unused `engagement_avg`/`engagement_change`). The previous-period query must also fetch `shares` (it currently doesn't). The card render switches to `kpi.shares_total` + `trend={kpi.shares_change}`.

**Tech Stack:** React 18 + Vite, Supabase JS, Tailwind. No test runner — verified with `npm run build` + the existing node smoke test + preview.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/components/DashboardTab.jsx` | Fetch `shares` for prev period; compute `shares_total`/`shares_change`; render them on card 4 | Modify |

Single-file change.

---

## Task 1: Use shares for the 4th KPI card

**Files:**
- Modify: `src/components/DashboardTab.jsx`

Reference anchors (current line numbers):
- `loadRaw` previous-period query select — line 523.
- `computeDashboard` metric totals — `sharesTotal` (413), `engagementAvg` (414); prev totals (416-418).
- `kpis` return object — `engagement_avg` / `engagement_change` (469-470).
- Card 4 render — `value={fmtNum(kpi.engagement_avg ...)}` (line 677, inside the 4th `<KpiCard>`).

- [ ] **Step 1: Fetch `shares` in the previous-period query**

In `loadRaw`, the previous-period query currently selects:

```jsx
          .select('id, likes, comments, reactions')
```

Change it to include `shares`:

```jsx
          .select('id, likes, comments, shares, reactions')
```

(The current-period query already selects `shares`, so only the prev query needs this.)

- [ ] **Step 2: Compute the previous-period shares total**

In `computeDashboard`, find the prev totals block:

```jsx
  const prevPostsCount = prev.length;
  const prevReactTotal = prev.reduce((s, p) => s + totalReactions(p), 0);
  const prevCommTotal  = prev.reduce((s, p) => s + (p.comments || 0), 0);
```

Add a shares line after it:

```jsx
  const prevPostsCount = prev.length;
  const prevReactTotal = prev.reduce((s, p) => s + totalReactions(p), 0);
  const prevCommTotal  = prev.reduce((s, p) => s + (p.comments || 0), 0);
  const prevSharesTotal = prev.reduce((s, p) => s + (p.shares || 0), 0);
```

- [ ] **Step 3: Remove the now-unused `engagementAvg` calculation**

Find:

```jsx
  const sharesTotal   = curr.reduce((s, p) => s + (p.shares || 0), 0);
  const engagementAvg = postsCount > 0 ? ((reactTotal + commTotal + sharesTotal) / postsCount) : 0;
```

Replace with (drop the `engagementAvg` line — `sharesTotal` stays, it's now used by the KPI):

```jsx
  const sharesTotal   = curr.reduce((s, p) => s + (p.shares || 0), 0);
```

- [ ] **Step 4: Expose `shares_total` / `shares_change` in the kpis object**

Find:

```jsx
      comments_count:   commTotal,
      comments_change:  pctChange(commTotal, prevCommTotal),
      engagement_avg:   engagementAvg,
      engagement_change: null,
```

Replace with:

```jsx
      comments_count:   commTotal,
      comments_change:  pctChange(commTotal, prevCommTotal),
      shares_total:     sharesTotal,
      shares_change:    pctChange(sharesTotal, prevSharesTotal),
```

- [ ] **Step 5: Render shares (value + trend) on card 4**

Find the 4th KPI card's props:

```jsx
          label={t('dashboard.kpis.shares')}
          value={fmtNum(kpi.engagement_avg != null ? kpi.engagement_avg : 0)}
          subtitle={t('dashboard.vsLastPeriod')}
          series={kpiTrends.shares}
        />
```

Replace with:

```jsx
          label={t('dashboard.kpis.shares')}
          value={fmtNum(kpi.shares_total)}
          trend={kpi.shares_change}
          subtitle={t('dashboard.vsLastPeriod')}
          series={kpiTrends.shares}
        />
```

- [ ] **Step 6: Confirm no dangling `engagement` references remain**

Run:
```bash
grep -n "engagement" src/components/DashboardTab.jsx || echo "no engagement references"
```
Expected: `no engagement references`.

- [ ] **Step 7: Verify build + smoke test**

Run:
```bash
npm run build && node scripts/check-activity-series.mjs
```
Expected: build succeeds and prints `activitySeries OK`.

- [ ] **Step 8: Commit**

```bash
git add src/components/DashboardTab.jsx
git commit -m "feat: show total shares (value + trend) on the Shares KPI card"
```

---

## Task 2: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Build + smoke test**

Run:
```bash
npm run build && node scripts/check-activity-series.mjs
```
Expected: build succeeds and prints `activitySeries OK`.

- [ ] **Step 2: Verify in the running preview**

Reuse/start the dev server; `preview_console_logs` level `error` → expect none. If login is available, confirm the 4th KPI card now shows the shares total with a `+/-%` trend whose colour matches its sparkline. If login is unavailable, state that and rely on the green build + clean console.

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Card 4 number = total shares → Step 5 (`value={fmtNum(kpi.shares_total)}`) + Step 4 exposes `shares_total`.
- Card 4 trend = shares change vs previous period → Step 4 (`shares_change`) + Step 1 (prev query fetches `shares`) + Step 2 (`prevSharesTotal`) + Step 5 (`trend={kpi.shares_change}`).
- Consistency with the existing shares sparkline → card now reads `kpi.shares_total` / `kpi.shares_change` / `kpiTrends.shares`, all the same metric; the sparkline colour (which fell back to series slope when trend was null) now uses the real `shares_change` sign.

**2. Placeholder scan** — all code shown in full; verification steps have exact commands + expected output.

**3. Type/name consistency**
- `prevSharesTotal` defined (Step 2) and used only in `pctChange(sharesTotal, prevSharesTotal)` (Step 4).
- `sharesTotal` already existed and remains; `engagementAvg` removed (Step 3) and its kpi fields removed (Step 4) and its render use replaced (Step 5) — Step 6 greps to confirm nothing references `engagement` anymore.
- `shares_total` / `shares_change` produced in the kpis object and consumed by card 4; `pctChange` and `fmtNum` already exist in the file.

**Known scope limits (YAGNI):**
- `pctChange` returns `null` when the previous total is 0 (e.g., no shares last period); `TrendBadge` already renders nothing for a null trend, and the sparkline then falls back to its series slope for colour — both handled, no extra work.
- Removing `engagement_avg` is safe: a grep confirms it was only read by this one card.
