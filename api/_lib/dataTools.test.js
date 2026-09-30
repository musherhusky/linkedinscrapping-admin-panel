import { describe, it, expect } from 'vitest'
import { getOverviewKpis, getActivitySeries } from './dataTools.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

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
})
