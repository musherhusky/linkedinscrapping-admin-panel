import { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid,
} from 'recharts';
import { supabase } from '../supabaseClient';
import { btn, Icon, PageHeader } from './ui.jsx';
import PeriodButtons from './PeriodButtons';
import ThemeToggle from './ThemeToggle';
import { useTopbarSlot } from './TopbarSlot';
import ActivityHeatmap from './ActivityHeatmap';
import AiAssistant from './AiAssistant';
import { DEFAULT_PERIOD, periodHours } from '../lib/periods';
import { buildActivitySeries, buildActivityHeatmap, buildKpiTrends } from '../lib/activitySeries';
import { Caps } from './ds';

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtNum(n) {
  if (n == null) return '—';
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return new Intl.NumberFormat('es-ES').format(n);
}
function pctChange(curr, prev) {
  if (!prev) return null;
  return Math.round(((curr - prev) / prev) * 100);
}
function totalReactions(p) {
  if (Array.isArray(p.reactions)) return p.reactions.reduce((s, r) => s + (r.count || 0), 0);
  return p.likes || 0;
}
const AVATAR_COLORS = [
  '#2563eb','#7c3aed','#059669','#d97706','#dc2626',
  '#0891b2','#c026d3','#65a30d','#ea580c','#4f46e5',
];
function avatarColor(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
}

// ── Componentes base ──────────────────────────────────────────────────────────
function TrendBadge({ value, suffix = '%' }) {
  if (value == null) return null;
  const abs = Math.abs(value);
  if (value > 0) return (
    <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-good">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7"/></svg>
      +{abs}{suffix}
    </span>
  );
  if (value < 0) return (
    <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-bad">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
      {abs}{suffix}
    </span>
  );
  return <span className="text-[11.5px] font-medium text-mut">→ 0</span>;
}

function Avatar({ name, size = 'md' }) {
  const sz = size === 'sm' ? 'w-8 h-8 text-xs' : 'w-9 h-9 text-sm';
  return (
    <span className={`${sz} rounded-full flex items-center justify-center font-semibold text-white shrink-0`}
      style={{ backgroundColor: avatarColor(name) }}>
      {initials(name)}
    </span>
  );
}

function Sparkline({ data, color }) {
  if (!data || data.length < 2 || data.every(v => v === 0)) return null;
  const w = 100, h = 28;
  const max = Math.max(...data), min = Math.min(...data);
  const range = (max - min) || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - 1 - ((v - min) / range) * (h - 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-7 mt-3" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5}
        vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function KpiCard({ icon, label, value, trend, trendSuffix, subtitle, series, index = 0 }) {
  // Direction: prefer the card's trend %, fall back to the series slope.
  const dir = trend != null
    ? Math.sign(trend)
    : (series && series.length > 1 ? Math.sign(series[series.length - 1] - series[0]) : 0);
  const stroke = dir > 0 ? 'var(--good)' : dir < 0 ? 'var(--bad)' : 'var(--mut)';
  return (
    <div className="bg-panel border border-line rounded-tile shadow-tile px-[22px] py-5 animate-kpi-in"
      style={{ animationDelay: `${index * 50}ms` }}>
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-mut">{icon}</span>
        <Caps>{label}</Caps>
      </div>
      <p className="font-mono ct-mono text-[32px] font-semibold text-ink leading-none mb-2">{value}</p>
      <div className="flex items-center gap-2">
        <TrendBadge value={trend} suffix={trendSuffix} />
        {subtitle && <span className="text-[11px] text-mut">{subtitle}</span>}
      </div>
      <Sparkline data={series} color={stroke} />
    </div>
  );
}

function Skeleton({ className }) {
  return <div className={`bg-panel2 rounded animate-pulse ${className}`} />;
}
function LoadingSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex gap-2 mb-1"><Skeleton className="h-8 w-36"/><Skeleton className="h-8 w-36"/></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-panel rounded-tile border border-line p-4 space-y-3">
            <Skeleton className="h-3 w-24"/><Skeleton className="h-8 w-20"/><Skeleton className="h-3 w-16"/>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-4">
        <div className="col-span-3 bg-panel rounded-tile border border-line p-5">
          <Skeleton className="h-4 w-40 mb-4"/><Skeleton className="h-52 w-full"/>
        </div>
        <div className="bg-panel rounded-tile border border-line p-5 space-y-3">
          <Skeleton className="h-4 w-32 mb-2"/>
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-8 w-full"/>)}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-panel rounded-tile border border-line p-5 space-y-3">
          <Skeleton className="h-4 w-32 mb-2"/>
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full"/>)}
        </div>
        <div className="col-span-2 bg-panel rounded-tile border border-line p-5 space-y-3">
          <Skeleton className="h-4 w-40 mb-2"/>
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14 w-full"/>)}
        </div>
      </div>
    </div>
  );
}

