import { periodHours } from '../../src/lib/periods.js'
import { totalReactions, pctChange } from '../../src/lib/postMetrics.js'
import { buildActivitySeries } from '../../src/lib/activitySeries.js'
import { normalizeContentTypes } from '../../src/lib/contentType.js'

export async function getOverviewKpis(supabaseAdmin, userId, { period = '30d' } = {}) {
  const hours = periodHours(period)
  const now = Date.now()
  const fromISO = new Date(now - hours * 3600000).toISOString()
  const prevFromISO = new Date(now - 2 * hours * 3600000).toISOString()

  const [currRes, prevRes] = await Promise.all([
    supabaseAdmin.from('posts').select('likes, comments, shares, reactions')
      .eq('user_id', userId).gte('fecha_post', fromISO),
    supabaseAdmin.from('posts').select('likes, comments, shares, reactions')
      .eq('user_id', userId).gte('fecha_post', prevFromISO).lt('fecha_post', fromISO),
  ])
  if (currRes.error) throw currRes.error
  if (prevRes.error) throw prevRes.error

  const curr = currRes.data || []
  const prev = prevRes.data || []
  const sum = (rows, key) => rows.reduce((s, p) => s + (key === 'reactions' ? totalReactions(p) : (p[key] || 0)), 0)

  const posts_count = curr.length
  const reactions_total = sum(curr, 'reactions')
  const comments_count = sum(curr, 'comments')
  const shares_count = sum(curr, 'shares')

  const [companies, people, terms, lists] = await Promise.all([
    supabaseAdmin.from('target_companies').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    supabaseAdmin.from('target_people').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    supabaseAdmin.from('target_search_terms').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    supabaseAdmin.from('lists').select('id', { count: 'exact', head: true }).eq('user_id', userId),
  ])
  if (companies.error) throw companies.error
  if (people.error) throw people.error
  if (terms.error) throw terms.error
  if (lists.error) throw lists.error

  return {
    period,
    posts_count, posts_change: pctChange(posts_count, prev.length),
    reactions_total, reactions_change: pctChange(reactions_total, sum(prev, 'reactions')),
    comments_count, comments_change: pctChange(comments_count, sum(prev, 'comments')),
    shares_count, shares_change: pctChange(shares_count, sum(prev, 'shares')),
    companies_count: companies.count ?? 0,
    people_count: people.count ?? 0,
    terms_count: terms.count ?? 0,
    lists_count: lists.count ?? 0,
  }
}

const DAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const HOUR_LABELS = Array.from({ length: 24 }, (_, h) => `${h}:00`)

export async function getActivitySeries(supabaseAdmin, userId, { period = '7d', granularity = 'day' } = {}) {
  const hours = periodHours(period)
  const fromISO = new Date(Date.now() - hours * 3600000).toISOString()
  const { data, error } = await supabaseAdmin.from('posts')
    .select('fecha_post, created_at, likes, comments, shares, reactions')
    .eq('user_id', userId).gte('fecha_post', fromISO)
  if (error) throw error

  const labels = granularity === 'hour' ? HOUR_LABELS : DAY_LABELS
  const series = buildActivitySeries(data || [], granularity, labels, totalReactions)
  return { period, granularity, series }
}

export async function getPostsBreakdown(supabaseAdmin, userId, { period = '30d', dimension = 'contentType' } = {}) {
  const hours = periodHours(period)
  const fromISO = new Date(Date.now() - hours * 3600000).toISOString()
  const { data: posts, error } = await supabaseAdmin.from('posts')
    .select('id, content_type').eq('user_id', userId).gte('fecha_post', fromISO)
  if (error) throw error

  if (dimension === 'contentType') {
    const counts = {}
    ;(posts || []).forEach((p) => {
      normalizeContentTypes(p.content_type).forEach((ct) => { counts[ct] = (counts[ct] || 0) + 1 })
    })
    return { period, dimension, breakdown: Object.entries(counts).map(([label, count]) => ({ label, count })) }
  }

  const postIds = (posts || []).map((p) => p.id)
  if (postIds.length === 0) return { period, dimension, breakdown: [] }

  const table = dimension === 'topic' ? 'post_topics' : 'post_categories'
  const { data: rows, error: rowsErr } = await supabaseAdmin.from(table).select('*').in('post_id', postIds.slice(0, 500))
  if (rowsErr) throw rowsErr

  const counts = {}
  ;(rows || []).forEach((r) => {
    const label = r.canonical || r.display || r.topic || r.category || r.name
    if (!label) return
    counts[label] = (counts[label] || 0) + 1
  })
  return { period, dimension, breakdown: Object.entries(counts).map(([label, count]) => ({ label, count })) }
}

