import { describe, it, expect } from 'vitest'
import { rowToChatMessage, buildHistoryMessages, getConversationHistory } from './conversationHistory.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

describe('rowToChatMessage', () => {
  it('passes a user row through as a plain string message', () => {
    expect(rowToChatMessage({ role: 'user', content: 'hola' })).toEqual({ role: 'user', content: 'hola' })
  })

  it('collapses an assistant row into the joined text of its text blocks', () => {
    const row = { role: 'assistant', content: [{ type: 'kpi', label: 'Posts', value: 5 }, { type: 'text', content: 'Tuviste 5 posts.' }] }
    expect(rowToChatMessage(row)).toEqual({ role: 'assistant', content: 'Tuviste 5 posts.' })
  })

  it('joins multiple text blocks', () => {
    const row = { role: 'assistant', content: [{ type: 'text', content: 'Parte uno.' }, { type: 'text', content: 'Parte dos.' }] }
    expect(rowToChatMessage(row)).toEqual({ role: 'assistant', content: 'Parte uno.\nParte dos.' })
  })

  it('falls back to a placeholder when an assistant row has no text block', () => {
    const row = { role: 'assistant', content: [{ type: 'kpi', label: 'Posts', value: 5 }] }
    expect(rowToChatMessage(row)).toEqual({ role: 'assistant', content: '[respuesta anterior]' })
  })

  it('falls back to a placeholder when an assistant row has malformed content', () => {
    expect(rowToChatMessage({ role: 'assistant', content: null })).toEqual({ role: 'assistant', content: '[respuesta anterior]' })
  })
})

describe('buildHistoryMessages', () => {
  it('maps a list of rows in the order given', () => {
    const rows = [
      { role: 'user', content: 'primera pregunta' },
      { role: 'assistant', content: [{ type: 'text', content: 'primera respuesta' }] },
    ]
    expect(buildHistoryMessages(rows)).toEqual([
      { role: 'user', content: 'primera pregunta' },
      { role: 'assistant', content: 'primera respuesta' },
    ])
  })

  it('returns an empty array for no rows', () => {
    expect(buildHistoryMessages([])).toEqual([])
    expect(buildHistoryMessages(undefined)).toEqual([])
  })
})

describe('getConversationHistory', () => {
  it('queries newest-first with a limit, then reconstructs oldest-first plain messages', async () => {
    // The fake DB "returns" rows in descending created_at order, as the real
    // `.order('created_at', { ascending: false })` query would.
    const supabaseAdmin = fakeSupabase({
      assistant_messages: {
        data: [
          { role: 'assistant', content: [{ type: 'text', content: 'segunda respuesta' }] },
          { role: 'user', content: 'segunda pregunta' },
          { role: 'assistant', content: [{ type: 'text', content: 'primera respuesta' }] },
          { role: 'user', content: 'primera pregunta' },
        ],
        error: null,
      },
    })

    const result = await getConversationHistory(supabaseAdmin, { conversationId: 'conv-1', userId: 'user-1' })

    expect(result).toEqual([
      { role: 'user', content: 'primera pregunta' },
      { role: 'assistant', content: 'primera respuesta' },
      { role: 'user', content: 'segunda pregunta' },
      { role: 'assistant', content: 'segunda respuesta' },
    ])

    const builder = supabaseAdmin.builders.assistant_messages[0]
    expect(builder.eq).toHaveBeenCalledWith('conversation_id', 'conv-1')
    expect(builder.eq).toHaveBeenCalledWith('user_id', 'user-1')
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(builder.limit).toHaveBeenCalledWith(20)
  })

  it('breaks created_at ties with a secondary sort on role, so a tied exchange cannot come back out of order', async () => {
    const supabaseAdmin = fakeSupabase({ assistant_messages: { data: [], error: null } })
    await getConversationHistory(supabaseAdmin, { conversationId: 'conv-1', userId: 'user-1' })
    const builder = supabaseAdmin.builders.assistant_messages[0]
    expect(builder.order).toHaveBeenCalledWith('role', { ascending: true })
    // created_at (primary) must be applied before role (secondary) for the
    // tiebreak to mean anything.
    const createdAtCallIndex = builder.order.mock.calls.findIndex(([col]) => col === 'created_at')
    const roleCallIndex = builder.order.mock.calls.findIndex(([col]) => col === 'role')
    expect(createdAtCallIndex).toBeLessThan(roleCallIndex)
  })

  it('respects a custom limit', async () => {
    const supabaseAdmin = fakeSupabase({ assistant_messages: { data: [], error: null } })
    await getConversationHistory(supabaseAdmin, { conversationId: 'conv-1', userId: 'user-1', limit: 5 })
    expect(supabaseAdmin.builders.assistant_messages[0].limit).toHaveBeenCalledWith(5)
  })

  it('throws when the query errors', async () => {
    const supabaseAdmin = fakeSupabase({ assistant_messages: { data: null, error: new Error('boom') } })
    await expect(getConversationHistory(supabaseAdmin, { conversationId: 'conv-1', userId: 'user-1' })).rejects.toThrow('boom')
  })
})