// ── Multi-select dropdown ─────────────────────────────────────────────────────
function FilterDropdown({ label, icon, options, selected, onChange, searchable = false }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);
  const { t } = useTranslation();

  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const filtered = searchable && search
    ? options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()))
    : options;

  const toggle = (v) => onChange(selected.includes(v) ? selected.filter(x => x !== v) : [...selected, v]);
  const hasActive = selected.length > 0;

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)}
        className={`press-active inline-flex items-center gap-1.5 px-3 py-1.5 rounded-nav border text-sm transition-[transform,background-color,color,border-color] duration-150 ease-out active:scale-[0.97] ${
          hasActive ? 'bg-acc-soft border-[color-mix(in_srgb,var(--acc)_40%,transparent)] text-acc-deep font-medium'
                    : 'bg-panel border-line text-ink2 hover:border-line2'
        }`}>
        {icon}{label}
        {hasActive && (
          <span className="bg-acc text-white text-xs font-semibold rounded-full w-4 h-4 flex items-center justify-center">
            {selected.length}
          </span>
        )}
        <svg className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/>
        </svg>
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 z-30 w-60 bg-panel border border-line rounded-tile shadow-lg py-1 origin-top-left animate-popover-in">
          {searchable && (
            <div className="px-2 py-1">
              <input autoFocus value={search} onChange={e => setSearch(e.target.value)}
                placeholder={t('dashboard.filters.search')}
                className="w-full text-xs bg-panel2 text-ink border border-line rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-acc"/>
            </div>
          )}
          <div className="max-h-56 overflow-y-auto">
            {filtered.length === 0
              ? <p className="text-xs text-mut px-3 py-2">{t('common.noResults')}</p>
              : filtered.map(o => (
                <label key={o.value} className="flex items-center gap-2 px-3 py-1.5 hover:bg-panel2 cursor-pointer">
                  <input type="checkbox" checked={selected.includes(o.value)} onChange={() => toggle(o.value)}
                    className="rounded border-line accent-acc focus:ring-acc"/>
                  <span className="text-sm text-ink2 truncate">{o.label}</span>
                </label>
              ))
            }
          </div>
          {selected.length > 0 && (
            <div className="border-t border-line px-3 py-1.5">
              <button onClick={() => onChange([])} className="text-xs text-bad hover:text-bad">{t('common.clearSelection', 'Clear selection')}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Sección: Gráfico ──────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-panel border border-line rounded-lg shadow-sm px-3 py-2 text-xs">
      <p className="font-medium text-ink2 mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>{p.name}: {new Intl.NumberFormat('es-ES').format(p.value)}</p>
      ))}
    </div>
  );
}

