import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '../supabaseClient'
import MessageRenderer from './assistant/MessageRenderer'
import MessageErrorBoundary from './assistant/MessageErrorBoundary'

export default function InsightsTab() {
  const { t } = useTranslation()
  const [blocks, setBlocks] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        const res = await fetch('/api/insights', { headers: { Authorization: `Bearer ${session.access_token}` } })
        if (!res.ok) { if (!cancelled) setError('insights_failed'); return }
        const data = await res.json()
        if (!cancelled) setBlocks(data.blocks)
      } catch {
        // Network failure, or a null/expired session throwing on
        // `session.access_token` — without this catch, the component was
        // stuck in its loading state forever instead of showing the error.
        if (!cancelled) setError('insights_failed')
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  if (error) return <p className="text-sm text-bad">{t('assistant.error')}</p>
  if (!blocks) return <p className="text-sm text-mut">{t('common.loading', 'Cargando…')}</p>
  return (
    <MessageErrorBoundary>
      <MessageRenderer blocks={blocks} />
    </MessageErrorBoundary>
  )
}
