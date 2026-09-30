import { getOverviewKpis, getActivitySeries } from './dataTools.js'

export async function getOrGenerateInsight({ userId, date, supabaseAdmin, openrouter, model }) {
  const { data: existing, error: existingErr } = await supabaseAdmin.from('insights')
    .select('blocks').eq('user_id', userId).eq('date', date).maybeSingle()
  if (existingErr) throw existingErr
  if (existing) return { blocks: existing.blocks, cached: true }

  const kpis = await getOverviewKpis(supabaseAdmin, userId, { period: '7d' })
  const series = await getActivitySeries(supabaseAdmin, userId, { period: '7d', granularity: 'day' })

  const completion = await openrouter.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: 'Redacta en 2-3 frases, en español, un resumen ejecutivo de estos KPIs semanales de LinkedIn. Solo el texto, sin markdown.' },
      { role: 'user', content: JSON.stringify(kpis) },
    ],
  })
  const summary = completion.choices[0].message.content || ''

  const blocks = [
    { type: 'text', content: summary },
    { type: 'kpi', label: 'Posts (7 días)', value: kpis.posts_count, delta: kpis.posts_change, format: 'number' },
    { type: 'kpi', label: 'Reacciones', value: kpis.reactions_total, delta: kpis.reactions_change, format: 'number' },
    { type: 'kpi', label: 'Comentarios', value: kpis.comments_count, delta: kpis.comments_change, format: 'number' },
    { type: 'chart', chartType: 'line', title: 'Actividad por día', data: series.series, xKey: 'day', yKeys: ['posts'] },
  ]

  const { error: insertErr } = await supabaseAdmin.from('insights').insert({ user_id: userId, date, blocks })
  if (insertErr) throw insertErr

  return { blocks, cached: false }
}
