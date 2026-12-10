import { describe, it, expect } from 'vitest'
import { runScopedQuery, ScopedQueryError } from './scopedQuery.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

describe('runScopedQuery', () => {
  it('runs a whitelisted query and always injects user_id', async () => {
    const supabaseAdmin = fakeSupabase({ posts: { data: [{ id: 'p1' }], error: null } })
    const result = await runScopedQuery(supabaseAdmin, 'user-1', { table: 'posts', columns: ['id'] })
    expect(result).toEqual({ table: 'posts', rows: [{ id: 'p1' }] })
    expect(supabaseAdmin.builders.posts[0].eq).toHaveBeenCalledWith('user_id', 'user-1')
  })

  it('rejects a table outside the whitelist', async () => {
    const supabaseAdmin = fakeSupabase({})
    await expect(runScopedQuery(supabaseAdmin, 'user-1', { table: 'auth_users', columns: ['id'] }))
      .rejects.toThrow(ScopedQueryError)
  })

  it('rejects a column outside the whitelist', async () => {
    const supabaseAdmin = fakeSupabase({})
    await expect(runScopedQuery(supabaseAdmin, 'user-1', { table: 'posts', columns: ['secret_column'] }))
      .rejects.toThrow(ScopedQueryError)
  })

  it('rejects an operator outside the whitelist', async () => {
    const supabaseAdmin = fakeSupabase({})
    await expect(runScopedQuery(supabaseAdmin, 'user-1', {
      table: 'posts', columns: ['id'], filters: [{ column: 'id', operator: 'raw_sql', value: '1=1' }],
    })).rejects.toThrow(ScopedQueryError)
  })

  it('caps limit at the maximum allowed', async () => {
    const supabaseAdmin = fakeSupabase({ posts: { data: [], error: null } })
    await runScopedQuery(supabaseAdmin, 'user-1', { table: 'posts', columns: ['id'], limit: 9999 })
    expect(supabaseAdmin.builders.posts[0].limit).toHaveBeenCalledWith(100)
  })

  it('applies a 90-day date-range floor on posts (fecha_post)', async () => {
    const supabaseAdmin = fakeSupabase({ posts: { data: [], error: null } })
    await runScopedQuery(supabaseAdmin, 'user-1', { table: 'posts', columns: ['id'] })
    const gteCall = supabaseAdmin.builders.posts[0].gte.mock.calls.find(([col]) => col === 'fecha_post')
    expect(gteCall).toBeDefined()
    const minDate = new Date(gteCall[1])
    const daysAgo = (Date.now() - minDate.getTime()) / 86400000
    expect(daysAgo).toBeGreaterThan(89)
    expect(daysAgo).toBeLessThan(91)
  })

  it('does NOT date-cap a non-posts table, even though it has a created_at column', async () => {
    const supabaseAdmin = fakeSupabase({
      target_companies: { data: [{ id: 'c1', name: 'Ancient Co', created_at: '2010-01-01T00:00:00Z' }], error: null },
    })
    const result = await runScopedQuery(supabaseAdmin, 'user-1', { table: 'target_companies', columns: ['id', 'name', 'created_at'] })
    expect(result.rows).toEqual([{ id: 'c1', name: 'Ancient Co', created_at: '2010-01-01T00:00:00Z' }])
    expect(supabaseAdmin.builders.target_companies[0].gte).not.toHaveBeenCalled()
  })

  it('falls back to the default limit when given a negative limit', async () => {
    const supabaseAdmin = fakeSupabase({ posts: { data: [], error: null } })
    await runScopedQuery(supabaseAdmin, 'user-1', { table: 'posts', columns: ['id'], limit: -5 })
    expect(supabaseAdmin.builders.posts[0].limit).toHaveBeenCalledWith(20)
  })

  it('falls back to the default limit when given a zero limit', async () => {
    const supabaseAdmin = fakeSupabase({ posts: { data: [], error: null } })
    await runScopedQuery(supabaseAdmin, 'user-1', { table: 'posts', columns: ['id'], limit: 0 })
    expect(supabaseAdmin.builders.posts[0].limit).toHaveBeenCalledWith(20)
  })

  it('rejects a filter column outside the whitelist even when columns are otherwise valid', async () => {
    const supabaseAdmin = fakeSupabase({})
    await expect(runScopedQuery(supabaseAdmin, 'user-1', {
      table: 'posts', columns: ['id'], filters: [{ column: 'secret_column', operator: 'eq', value: 1 }],
    })).rejects.toThrow(ScopedQueryError)
  })

  it('rejects an orderBy column outside the whitelist', async () => {
    const supabaseAdmin = fakeSupabase({})
    await expect(runScopedQuery(supabaseAdmin, 'user-1', {
      table: 'posts', columns: ['id'], orderBy: { column: 'secret_column' },
    })).rejects.toThrow(ScopedQueryError)
  })

  it('never calls the query builder when a whitelist check fails', async () => {
    const supabaseAdmin = fakeSupabase({})
    await expect(runScopedQuery(supabaseAdmin, 'user-1', { table: 'auth_users', columns: ['id'] }))
      .rejects.toThrow(ScopedQueryError)
    expect(supabaseAdmin.from).not.toHaveBeenCalled()
  })
})
