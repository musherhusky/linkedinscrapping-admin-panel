import { useState, useEffect } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend,
} from 'recharts';
import { Spinner, PageHeader } from './ui.jsx';

// ── Helpers ───────────────────────────────────────────────────────────────────
const API_URL    = 'https://project-r8j5l.vercel.app/api/dashboard';
const API_SECRET = import.meta.env.VITE_DASHBOARD_SECRET || '';

function fmtNum(n) {
  if (n == null) return '—';
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return new Intl.NumberFormat('es-ES').format(n);
}

function fmtPct(n) {
  if (n == null) return '—';
  return `${n.toFixed(1)}%`;
}

function TrendBadge({ value, unit = '%' }) {
  if (value == null) return null;
  const abs = Math.abs(value).toFixed(unit === 'pp' ? 1 : 0);
  if (value > 0) return (
    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-green-600">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7 7 7"/><path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18"/></svg>
      +{abs}{unit}
    </span>
  );
  if (value < 0) return (
    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-red-500">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 14l-7 7-7-7"/><path strokeLinecap="round" strokeLinejoin="round" d="M12 21V3"/></svg>
      {abs}{unit}
    </span>
  );
  return <span className="text-xs font-medium text-gray-400">→ 0{unit}</span>;
}

function Avatar({ initials, color = '#6366f1', size = 'md' }) {
  const sz = size === 'sm' ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm';
  return (
    <span className={`${sz} rounded-full flex items-center justify-center font-semibold text-white shrink-0`}
      style={{ backgroundColor: color }}>
      {initials}
    </span>
  );
}

// ── KPI Card ──────────────────────────────────────────────────────────────────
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

// ── Skeleton ──────────────────────────────────────────────────────────────────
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

// ── Actividad semanal ─────────────────────────────────────────────────────────
const CHART_TOOLTIP = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm px-3 py-2 text-xs">
      <p className="font-medium text-gray-700 mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>{p.name}: {new Intl.NumberFormat('es-ES').format(p.value)}</p>
      ))}
    </div>
  );
};

function WeeklyChart({ data }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <h2 className="text-sm font-medium text-gray-900 mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
        </svg>
        Actividad semanal
      </h2>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} barCategoryGap="30%" barGap={2}>
          <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
          <YAxis hide />
          <Tooltip content={<CHART_TOOLTIP />} />
          <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
          <Bar dataKey="posts" name="Posts publicados" fill="#2563eb" radius={[3, 3, 0, 0]} />
          <Bar dataKey="reactions_scaled" name="Reacciones (÷10)" fill="#bfdbfe" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Temas en tendencia ────────────────────────────────────────────────────────
