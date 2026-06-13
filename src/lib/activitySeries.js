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
