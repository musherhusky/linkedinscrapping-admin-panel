import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export default function LogsTab({ userId }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    loadLogs();
    const interval = setInterval(loadLogs, 30000);
    return () => clearInterval(interval);
  }, [userId, filter]);

  const loadLogs = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('hallon_log')
        .select('*')
        .eq('user_id', userId)
        .order('attempted_at', { ascending: false })
        .limit(50);

      if (filter !== 'all') {
        query = query.eq('status', filter);
      }

      const { data, error } = await query;

      if (error) throw error;
      setLogs(data || []);
    } catch (err) {
      console.error('Error cargando logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'sent':
        return '✅';
      case 'extracted':
        return '💾';
      case 'failed':
        return '❌';
      default:
        return '❓';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'sent':
        return 'text-green-600 bg-green-50';
      case 'extracted':
        return 'text-blue-600 bg-blue-50';
      case 'failed':
        return 'text-red-600 bg-red-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Logs</h2>
        <button
          onClick={loadLogs}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          🔄 Actualizar
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-lg transition ${
            filter === 'all'
              ? 'bg-blue-600 text-white'
              : 'bg-white text-gray-700 border border-gray-300'
          }`}
        >
          Todos
        </button>
        <button
          onClick={() => setFilter('sent')}
          className={`px-4 py-2 rounded-lg transition ${
            filter === 'sent'
              ? 'bg-green-600 text-white'
              : 'bg-white text-gray-700 border border-gray-300'
          }`}
        >
          ✅ Enviados
        </button>
        <button
          onClick={() => setFilter('extracted')}
          className={`px-4 py-2 rounded-lg transition ${
            filter === 'extracted'
              ? 'bg-blue-600 text-white'
              : 'bg-white text-gray-700 border border-gray-300'
          }`}
        >
          💾 Extraídos
        </button>
        <button
          onClick={() => setFilter('failed')}
          className={`px-4 py-2 rounded-lg transition ${
            filter === 'failed'
              ? 'bg-red-600 text-white'
              : 'bg-white text-gray-700 border border-gray-300'
          }`}
        >
          ❌ Errores
        </button>
      </div>

      {logs.length === 0 ? (
        <div className="bg-white p-8 rounded-lg shadow text-center">
          <p className="text-gray-500">No hay logs para mostrar</p>
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className={`bg-white p-4 rounded-lg shadow border-l-4 ${
                log.status === 'sent'
                  ? 'border-green-500'
                  : log.status === 'extracted'
                  ? 'border-blue-500'
                  : 'border-red-500'
              }`}
            >
              <div className="flex justify-between items-start gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">
                      {getStatusIcon(log.status)}
                    </span>
                    <span
                      className={`px-2 py-1 rounded text-xs font-semibold ${getStatusColor(
                        log.status
                      )}`}
                    >
                      {log.status.toUpperCase()}
                    </span>
                    {log.error_type && (
                      <span className="px-2 py-1 rounded text-xs bg-gray-100 text-gray-700">
                        {log.error_type}
                      </span>
                    )}
                  </div>

                  <a
                    href={log.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800 text-sm truncate block mb-1"
                  >
                    {log.titulo || log.url}
                  </a>

                  {log.error_message && (
                    <p className="text-sm text-red-600 mt-2">
                      Error: {log.error_message}
                    </p>
                  )}

                  <p className="text-xs text-gray-500 mt-2">
                    {formatDate(log.attempted_at)}
                  </p>
                </div>

                {log.hallon_id && (
                  <div className="text-right">
                    <p className="text-xs text-gray-600">Hallon ID</p>
                    <p className="text-sm font-mono font-semibold text-gray-800">
                      {log.hallon_id}
                    </p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="text-sm text-gray-600 text-center">
        Total: {logs.length} registro(s) | Se actualiza cada 30 segundos
      </div>
    </div>
  );
}
