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

// Number of time-of-day bands shown across a 24h day in the heatmap.
export const HEATMAP_BANDS = 8;          // 3-hour bands (00-03, 03-06, ... 21-24)
const BAND_HOURS = 24 / HEATMAP_BANDS;   // 3

// Build a day-of-week x time-of-day activity heatmap (post counts per cell).
//
// granularity 'day'  -> 7 rows (Monday first) x HEATMAP_BANDS cells.
// granularity 'hour' -> 1 row x HEATMAP_BANDS cells (a single day's hour bands),
//                       used when the dashboard is filtered to the last 24h.
//
// Returns { rows: [{ dow:number|null, cells:number[] }], max:number, nBands, singleRow }.
// `dow` is the getDay() index of the row (0=Sunday) or null for the single-row case.
export function buildActivityHeatmap(posts, granularity) {
  const nBands = HEATMAP_BANDS;
  const bandOf = (h) => Math.min(nBands - 1, Math.floor(h / BAND_HOURS));

  if (granularity === 'hour') {
    const cells = Array(nBands).fill(0);
    posts.forEach((p) => {
      const d = new Date(p.fecha_post || p.created_at);
      if (isNaN(d)) return;
      cells[bandOf(d.getHours())]++;
    });
    return { rows: [{ dow: null, cells }], max: Math.max(0, ...cells), nBands, singleRow: true };
  }

  // Monday-first rows; getDay() returns 0=Sunday..6=Saturday
  const dowOrder = [1, 2, 3, 4, 5, 6, 0];
  const rowOf = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 };
  const rows = dowOrder.map((dow) => ({ dow, cells: Array(nBands).fill(0) }));
  posts.forEach((p) => {
    const d = new Date(p.fecha_post || p.created_at);
    if (isNaN(d)) return;
    rows[rowOf[d.getDay()]].cells[bandOf(d.getHours())]++;
  });
  const max = Math.max(0, ...rows.flatMap((r) => r.cells));
  return { rows, max, nBands, singleRow: false };
}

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
