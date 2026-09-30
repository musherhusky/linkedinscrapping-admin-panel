import { describe, it, expect, vi } from 'vitest'
import { getOrGenerateInsight } from './insights.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

describe('getOrGenerateInsight', () => {
  it('returns the cached row without calling the model', async () => {
    const cachedBlocks = [{ type: 'text', content: 'ya generado' }]
    const supabaseAdmin = fakeSupabase({ insights: { data: { blocks: cachedBlocks }, error: null } })
    const create = vi.fn()
    const openrouter = { chat: { completions: { create } } }

    const result = await getOrGenerateInsight({ userId: 'user-1', date: '2026-09-29', supabaseAdmin, openrouter, model: 'test-model' })

    expect(result).toEqual({ blocks: cachedBlocks, cached: true })
    expect(create).not.toHaveBeenCalled()
  })

  it('generates, persists and returns a fresh insight on a cache miss', async () => {
    const supabaseAdmin = fakeSupabase({
      insights: [{ data: null, error: null }, { data: null, error: null }],
      posts: [{ data: [{ likes: 1, comments: 0, shares: 0, reactions: null, fecha_post: '2026-09-28T10:00:00Z' }], error: null }, { data: [], error: null }],
      target_companies: { data: [], error: null, count: 0 },
      target_people: { data: [], error: null, count: 0 },
      target_search_terms: { data: [], error: null, count: 0 },
      lists: { data: [], error: null, count: 0 },
    })
    const create = vi.fn().mockResolvedValue({ choices: [{ message: { content: 'Tuviste 1 post esta semana.' } }] })
    const openrouter = { chat: { completions: { create } } }

    const result = await getOrGenerateInsight({ userId: 'user-1', date: '2026-09-29', supabaseAdmin, openrouter, model: 'test-model' })

    expect(result.cached).toBe(false)
    expect(result.blocks[0]).toEqual({ type: 'text', content: 'Tuviste 1 post esta semana.' })
    expect(create).toHaveBeenCalledTimes(1)
    // first .from('insights') call is the maybeSingle() cache check, second is the upsert
    expect(supabaseAdmin.builders.insights[1].upsert).toHaveBeenCalledWith(
      { user_id: 'user-1', date: '2026-09-29', blocks: result.blocks },
      { onConflict: 'user_id,date', ignoreDuplicates: true },
    )
  })
})
