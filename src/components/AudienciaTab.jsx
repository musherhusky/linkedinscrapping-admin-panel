import { useEffect, useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '../supabaseClient'
import { useTopbarSlot } from './TopbarSlot'

const DAY_MS = 86400000

function closest(snapshots, targetDate) {
  if (!snapshots.length) return null
  const ms = new Date(targetDate).getTime()
  return snapshots.reduce((best, s) => {
    const d = Math.abs(new Date(s.scraped_at).getTime() - ms)
    const bd = Math.abs(new Date(best.scraped_at).getTime() - ms)
    return d < bd ? s : best
  })
}

function delta(curr, past) {
  if (curr == null || past == null || past === 0) return null
  return { abs: curr - past, pct: ((curr - past) / past) * 100 }
}

function DeltaCell({ d }) {
  if (d == null) return <span className="text-mut text-xs">—</span>
  const up = d.abs >= 0
  const cls = up ? 'text-good' : 'text-bad'
  const sign = up ? '+' : ''
  const abs = Math.abs(d.abs) >= 1000 ? `${(d.abs / 1000).toFixed(1)}K` : d.abs.toLocaleString('es-ES')
  return (
    <span className={`text-xs font-mono ${cls}`}>
      {sign}{abs} <span className="opacity-60">({sign}{d.pct.toFixed(1)}%)</span>
    </span>
  )
}

function fmt(n) {
  if (n == null) return '—'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return n.toLocaleString('es-ES')
}

const SORT_FIELDS = ['name', 'current', 'd7', 'd30', 'd90', 'velocity']

export default function AudienciaTab({ userId }) {
  const { t } = useTranslation()
  useTopbarSlot(() => ({ title: 'Audiencia · Evolución de seguidores' }), [])

  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)
  const [rows, setRows]       = useState([])
  const [lists, setLists]     = useState([])
  const [categories, setCategories] = useState([])

  const [filterType, setFilterType]   = useState('all')
  const [filterList, setFilterList]   = useState('all')
  const [filterCat, setFilterCat]     = useState('all')
  const [search, setSearch]           = useState('')
  const [sort, setSort]               = useState({ field: 'd30', dir: 'desc' })
  const [expanded, setExpanded]       = useState(null)

  useEffect(() => {
    if (!userId) return
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const now = Date.now()
        const from90 = new Date(now - 92 * DAY_MS).toISOString()

        const [histRes, compRes, peopleRes, listRes, listItemRes, catRes, catItemRes] = await Promise.all([
          supabase.from('source_follower_history')
            .select('target_url, followers_count, scraped_at, scraped_date')
            .eq('user_id', userId)
            .gte('scraped_at', from90)
            .order('scraped_at', { ascending: true }),
          supabase.from('target_companies')
            .select('id, name, url, followers_count')
            .eq('user_id', userId).eq('active', true),
          supabase.from('target_people')
            .select('id, name, url')
            .eq('user_id', userId).eq('active', true),
          supabase.from('lists').select('id, name').eq('user_id', userId),
          supabase.from('list_items').select('url, list_id').eq('user_id', userId),
          supabase.from('categories').select('id, name').eq('user_id', userId),
          supabase.from('category_items').select('item_id, category_id').eq('user_id', userId),
        ])

        if (histRes.error) throw histRes.error
        if (compRes.error) throw compRes.error

        const history = histRes.data || []
        const companies = compRes.data || []
        const people = peopleRes.data || []
        const listItems = listItemRes.data || []
        const catItems = catItemRes.data || []

        // Build URL → actor lookup
        const byUrl = {}
        companies.forEach((c) => { byUrl[c.url] = { ...c, type: 'company' } })
        people.forEach((p) => { byUrl[p.url] = { ...p, type: 'person' } })

        // Group history by URL
        const histByUrl = {}
        history.forEach((h) => {
          if (!histByUrl[h.target_url]) histByUrl[h.target_url] = []
          histByUrl[h.target_url].push(h)
        })

        // list membership: url → [list_id]
        const urlToLists = {}
        listItems.forEach((li) => {
          if (!urlToLists[li.url]) urlToLists[li.url] = []
          urlToLists[li.url].push(li.list_id)
        })

        // category membership: item_id → [category_id]
        const idToCats = {}
        catItems.forEach((ci) => {
          if (!idToCats[ci.item_id]) idToCats[ci.item_id] = []
          idToCats[ci.item_id].push(ci.category_id)
        })

        const t7  = new Date(now - 7  * DAY_MS)
        const t30 = new Date(now - 30 * DAY_MS)
        const t90 = new Date(now - 90 * DAY_MS)

        const computed = Object.keys(histByUrl).map((url) => {
          const actor = byUrl[url]
          if (!actor) return null
          const snaps = histByUrl[url]
          const latest = snaps[snaps.length - 1]
          const curr = latest?.followers_count ?? null
          const snap7  = closest(snaps, t7)
          const snap30 = closest(snaps, t30)
          const snap90 = closest(snaps, t90)
          const d7  = delta(curr, snap7?.followers_count)
          const d30 = delta(curr, snap30?.followers_count)
          const d90 = delta(curr, snap90?.followers_count)
          const velocity = d30 ? +(d30.abs / 30).toFixed(1) : null
          return {
            url,
            id: actor.id,
            name: actor.name,
            type: actor.type,
            current: curr,
            d7, d30, d90,
            velocity,
            lastSeen: latest?.scraped_at,
            snaps,
            listIds: urlToLists[url] || [],
            catIds: idToCats[actor.id] || [],
          }
        }).filter(Boolean)

        setRows(computed)
        setLists(listRes.data || [])
        setCategories(catRes.data || [])
      } catch (e) {
        setError(e.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [userId])

  const filtered = useMemo(() => {
    let r = rows
    if (filterType !== 'all') r = r.filter((x) => x.type === filterType)
    if (filterList !== 'all') r = r.filter((x) => x.listIds.includes(filterList))
    if (filterCat  !== 'all') r = r.filter((x) => x.catIds.includes(filterCat))
    if (search.trim()) {
      const q = search.toLowerCase()
      r = r.filter((x) => x.name.toLowerCase().includes(q))
    }
    return [...r].sort((a, b) => {
      const field = sort.field
      let av, bv
      if (field === 'name')     { av = a.name;     bv = b.name }
      else if (field === 'd7')  { av = a.d7?.abs;  bv = b.d7?.abs }
      else if (field === 'd30') { av = a.d30?.abs; bv = b.d30?.abs }
      else if (field === 'd90') { av = a.d90?.abs; bv = b.d90?.abs }
      else if (field === 'velocity') { av = a.velocity; bv = b.velocity }
      else { av = a.current; bv = b.current }
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      if (field === 'name') return sort.dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av)
      return sort.dir === 'asc' ? av - bv : bv - av
    })
  }, [rows, filterType, filterList, filterCat, search, sort])

  function toggleSort(field) {
    setSort((s) => s.field === field ? { field, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { field, dir: 'desc' })
  }

  function SortIcon({ field }) {
    if (sort.field !== field) return <span className="text-mut opacity-40 ml-0.5">↕</span>
    return <span className="text-acc ml-0.5">{sort.dir === 'desc' ? '↓' : '↑'}</span>
  }

  function Th({ field, children, className = '' }) {
    return (
      <th
        className={`px-3 py-2.5 text-left text-xs font-semibold text-mut cursor-pointer select-none whitespace-nowrap hover:text-ink transition-colors ${className}`}
        onClick={() => toggleSort(field)}
      >
        {children}<SortIcon field={field} />
      </th>
    )
  }

  // Summary KPIs
  const totalFollowers = rows.reduce((s, r) => s + (r.current || 0), 0)
  const topGainer = [...rows].sort((a, b) => (b.d7?.abs || 0) - (a.d7?.abs || 0))[0]
  const topLoser  = [...rows].sort((a, b) => (a.d7?.abs || 0) - (b.d7?.abs || 0))[0]

  if (loading) return <p className="text-sm text-mut py-10 text-center">Cargando datos de audiencia…</p>
  if (error)   return <p className="text-sm text-bad py-10 text-center">{error}</p>

  return (
    <div className="max-w-6xl">
      {/* KPI tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { l: 'Seguidores totales', v: fmt(totalFollowers), s: `${rows.length} actores` },
          { l: 'Mayor subida 7d',    v: topGainer?.name ?? '—', s: topGainer?.d7 ? `+${topGainer.d7.abs.toLocaleString('es-ES')}` : '—' },
          { l: 'Mayor bajada 7d',    v: topLoser?.d7?.abs < 0 ? topLoser?.name : '—', s: topLoser?.d7?.abs < 0 ? topLoser.d7.abs.toLocaleString('es-ES') : 'Sin bajadas' },
          { l: 'Más rápido (30d)',   v: [...rows].sort((a,b)=>(b.velocity||0)-(a.velocity||0))[0]?.name ?? '—', s: (() => { const v = [...rows].sort((a,b)=>(b.velocity||0)-(a.velocity||0))[0]?.velocity; return v ? `+${v.toLocaleString('es-ES')}/día` : '—' })() },
        ].map((k) => (
          <div key={k.l} className="bg-panel border border-line rounded-xl p-4">
            <p className="text-xs text-mut mb-1">{k.l}</p>
            <p className="text-lg font-semibold text-ink leading-tight truncate">{k.v}</p>
            <p className="text-xs text-mut mt-1 truncate">{k.s}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4 items-center">
        <input
          type="text"
          placeholder="Buscar actor…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 px-3 rounded-lg border border-line bg-panel text-sm text-ink placeholder:text-mut focus:outline-none focus:border-acc w-44"
        />
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)}
          className="h-8 px-2 rounded-lg border border-line bg-panel text-sm text-ink focus:outline-none focus:border-acc">
          <option value="all">Todos los tipos</option>
          <option value="company">Empresas</option>
          <option value="person">Personas</option>
        </select>
        {lists.length > 0 && (
          <select value={filterList} onChange={(e) => setFilterList(e.target.value)}
            className="h-8 px-2 rounded-lg border border-line bg-panel text-sm text-ink focus:outline-none focus:border-acc">
            <option value="all">Todas las listas</option>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
        {categories.length > 0 && (
          <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)}
            className="h-8 px-2 rounded-lg border border-line bg-panel text-sm text-ink focus:outline-none focus:border-acc">
            <option value="all">Todas las categorías</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <span className="ml-auto text-xs text-mut">{filtered.length} actores</span>
      </div>

      {/* Table */}
      <div className="bg-panel border border-line rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-panel2">
              <tr>
                <Th field="name" className="pl-4 min-w-[160px]">Actor</Th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold text-mut">Tipo</th>
                <Th field="current">Seguidores</Th>
                <Th field="d7">Δ 7d</Th>
                <Th field="d30">Δ 30d</Th>
                <Th field="d90">Δ 90d</Th>
                <Th field="velocity">Vel./día</Th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold text-mut">Última cap.</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-mut">Sin resultados</td></tr>
              )}
              {filtered.map((row) => {
                const isOpen = expanded === row.url
                const sparkMax = Math.max(...row.snaps.map((s) => s.followers_count || 0)) || 1
                const sparkMin = Math.min(...row.snaps.map((s) => s.followers_count || 0))
                return [
                  <tr
                    key={row.url}
                    className="border-t border-line hover:bg-panel2 transition-colors cursor-pointer"
                    onClick={() => setExpanded(isOpen ? null : row.url)}
                  >
                    <td className="px-3 py-3 pl-4">
                      <span className="font-medium text-ink capitalize">{row.name}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-full ${
                        row.type === 'company'
                          ? 'bg-[color-mix(in_srgb,var(--acc)_12%,transparent)] text-acc-deep'
                          : 'bg-[color-mix(in_srgb,var(--warn)_12%,transparent)] text-[var(--warn)]'
                      }`}>
                        {row.type === 'company' ? 'Empresa' : 'Persona'}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-sm text-ink">{fmt(row.current)}</td>
                    <td className="px-3 py-3"><DeltaCell d={row.d7} /></td>
                    <td className="px-3 py-3"><DeltaCell d={row.d30} /></td>
                    <td className="px-3 py-3"><DeltaCell d={row.d90} /></td>
                    <td className="px-3 py-3">
                      {row.velocity != null
                        ? <span className={`text-xs font-mono ${row.velocity >= 0 ? 'text-good' : 'text-bad'}`}>
                            {row.velocity >= 0 ? '+' : ''}{row.velocity.toLocaleString('es-ES')}
                          </span>
                        : <span className="text-mut text-xs">—</span>
                      }
                    </td>
                    <td className="px-3 py-3 text-xs text-mut whitespace-nowrap">
                      {row.lastSeen ? new Date(row.lastSeen).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) : '—'}
                    </td>
                  </tr>,
                  isOpen && (
                    <tr key={row.url + '-detail'} className="border-t border-line bg-panel2">
                      <td colSpan={8} className="px-4 py-4">
                        <p className="text-xs font-semibold text-mut mb-3 uppercase tracking-wide">Evolución histórica · {row.name}</p>
                        <div className="flex items-end gap-0.5 h-14">
                          {row.snaps.map((s, i) => {
                            const h = Math.max(4, Math.round(((s.followers_count - sparkMin) / (sparkMax - sparkMin || 1)) * 48) + 4)
                            return (
                              <div key={i} title={`${new Date(s.scraped_at).toLocaleDateString('es-ES')} · ${s.followers_count?.toLocaleString('es-ES')}`}
                                className="flex-1 bg-acc rounded-sm opacity-70 hover:opacity-100 transition-opacity"
                                style={{ height: h + 'px' }} />
                            )
                          })}
                        </div>
                        <div className="flex justify-between mt-1 text-[10px] text-mut">
                          <span>{new Date(row.snaps[0]?.scraped_at).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}</span>
                          <span>{fmt(sparkMin)} → {fmt(sparkMax)}</span>
                          <span>{new Date(row.snaps[row.snaps.length - 1]?.scraped_at).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}</span>
                        </div>
                        <a href={row.url} target="_blank" rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs text-acc hover:underline">
                          Ver en LinkedIn →
                        </a>
                      </td>
                    </tr>
                  )
                ]
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
