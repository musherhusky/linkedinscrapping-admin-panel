import assert from 'node:assert/strict';
import { buildActivitySeries, buildActivityHeatmap } from '../src/lib/activitySeries.js';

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

// --- heatmap: weekly granularity, 7 Monday-first rows x 8 bands ---
const monAt10 = new Date('2026-06-08T10:00:00'); // Monday, band 3 (09-12)
const sunAt22 = new Date('2026-06-14T22:00:00'); // Sunday, band 7 (21-24)
const wedAt00 = new Date('2026-06-10T00:30:00'); // Wednesday, band 0 (00-03)
const hm = buildActivityHeatmap(
  [{ fecha_post: monAt10.toISOString() },
   { fecha_post: monAt10.toISOString() },
   { fecha_post: sunAt22.toISOString() },
   { fecha_post: wedAt00.toISOString() }],
  'day',
);
assert.equal(hm.singleRow, false, 'weekly heatmap is not single-row');
assert.equal(hm.rows.length, 7, 'weekly heatmap has 7 rows');
assert.equal(hm.nBands, 8, 'heatmap has 8 bands');
assert.equal(hm.rows[0].dow, 1, 'first row is Monday (getDay 1)');
assert.equal(hm.rows[6].dow, 0, 'last row is Sunday (getDay 0)');
assert.equal(hm.rows[0].cells[3], 2, 'Monday 09-12 band has 2 posts');
assert.equal(hm.rows[2].cells[0], 1, 'Wednesday 00-03 band has 1 post');
assert.equal(hm.rows[6].cells[7], 1, 'Sunday 21-24 band has 1 post');
assert.equal(hm.max, 2, 'heatmap max is 2');

// --- heatmap: hour granularity collapses to a single row ---
const hmHour = buildActivityHeatmap(
  [{ fecha_post: new Date('2026-06-12T14:00:00').toISOString() },  // band 4 (12-15)
   { fecha_post: new Date('2026-06-12T14:45:00').toISOString() },  // band 4
   { fecha_post: new Date('2026-06-12T02:00:00').toISOString() }], // band 0 (00-03)
  'hour',
);
assert.equal(hmHour.singleRow, true, 'hour heatmap is single-row');
assert.equal(hmHour.rows.length, 1, 'hour heatmap has 1 row');
assert.equal(hmHour.rows[0].dow, null, 'single row has no dow');
assert.equal(hmHour.rows[0].cells[4], 2, 'band 12-15 has 2 posts');
assert.equal(hmHour.rows[0].cells[0], 1, 'band 00-03 has 1 post');
assert.equal(hmHour.max, 2, 'hour heatmap max is 2');

// --- heatmap: bad dates skipped, empty input gives max 0 ---
const hmEmpty = buildActivityHeatmap([{ fecha_post: 'nope' }], 'day');
assert.equal(hmEmpty.max, 0, 'invalid dates contribute nothing');

console.log('activitySeries OK');
