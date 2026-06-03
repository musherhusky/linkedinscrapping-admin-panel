import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

function StatCard({ label, value, icon, borderColor }) {
  return (
    <div className={`bg-white rounded-xl border border-gray-200 border-l-4 ${borderColor} p-5`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
          <p className="text-3xl font-semibold text-gray-900 mt-1">{value}</p>
        </div>
        <span className="text-3xl opacity-80">{icon}</span>
      </div>
    </div>
  );
}

export default function StatsTab({ userId }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
    const interval = setInterval(loadStats, 30000);
    return () => clearInterval(interval);
  }, [userId]);

  const loadStats = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const [sentToday, extracted, failedToday, allPosts] = await Promise.all([
        supabase.from('posts').select('id').eq('user_id', userId).eq('status', 'sent').gte('sent_to_published_at', today.toISOString()),
        supabase.from('posts').select('id').eq('user_id', userId).eq('status', 'extracted'),
        supabase.from('activity_log').select('id').eq('user_id', userId).eq('status', 'failed').gte('attempted_at', today.toISOString()),
        supabase.from('posts').select('id').eq('user_id', userId),
      ]);

      const sentCount   = sentToday.data?.length || 0;
      const failedCount = failedToday.data?.length || 0;
      const total       = sentCount + failedCount;

      setStats({
        sentToday:   sentCount,
        extracted:   extracted.data?.length || 0,
        failedToday: failedCount,
        totalPosts:  allPosts.data?.length || 0,
        successRate: total > 0 ? Math.round((sentCount / total) * 100) : 0,
      });
    } catch (err) {
      console.error('Error cargando stats:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-600 border-t-transparent" />
    </div>
  );

  if (!stats) return null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Enviados hoy"         value={stats.sentToday}   icon="✅" borderColor="border-l-green-500" />
        <StatCard label="Extraídos sin enviar"  value={stats.extracted}   icon="📥" borderColor="border-l-blue-500" />
        <StatCard label="Errores hoy"           value={stats.failedToday} icon="❌" borderColor="border-l-red-500" />
        <StatCard label="Total en base de datos" value={stats.totalPosts}  icon="📊" borderColor="border-l-purple-500" />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Resumen del día</h3>
        <div className="divide-y divide-gray-100">
          {[
            { label: 'Posts enviados',  value: stats.sentToday,   color: 'text-green-600' },
            { label: 'Errores',         value: stats.failedToday, color: 'text-red-500' },
            { label: 'Tasa de éxito',   value: `${stats.successRate}%`, color: 'text-blue-600' },
            { label: 'Total en BD',     value: stats.totalPosts,  color: 'text-gray-900' },
          ].map(({ label, value, color }) => (
            <div key={label} className="flex justify-between items-center py-3">
              <span className="text-sm text-gray-600">{label}</span>
              <span className={`text-sm font-semibold ${color}`}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-gray-400 text-center">Se actualiza cada 30 segundos</p>
    </div>
  );
}
