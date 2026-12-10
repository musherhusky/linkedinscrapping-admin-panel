import { getOverviewKpis, getActivitySeries } from './dataTools.js'

export async function getOrGenerateInsight({ userId, date, supabaseAdmin, openrouter, model }) {
  const { data: existing, error: existingErr } = await supabaseAdmin.from('insights')
    .select('blocks').eq('user_id', userId).eq('date', date).maybeSingle()
  if (existingErr) throw existingErr
  if (existing) return { blocks: existing.blocks, cached: true }

  const { data: postCountData } = await supabaseAdmin.from('posts').select('id', { count: 'exact', head: true }).eq('user_id', userId)
  console.log('[insights] direct post count:', postCountData, 'userId:', userId)
  const kpis = await getOverviewKpis(supabaseAdmin, userId, { period: '7d' })
  console.log('[insights] kpis.posts_count:', kpis.posts_count, 'userId:', userId)
  const series = await getActivitySeries(supabaseAdmin, userId, { period: '7d', granularity: 'day' })

  const completion = await openrouter.chat.completions.create({
    model,
    max_tokens: 300,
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

  // Two concurrent requests (React StrictMode double-firing an effect, two
  // browser tabs) can both miss the cache above and both reach here. Without
  // upsert, the loser hits the UNIQUE(user_id, date) constraint and throws,
  // surfacing as a 500 even though it computed a perfectly valid response.
  // ignoreDuplicates makes the losing write a silent no-op instead.
  const { error: insertErr } = await supabaseAdmin.from('insights')
    .upsert({ user_id: userId, date, blocks }, { onConflict: 'user_id,date', ignoreDuplicates: true })
  if (insertErr) throw insertErr

  return { blocks, cached: false }
}
