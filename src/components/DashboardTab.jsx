import { useState, useEffect } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend,
} from 'recharts';
import { supabase } from '../supabaseClient';
import { Spinner, PageHeader } from './ui.jsx';

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtNum(n) {
  if (n == null) return '—';
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return new Intl.NumberFormat('es-ES').format(n);
}

function fmtPct(n) {
  if (n == null) return '—';
  return `${n.toFixed(1)}%`;
}

function isoDate(d) {
  return d.toISOString().split('T')[0];
}

function pctChange(curr, prev) {
  if (!prev) return null;
  return Math.round(((curr - prev) / prev) * 100);
}

// Genera una paleta de colores consistente para cada autor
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

// ── Componentes de UI ─────────────────────────────────────────────────────────
function TrendBadge({ value, unit = '%' }) {
  if (value == null) return null;
  const abs = Math.abs(value).toFixed(unit === 'pp' ? 1 : 0);
  if (value > 0) return (
    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-green-600">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7"/>
      </svg>
      +{abs}{unit}
    </span>
  );
  if (value < 0) return (
    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-red-500">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/>
      </svg>
      {abs}{unit}
    </span>
  );
  return <span className="text-xs font-medium text-gray-400">sin cambios</span>;
}

function Avatar({ name, size = 'md' }) {
  const sz = size === 'sm' ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm';
  return (
    <span className={`${sz} rounded-full flex items-center justify-center font-semibold text-white shrink-0`}
      style={{ backgroundColor: avatarColor(name) }}>
      {initials(name)}
    </span>
  );
}

function KpiCard({ icon, label, value, trend, trendUnit, subtitle }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-gray-400">{icon}</span>
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</p>
      </div>
      <p className="text-3xl font-semibold text-gray-900 leading-none mb-2">{value}</p>
      <div className="flex items-center gap-2">
        <TrendBadge value={trend} unit={trendUnit} />
        {subtitle && <span className="text-xs text-gray-400">{subtitle}</span>}
      </div>
    </div>
  );
}

function Skeleton({ className }) {
  return <div className={`bg-gray-100 rounded animate-pulse ${className}`} />;
}

function LoadingSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-lg border border-gray-200 p-5">
          <Skeleton className="h-4 w-32 mb-4" />
          <Skeleton className="h-48 w-full" />
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-5 space-y-3">
          <Skeleton className="h-4 w-32 mb-2" />
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-7 w-full" />)}
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="bg-white rounded-lg border border-gray-200 p-5 space-y-3">
            <Skeleton className="h-4 w-40 mb-2" />
            {[...Array(4)].map((_, j) => <Skeleton key={j} className="h-10 w-full" />)}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Chart tooltip ─────────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm px-3 py-2 text-xs">
      <p className="font-medium text-gray-700 mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>{p.name}: {new Intl.NumberFormat('es-ES').format(p.value)}</p>
      ))}
    </div>
  );
}

function WeeklyChart({ data }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-gray-900 mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
        </svg>
        Actividad por día de la semana
      </h2>
      {data.length === 0
        ? <p className="text-sm text-gray-400 text-center py-12">Sin datos en el periodo seleccionado</p>
        : (
          <ResponsiveContainer width="100%" height="100%" minHeight={200} className="flex-1">
            <BarChart data={data} barCategoryGap="30%" barGap={2}>
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip content={<ChartTooltip />} />
              <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
              <Bar dataKey="posts" name="Posts" fill="#2563eb" radius={[3, 3, 0, 0]} />
              <Bar dataKey="reactions_scaled" name="Reacciones (÷10)" fill="#bfdbfe" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )
      }
    </div>
  );
}

function TopAuthors({ authors }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-gray-900 mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5.916-3.51M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a4 4 0 015.916-3.51M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
        </svg>
        Top autores por engagement
      </h2>
      {authors.length === 0
        ? <p className="text-sm text-gray-400 text-center py-8">Sin datos</p>
        : (
          <div className="space-y-3">
            {authors.map((a, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="text-xs font-medium text-gray-400 w-4 shrink-0">{i + 1}</span>
                <Avatar name={a.author_name} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{a.author_name}</p>
                  <p className="text-xs text-gray-400">{a.posts} posts</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-gray-900">{fmtNum(a.engagement)}</p>
                  <p className="text-xs text-gray-400">engagement</p>
                </div>
              </div>
            ))}
          </div>
        )
      }
    </div>
  );
}

