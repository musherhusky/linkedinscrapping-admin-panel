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

  it('sends only { text, conversationId } on the wire, even on a second turn', async () => {
    const { result } = renderHook(() => useAssistant())

    await act(async () => { await result.current.send('hola') })
    await act(async () => { await result.current.send('y ahora?') })

    expect(global.fetch).toHaveBeenCalledTimes(2)
    const firstBody = JSON.parse(global.fetch.mock.calls[0][1].body)
    const secondBody = JSON.parse(global.fetch.mock.calls[1][1].body)
    expect(firstBody).toEqual({ text: 'hola', conversationId: null })
    // The second turn must NOT carry the full local message history (including
    // the content-less assistant `{ role, blocks }` turn) over the wire — only
    // the new text and the conversationId the server handed back.
    expect(secondBody).toEqual({ text: 'y ahora?', conversationId: 'c1' })
    expect(secondBody.messages).toBeUndefined()

    await waitFor(() => expect(result.current.messages).toHaveLength(4))
  })
})
