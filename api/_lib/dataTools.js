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
    if (Array.isArray(p.reactions) && p.reactions.length > 0) {
      p.reactions.forEach((r) => { counts[r.type] = (counts[r.type] || 0) + (r.count || 0) })
    } else if (p.likes) {
      counts.like = (counts.like || 0) + p.likes
    }
  })
  return { period, breakdown: Object.entries(counts).map(([type, count]) => ({ type, count })) }
}
