const ALLOWED_TABLES = {
  posts: ['id', 'author_name', 'titulo', 'url', 'source_type', 'search_term', 'likes', 'comments', 'shares', 'content_type', 'fecha_post', 'created_at'],
  target_companies: ['id', 'name', 'url', 'active', 'created_at'],
  target_people: ['id', 'name', 'url', 'active', 'created_at'],
  target_search_terms: ['id', 'term', 'active', 'created_at'],
  lists: ['id', 'name', 'created_at'],
  categories: ['id', 'name', 'created_at'],
}

const ALLOWED_OPERATORS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte']
const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100
const MAX_RANGE_DAYS = 90

export class ScopedQueryError extends Error {}

// Clamps to [1, MAX_LIMIT]. Anything non-numeric, non-finite, or <= 0 falls
// back to the default rather than being forwarded to the query builder —
// a bare `Math.min(limit, MAX_LIMIT)` would let a negative limit (e.g. -5)
// slip through untouched since it never gets clamped upward.
function resolveLimit(limit) {
  const n = Number(limit)
  if (!Number.isFinite(n) || n < 1) return DEFAULT_LIMIT
  return Math.min(Math.floor(n), MAX_LIMIT)
}

export async function runScopedQuery(supabaseAdmin, userId, query) {
  const { table, columns, filters = [], orderBy, limit = DEFAULT_LIMIT } = query || {}

  if (!ALLOWED_TABLES[table]) throw new ScopedQueryError(`Table not allowed: ${table}`)
  const allowedCols = ALLOWED_TABLES[table]

  const requestedCols = columns && columns.length > 0 ? columns : allowedCols
  const badCol = requestedCols.find((c) => !allowedCols.includes(c))
  if (badCol) throw new ScopedQueryError(`Column not allowed: ${badCol}`)

  filters.forEach((f) => {
    if (!allowedCols.includes(f.column)) throw new ScopedQueryError(`Filter column not allowed: ${f.column}`)
    if (!ALLOWED_OPERATORS.includes(f.operator)) throw new ScopedQueryError(`Operator not allowed: ${f.operator}`)
  })
  if (orderBy && !allowedCols.includes(orderBy.column)) {
    throw new ScopedQueryError(`Order column not allowed: ${orderBy.column}`)
  }

  const cappedLimit = resolveLimit(limit)

  let q = supabaseAdmin.from(table).select(requestedCols.join(', ')).eq('user_id', userId)

  // The 90-day cap only makes sense for `posts` (bounding how much post
  // history a single query can pull). Applying it to `created_at` on other
  // tables (companies/people/terms/lists/categories) would silently drop
  // anything the user added more than 90 days ago with no indication to the
  // model that results were truncated — those tables are small, whitelisted,
  // and already limited by MAX_LIMIT, so they get no date cap at all.
  if (table === 'posts') {
    const minDate = new Date(Date.now() - MAX_RANGE_DAYS * 86400000).toISOString()
    q = q.gte('fecha_post', minDate)
  }

  filters.forEach((f) => { q = q[f.operator](f.column, f.value) })
  if (orderBy) q = q.order(orderBy.column, { ascending: orderBy.direction !== 'desc' })
  q = q.limit(cappedLimit)

  const { data, error } = await q
  if (error) throw error
  return { table, rows: data || [] }
}
