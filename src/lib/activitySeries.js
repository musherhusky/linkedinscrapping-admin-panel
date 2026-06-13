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
