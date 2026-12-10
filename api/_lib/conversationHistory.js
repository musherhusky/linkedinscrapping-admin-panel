const DEFAULT_HISTORY_LIMIT = 20
const FALLBACK_ASSISTANT_TEXT = '[respuesta anterior]'

// Converts one stored `assistant_messages` row into the plain {role, content}
// shape the model expects. `user` rows already store `content` as a plain
// string (as inserted by api/assistant.js). `assistant` rows store the full
// typed blocks array — that's fine for storage/rendering, but it must never
// be fed back to OpenRouter as-is (an unrecognized `blocks` field on a
// history turn is what broke multi-turn conversations), so it's collapsed
// here into a single string: the joined content of any `text` blocks, or a
// generic fallback if the stored turn has no text block at all.
export function rowToChatMessage(row) {
  if (row.role !== 'assistant') {
    return { role: row.role, content: typeof row.content === 'string' ? row.content : String(row.content ?? '') }
  }
  const blocks = Array.isArray(row.content) ? row.content : []
  const text = blocks
    .filter((b) => b && b.type === 'text' && typeof b.content === 'string')
    .map((b) => b.content)
    .join('\n')
  return { role: 'assistant', content: text || FALLBACK_ASSISTANT_TEXT }
}

// Pure reconstruction step: rows -> plain {role, content}[] messages, in
// whatever order they're given (callers are responsible for ordering them
// chronologically before calling this).
export function buildHistoryMessages(rows) {
  return (rows || []).map(rowToChatMessage)
}

// Fetches the most recent `limit` messages for a conversation, oldest-first,
// scoped to both `conversation_id` and `user_id` (defense in depth — the
// caller has already verified the conversation is owned by this user, but
// this keeps the query itself safe even if that check is ever skipped),
// reconstructed into the plain {role, content} shape runAssistantChat/
// OpenRouter expect.
//
// Both rows of one exchange are inserted together and share the same
// `created_at` (DEFAULT now(), the transaction timestamp) with no other
// tiebreaker, so ordering by `created_at` alone is not guaranteed to return
// them user-then-assistant. The secondary `role` sort resolves the tie
// deterministically: 'assistant' < 'user' ascending, which (pre-reverse, in
// this descending-created_at query) puts assistant first within a tied pair
// — and after the reverse below, that becomes the correct user-then-assistant
// order for each exchange.
export async function getConversationHistory(supabaseAdmin, { conversationId, userId, limit = DEFAULT_HISTORY_LIMIT } = {}) {
  const { data, error } = await supabaseAdmin.from('assistant_messages')
    .select('role, content')
    .eq('conversation_id', conversationId)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('role', { ascending: true })
    .limit(limit)
  if (error) throw error

  const chronological = (data || []).slice().reverse()
  return buildHistoryMessages(chronological)
}
