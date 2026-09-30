import { verifyRequestUser, UnauthorizedError } from './_lib/auth.js'
import { createSupabaseAdmin } from './_lib/supabaseAdmin.js'
import { createOpenRouterClient, getAssistantModel } from './_lib/openrouterClient.js'
import { runAssistantChat } from './_lib/assistantChat.js'
import { checkRateLimit } from './_lib/rateLimit.js'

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

  const { messages, conversationId: incomingConversationId } = req.body || {}
  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'messages is required' }); return
  }

  const allowed = await checkRateLimit(supabaseAdmin, userId)
  if (!allowed) { res.status(429).json({ error: 'rate_limited' }); return }

  let result
  try {
    result = await runAssistantChat({
      userId, messages, supabaseAdmin,
      openrouter: createOpenRouterClient(), model: getAssistantModel(),
    })
  } catch (err) {
    res.status(500).json({ error: 'assistant_failed', message: err.message }); return
  }

  let conversationId = incomingConversationId
  if (conversationId) {
    const { data: owned } = await supabaseAdmin.from('assistant_conversations')
      .select('id').eq('id', conversationId).eq('user_id', userId).maybeSingle()
    if (!owned) conversationId = null
  }
  if (!conversationId) {
    const { data, error } = await supabaseAdmin.from('assistant_conversations').insert({ user_id: userId }).select('id').single()
    if (error) { res.status(500).json({ error: 'conversation_failed' }); return }
    conversationId = data.id
  }

  const lastUserMessage = messages[messages.length - 1]
  const { error: persistError } = await supabaseAdmin.from('assistant_messages').insert([
    { conversation_id: conversationId, user_id: userId, role: 'user', content: lastUserMessage.content, model: null, tools_used: null },
    { conversation_id: conversationId, user_id: userId, role: 'assistant', content: result.blocks, model: result.model, tools_used: result.toolsUsed },
  ])
  if (persistError) {
    // Don't fail the response over a persistence hiccup — the user already has their
    // answer. Log so the miss is visible in Vercel's function logs instead of silent.
    console.error('[api/assistant] failed to persist messages:', persistError.message)
  }

  res.status(200).json({ conversationId, blocks: result.blocks })
}
