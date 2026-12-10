import { verifyRequestUser, UnauthorizedError } from './_lib/auth.js'
import { createSupabaseAdmin } from './_lib/supabaseAdmin.js'
import { createOpenRouterClient, getAssistantModel } from './_lib/openrouterClient.js'
import { runAssistantChat } from './_lib/assistantChat.js'
import { checkRateLimit } from './_lib/rateLimit.js'
import { getConversationHistory } from './_lib/conversationHistory.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return }

  let supabaseAdmin
  try {
    supabaseAdmin = createSupabaseAdmin()
  } catch (err) {
    res.status(500).json({ error: 'server_misconfigured', message: err.message }); return
  }

  let userId
  try {
    ;({ userId } = await verifyRequestUser(req, { supabaseAdmin }))
  } catch (err) {
    if (err instanceof UnauthorizedError) { res.status(401).json({ error: err.message }); return }
    res.status(500).json({ error: 'auth_failed' }); return
  }

  const { text, conversationId: incomingConversationId } = req.body || {}
  if (typeof text !== 'string' || text.trim() === '') {
    res.status(400).json({ error: 'text is required' }); return
  }

  const allowed = await checkRateLimit(supabaseAdmin, userId)
  if (!allowed) { res.status(429).json({ error: 'rate_limited' }); return }

  // The server, not the client, owns conversation history: resolve the real,
  // owned conversationId first, then rebuild the message array from the
  // persisted rows. This is what stops a client from smuggling arbitrary
  // fake system/tool turns (or an unbounded history) into the model call.
  let conversationId = incomingConversationId || null
  if (conversationId) {
    const { data: owned } = await supabaseAdmin.from('assistant_conversations')
      .select('id').eq('id', conversationId).eq('user_id', userId).maybeSingle()
    if (!owned) conversationId = null
  }

  let priorMessages = []
  if (conversationId) {
    try {
      priorMessages = await getConversationHistory(supabaseAdmin, { conversationId, userId })
    } catch (err) {
      res.status(500).json({ error: 'history_failed', message: err.message }); return
    }
  }

  const messages = [...priorMessages, { role: 'user', content: text }]

  let result
  try {
    result = await runAssistantChat({
      userId, messages, supabaseAdmin,
      openrouter: createOpenRouterClient(), model: getAssistantModel(),
    })
  } catch (err) {
    res.status(500).json({ error: 'assistant_failed', message: err.message }); return
  }

  if (!conversationId) {
    const { data, error } = await supabaseAdmin.from('assistant_conversations').insert({ user_id: userId }).select('id').single()
    if (error) { res.status(500).json({ error: 'conversation_failed' }); return }
    conversationId = data.id
  }

  const { error: persistError } = await supabaseAdmin.from('assistant_messages').insert([
    { conversation_id: conversationId, user_id: userId, role: 'user', content: text, model: null, tools_used: null },
    { conversation_id: conversationId, user_id: userId, role: 'assistant', content: result.blocks, model: result.model, tools_used: result.toolsUsed },
  ])
  if (persistError) {
    // Don't fail the response over a persistence hiccup — the user already has their
    // answer. Log so the miss is visible in Vercel's function logs instead of silent.
    console.error('[api/assistant] failed to persist messages:', persistError.message)
  }

  res.status(200).json({ conversationId, blocks: result.blocks })
}
