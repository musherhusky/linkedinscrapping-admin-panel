export function totalReactions(post) {
  if (Array.isArray(post.reactions)) return post.reactions.reduce((s, r) => s + (r.count || 0), 0);
  return post.likes || 0;
}

export function pctChange(curr, prev) {
  if (!prev) return null;
  return Math.round(((curr - prev) / prev) * 100);
}
