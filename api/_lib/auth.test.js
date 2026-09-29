import { describe, it, expect, vi } from 'vitest'
import { verifyRequestUser, UnauthorizedError } from './auth.js'

function mockSupabaseAdmin(getUserResult) {
  return { auth: { getUser: vi.fn().mockResolvedValue(getUserResult) } }
}

describe('verifyRequestUser', () => {
  it('returns userId for a valid bearer token', async () => {
    const supabaseAdmin = mockSupabaseAdmin({ data: { user: { id: 'user-1' } }, error: null })
    const req = { headers: { authorization: 'Bearer good-token' } }
    const result = await verifyRequestUser(req, { supabaseAdmin })
    expect(result).toEqual({ userId: 'user-1', token: 'good-token' })
    expect(supabaseAdmin.auth.getUser).toHaveBeenCalledWith('good-token')
  })

  it('throws UnauthorizedError when the header is missing', async () => {
    const supabaseAdmin = mockSupabaseAdmin({ data: { user: null }, error: null })
    await expect(verifyRequestUser({ headers: {} }, { supabaseAdmin })).rejects.toThrow(UnauthorizedError)
  })

  it('throws UnauthorizedError when Supabase rejects the token', async () => {
    const supabaseAdmin = mockSupabaseAdmin({ data: { user: null }, error: new Error('invalid') })
    const req = { headers: { authorization: 'Bearer bad-token' } }
    await expect(verifyRequestUser(req, { supabaseAdmin })).rejects.toThrow(UnauthorizedError)
  })
})