function TrendingTopics({ topics }) {
  const max = Math.max(...(topics || []).map(t => t.count), 1);
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-medium text-gray-900 flex items-center gap-1.5">
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/>
          </svg>
          Temas en tendencia
        </h2>
      </div>
      <div className="space-y-3">
        {(topics || []).map((t, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="text-xs font-medium text-gray-400 w-4 shrink-0">{i + 1}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-sm text-gray-800 font-medium truncate">{t.topic}</span>
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <span className="text-xs text-gray-500">{t.count}</span>
                  {t.delta != null && (
                    <span className={`text-xs font-medium ${t.delta > 0 ? 'text-green-600' : t.delta < 0 ? 'text-red-500' : 'text-gray-400'}`}>
                      {t.delta > 0 ? `+${t.delta}` : t.delta === 0 ? '0' : t.delta}
                    </span>
                  )}
                </div>
              </div>
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${(t.count / max) * 100}%` }} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Top autores ───────────────────────────────────────────────────────────────
function TopAuthors({ authors }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <h2 className="text-sm font-medium text-gray-900 mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5.916-3.51M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a4 4 0 015.916-3.51M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
        </svg>
        Top autores por engagement
      </h2>
      <div className="space-y-3">
        {(authors || []).map((a, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="text-xs font-medium text-gray-400 w-4 shrink-0">{i + 1}</span>
            <Avatar initials={a.initials || a.name?.slice(0, 2).toUpperCase()} color={a.color} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{a.name}</p>
              {(a.role || a.company) && (
                <p className="text-xs text-gray-400 truncate">
                  {[a.role, a.company].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-semibold text-gray-900">{fmtNum(a.engagement)}</p>
              <p className="text-xs text-gray-400">{a.posts} posts</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Posts destacados ──────────────────────────────────────────────────────────
const POST_BADGES = {
  VIRAL:    { label: 'VIRAL',    color: 'bg-orange-50 text-orange-600 border border-orange-200' },
  TRENDING: { label: 'TRENDING', color: 'bg-blue-50 text-blue-600 border border-blue-200' },
  SUBIENDO: { label: 'SUBIENDO', color: 'bg-green-50 text-green-700 border border-green-200' },
};

function FeaturedPosts({ posts }) {
  const fmt = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleDateString('es-ES', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <h2 className="text-sm font-medium text-gray-900 mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/>
        </svg>
        Posts más destacados de la semana
      </h2>
      <div className="space-y-3">
        {(posts || []).map((p, i) => {
          const badge = p.badge ? POST_BADGES[p.badge.toUpperCase()] : null;
          return (
            <div key={i} className="flex gap-3 py-2 border-b border-gray-50 last:border-0">
              <Avatar initials={p.author_initials || p.author_name?.slice(0, 2).toUpperCase()} color={p.author_color} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="text-sm font-medium text-gray-900 truncate">{p.author_name}</span>
                  <span className="text-xs text-gray-400 shrink-0">{fmt(p.timestamp)}</span>
                </div>
                <p className="text-xs text-gray-500 line-clamp-2 mb-1.5">{p.content}</p>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 text-xs text-gray-400">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5"/></svg>
                    {fmtNum(p.reactions)}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-gray-400">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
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
    </div>
  );
}

// ── DashboardTab ──────────────────────────────────────────────────────────────
export default function DashboardTab({ userId }) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [days, setDays]       = useState(30);

  useEffect(() => { loadDashboard(); }, [userId, days]);

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}?userId=${userId}&days=${days}`, {
        headers: { 'x-vercel-cron-secret': API_SECRET },
      });
      if (!res.ok) throw new Error(`Error ${res.status}: ${res.statusText}`);
      const json = await res.json();
      // Escalar reacciones para el gráfico
      if (json.weekly_activity) {
        json.weekly_activity = json.weekly_activity.map(d => ({
          ...d,
          reactions_scaled: Math.round((d.reactions || 0) / 10),
        }));
      }
      setData(json);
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
        <button onClick={loadDashboard} className="text-red-600 hover:text-red-700 font-medium text-xs underline">
          Reintentar
        </button>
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
            <option value={7}>Últimos 7 días</option>
            <option value={30}>Últimos 30 días</option>
            <option value={90}>Últimos 90 días</option>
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
          subtitle="vs. semana anterior"
        />
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5"/></svg>}
          label="Reacciones totales"
          value={fmtNum(kpi.reactions_total)}
          trend={kpi.reactions_change}
          subtitle="vs. semana anterior"
        />
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>}
          label="Comentarios"
          value={fmtNum(kpi.comments_count)}
          trend={kpi.comments_change}
          subtitle="vs. semana anterior"
        />
        <KpiCard
          icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>}
          label="Engagement medio"
          value={fmtPct(kpi.engagement_rate)}
          trend={kpi.engagement_change}
          trendUnit="pp"
          subtitle="reacciones / alcance est."
        />
      </div>

      {/* Gráfico + Tendencias */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <WeeklyChart data={data?.weekly_activity || []} />
        </div>
        <TrendingTopics topics={data?.trending_topics} />
      </div>

      {/* Autores + Posts destacados */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <TopAuthors authors={data?.top_authors} />
        <FeaturedPosts posts={data?.featured_posts} />
      </div>
    </div>
  );
}
