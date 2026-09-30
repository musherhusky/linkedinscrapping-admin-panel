import { describe, it, expect, vi } from 'vitest'
import { runAssistantChat } from './assistantChat.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

function toolCallCompletion(name, args) {
  return { choices: [{ message: { role: 'assistant', tool_calls: [
    { id: 'call_1', function: { name, arguments: JSON.stringify(args) } },
  ] } }] }
}
function textCompletion(content) {
  return { choices: [{ message: { role: 'assistant', content, tool_calls: undefined } }] }
}

describe('runAssistantChat', () => {
  it('executes a data tool then terminates on render_blocks', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: [{ data: [{ likes: 1, comments: 0, shares: 0, reactions: null }], error: null }, { data: [], error: null }],
      target_companies: { data: [], error: null, count: 0 },
      target_people: { data: [], error: null, count: 0 },
      target_search_terms: { data: [], error: null, count: 0 },
      lists: { data: [], error: null, count: 0 },
    })
    const create = vi.fn()
      .mockResolvedValueOnce(toolCallCompletion('getOverviewKpis', { period: '7d' }))
      .mockResolvedValueOnce(toolCallCompletion('render_blocks', { blocks: [{ type: 'text', content: 'Tuviste 1 post.' }] }))
    const openrouter = { chat: { completions: { create } } }

    const result = await runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: '¿Cuántos posts tuve?' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })

    expect(result.blocks).toEqual([{ type: 'text', content: 'Tuviste 1 post.' }])
    expect(result.toolsUsed).toHaveLength(1)
    expect(result.toolsUsed[0].tool).toBe('getOverviewKpis')
    expect(create).toHaveBeenCalledTimes(2)
  })

  it('accepts a direct text answer with no tool calls', async () => {
    const supabaseAdmin = fakeSupabase({})
    const create = vi.fn().mockResolvedValueOnce(textCompletion('Hola, ¿en qué te ayudo?'))
    const openrouter = { chat: { completions: { create } } }

    const result = await runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: 'hola' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })

    expect(result.blocks).toEqual([{ type: 'text', content: 'Hola, ¿en qué te ayudo?' }])
  })

  it('falls back after the max iteration count without ever calling render_blocks', async () => {
    const supabaseAdmin = fakeSupabase({ categories: { data: [], error: null }, category_items: { data: [], error: null } })
    const create = vi.fn().mockResolvedValue(toolCallCompletion('getCategoryBreakdown', {}))
    const openrouter = { chat: { completions: { create } } }

    const result = await runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: '?' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })

    expect(create).toHaveBeenCalledTimes(6)
    expect(result.blocks[0].type).toBe('text')
  })

  it('records a tool error without throwing, and lets the model see it', async () => {
    const supabaseAdmin = fakeSupabase({})
    const create = vi.fn()
      .mockResolvedValueOnce(toolCallCompletion('getTopItems', { entity: 'unknown-entity' }))
      .mockResolvedValueOnce(toolCallCompletion('render_blocks', { blocks: [{ type: 'text', content: 'No pude calcular eso.' }] }))
    const openrouter = { chat: { completions: { create } } }

    const result = await runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: 'top items?' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })

    expect(result.toolsUsed[0].result.error).toMatch(/Unknown entity/)
  })

  it('does not crash on malformed JSON in a tool call\'s arguments, and can still terminate via render_blocks afterward', async () => {
    const supabaseAdmin = fakeSupabase({})
    const malformedArgsCompletion = {
      choices: [{ message: { role: 'assistant', tool_calls: [
        { id: 'call_1', function: { name: 'getOverviewKpis', arguments: '{invalid' } },
      ] } }],
    }
    const create = vi.fn()
      .mockResolvedValueOnce(malformedArgsCompletion)
      .mockResolvedValueOnce(toolCallCompletion('render_blocks', { blocks: [{ type: 'text', content: 'No pude leer esos argumentos.' }] }))
    const openrouter = { chat: { completions: { create } } }

    const result = await runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: 'kpis?' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })

    expect(create).toHaveBeenCalledTimes(2)
    expect(result.toolsUsed).toHaveLength(1)
    expect(result.toolsUsed[0].tool).toBe('getOverviewKpis')
    expect(result.toolsUsed[0].result.error).toBeTruthy()
    expect(result.blocks).toEqual([{ type: 'text', content: 'No pude leer esos argumentos.' }])
  })

  it('resolves with the generic fallback when render_blocks itself receives malformed JSON arguments', async () => {
    const supabaseAdmin = fakeSupabase({})
    const malformedRenderCompletion = {
      choices: [{ message: { role: 'assistant', tool_calls: [
        { id: 'call_1', function: { name: 'render_blocks', arguments: '{not valid json' } },
      ] } }],
    }
    const create = vi.fn().mockResolvedValueOnce(malformedRenderCompletion)
    const openrouter = { chat: { completions: { create } } }

    await expect(runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: 'hola' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })).resolves.toEqual({
      blocks: [{ type: 'text', content: 'No pude completar la respuesta, intenta reformular la pregunta.' }],
      toolsUsed: [],
      model: 'test-model',
    })
  })

  it('short-circuits on render_blocks even when the same message also contains another tool call, without executing it', async () => {
    const supabaseAdmin = fakeSupabase({})
    const mixedCompletion = {
      choices: [{ message: { role: 'assistant', tool_calls: [
        { id: 'call_1', function: { name: 'getOverviewKpis', arguments: JSON.stringify({ period: '7d' }) } },
        { id: 'call_2', function: { name: 'render_blocks', arguments: JSON.stringify({ blocks: [{ type: 'text', content: 'Listo.' }] }) } },
      ] } }],
    }
    const create = vi.fn().mockResolvedValueOnce(mixedCompletion)
    const openrouter = { chat: { completions: { create } } }

    const result = await runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: '¿Cuántos posts tuve?' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })

    expect(create).toHaveBeenCalledTimes(1)
    expect(result.toolsUsed).toEqual([])
    expect(result.blocks).toEqual([{ type: 'text', content: 'Listo.' }])
  })
})