function FeaturedPosts({ posts }) {
  const fmt = (ts) => {
    if (!ts) return '';
    return new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  };

  const getBadge = (reactions) => {
    if (reactions >= 500) return { label: 'VIRAL',    color: 'bg-orange-50 text-orange-600 border border-orange-200' };
    if (reactions >= 100) return { label: 'TRENDING', color: 'bg-blue-50 text-blue-600 border border-blue-200' };
    if (reactions >= 30)  return { label: 'SUBIENDO', color: 'bg-green-50 text-green-700 border border-green-200' };
    return null;
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <h2 className="text-sm font-medium text-gray-900 mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/>
        </svg>
        Posts más destacados
      </h2>
      {posts.length === 0
        ? <p className="text-sm text-gray-400 text-center py-8">Sin datos</p>
        : (
          <div className="space-y-3">
            {posts.map((p, i) => {
              const badge = getBadge(p._reactions || 0);
              return (
                <div key={i} className="flex gap-3 py-2 border-b border-gray-50 last:border-0">
                  <Avatar name={p.author_name} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="text-sm font-medium text-gray-900 truncate">{p.author_name}</span>
                      <span className="text-xs text-gray-400 shrink-0">{fmt(p.fecha_post || p.created_at)}</span>
                    </div>
                    <p className="text-xs text-gray-500 line-clamp-2 mb-1.5">{p.titulo || p.content_preview || '—'}</p>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 text-xs text-gray-400">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5"/>
                        </svg>
                        {fmtNum(p._reactions)}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-gray-400">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
                        </svg>
                        {fmtNum(p.comments)}
                      </span>
                      {badge && (
                        <span className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded ${badge.color}`}>
                          {badge.label}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      }
    </div>
  );
}

// ── Lógica de datos ───────────────────────────────────────────────────────────
const DAYS_LABELS = { 7: 'Últimos 7 días', 30: 'Últimos 30 días', 90: 'Últimos 90 días' };
const DAY_NAMES   = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

// Suma todos los counts del array JSONB reactions (ej: [{type:"LIKE",count:55},…])
function totalReactions(p) {
  if (Array.isArray(p.reactions)) {
    return p.reactions.reduce((s, r) => s + (r.count || 0), 0);
  }
  return p.likes || 0;
}

async function fetchDashboardData(userId, days) {
  const now       = new Date();
  const dateFrom  = new Date(now); dateFrom.setDate(now.getDate() - days);
  const datePrev  = new Date(dateFrom); datePrev.setDate(dateFrom.getDate() - days);

  const fromISO = isoDate(dateFrom);
  const prevISO = isoDate(datePrev);

  // Periodo actual
  const { data: current, error: errCurr } = await supabase
    .from('posts')
    .select('id, author_name, likes, comments, shares, reactions, fecha_post, created_at, titulo, url')
    .eq('user_id', userId)
    .gte('fecha_post', fromISO);

  if (errCurr) throw new Error(errCurr.message);

  // Periodo anterior (para % cambio)
  const { data: previous } = await supabase
    .from('posts')
    .select('id, likes, comments, reactions')
    .eq('user_id', userId)
    .gte('fecha_post', prevISO)
    .lt('fecha_post', fromISO);

  const curr = current || [];
  const prev = previous || [];

  // ── KPIs ──
  const postsCount    = curr.length;
  const reactTotal    = curr.reduce((s, p) => s + totalReactions(p), 0);
  const commTotal     = curr.reduce((s, p) => s + (p.comments || 0), 0);
  const sharesTotal   = curr.reduce((s, p) => s + (p.shares || 0), 0);
  const engagementAvg = postsCount > 0 ? (reactTotal + commTotal + sharesTotal) / postsCount : 0;

  const prevPostsCount = prev.length;
  const prevReactTotal = prev.reduce((s, p) => s + totalReactions(p), 0);
  const prevCommTotal  = prev.reduce((s, p) => s + (p.comments || 0), 0);

  // ── Actividad por día de la semana ──
  const byDow = Array.from({ length: 7 }, (_, i) => ({ day: DAY_NAMES[i], posts: 0, reactions: 0 }));
  curr.forEach(p => {
    const d = new Date(p.fecha_post || p.created_at);
    if (!isNaN(d)) {
      const dow = d.getDay();
      byDow[dow].posts++;
      byDow[dow].reactions += totalReactions(p);
    }
  });
  // Rotar para empezar en lunes
  const weeklyActivity = [...byDow.slice(1), byDow[0]].map(d => ({
    ...d,
    reactions_scaled: Math.round(d.reactions / 10),
  }));

  // ── Top autores ──
  const authorMap = {};
  curr.forEach(p => {
    if (!p.author_name) return;
    if (!authorMap[p.author_name]) authorMap[p.author_name] = { author_name: p.author_name, posts: 0, engagement: 0 };
    authorMap[p.author_name].posts++;
    authorMap[p.author_name].engagement += totalReactions(p) + (p.comments || 0) + (p.shares || 0);
  });
  const topAuthors = Object.values(authorMap)
    .sort((a, b) => b.engagement - a.engagement)
    .slice(0, 8);

  // ── Posts destacados (orden por engagement total) ──
  const featuredPosts = [...curr]
    .sort((a, b) => (totalReactions(b) + (b.comments || 0)) - (totalReactions(a) + (a.comments || 0)))
    .slice(0, 6)
    // Añadimos campo calculado para la card
    .map(p => ({ ...p, _reactions: totalReactions(p) }));

  return {
    kpis: {
      posts_count:      postsCount,
      posts_change:     pctChange(postsCount, prevPostsCount),
      reactions_total:  reactTotal,
      reactions_change: pctChange(reactTotal, prevReactTotal),
      comments_count:   commTotal,
      comments_change:  pctChange(commTotal, prevCommTotal),
      engagement_avg:   engagementAvg,
    },
    weekly_activity: weeklyActivity,
    top_authors:     topAuthors,
    featured_posts:  featuredPosts,
  };
}

// ── DashboardTab ──────────────────────────────────────────────────────────────
export default function DashboardTab({ userId }) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [days, setDays]       = useState(30);

  useEffect(() => { load(); }, [userId, days]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchDashboardData(userId, days);
      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSkeleton />;

  if (error) return (
    <div className="space-y-4">
      <PageHeader title="Dashboard" />
      <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-600 flex items-center justify-between">
        <span>{error}</span>
        <button onClick={load} className="font-medium underline">Reintentar</button>
      </div>
    </div>
  );

  const kpi = data?.kpis || {};

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dashboard"
        actions={
          <select
            value={days}
            onChange={e => setDays(Number(e.target.value))}
            className="text-sm border border-gray-300 rounded-md px-2.5 py-1.5 text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {Object.entries(DAYS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10l6 6v8a2 2 0 01-2 2z"/></svg>}
          label="Posts publicados"
          value={fmtNum(kpi.posts_count)}
          trend={kpi.posts_change}
          subtitle="vs. periodo anterior"
        />
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5"/></svg>}
          label="Reacciones totales"
          value={fmtNum(kpi.reactions_total)}
          trend={kpi.reactions_change}
          subtitle="vs. periodo anterior"
        />
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>}
          label="Comentarios"
          value={fmtNum(kpi.comments_count)}
          trend={kpi.comments_change}
          subtitle="vs. periodo anterior"
        />
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>}
          label="Engagement medio"
          value={kpi.engagement_avg != null ? kpi.engagement_avg.toFixed(1) : '—'}
          subtitle="(reacciones + comentarios) / post"
        />
      </div>

      {/* Gráfico + Top autores — misma altura */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <div className="lg:col-span-2 flex">
          <WeeklyChart data={data?.weekly_activity || []} />
        </div>
        <div className="flex">
          <TopAuthors authors={data?.top_authors || []} />
        </div>
      </div>

      {/* Posts destacados */}
      <FeaturedPosts posts={data?.featured_posts || []} />
    </div>
  );
}
