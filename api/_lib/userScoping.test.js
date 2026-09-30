import { describe, it, expect } from 'vitest'
import {
  getOverviewKpis, getActivitySeries, getPostsBreakdown, getReactionsBreakdown, getTopItems, getCategoryBreakdown,
} from './dataTools.js'
import { runScopedQuery } from './scopedQuery.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

// Every dataTool/runScopedQuery call goes through `supabaseAdmin`, the
// service-role client — it bypasses RLS entirely. The ONLY thing standing
// between one user's data and another's is that every query against a
// per-user table calls `.eq('user_id', userId)`. This suite is a mechanical
// guardrail against that discipline slipping: it doesn't re-check business
// logic (dataTools.test.js/scopedQuery.test.js already do), it only asserts
// that every table this code touches gets filtered by the calling user.
//
// `post_topics`/`post_categories` have no `user_id` column of their own (see
// getPostsBreakdown) — they're scoped transitively, via post ids that were
// already pulled from a user-filtered `posts` query. That's covered by its
// own test below, not by the blanket assertion.
const TRANSITIVELY_SCOPED_TABLES = new Set(['post_topics', 'post_categories'])

function assertEveryQueryScopedToUser(supabaseAdmin, userId) {
  const tables = Object.keys(supabaseAdmin.builders)
  expect(tables.length, 'expected at least one table to have been queried').toBeGreaterThan(0)
  for (const table of tables) {
    if (TRANSITIVELY_SCOPED_TABLES.has(table)) continue
    for (const builder of supabaseAdmin.builders[table]) {
      const scoped = builder.eq.mock.calls.some(([col, val]) => col === 'user_id' && val === userId)
      expect(scoped, `query against "${table}" was not scoped by .eq('user_id', '${userId}')`).toBe(true)
    }
  }
}

describe('user-scoping contract: every real query is filtered by the calling user', () => {
  it('getOverviewKpis', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: [{ data: [], error: null }, { data: [], error: null }],
      target_companies: { data: [], error: null, count: 0 },
      target_people: { data: [], error: null, count: 0 },
      target_search_terms: { data: [], error: null, count: 0 },
      lists: { data: [], error: null, count: 0 },
    })
    await getOverviewKpis(supabaseAdmin, 'user-1', {})
    assertEveryQueryScopedToUser(supabaseAdmin, 'user-1')
  })

  it('getActivitySeries', async () => {
    const supabaseAdmin = fakeSupabase({ posts: { data: [], error: null } })
    await getActivitySeries(supabaseAdmin, 'user-1', {})
    assertEveryQueryScopedToUser(supabaseAdmin, 'user-1')
  })

  it('getPostsBreakdown — contentType dimension (single table)', async () => {
    const supabaseAdmin = fakeSupabase({ posts: { data: [], error: null } })
    await getPostsBreakdown(supabaseAdmin, 'user-1', { dimension: 'contentType' })
    assertEveryQueryScopedToUser(supabaseAdmin, 'user-1')
  })

  it('getPostsBreakdown — category dimension (posts query must still be scoped)', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: { data: [{ id: 'p1' }], error: null },
      post_categories: { data: [], error: null },
    })
    await getPostsBreakdown(supabaseAdmin, 'user-1', { dimension: 'category' })
    assertEveryQueryScopedToUser(supabaseAdmin, 'user-1')
  })

  it('getReactionsBreakdown', async () => {
    const supabaseAdmin = fakeSupabase({ posts: { data: [], error: null } })
    await getReactionsBreakdown(supabaseAdmin, 'user-1', {})
    assertEveryQueryScopedToUser(supabaseAdmin, 'user-1')
  })

  it('getTopItems — companies (target table + posts join)', async () => {
    const supabaseAdmin = fakeSupabase({
      target_companies: { data: [], error: null },
      posts: { data: [], error: null },
    })
    await getTopItems(supabaseAdmin, 'user-1', { entity: 'companies' })
    assertEveryQueryScopedToUser(supabaseAdmin, 'user-1')
  })

  it('getTopItems — lists (its own branch, no posts join)', async () => {
    const supabaseAdmin = fakeSupabase({ lists: { data: [], error: null } })
    await getTopItems(supabaseAdmin, 'user-1', { entity: 'lists' })
    assertEveryQueryScopedToUser(supabaseAdmin, 'user-1')
  })

  it('getCategoryBreakdown', async () => {
    const supabaseAdmin = fakeSupabase({
      categories: { data: [], error: null },
      category_items: { data: [], error: null },
    })
    await getCategoryBreakdown(supabaseAdmin, 'user-1')
    assertEveryQueryScopedToUser(supabaseAdmin, 'user-1')
  })

  it('runScopedQuery, for every whitelisted table', async () => {
    const tables = ['posts', 'target_companies', 'target_people', 'target_search_terms', 'lists', 'categories']
    for (const table of tables) {
      const supabaseAdmin = fakeSupabase({ [table]: { data: [], error: null } })
      await runScopedQuery(supabaseAdmin, 'user-1', { table })
      assertEveryQueryScopedToUser(supabaseAdmin, 'user-1')
    }
  })
})

describe('transitive scoping: post_topics/post_categories can only ever be asked about the caller\'s own post ids', () => {
  it('getPostsBreakdown only requests post_categories rows for ids drawn from the user-scoped posts query', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: { data: [{ id: 'p1' }, { id: 'p2' }], error: null },
      post_categories: { data: [], error: null },
    })
    await getPostsBreakdown(supabaseAdmin, 'user-1', { dimension: 'category' })

    // fakeSupabase's .in() is a no-op stub — it can't prove Postgres itself
    // would exclude another user's rows, since it doesn't filter fixture
    // data by the ids passed in. What this DOES prove: the application code
    // never asks post_categories for any id beyond the ones it just pulled
    // from THIS user's own posts — there is no path for a stray or
    // attacker-supplied post_id to reach this query.
    const inCall = supabaseAdmin.builders.post_categories[0].in.mock.calls[0]
    expect(inCall).toEqual(['post_id', ['p1', 'p2']])
  })
})