function WeeklyChart({ data, granularity = 'day' }) {
  const { t } = useTranslation();
  const title = granularity === 'hour' ? t('dashboard.chart.titleHourly') : t('dashboard.chart.title');
  return (
    <div className="bg-panel rounded-tile shadow-tile border border-line p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-ink mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-mut" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/>
        </svg>
        {title}
      </h2>
      {data.length === 0
        ? <p className="text-sm text-mut text-center py-16">{t('dashboard.noData')}</p>
        : (
          <div className="flex-1 min-h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} barCategoryGap="30%" barGap={2}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--line)"/>
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--mut)' }} axisLine={false} tickLine={false}/>
                <YAxis yAxisId="posts"     orientation="left"  tick={{ fontSize: 10, fill: 'var(--mut)' }} axisLine={false} tickLine={false} width={24} allowDecimals={false}/>
                <YAxis yAxisId="reactions" orientation="right" tick={{ fontSize: 10, fill: 'var(--mut)' }} axisLine={false} tickLine={false} width={36}/>
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'color-mix(in srgb, var(--acc) 8%, transparent)' }}/>
                <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 11, paddingTop: 8 }}/>
                <Bar yAxisId="posts"     dataKey="posts"     name={t('dashboard.chart.posts')}     fill="var(--acc)" radius={[3,3,0,0]}/>
                <Bar yAxisId="reactions" dataKey="reactions" name={t('dashboard.chart.reactions')} fill="var(--cy)" radius={[3,3,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )
      }
    </div>
  );
}

