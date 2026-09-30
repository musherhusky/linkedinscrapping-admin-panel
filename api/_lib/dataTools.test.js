import { describe, it, expect } from 'vitest'
import { getOverviewKpis, getActivitySeries } from './dataTools.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'
import { getPostsBreakdown, getReactionsBreakdown } from './dataTools.js'
import { getTopItems, getCategoryBreakdown, DATA_TOOLS, TOOL_DEFINITIONS } from './dataTools.js'

describe('getOverviewKpis', () => {
  it('computes counts and period-over-period deltas', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: [
        { data: [
          { likes: 5, comments: 2, shares: 1, reactions: [{ type: 'like', count: 5 }] },
          { likes: 3, comments: 0, shares: 0, reactions: null },
        ], error: null },
        { data: [
          { likes: 10, comments: 4, shares: 2, reactions: null },
        ], error: null },
      ],
      target_companies: { data: [], error: null, count: 3 },
      target_people: { data: [], error: null, count: 2 },
      target_search_terms: { data: [], error: null, count: 5 },
      lists: { data: [], error: null, count: 1 },
    })

    const result = await getOverviewKpis(supabaseAdmin, 'user-1', { period: '30d' })

    expect(result.posts_count).toBe(2)
    expect(result.posts_change).toBe(100)
    expect(result.reactions_total).toBe(8)
    expect(result.comments_count).toBe(2)
    expect(result.shares_count).toBe(1)
    expect(result.companies_count).toBe(3)
    expect(result.people_count).toBe(2)
    expect(result.terms_count).toBe(5)
    expect(result.lists_count).toBe(1)
  })

  it('rejects when a target-count query errors', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: [
        { data: [], error: null },
        { data: [], error: null },
      ],
      target_companies: { data: null, error: new Error('boom'), count: null },
      target_people: { data: [], error: null, count: 2 },
      target_search_terms: { data: [], error: null, count: 5 },
      lists: { data: [], error: null, count: 1 },
    })

    await expect(getOverviewKpis(supabaseAdmin, 'user-1', { period: '30d' })).rejects.toThrow('boom')
  })
})

describe('getActivitySeries', () => {
  it('buckets posts into a 7-day series', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: {
        data: [
          { fecha_post: '2026-09-22T10:00:00Z', likes: 1, comments: 0, shares: 0, reactions: null },
          { fecha_post: '2026-09-23T10:00:00Z', likes: 2, comments: 0, shares: 0, reactions: null },
        ],
        error: null,
      },
    })
    const result = await getActivitySeries(supabaseAdmin, 'user-1', { period: '7d', granularity: 'day' })
    expect(result.granularity).toBe('day')
    expect(result.series).toHaveLength(7)
    expect(result.series.reduce((s, b) => s + b.posts, 0)).toBe(2)
  })

  it('labels the Sunday bucket "Dom", not "Lun" (getDay()=0 is Sunday)', async () => {
    // Build a fecha_post that is a Sunday in local time (round-trips through
    // toISOString()/new Date() consistently regardless of the runner's
    // timezone, since both the fixture and buildActivitySeries interpret the
    // same instant via local getDay()).
    const sunday = new Date()
    sunday.setHours(12, 0, 0, 0)
    sunday.setDate(sunday.getDate() + ((7 - sunday.getDay()) % 7))

    const supabaseAdmin = fakeSupabase({
      posts: {
        data: [
          { fecha_post: sunday.toISOString(), likes: 1, comments: 0, shares: 0, reactions: null },
        ],
        error: null,
      },
    })
    const result = await getActivitySeries(supabaseAdmin, 'user-1', { period: '7d', granularity: 'day' })
    const domBucket = result.series.find((b) => b.day === 'Dom')
    expect(domBucket).toBeDefined()
    expect(domBucket.posts).toBe(1)
  })
})

