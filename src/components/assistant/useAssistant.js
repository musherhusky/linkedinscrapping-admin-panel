import { useState, useCallback } from 'react'
import { supabase } from '../../supabaseClient'

export function useAssistant() {
  const [messages, setMessages] = useState([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [conversationId, setConversationId] = useState(null)

  const send = useCallback(async (text) => {
    setError(null)
    const userMessage = { role: 'user', content: text }
    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    setSending(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ messages: nextMessages, conversationId }),
      })
      if (!res.ok) throw new Error(`assistant_failed_${res.status}`)
      const data = await res.json()
      setConversationId(data.conversationId)
      setMessages((prev) => [...prev, { role: 'assistant', blocks: data.blocks }])
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }, [messages, conversationId])

  return { messages, send, sending, error }
}
