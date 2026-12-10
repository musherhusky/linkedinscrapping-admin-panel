import { DATA_TOOLS, TOOL_DEFINITIONS } from './dataTools.js'
import { runScopedQuery } from './scopedQuery.js'
import { isValidBlock } from '../../src/lib/blocks.js'

const MAX_TOOL_ITERATIONS = 6
const FALLBACK_BLOCK = { type: 'text', content: 'No pude completar la respuesta, intenta reformular la pregunta.' }
const SYSTEM_PROMPT = 'Eres el asistente de BusinessClipping. Respondes preguntas sobre la actividad de LinkedIn del usuario usando exclusivamente las tools disponibles (nunca inventes cifras). Cuando tengas la respuesta final, LLAMA a render_blocks con un array de bloques: siempre un bloque {type:"text"} con el resumen en español, y opcionalmente bloques {type:"kpi"} y {type:"chart"} con los datos relevantes. No respondas en texto plano fuera de render_blocks salvo un saludo simple sin datos.'

async function executeTool(name, args, { supabaseAdmin, userId }) {
  if (name === 'runScopedQuery') return runScopedQuery(supabaseAdmin, userId, args)
  const fn = DATA_TOOLS[name]
  if (!fn) throw new Error(`Unknown tool: ${name}`)
  return fn(supabaseAdmin, userId, args)
}

export async function runAssistantChat({ userId, messages, openrouter, model, supabaseAdmin }) {
  const history = [{ role: 'system', content: SYSTEM_PROMPT }, ...messages]
  const toolsUsed = []

  for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
    const completion = await openrouter.chat.completions.create({ model, messages: history, tools: TOOL_DEFINITIONS })
    const msg = completion.choices[0].message
    history.push(msg)

    const renderCall = (msg.tool_calls || []).find((c) => c.function.name === 'render_blocks')
    if (renderCall) {
      try {
        const args = JSON.parse(renderCall.function.arguments)
        return { blocks: (args.blocks || []).filter(isValidBlock), toolsUsed, model }
      } catch {
        return { blocks: [FALLBACK_BLOCK], toolsUsed, model }
      }
    }

    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      return { blocks: [{ type: 'text', content: msg.content || '' }], toolsUsed, model }
    }

    for (const call of msg.tool_calls) {
      let result
      let isError = false
      let args
      try {
        args = call.function.arguments ? JSON.parse(call.function.arguments) : {}
        result = await executeTool(call.function.name, args, { supabaseAdmin, userId })
      } catch (err) {
        args = args ?? call.function.arguments
        result = { error: err.message }
        isError = true
      }
      toolsUsed.push({ tool: call.function.name, args, result })
      history.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result), ...(isError ? { is_error: true } : {}) })
    }
  }

  return { blocks: [FALLBACK_BLOCK], toolsUsed, model }
}
