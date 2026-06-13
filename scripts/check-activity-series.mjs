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
