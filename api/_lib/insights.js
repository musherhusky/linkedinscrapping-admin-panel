import { periodHours } from '../../src/lib/periods.js'
import { totalReactions } from '../../src/lib/postMetrics.js'
import { getOverviewKpis, getActivitySeries } from './dataTools.js'

async function getTopActors(supabaseAdmin, userId, { hours, limit = 5 }) {
  const fromISO = new Date(Date.now() - hours * 3600000).toISOString()
  const { data, error } = await supabaseAdmin.from('posts')
    .select('author_name, likes, comments, shares, reactions')
    .eq('user_id', userId).gte('fecha_post', fromISO)
  if (error) throw error

  const totals = {}
  ;(data || []).forEach((p) => {
    if (!p.author_name) return
    totals[p.author_name] = (totals[p.author_name] || 0) + totalReactions(p) + (p.comments || 0) + (p.shares || 0)
  })
  return Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, eng]) => ({ name, eng }))
}

function buildPromptContext({ kpis, topCurr, topPrev, series }) {
  const prevNames = new Set(topPrev.map((x) => x.name))
  const currNames = new Set(topCurr.map((x) => x.name))
  const newcomers = topCurr.filter((x) => !prevNames.has(x.name)).map((x) => x.name)
  const dropouts = topPrev.filter((x) => !currNames.has(x.name)).map((x) => x.name)

  const lines = [
    `Periodo: últimos 7 días`,
    `Posts: ${kpis.posts_count} (${kpis.posts_change > 0 ? '+' : ''}${kpis.posts_change ?? 0}% vs semana anterior)`,
    `Engagement total: reacciones ${kpis.reactions_total} (${kpis.reactions_change > 0 ? '+' : ''}${kpis.reactions_change ?? 0}%), comentarios ${kpis.comments_count} (${kpis.comments_change > 0 ? '+' : ''}${kpis.comments_change ?? 0}%)`,
    ``,
    `Top 5 actores esta semana (nombre: engagement):`,
    ...topCurr.map((x, i) => `  ${i + 1}. ${x.name}: ${x.eng}`),
    ``,
    `Top 5 actores semana anterior:`,
    ...topPrev.map((x, i) => `  ${i + 1}. ${x.name}: ${x.eng}`),
  ]
  if (newcomers.length) lines.push(``, `Entran al top esta semana: ${newcomers.join(', ')}`)
  if (dropouts.length) lines.push(`Salen del top esta semana: ${dropouts.join(', ')}`)

  const activeDays = series.series.filter((s) => s.posts > 0).length
  lines.push(``, `Días activos esta semana: ${activeDays}/7`)

  return lines.join('\n')
}

const SYSTEM_PROMPT = `Eres un analista sénior de inteligencia competitiva especializado en LinkedIn B2B.
Tu tarea es redactar un briefing semanal ejecutivo en español para un directivo que monitoriza a sus competidores.

Estructura tu respuesta en exactamente 3 párrafos cortos (2-3 frases cada uno), sin títulos ni markdown:

1. LIDERAZGO: Quién domina el engagement esta semana y si ha cambiado respecto a la semana anterior. Menciona cifras concretas y la distancia entre los primeros.
2. MOVIMIENTOS: Quién ha subido o bajado en el ranking, quién entra o sale del top 5. Si hay un actor que sorprende (mucho engagement con pocos posts, o caída brusca), destacarlo.
3. SEÑAL: Una conclusión accionable — qué debería observar o investigar el directivo esta semana. Por ejemplo: un competidor que acelera, una tendencia de menor actividad general, o un actor que podría desplazar al líder.

Reglas: solo texto corrido, sin listas, sin asteriscos, sin markdown. Sé directo y analítico, no descriptivo.`

export async function getOrGenerateInsight({ userId, date, supabaseAdmin, openrouter, model }) {
  const { data: existing, error: existingErr } = await supabaseAdmin.from('insights')
    .select('blocks').eq('user_id', userId).eq('date', date).maybeSingle()
  if (existingErr) throw existingErr
  if (existing) return { blocks: existing.blocks, cached: true }

  const hours7 = periodHours('7d')
  const hours14 = periodHours('7d') * 2

  const [kpis, series, topCurr, topPrev] = await Promise.all([
    getOverviewKpis(supabaseAdmin, userId, { period: '7d' }),
    getActivitySeries(supabaseAdmin, userId, { period: '7d', granularity: 'day' }),
    getTopActors(supabaseAdmin, userId, { hours: hours7, limit: 5 }),
    getTopActors(supabaseAdmin, userId, { hours: hours14, limit: 5 }),
  ])

  const context = buildPromptContext({ kpis, topCurr, topPrev, series })

  const completion = await openrouter.chat.completions.create({
    model,
    max_tokens: 450,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: context },
    ],
  })
  const summary = completion.choices[0].message.content || ''

  const blocks = [
    { type: 'text', content: summary },
    { type: 'kpi', label: 'Posts (7 días)', value: kpis.posts_count, delta: kpis.posts_change, format: 'number' },
    { type: 'kpi', label: 'Reacciones', value: kpis.reactions_total, delta: kpis.reactions_change, format: 'number' },
    { type: 'kpi', label: 'Comentarios', value: kpis.comments_count, delta: kpis.comments_change, format: 'number' },
    {
      type: 'table',
      title: 'Top actores · 7 días',
      columns: ['Actor', 'Engagement'],
      rows: topCurr.map((x) => [x.name, x.eng]),
    },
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