// ── Sección: Temas en tendencia ───────────────────────────────────────────────
function TrendingTopics({ topics, onSelect }) {
  const { t } = useTranslation();
  const max = Math.max(...(topics || []).map(tp => tp.count), 1);
  return (
    <div className="bg-panel rounded-tile shadow-tile border border-line p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-ink mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-mut" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12"/>
        </svg>
        {t('dashboard.trending.title')}
      </h2>
      {(!topics || topics.length === 0)
        ? <p className="text-sm text-mut text-center py-8">{t('dashboard.noData')}</p>
        : (
          <div className="space-y-3 flex-1 overflow-y-auto">
            {topics.map((tp, i) => (
              <button key={i} type="button" onClick={() => onSelect?.(tp)}
                title={t('dashboard.trending.viewPosts', 'Ver posts de este tema')}
                className="press-active w-full flex items-center gap-2 text-left -mx-1 px-1 py-1 rounded-nav hover:bg-panel2 transition-colors active:scale-[0.99]">
                <span className="text-xs font-medium text-mut w-4 shrink-0">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-ink truncate">{tp.name}</span>
                    <div className="flex items-center gap-1.5 ml-2 shrink-0">
                      <span className="text-xs text-mut">{tp.count}</span>
                      {tp.delta !== 0 && (
                        <span className={`text-xs font-semibold ${tp.delta > 0 ? 'text-good' : 'text-bad'}`}>
                          {tp.delta > 0 ? `+${tp.delta}` : tp.delta}
                        </span>
                      )}
                      {tp.delta === 0 && <span className="text-xs text-mut">0</span>}
                    </div>
                  </div>
                  <div className="h-1.5 bg-panel2 rounded-full overflow-hidden">
                    <div className="h-full w-full bg-acc rounded-full origin-left transition-transform duration-300 ease-out"
                      style={{ transform: `scaleX(${tp.count / max})` }}/>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )
      }
    </div>
  );
}

// ── Sección: Top autores ──────────────────────────────────────────────────────
function TopAuthors({ authors }) {
  const { t } = useTranslation();
  return (
    <div className="bg-panel rounded-tile shadow-tile border border-line p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-ink mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-mut" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5.916-3.51M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a4 4 0 015.916-3.51M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
        </svg>
        {t('dashboard.topAuthors.title')}
      </h2>
      {authors.length === 0
        ? <p className="text-sm text-mut text-center py-8">{t('dashboard.noData')}</p>
        : (
          <div className="space-y-3 flex-1 overflow-y-auto">
            {authors.map((a, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="text-xs font-medium text-mut w-4 shrink-0">{i + 1}</span>
                <Avatar name={a.author_name}/>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink truncate">{a.author_name}</p>
                  <p className="text-xs text-mut">{a.posts} posts</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-ink">{fmtNum(a.engagement)}</p>
                </div>
              </div>
            ))}
          </div>
        )
      }
    </div>
  );
}

// ── Sección: Posts destacados ─────────────────────────────────────────────────
function postBadge(r) {
  if (r >= 500) return { label: '🔥 VIRAL',   color: 'text-[var(--tag-viral)] bg-[color-mix(in_srgb,var(--tag-viral)_14%,transparent)]' };
  if (r >= 100) return { label: '↑ TRENDING', color: 'text-acc-deep bg-acc-soft' };
  if (r >= 30)  return { label: '↗ RISING',   color: 'text-good bg-[color-mix(in_srgb,var(--good)_12%,transparent)]' };
  return null;
}

// Fila de post reutilizable (Posts destacados + drawer de tema).
function PostListItem({ p }) {
  const { i18n } = useTranslation();
  const locale = i18n.language === 'es' ? 'es-ES' : 'en-US';
  const fmt = (ts) => ts ? new Date(ts).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  const badge = postBadge(p._reactions || 0);
  return (
    <div className="flex gap-3 py-3 first:pt-0">
      <Avatar name={p.author_name} size="sm"/>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-0.5">
          <span className="text-sm font-medium text-ink truncate">{p.author_name}</span>
          <span className="text-xs text-mut shrink-0 whitespace-nowrap">{fmt(p.fecha_post || p.created_at)}</span>
        </div>
        <p className="text-xs text-mut line-clamp-2 mb-2">{p.titulo || '—'}</p>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-xs text-mut">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5"/></svg>
            {fmtNum(p._reactions)}
          </span>
          <span className="flex items-center gap-1 text-xs text-mut">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
            {fmtNum(p.comments)}
          </span>
          {p.url && (
            <a href={p.url} target="_blank" rel="noopener noreferrer"
               className="flex items-center gap-1 text-xs text-mut hover:text-acc transition-colors">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
            </a>
          )}
          {badge && (
            <span className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded ${badge.color}`}>
              {badge.label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function FeaturedPosts({ posts }) {
  const { t } = useTranslation();
  return (
    <div className="bg-panel rounded-tile shadow-tile border border-line p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-ink mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-mut" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/>
        </svg>
        {t('dashboard.featured.title')}
      </h2>
      {posts.length === 0
        ? <p className="text-sm text-mut text-center py-8">{t('dashboard.noData')}</p>
        : (
          <div className="flex-1 overflow-y-auto divide-y divide-line">
            {posts.map((p, i) => <PostListItem key={i} p={p} />)}
          </div>
        )
      }
    </div>
  );
}

// ── Drawer: posts de un tema en tendencia ─────────────────────────────────────
function TopicDrawer({ topic, posts, onClose }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true));
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50">
      <div className={`absolute inset-0 bg-black/30 backdrop-blur-sm transition-opacity duration-300 ${shown ? 'opacity-100' : 'opacity-0'}`} onClick={onClose} />
      <div className={`absolute right-0 top-0 bottom-0 w-[440px] max-w-full bg-panel border-l border-line shadow-xl flex flex-col transition-transform duration-300 ease-out ${shown ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-line shrink-0">
          <div className="min-w-0">
            <Caps>{t('dashboard.trending.title')}</Caps>
            <h2 className="text-base font-semibold text-ink truncate mt-0.5">{topic.name}</h2>
            <p className="text-xs text-mut mt-0.5">
              {posts.length} {t('dashboard.trending.drawerCount', 'posts · respeta los filtros activos')}
            </p>
          </div>
          <button onClick={onClose} aria-label={t('common.close', 'Close')}
            className="press-active shrink-0 w-8 h-8 rounded-nav flex items-center justify-center text-mut hover:bg-panel2 hover:text-ink transition-colors active:scale-95">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pt-3 pb-4">
          {posts.length === 0
            ? <p className="text-sm text-mut text-center py-12">{t('dashboard.noData')}</p>
            : <div className="divide-y divide-line">{posts.map((p, i) => <PostListItem key={i} p={p} />)}</div>
          }
        </div>
      </div>
    </div>
  );
}

// ── Sección: Reparto de reacciones ────────────────────────────────────────────
// Tipos de reacción de LinkedIn → variable de color (tokens --rx-*) + emoji.
const RX_META = {
  LIKE:          { v: '--rx-recommend', emoji: '👍' },
  PRAISE:        { v: '--rx-celebrate', emoji: '👏' },
  APPRECIATION:  { v: '--rx-support',   emoji: '🙏' },
  EMPATHY:       { v: '--rx-love',      emoji: '❤️' },
  INTEREST:      { v: '--rx-interest',  emoji: '🤔' },
  ENTERTAINMENT: { v: '--rx-funny',     emoji: '😄' },
};

function ReactionBreakdown({ data }) {
  const { t } = useTranslation();
  const max = Math.max(...(data || []).map(r => r.count), 1);
  return (
    <div className="bg-panel rounded-tile border border-line shadow-tile p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-ink mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-mut" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3zM7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3"/>
        </svg>
        {t('dashboard.reactions.title')}
      </h2>
      {(!data || data.length === 0)
        ? <p className="text-sm text-mut text-center py-8">{t('dashboard.noData')}</p>
        : (
          <div className="space-y-3 flex-1 overflow-y-auto">
            {data.map(r => (
              <div key={r.type} className="grid items-center gap-2" style={{ gridTemplateColumns: '16px 90px 1fr 40px' }}>
                <span className="text-sm leading-none">{r.emoji}</span>
                <span className="text-xs text-ink2 truncate">{t(`posts.reactions.${r.type}`, r.type)}</span>
                <div className="h-[7px] rounded-full bg-panel2 overflow-hidden">
                  <div className="h-full w-full rounded-full origin-left transition-transform duration-300 ease-out"
                    style={{ transform: `scaleX(${r.count / max})`, backgroundColor: r.color }} />
                </div>
                <span className="text-xs text-mut text-right ct-mono">{r.count}</span>
              </div>
            ))}
          </div>
        )
      }
    </div>
  );
}

// ── Cómputo de datos ──────────────────────────────────────────────────────────
const DAY_NAMES_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAMES_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const HOUR_LABELS  = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);

function computeDashboard(curr, prev, currTopics, prevTopics, granularity, labels) {
  const postsCount    = curr.length;
  const reactTotal    = curr.reduce((s, p) => s + totalReactions(p), 0);
  const commTotal     = curr.reduce((s, p) => s + (p.comments || 0), 0);
  const sharesTotal   = curr.reduce((s, p) => s + (p.shares || 0), 0);

  const prevPostsCount = prev.length;
  const prevReactTotal = prev.reduce((s, p) => s + totalReactions(p), 0);
  const prevCommTotal  = prev.reduce((s, p) => s + (p.comments || 0), 0);
  const prevSharesTotal = prev.reduce((s, p) => s + (p.shares || 0), 0);

  // Actividad: por hora cuando el periodo es 24h, si no por día de semana
  const weeklyActivity = buildActivitySeries(curr, granularity, labels, totalReactions);

  // Top autores
  const authorMap = {};
  curr.forEach(p => {
    if (!p.author_name) return;
    if (!authorMap[p.author_name]) authorMap[p.author_name] = { author_name: p.author_name, posts: 0, engagement: 0 };
    authorMap[p.author_name].posts++;
    authorMap[p.author_name].engagement += totalReactions(p) + (p.comments || 0) + (p.shares || 0);
  });
  const topAuthors = Object.values(authorMap).sort((a, b) => b.engagement - a.engagement).slice(0, 8);

  // Posts destacados
  const featuredPosts = [...curr]
    .sort((a, b) => (totalReactions(b) + (b.comments || 0)) - (totalReactions(a) + (a.comments || 0)))
    .slice(0, 8)
    .map(p => ({ ...p, _reactions: totalReactions(p) }));

  // Temas en tendencia — agrupa por `canonical` (identidad estable entre idiomas)
  // y muestra el `canonical` para que la etiqueta sea consistente y legible
  // (los `display` vienen en idiomas mezclados; sin columna de idioma no se
  // puede elegir uno por interfaz de forma fiable). Fallback a esquemas antiguos.
  const countMap = (rows) => {
    const m = {};
    rows.forEach(r => {
      const key = r.canonical || r.display || r.topic || r.category || r.name || r.value;
      if (!key) return;
      const label = r.canonical || r.display || key;
      if (!m[key]) m[key] = { label, count: 0 };
      m[key].count++;
    });
    return m;
  };
  // La lista de tendencias respeta los filtros activos: solo cuenta temas de
  // posts presentes en `curr` (= filteredCurr, ya filtrado por autor/lista).
  const currIds = new Set(curr.map(p => p.id));
  const currCounts = countMap(currTopics.filter(r => currIds.has(r.post_id)));
  const prevCounts = countMap(prevTopics);
  const trendingTopics = Object.entries(currCounts)
    .map(([key, { label, count }]) => ({ key, name: label, count, delta: count - (prevCounts[key]?.count || 0) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // Reparto de reacciones por tipo (solo reacciones tipadas)
  const rxCounts = {};
  curr.forEach(p => {
    if (Array.isArray(p.reactions)) {
      p.reactions.forEach(r => { if (r?.type && r.count && RX_META[r.type]) rxCounts[r.type] = (rxCounts[r.type] || 0) + r.count; });
    }
  });
  const rxTotal = Object.values(rxCounts).reduce((s, n) => s + n, 0);
  const reactionBreakdown = Object.entries(rxCounts)
    .map(([type, count]) => ({
      type, count,
      pct: rxTotal ? Math.round((count / rxTotal) * 100) : 0,
      color: `var(${RX_META[type].v})`,
      emoji: RX_META[type].emoji,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    kpis: {
      posts_count:      postsCount,
      posts_change:     pctChange(postsCount, prevPostsCount),
      reactions_total:  reactTotal,
      reactions_change: pctChange(reactTotal, prevReactTotal),
      comments_count:   commTotal,
      comments_change:  pctChange(commTotal, prevCommTotal),
      shares_total:     sharesTotal,
      shares_change:    pctChange(sharesTotal, prevSharesTotal),
    },
    weeklyActivity,
    topAuthors,
    featuredPosts,
    trendingTopics,
    reactionBreakdown,
  };
}

// ── DashboardTab ──────────────────────────────────────────────────────────────
export default function DashboardTab({ userId }) {
  const { t, i18n } = useTranslation();
  const [rawCurr, setRawCurr]   = useState([]);
  const [rawPrev, setRawPrev]   = useState([]);
  const [currTopics, setCurrTopics] = useState([]);
  const [prevTopics, setPrevTopics] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [periodKey, setPeriodKey] = useState(DEFAULT_PERIOD);

  const [lists, setLists]               = useState([]);
  const [listItems, setListItems]       = useState([]);
  const [selectedAuthors, setSelectedAuthors] = useState([]);
  const [selectedListIds, setSelectedListIds] = useState([]);
  const [topicDrawer, setTopicDrawer]   = useState(null);

  useEffect(() => {
    supabase.from('lists').select('id, name').eq('user_id', userId).order('name')
      .then(({ data }) => setLists(data || []));
    supabase.from('list_items').select('list_id, url').eq('user_id', userId)
      .then(({ data }) => setListItems(data || []));
  }, [userId]);

  useEffect(() => { loadRaw(); }, [userId, periodKey]);

  const loadRaw = async () => {
    setLoading(true);
    setError('');
    setSelectedAuthors([]);
    setSelectedListIds([]);
    try {
      const hours    = periodHours(periodKey);
      const ms       = hours * 60 * 60 * 1000;
      const now      = new Date();
      const dateFrom = new Date(now.getTime() - ms);
      const datePrev = new Date(dateFrom.getTime() - ms);
      const fromISO  = dateFrom.toISOString();
      const prevISO  = datePrev.toISOString();

      const [{ data: curr, error: err }, { data: prev }] = await Promise.all([
        supabase.from('posts')
          .select('id, author_name, likes, comments, shares, reactions, fecha_post, created_at, titulo, url')
          .eq('user_id', userId).gte('fecha_post', fromISO),
        supabase.from('posts')
          .select('id, likes, comments, shares, reactions')
          .eq('user_id', userId).gte('fecha_post', prevISO).lt('fecha_post', fromISO),
      ]);
      if (err) throw new Error(err.message);

      const currPosts = curr || [];
      const prevPosts = prev || [];
      setRawCurr(currPosts);
      setRawPrev(prevPosts);

      // Cargar topics/categories para ambos periodos
      const currIds = currPosts.map(p => p.id);
      const prevIds = prevPosts.map(p => p.id);

      if (currIds.length > 0 || prevIds.length > 0) {
        const [ctRes, ptRes, ccRes, pcRes] = await Promise.all([
          currIds.length > 0
            ? supabase.from('post_topics').select('*').in('post_id', currIds.slice(0, 500))
            : Promise.resolve({ data: [] }),
          prevIds.length > 0
            ? supabase.from('post_topics').select('*').in('post_id', prevIds.slice(0, 500))
            : Promise.resolve({ data: [] }),
          currIds.length > 0
            ? supabase.from('post_categories').select('*').in('post_id', currIds.slice(0, 500))
            : Promise.resolve({ data: [] }),
          prevIds.length > 0
            ? supabase.from('post_categories').select('*').in('post_id', prevIds.slice(0, 500))
            : Promise.resolve({ data: [] }),
        ]);

        // Usar la tabla que tenga datos
        const topicsHaveData = !ctRes.error && ctRes.data?.length > 0;
        setCurrTopics(topicsHaveData ? (ctRes.data || []) : (ccRes.data || []));
        setPrevTopics(topicsHaveData ? (ptRes.data || []) : (pcRes.data || []));
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const authorOptions = useMemo(() =>
    [...new Set(rawCurr.map(p => p.author_name).filter(Boolean))].sort()
      .map(a => ({ value: a, label: a })),
  [rawCurr]);

  const listOptions = useMemo(() => lists.map(l => ({ value: l.id, label: l.name })), [lists]);

  const filteredCurr = useMemo(() => {
    let posts = rawCurr;
    if (selectedAuthors.length > 0) posts = posts.filter(p => selectedAuthors.includes(p.author_name));
    if (selectedListIds.length > 0) {
      const urls = listItems.filter(li => selectedListIds.includes(li.list_id)).map(li => li.url);
      const slugs = urls.map(u => { const m = u?.match(/linkedin\.com\/(?:in|company)\/([^/?#]+)/); return m ? m[1] : null; }).filter(Boolean);
      posts = slugs.length > 0 ? posts.filter(p => p.url && slugs.some(s => p.url.includes(`/posts/${s}`))) : [];
    }
    return posts;
  }, [rawCurr, selectedAuthors, selectedListIds, listItems]);

  const granularity = periodKey === '24h' ? 'hour' : 'day';
  const labels = granularity === 'hour'
    ? HOUR_LABELS
    : (i18n.language === 'es' ? DAY_NAMES_ES : DAY_NAMES_EN);
  const data = useMemo(
    () => computeDashboard(filteredCurr, rawPrev, currTopics, prevTopics, granularity, labels),
    [filteredCurr, rawPrev, currTopics, prevTopics, granularity, labels],
  );
  const heatmap = useMemo(
    () => buildActivityHeatmap(filteredCurr, granularity),
    [filteredCurr, granularity],
  );
  const kpiTrends = useMemo(
    () => buildKpiTrends(filteredCurr, periodHours(periodKey), totalReactions),
    [filteredCurr, periodKey],
  );

  // Posts del tema seleccionado: cruza en memoria los post_id de esa categoría
  // (misma fuente que la lista de tendencias) con filteredCurr, que ya respeta
  // los filtros activos de autores/listas/periodo.
  const topicPosts = useMemo(() => {
    if (!topicDrawer) return [];
    const ids = new Set();
    currTopics.forEach(r => {
      const k = r.canonical || r.display || r.topic || r.category || r.name;
      if (k === topicDrawer.key) ids.add(r.post_id);
    });
    return filteredCurr
      .filter(p => ids.has(p.id))
      .map(p => ({ ...p, _reactions: totalReactions(p) }))
      .sort((a, b) => (b._reactions + (b.comments || 0)) - (a._reactions + (a.comments || 0)));
  }, [topicDrawer, currTopics, filteredCurr]);

  const hasFilters = selectedAuthors.length > 0 || selectedListIds.length > 0;

  const periodCtl = <PeriodButtons value={periodKey} onChange={setPeriodKey} />;
  const refreshBtn = (
    <button onClick={loadRaw} className={btn.secondary}>
      <Icon.Refresh />
      <span className="hidden sm:inline">{t('common.refresh')}</span>
    </button>
  );
  useTopbarSlot(() => ({
    title: t('nav.dashboard'),
    actions: <div className="flex items-center gap-2">{periodCtl}<ThemeToggle />{refreshBtn}</div>,
  }), [periodKey]);

  if (loading) return <LoadingSkeleton />;
  if (error) return (
    <div className="space-y-4">
      <PageHeader title="Dashboard" />
      <div className="bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] rounded-tile px-4 py-3 text-sm text-bad flex items-center justify-between">
        <span>{error}</span>
        <button onClick={loadRaw} className="font-medium underline">{t('common.retry', 'Retry')}</button>
      </div>
    </div>
  );

  const kpi = data.kpis;

  return (
    <div className="space-y-5">
      <div className="md:hidden">
        <PageHeader
          title={t('nav.dashboard')}
          actions={<div className="flex items-center gap-2">{periodCtl}{refreshBtn}</div>}
        />
      </div>

      {/* Asistente IA */}
      <AiAssistant />

      {/* Filtros */}
      <div className="flex items-center gap-2 flex-wrap">
        <FilterDropdown
          label={t('dashboard.filters.authors')} searchable
          icon={<svg className="w-3.5 h-3.5 mr-0.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>}
          options={authorOptions} selected={selectedAuthors} onChange={setSelectedAuthors}
        />
        <FilterDropdown
          label={t('dashboard.filters.lists')}
          icon={<svg className="w-3.5 h-3.5 mr-0.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>}
          options={listOptions} selected={selectedListIds} onChange={setSelectedListIds}
        />
        {hasFilters && (
          <>
            <button onClick={() => { setSelectedAuthors([]); setSelectedListIds([]); }}
              className="text-xs text-bad hover:text-bad px-2 py-1.5">
              {t('common.clearFilters', 'Clear filters')}
            </button>
            <span className="text-xs text-mut">{filteredCurr.length} / {rawCurr.length} posts</span>
          </>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10l6 6v8a2 2 0 01-2 2z"/></svg>}
          label={t('dashboard.kpis.posts')} value={fmtNum(kpi.posts_count)}
          trend={kpi.posts_change} subtitle={t('dashboard.vsLastPeriod')}
          series={kpiTrends.posts} index={0}
        />
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5"/></svg>}
          label={t('dashboard.kpis.reactions')} value={fmtNum(kpi.reactions_total)}
          trend={kpi.reactions_change} subtitle={t('dashboard.vsLastPeriod')}
          series={kpiTrends.reactions} index={1}
        />
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>}
          label={t('dashboard.kpis.comments')} value={fmtNum(kpi.comments_count)}
          trend={kpi.comments_change} subtitle={t('dashboard.vsLastPeriod')}
          series={kpiTrends.comments} index={2}
        />
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>}
          label={t('dashboard.kpis.shares')}
          value={fmtNum(kpi.shares_total)}
          trend={kpi.shares_change}
          subtitle={t('dashboard.vsLastPeriod')}
          series={kpiTrends.shares} index={3}
        />
      </div>

      {/* Fila 2: Gráfico (75%) + Temas en tendencia (25%) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-stretch">
        <div className="lg:col-span-3 flex flex-col" style={{ minHeight: 320 }}>
          <WeeklyChart data={data.weeklyActivity} granularity={granularity} />
        </div>
        <div className="flex flex-col">
          <TrendingTopics topics={data.trendingTopics} onSelect={setTopicDrawer} />
        </div>
      </div>

      {/* Fila intermedia: Heatmap + reparto de reacciones */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <ActivityHeatmap data={heatmap} />
        <ReactionBreakdown data={data.reactionBreakdown} />
      </div>

      {/* Fila 3: Top autores (33%) + Posts destacados (67%) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <div className="flex flex-col">
          <TopAuthors authors={data.topAuthors} />
        </div>
        <div className="lg:col-span-2 flex flex-col">
          <FeaturedPosts posts={data.featuredPosts} />
        </div>
      </div>

      {topicDrawer && (
        <TopicDrawer topic={topicDrawer} posts={topicPosts} onClose={() => setTopicDrawer(null)} />
      )}
    </div>
  );
}
