import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export default function StatsTab({ userId }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
    const interval = setInterval(loadStats, 30000); // Actualizar cada 30s
    return () => clearInterval(interval);
  }, [userId]);

  const loadStats = async () => {
    try {
      // Posts enviados hoy
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data: sentToday } = await supabase
        .from('hallon_posts')
        .select('id')
        .eq('user_id', userId)
        .eq('status', 'sent')
        .gte('sent_to_hallon', today.toISOString());

      // Posts extraídos (no enviados)
      const { data: extracted } = await supabase
        .from('hallon_posts')
        .select('id')
        .eq('user_id', userId)
        .eq('status', 'extracted');

      // Errores hoy
      const { data: failedToday } = await supabase
        .from('hallon_log')
        .select('id')
        .eq('user_id', userId)
        .eq('status', 'failed')
        .gte('attempted_at', today.toISOString());

      // Total posts
      const { data: allPosts } = await supabase
        .from('hallon_posts')
        .select('id')
        .eq('user_id', userId);

      const sentCount = sentToday?.length || 0;
      const failedCount = failedToday?.length || 0;
      const total = sentCount + failedCount;
      const successRate = total > 0 ? Math.round((sentCount / total) * 100) : 0;

      setStats({
        sentToday: sentToday?.length || 0,
        extracted: extracted?.length || 0,
        failedToday: failedToday?.length || 0,
        totalPosts: allPosts?.length || 0,
        successRate,
      });
    } catch (err) {
      console.error('Error cargando stats:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
      </div>
    );
  }

  if (!stats) return null;

  const StatCard = ({ label, value, icon, color }) => (
    <div className={`bg-white p-4 sm:p-6 rounded-lg shadow border-l-4 ${color}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-600 text-xs sm:text-sm">{label}</p>
          <p className="text-2xl sm:text-3xl font-bold text-gray-800 mt-1 sm:mt-2">{value}</p>
        </div>
        <span className="text-3xl sm:text-4xl">{icon}</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Estadísticas</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Enviados hoy"
          value={stats.sentToday}
          icon="✅"
          color="border-green-500"
        />
        <StatCard
          label="Extraídos (sin enviar)"
          value={stats.extracted}
          icon="💾"
          color="border-blue-500"
        />
        <StatCard
          label="Errores hoy"
          value={stats.failedToday}
          icon="❌"
          color="border-red-500"
        />
        <StatCard
          label="Total posts"
          value={stats.totalPosts}
          icon="📊"
          color="border-purple-500"
        />
      </div>

      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">
          📈 Resumen del día
        </h3>
        <div className="space-y-3">
          <div className="flex justify-between items-center pb-2 border-b">
            <span className="text-gray-600">Posts enviados:</span>
            <span className="font-semibold text-green-600">{stats.sentToday}</span>
          </div>
          <div className="flex justify-between items-center pb-2 border-b">
            <span className="text-gray-600">Errores:</span>
            <span className="font-semibold text-red-600">{stats.failedToday}</span>
          </div>
          <div className="flex justify-between items-center pb-2 border-b">
            <span className="text-gray-600">Tasa de éxito:</span>
            <span className="font-semibold text-blue-600">{stats.successRate}%</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-600">Posts total en BD:</span>
            <span className="font-semibold text-gray-800">
              {stats.totalPosts}
            </span>
          </div>
        </div>
      </div>

      <div className="text-sm text-gray-600 text-center">
        Las estadísticas se actualizan cada 30 segundos
      </div>
    </div>
  );
}
