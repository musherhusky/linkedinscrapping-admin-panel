import { describe, it, expect } from 'vitest'
import { checkRateLimit } from './rateLimit.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

describe('checkRateLimit', () => {
  it('allows the request when under the daily limit', async () => {
    const supabaseAdmin = fakeSupabase({ assistant_messages: { data: [], error: null, count: 10 } })
    expect(await checkRateLimit(supabaseAdmin, 'user-1')).toBe(true)
  })

  it('blocks the request at the daily limit', async () => {
    const supabaseAdmin = fakeSupabase({ assistant_messages: { data: [], error: null, count: 60 } })
    expect(await checkRateLimit(supabaseAdmin, 'user-1')).toBe(false)
  })
})
