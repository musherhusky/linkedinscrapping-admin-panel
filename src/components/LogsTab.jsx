import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

const STATUS_CONFIG = {
  sent:      { label: 'Enviado',   bg: 'bg-green-50',  text: 'text-green-700',  border: 'border-l-green-500',  dot: 'bg-green-500' },
  extracted: { label: 'Extraído', bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-l-blue-500',   dot: 'bg-blue-500' },
  failed:    { label: 'Error',     bg: 'bg-red-50',    text: 'text-red-700',    border: 'border-l-red-500',    dot: 'bg-red-500' },
};

const FILTERS = [
  { value: 'all',       label: 'Todos' },
  { value: 'sent',      label: 'Enviados' },
  { value: 'extracted', label: 'Extraídos' },
  { value: 'failed',    label: 'Errores' },
];

export default function LogsTab({ userId }) {
  const [logs, setLogs]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState('all');

  useEffect(() => {
    loadLogs();
    const interval = setInterval(loadLogs, 30000);
    return () => clearInterval(interval);
  }, [userId, filter]);

  const loadLogs = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('activity_log')
        .select('*')
        .eq('user_id', userId)
        .order('attempted_at', { ascending: false })
        .limit(50);

      if (filter !== 'all') query = query.eq('status', filter);
      const { data, error } = await query;
      if (error) throw error;
      setLogs(data || []);
    } catch (err) {
      console.error('Error cargando logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (d) => new Date(d).toLocaleDateString('es-ES', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                filter === f.value
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          onClick={loadLogs}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 bg-white rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
          </svg>
          Actualizar
        </button>
      </div>

      {/* Lista */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-600 border-t-transparent" />
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <p className="text-sm text-gray-500">No hay registros para mostrar</p>
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => {
            const sc = STATUS_CONFIG[log.status] || STATUS_CONFIG.extracted;
            return (
              <div key={log.id} className={`bg-white rounded-xl border border-gray-200 border-l-4 ${sc.border} p-4`}>
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Status + error type */}
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${sc.bg} ${sc.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                        {sc.label}
                      </span>
                      {log.error_type && (
                        <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-600">
                          {log.error_type}
                        </span>
                      )}
                    </div>

                    {/* Título / URL */}
                    <a
                      href={log.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-gray-900 hover:text-blue-600 line-clamp-2 break-all transition-colors"
                    >
                      {log.titulo || log.url}
                    </a>

                    {log.error_message && (
                      <p className="text-xs text-red-500 mt-1.5 break-words">{log.error_message}</p>
                    )}

                    <p className="text-xs text-gray-400 mt-2">{formatDate(log.attempted_at)}</p>
                  </div>

                  {log.external_id && (
                    <div className="text-right shrink-0">
                      <p className="text-xs text-gray-400 mb-0.5">External ID</p>
                      <p className="text-xs font-mono font-medium text-gray-700">{log.external_id}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-xs text-gray-400 text-center">
        {logs.length} registro(s) · Se actualiza cada 30 segundos
      </p>
    </div>
  );
}
