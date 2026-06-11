import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import { Spinner, PageHeader } from './ui.jsx';

function StatCard({ label, value, accent }) {
  return (
    <div className={`bg-white rounded-lg border border-gray-200 border-l-4 ${accent} p-4`}>
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">{label}</p>
      <p className="text-2xl font-semibold text-gray-900">{value}</p>
    </div>
  );
}

function SummaryRow({ label, value, valueClass = 'text-gray-900' }) {
  return (
    <div className="flex justify-between items-center py-2.5">
      <span className="text-sm text-gray-600">{label}</span>
      <span className={`text-sm font-medium ${valueClass}`}>{value}</span>
    </div>
  );
}

export default function StatsTab({ userId }) {
  const { t, i18n } = useTranslation();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
    const t = setInterval(loadStats, 30000);
    return () => clearInterval(t);
  }, [userId]);

  const loadStats = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const [sentToday, extracted, failedToday, allPosts] = await Promise.all([
        supabase.from('posts').select('id', { count: 'exact' }).eq('user_id', userId).eq('status', 'sent').gte('sent_to_published_at', today.toISOString()),
        supabase.from('posts').select('id', { count: 'exact' }).eq('user_id', userId).eq('status', 'extracted'),
        supabase.from('activity_log').select('id', { count: 'exact' }).eq('user_id', userId).eq('status', 'failed').gte('attempted_at', today.toISOString()),
        supabase.from('posts').select('id', { count: 'exact' }).eq('user_id', userId),
      ]);

      const s = sentToday.count || 0;
      const f = failedToday.count || 0;
      setStats({
        sentToday:   s,
        extracted:   extracted.count || 0,
        failedToday: f,
        totalPosts:  allPosts.count || 0,
        successRate: (s + f) > 0 ? Math.round((s / (s + f)) * 100) : 0,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-16"><Spinner /></div>;
  if (!stats) return null;

  const lastUpdate = new Date().toLocaleTimeString(i18n.language === 'es' ? 'es-ES' : 'en-US', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('stats.title')}
        meta={t('stats.updatedAt', { time: lastUpdate })}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label={t('stats.sentToday')}        value={stats.sentToday}   accent="border-l-green-500" />
        <StatCard label={t('stats.extractedPending')} value={stats.extracted}   accent="border-l-gray-400" />
        <StatCard label={t('stats.errorsToday')}      value={stats.failedToday} accent="border-l-red-400" />
        <StatCard label={t('stats.totalInDb')}        value={stats.totalPosts}  accent="border-l-blue-500" />
      </div>

      <div className="bg-white rounded-lg border border-gray-200 px-4">
        <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider pt-4 pb-2">{t('stats.daySummary')}</h3>
        <div className="divide-y divide-gray-100">
          <SummaryRow label={t('stats.postsSent')}  value={stats.sentToday}         valueClass="text-green-600" />
          <SummaryRow label={t('stats.errors')}     value={stats.failedToday}        valueClass="text-red-500" />
          <SummaryRow label={t('stats.successRate')} value={`${stats.successRate}%`} valueClass="text-blue-600" />
          <SummaryRow label={t('stats.totalInDb')}  value={stats.totalPosts} />
        </div>
        <p className="text-xs text-gray-400 py-3">{t('stats.autoUpdate')}</p>
      </div>
    </div>
  );
}
