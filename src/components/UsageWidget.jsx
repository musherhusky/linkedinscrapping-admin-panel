import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'

function fmt(n) {
  if (n == null) return '—'
  return new Intl.NumberFormat('es-ES').format(Math.round(n))
}

function Bar({ value, max, color = 'var(--acc)' }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const warn = pct >= 90
  return (
    <div className="h-1.5 w-full rounded-full bg-panel2 overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${pct}%`, backgroundColor: warn ? 'var(--bad)' : color }}
      />
    </div>
  )
}

function Row({ label, credits, weight, color }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
        <span className="text-ink2 truncate">{label}</span>
      </div>
      <span className="font-mono text-ink shrink-0">{fmt(credits)} cr</span>
    </div>
  )
}

export default function UsageWidget({ userId }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!userId) return
    async function load() {
      setLoading(true)
      try {
        const { data: { session } } = await supabase.auth.getSession()
        const token = session?.access_token
        if (!token) return
        const res = await fetch('/api/usage', {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok) setData(await res.json())
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [userId])

  if (loading) {
    return (
      <div className="bg-panel rounded-tile border border-line p-4 space-y-3 animate-pulse">
        <div className="h-3 w-28 bg-panel2 rounded" />
        <div className="h-2 w-full bg-panel2 rounded" />
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="h-3 w-full bg-panel2 rounded" />)}
        </div>
      </div>
    )
  }

  if (!data) return null

  const { targets, estimated_monthly_credits: est, consumed_this_month: consumed, plan } = data
  const limit = plan?.credit_limit
  const hasRealData = consumed?.total > 0
  const used = hasRealData ? consumed.total : est.total
  const pct = limit ? Math.round((used / limit) * 100) : null

  return (
    <div className="bg-panel rounded-tile border border-line p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-mut">Créditos / mes</span>
        {plan && (
          <span className="text-[10px] font-medium text-mut capitalize">{plan.id}</span>
        )}
      </div>

      {/* Total + barra */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold text-ink leading-none">{fmt(used)}</span>
          {limit && (
            <span className="text-xs text-mut">de {fmt(limit)}</span>
          )}
        </div>
        {limit && <Bar value={used} max={limit} />}
        {pct != null && (
          <p className="text-[10px] text-mut">
            {pct}% utilizado · {fmt(limit - used)} disponibles
            {!hasRealData && <span className="ml-1 opacity-60">(estimado)</span>}
          </p>
        )}
      </div>

      {/* Desglose créditos */}
      <div className="space-y-2 pt-1 border-t border-line">
        <Row label={`${fmt(targets.companies)} empresas`}
          credits={hasRealData ? consumed.companies : est.companies} color="#3b82f6" />
        {targets.people > 0 && (
          <Row label={`${fmt(targets.people)} personas`}
            credits={hasRealData ? consumed.people : est.people} color="#8b5cf6" />
        )}
        {targets.terms > 0 && (
          <Row label={`${fmt(targets.terms)} términos`}
            credits={hasRealData ? consumed.terms : est.terms} color="#f59e0b" />
        )}
      </div>

      {/* Límite de términos separado */}
      {plan?.max_terms != null && (
        <div className="pt-1 border-t border-line space-y-1.5">
          <div className="flex items-center justify-between text-[10px] text-mut">
            <span>Términos activos</span>
            <span className="font-mono">{targets.terms} / {plan.max_terms}</span>
          </div>
          <Bar value={targets.terms} max={plan.max_terms} color="#f59e0b" />
        </div>
      )}
    </div>
  )
}
