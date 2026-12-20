import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'

function fmt(n) {
  if (n == null) return '—'
  return new Intl.NumberFormat('es-ES').format(Math.round(n))
}

function fmtDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

function ProgressBar({ pct }) {
  const clamped = Math.min(100, Math.max(0, pct))
  const color = pct >= 100 ? 'var(--bad)' : pct >= 80 ? '#f59e0b' : 'var(--acc)'
  return (
    <div className="h-1.5 w-full rounded-full bg-panel2 overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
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
        const { data: rows } = await supabase
          .from('credit_balance_current_period')
          .select('plan_id, period_start, monthly_credits, extra_credits, allowance, consumed, remaining')
          .maybeSingle()
        setData(rows)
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
        <div className="h-3 w-20 bg-panel2 rounded" />
      </div>
    )
  }

  if (!data) return null

  const { plan_id, period_start, allowance, consumed, remaining, extra_credits } = data
  const pct = allowance > 0 ? Math.round((consumed / allowance) * 100) : 0
  const paused = remaining <= 0

  // Next period start = period_start + 1 month
  const nextPeriod = period_start
    ? fmtDate(new Date(new Date(period_start).setMonth(new Date(period_start).getMonth() + 1)).toISOString())
    : null

  return (
    <div className="bg-panel rounded-tile border border-line p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-mut">Créditos</span>
        {plan_id && (
          <span className="text-[10px] font-medium text-mut capitalize">{plan_id}</span>
        )}
      </div>

      {/* Remaining + bar */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold text-ink leading-none">{fmt(consumed)}</span>
          <span className="text-xs text-mut">de {fmt(allowance)}</span>
        </div>
        <ProgressBar pct={pct} />
        <p className="text-[10px] text-mut">
          {fmt(Math.max(0, remaining))} disponibles · {pct}%
          {extra_credits > 0 && <span className="ml-1 text-acc">+{fmt(extra_credits)} pack</span>}
        </p>
      </div>

      {/* Status message */}
      {paused ? (
        <div className="rounded-lg bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_25%,transparent)] px-3 py-2 text-[11px] text-bad leading-snug">
          Sync pausado — compra un pack o espera al {nextPeriod}
        </div>
      ) : pct >= 80 ? (
        <div className="rounded-lg bg-[color-mix(in_srgb,#f59e0b_10%,transparent)] border border-[color-mix(in_srgb,#f59e0b_25%,transparent)] px-3 py-2 text-[11px] text-[#b45309] dark:text-[#fbbf24] leading-snug">
          Quedan pocos créditos — el sync se pausará al agotarse
        </div>
      ) : null}
    </div>
  )
}