export async function getReactionsBreakdown(supabaseAdmin, userId, { period = '30d' } = {}) {
  const hours = periodHours(period)
  const fromISO = new Date(Date.now() - hours * 3600000).toISOString()
  const { data, error } = await supabaseAdmin.from('posts')
    .select('reactions, likes').eq('user_id', userId).gte('fecha_post', fromISO)
  if (error) throw error

  const counts = {}
  ;(data || []).forEach((p) => {
    if (Array.isArray(p.reactions)) {
      p.reactions.forEach((r) => { counts[r.type] = (counts[r.type] || 0) + (r.count || 0) })
    } else if (p.likes) {
      counts.like = (counts.like || 0) + p.likes
    }
  })
  return { period, breakdown: Object.entries(counts).map(([type, count]) => ({ type, count })) }
}

const ENTITY_TABLE = { companies: 'target_companies', people: 'target_people', terms: 'target_search_terms' }

export async function getTopItems(supabaseAdmin, userId, { entity, metric = 'posts', limit = 5 } = {}) {
  const cappedLimit = Math.min(limit, 20)

  if (entity === 'lists') {
    const { data, error } = await supabaseAdmin.from('lists').select('id, name').eq('user_id', userId).order('name').limit(cappedLimit)
    if (error) throw error
    return { entity, metric, items: (data || []).map((l) => ({ label: l.name, value: null })) }
  }

  const table = ENTITY_TABLE[entity]
  if (!table) throw new Error(`Unknown entity: ${entity}`)
  const nameCol = entity === 'terms' ? 'term' : 'name'
  const sourceType = entity === 'companies' ? 'company' : entity === 'people' ? 'person' : 'term'
  const matchKey = entity === 'terms' ? 'search_term' : 'author_name'

  const { data: targets, error: targetsErr } = await supabaseAdmin.from(table)
    .select(`id, ${nameCol}`).eq('user_id', userId).eq('active', true)
  if (targetsErr) throw targetsErr

  const { data: posts, error: postsErr } = await supabaseAdmin.from('posts')
    .select('author_name, search_term, likes, comments, shares, reactions')
    .eq('user_id', userId).eq('source_type', sourceType)
  if (postsErr) throw postsErr

  const totals = {}
  ;(posts || []).forEach((p) => {
    const key = p[matchKey]
    if (!key) return
    if (!totals[key]) totals[key] = { posts: 0, reactions: 0 }
    totals[key].posts += 1
    totals[key].reactions += totalReactions(p)
  })

  const items = (targets || [])
    .map((t) => {
      const label = t[nameCol]
      const bucket = totals[label] || { posts: 0, reactions: 0 }
      return { label, value: metric === 'reactions' ? bucket.reactions : bucket.posts }
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, cappedLimit)

  return { entity, metric, items }
}

export async function getCategoryBreakdown(supabaseAdmin, userId) {
  const { data: categories, error: catErr } = await supabaseAdmin.from('categories').select('id, name').eq('user_id', userId)
  if (catErr) throw catErr
  const { data: items, error: itemsErr } = await supabaseAdmin.from('category_items').select('category_id, item_type, item_id').eq('user_id', userId)
  if (itemsErr) throw itemsErr

  const nameByCategoryId = Object.fromEntries((categories || []).map((c) => [c.id, c.name]))
  const counts = {}
  ;(items || []).forEach((it) => {
    const label = nameByCategoryId[it.category_id]
    if (!label) return
    counts[label] = (counts[label] || 0) + 1
  })
  return { breakdown: Object.entries(counts).map(([label, item_count]) => ({ label, item_count })) }
}

export const DATA_TOOLS = {
  getOverviewKpis, getActivitySeries, getPostsBreakdown, getReactionsBreakdown, getTopItems, getCategoryBreakdown,
}

const PERIOD_ENUM = { type: 'string', enum: ['24h', '7d', '30d', '90d'] }

export const TOOL_DEFINITIONS = [
  { type: 'function', function: {
    name: 'getOverviewKpis',
    description: 'Totales y variación porcentual vs. el periodo anterior para posts, reacciones, comentarios y shares, más conteos actuales de empresas, personas, términos y listas monitorizadas.',
    parameters: { type: 'object', properties: { period: PERIOD_ENUM }, required: [] },
  } },
  { type: 'function', function: {
    name: 'getActivitySeries',
    description: 'Serie temporal de posts y reacciones para graficar la evolución de actividad.',
    parameters: { type: 'object', properties: { period: PERIOD_ENUM, granularity: { type: 'string', enum: ['day', 'hour'] } }, required: [] },
  } },
  { type: 'function', function: {
    name: 'getPostsBreakdown',
    description: 'Desglose de posts por tipo de contenido, categoría o tema durante un periodo.',
    parameters: { type: 'object', properties: { period: PERIOD_ENUM, dimension: { type: 'string', enum: ['contentType', 'category', 'topic'] } }, required: ['dimension'] },
  } },
  { type: 'function', function: {
    name: 'getReactionsBreakdown',
    description: 'Desglose de reacciones por tipo (like, celebrate, support, etc.) durante un periodo.',
    parameters: { type: 'object', properties: { period: PERIOD_ENUM }, required: [] },
  } },
  { type: 'function', function: {
    name: 'getTopItems',
    description: 'Ranking de empresas, personas, términos o listas por número de posts o reacciones.',
    parameters: { type: 'object', properties: {
      entity: { type: 'string', enum: ['companies', 'people', 'terms', 'lists'] },
      metric: { type: 'string', enum: ['posts', 'reactions'] },
      limit: { type: 'integer', minimum: 1, maximum: 20 },
    }, required: ['entity'] },
  } },
  { type: 'function', function: {
    name: 'getCategoryBreakdown',
    description: 'Número de empresas, personas y términos asignados a cada categoría personalizada del usuario.',
    parameters: { type: 'object', properties: {}, required: [] },
  } },
  { type: 'function', function: {
    name: 'runScopedQuery',
    description: 'Escape acotado de solo lectura para preguntas que no encajan en las tools anteriores. Tabla y columnas deben venir de una whitelist fija; sin joins, sin escritura, límite máximo 100 filas, 90 días de rango.',
    parameters: { type: 'object', properties: {
      table: { type: 'string', enum: ['posts', 'target_companies', 'target_people', 'target_search_terms', 'lists', 'categories'] },
      columns: { type: 'array', items: { type: 'string' } },
      filters: { type: 'array', items: { type: 'object', properties: {
        column: { type: 'string' }, operator: { type: 'string', enum: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'] }, value: {},
      }, required: ['column', 'operator', 'value'] } },
      orderBy: { type: 'object', properties: { column: { type: 'string' }, direction: { type: 'string', enum: ['asc', 'desc'] } } },
      limit: { type: 'integer', minimum: 1, maximum: 100 },
    }, required: ['table'] },
  } },
  { type: 'function', function: {
    name: 'render_blocks',
    description: 'Entrega la respuesta final al usuario como una lista de bloques tipados (text/kpi/chart/table). Debe ser la última llamada del turno; no respondas en texto plano fuera de esta tool.',
    parameters: { type: 'object', properties: {
      blocks: { type: 'array', items: { type: 'object' }, description: 'Bloques con forma { type: "text"|"kpi"|"chart"|"table", ... } — contrato en src/lib/blocks.js.' },
    }, required: ['blocks'] },
  } },
]
