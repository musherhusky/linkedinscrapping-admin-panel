import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import { btn, STATUS, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';

const PAGE_SIZE = 25;

export default function LogsTab({ userId }) {
  const { t, i18n } = useTranslation();
  const [logs, setLogs]       = useState([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState('all');
  const [page, setPage]       = useState(0);

  useEffect(() => { setPage(0); }, [filter]);
  useEffect(() => {
    loadLogs();
    const t = setInterval(loadLogs, 30000);
    return () => clearInterval(t);
  }, [userId, filter, page]);

  const loadLogs = async () => {
    try {
      setLoading(true);
      let q = supabase.from('activity_log').select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('attempted_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (filter !== 'all') q = q.eq('status', filter);
      const { data, error, count } = await q;
      if (error) throw error;
      setLogs(data || []);
      setTotal(count ?? 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const FILTER_DEFS = [
    { value: 'all',       label: t('logs.filterAll') },
    { value: 'sent',      label: t('logs.filterSent') },
    { value: 'extracted', label: t('logs.filterExtracted') },
    { value: 'failed',    label: t('logs.filterFailed') },
  ];

  const formatDate = (d) => new Date(d).toLocaleDateString(i18n.language === 'es' ? 'es-ES' : 'en-US', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('logs.title')}
        meta={!loading ? `${total}` : null}
        actions={
          <button onClick={loadLogs} className={btn.secondary}>
            <Icon.Refresh />
            {t('logs.refresh')}
          </button>
        }
      />
      {/* Filtros */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex bg-gray-100 rounded-md p-0.5 gap-0.5">
          {FILTER_DEFS.map(f => (
            <button key={f.value} onClick={() => setFilter(f.value)}
              className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                filter === f.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>


      {/* Lista */}
      {loading ? (
        <div className="flex items-center justify-center py-16"><Spinner /></div>
      ) : logs.length === 0 ? (
        <EmptyState message={t('logs.noResults')} />
      ) : (
        <div className="space-y-2">
          {logs.map(log => {
            const s = STATUS[log.status] || STATUS.extracted;
            return (
              <div key={log.id} className={`bg-white rounded-lg border border-gray-200 border-l-4 ${s.border} p-3 hover:border-gray-300 transition-colors`}>
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Badges */}
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${s.badge}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                        {s.label}
                      </span>
                      {log.error_type && (
                        <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-500">
                          {log.error_type}
                        </span>
                      )}
                    </div>

                    {/* Título / URL */}
                    <a href={log.url} target="_blank" rel="noopener noreferrer"
                      className="text-sm text-gray-900 hover:text-blue-600 line-clamp-2 break-all transition-colors block mb-1">
                      {log.titulo || log.url}
                    </a>

                    {log.error_message && (
                      <p className="text-xs text-red-500 break-words mb-1">{log.error_message}</p>
                    )}

                    <p className="text-xs text-gray-400">{formatDate(log.attempted_at)}</p>
                  </div>

                  {log.external_id && (
                    <div className="text-right shrink-0">
                      <p className="text-xs text-gray-400 mb-0.5">ID</p>
                      <p className="text-xs font-mono text-gray-700">{log.external_id}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && totalPages > 1 && (
        <div className="pt-1">
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </div>
      )}

      <p className="text-xs text-gray-400 text-center">{t('logs.autoUpdate')}</p>
    </div>
  );
}