describe('getPostsBreakdown', () => {
  it('breaks down by content type', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: { data: [{ id: 'p1', content_type: ['image'] }, { id: 'p2', content_type: ['image', 'video'] }], error: null },
    })
    const result = await getPostsBreakdown(supabaseAdmin, 'user-1', { period: '30d', dimension: 'contentType' })
    expect(result.breakdown).toEqual(expect.arrayContaining([
      { label: 'image', count: 2 },
      { label: 'video', count: 1 },
    ]))
  })

  it('breaks down by category, falling back across label columns', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: { data: [{ id: 'p1' }, { id: 'p2' }], error: null },
      post_categories: { data: [{ post_id: 'p1', category: 'IA' }, { post_id: 'p2', category: 'IA' }], error: null },
    })
    const result = await getPostsBreakdown(supabaseAdmin, 'user-1', { period: '30d', dimension: 'category' })
    expect(result.breakdown).toEqual([{ label: 'IA', count: 2 }])
  })
})

describe('getReactionsBreakdown', () => {
  it('sums reaction counts by type, falling back to likes', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: { data: [
        { reactions: [{ type: 'like', count: 3 }, { type: 'celebrate', count: 1 }] },
        { reactions: null, likes: 4 },
      ], error: null },
    })
    const result = await getReactionsBreakdown(supabaseAdmin, 'user-1', { period: '30d' })
    expect(result.breakdown).toEqual(expect.arrayContaining([
      { type: 'like', count: 7 },
      { type: 'celebrate', count: 1 },
    ]))
  })

  it('does not fall back to likes when reactions is an empty array', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: { data: [
        { reactions: [], likes: 4 },
      ], error: null },
    })
    const result = await getReactionsBreakdown(supabaseAdmin, 'user-1', { period: '30d' })
    expect(result.breakdown).toEqual([])
  })
})

describe('getTopItems', () => {
  it('ranks companies by post count', async () => {
    const supabaseAdmin = fakeSupabase({
      target_companies: { data: [{ id: 'c1', name: 'Acme' }, { id: 'c2', name: 'Globex' }], error: null },
      posts: { data: [
        { author_name: 'Acme', search_term: null, likes: 1, comments: 0, shares: 0, reactions: null },
        { author_name: 'Acme', search_term: null, likes: 1, comments: 0, shares: 0, reactions: null },
        { author_name: 'Globex', search_term: null, likes: 1, comments: 0, shares: 0, reactions: null },
      ], error: null },
    })
    const result = await getTopItems(supabaseAdmin, 'user-1', { entity: 'companies', metric: 'posts', limit: 5 })
    expect(result.items).toEqual([{ label: 'Acme', value: 2 }, { label: 'Globex', value: 1 }])
  })

  it('rejects when the targets query errors', async () => {
    const supabaseAdmin = fakeSupabase({ target_companies: { data: null, error: new Error('boom') } })
    await expect(getTopItems(supabaseAdmin, 'user-1', { entity: 'companies' })).rejects.toThrow('boom')
  })
})

describe('getCategoryBreakdown', () => {
  it('counts items assigned to each category', async () => {
    const supabaseAdmin = fakeSupabase({
      categories: { data: [{ id: 'cat1', name: 'Clientes' }], error: null },
      category_items: { data: [
        { category_id: 'cat1', item_type: 'company', item_id: 'c1' },
        { category_id: 'cat1', item_type: 'person', item_id: 'p1' },
      ], error: null },
    })
    const result = await getCategoryBreakdown(supabaseAdmin, 'user-1')
    expect(result.breakdown).toEqual([{ label: 'Clientes', item_count: 2 }])
  })

  it('rejects when the categories query errors', async () => {
    const supabaseAdmin = fakeSupabase({ categories: { data: null, error: new Error('boom') } })
    await expect(getCategoryBreakdown(supabaseAdmin, 'user-1')).rejects.toThrow('boom')
  })
})

describe('TOOL_DEFINITIONS', () => {
  it('has one entry per data tool plus the terminal render_blocks tool, in order', () => {
    const names = TOOL_DEFINITIONS.map((t) => t.function.name)
    expect(names).toEqual([...Object.keys(DATA_TOOLS), 'runScopedQuery', 'render_blocks'])
  })
})
