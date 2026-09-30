import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useAssistant } from './useAssistant'

vi.mock('../../supabaseClient', () => ({
  supabase: { auth: { getSession: () => Promise.resolve({ data: { session: { access_token: 'tok' } } }) } },
}))

describe('useAssistant', () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ conversationId: 'c1', blocks: [{ type: 'text', content: 'respuesta' }] }),
    })
  })

  it('appends the user message immediately, then the assistant blocks', async () => {
    const { result } = renderHook(() => useAssistant())

    await act(async () => { await result.current.send('hola') })

    await waitFor(() => expect(result.current.messages).toHaveLength(2))
    expect(result.current.messages[0]).toEqual({ role: 'user', content: 'hola' })
    expect(result.current.messages[1].blocks).toEqual([{ type: 'text', content: 'respuesta' }])
    expect(result.current.sending).toBe(false)
  })

  it('sets an error when the request fails', async () => {
    global.fetch.mockResolvedValueOnce({ ok: false, status: 500 })
    const { result } = renderHook(() => useAssistant())

    await act(async () => { await result.current.send('hola') })

    expect(result.current.error).toMatch('assistant_failed_500')
  })
})
