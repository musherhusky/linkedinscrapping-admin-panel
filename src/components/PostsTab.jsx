import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

const PAGE_SIZE = 20;

export default function PostsTab({ userId }) {
  const [posts, setPosts] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [companies, setCompanies] = useState([]);

  // Filtros
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedCompany, setSelectedCompany] = useState('');

  // Paginación
  const [page, setPage] = useState(0);

  useEffect(() => {
    const loadCompanies = async () => {
      const { data } = await supabase
        .from('hallon_posts')
        .select('company_name')
        .eq('user_id', userId)
        .not('company_name', 'is', null);
      if (data) {
        const unique = [...new Set(data.map((r) => r.company_name))].sort();
        setCompanies(unique);
      }
    };
    loadCompanies();
  }, [userId]);

  // Resetear página al cambiar filtros
  useEffect(() => {
    setPage(0);
  }, [statusFilter, dateFrom, dateTo, selectedCompany]);

  useEffect(() => {
    loadPosts();
  }, [userId, statusFilter, dateFrom, dateTo, selectedCompany, page]);

  const loadPosts = async () => {
    try {
      setLoading(true);
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      // Construir la query con .select() primero (requerido en Supabase JS v2)
      let query = supabase
        .from('hallon_posts')
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(from, to);

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }
      if (selectedCompany) {
        query = query.eq('company_name', selectedCompany);
      }
      if (dateFrom) {
        query = query.gte('posted_at', dateFrom);
      }
      if (dateTo) {
        const end = new Date(dateTo);
        end.setDate(end.getDate() + 1);
        query = query.lt('posted_at', end.toISOString().split('T')[0]);
      }

      const { data, error, count } = await query;

      if (error) throw error;
      setPosts(data || []);
      setTotalCount(count ?? 0);
    } catch (err) {
      console.error('Error cargando posts:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status) => {
    const styles = {
      sent: 'text-green-700 bg-green-50',
      extracted: 'text-blue-700 bg-blue-50',
      failed: 'text-red-700 bg-red-50',
    };
    const labels = { sent: '✅ Enviado', extracted: '💾 Extraído', failed: '❌ Error' };
    return (
      <span className={`px-2 py-1 rounded text-xs font-semibold ${styles[status] || 'text-gray-700 bg-gray-100'}`}>
        {labels[status] || status}
      </span>
    );
  };

  const getBorderColor = (status) => (
    { sent: 'border-green-500', extracted: 'border-blue-500', failed: 'border-red-500' }[status] || 'border-gray-300'
  );

  const clearFilters = () => {
    setDateFrom('');
    setDateTo('');
    setSelectedCompany('');
    setStatusFilter('all');
    setSearchTerm('');
  };

  const hasActiveFilters = dateFrom || dateTo || selectedCompany || statusFilter !== 'all' || searchTerm;
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  // Búsqueda local sobre la página actual
  const visiblePosts = searchTerm
    ? posts.filter((p) => {
        const term = searchTerm.toLowerCase();
        return (
          (p.titulo || '').toLowerCase().includes(term) ||
          (p.url || '').toLowerCase().includes(term) ||
          (p.company_name || '').toLowerCase().includes(term)
        );
      })
    : posts;

  return (
    <div className="flex gap-6">
      {/* ── Sidebar izquierdo ── */}
      <aside className="w-56 shrink-0">
        <div className="bg-white rounded-lg shadow p-4 space-y-5 sticky top-4">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-gray-800">Filtros</h3>
            {hasActiveFilters && (
              <button onClick={clearFilters} className="text-xs text-blue-600 hover:underline">
                Limpiar
              </button>
            )}
          </div>

          {/* Fecha de publicación */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
              📅 Fecha publicación
            </p>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Desde</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Hasta</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <hr />

          {/* Empresa */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
              🏢 Empresa
            </p>
            <select
              value={selectedCompany}
              onChange={(e) => setSelectedCompany(e.target.value)}
              className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Todas</option>
              {companies.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <hr />

          {/* Estado */}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Estado
            </p>
            {[
              { value: 'all', label: 'Todos' },
              { value: 'sent', label: '✅ Enviados' },
              { value: 'extracted', label: '💾 Extraídos' },
              { value: 'failed', label: '❌ Errores' },
            ].map((f) => (
              <button
                key={f.value}
                onClick={() => setStatusFilter(f.value)}
                className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition ${
                  statusFilter === f.value
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* ── Contenido principal ── */}
      <div className="flex-1 min-w-0 space-y-4">
        {/* Header */}
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-800">
            Posts
            {!loading && (
              <span className="ml-2 text-base font-normal text-gray-500">
                ({totalCount} total)
              </span>
            )}
          </h2>
          <button
            onClick={loadPosts}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            🔄 Actualizar
          </button>
        </div>

        {/* Buscador */}
        <input
          type="text"
          placeholder="Buscar en esta página por título, URL o empresa..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        />

        {/* Lista */}
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="bg-white p-8 rounded-lg shadow text-center">
            <p className="text-gray-500">No hay posts para mostrar</p>
            {hasActiveFilters && (
              <button onClick={clearFilters} className="mt-3 text-sm text-blue-600 hover:underline">
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {visiblePosts.map((post) => (
              <div
                key={post.id}
                className={`bg-white p-4 rounded-lg shadow border-l-4 ${getBorderColor(post.status)}`}
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      {getStatusBadge(post.status)}
                      {post.company_name && (
                        <span className="px-2 py-1 rounded text-xs bg-gray-100 text-gray-700">
                          🏢 {post.company_name}
                        </span>
                      )}
                    </div>

                    <p className="font-medium text-gray-800 mb-1 line-clamp-2">
                      {post.titulo || '(sin título)'}
                    </p>

                    {post.url && (
                      <a
                        href={post.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 text-sm truncate block mb-2"
                      >
                        {post.url}
                      </a>
                    )}

                    <div className="flex gap-4 text-xs text-gray-500 flex-wrap">
                      {post.posted_at && <span>Publicado: {formatDate(post.posted_at)}</span>}
                      <span>Extraído: {formatDate(post.created_at)}</span>
                      {post.sent_to_hallon && <span>Enviado: {formatDate(post.sent_to_hallon)}</span>}
                    </div>
                  </div>

                  {post.hallon_id && (
                    <div className="text-right shrink-0">
                      <p className="text-xs text-gray-500">Hallon ID</p>
                      <p className="text-sm font-mono font-semibold text-gray-800">{post.hallon_id}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Paginación */}
        {!loading && totalPages > 1 && (
          <div className="flex justify-center items-center gap-2 pt-2 flex-wrap">
            <button
              onClick={() => setPage(0)}
              disabled={page === 0}
              className="px-2 py-1 rounded border border-gray-300 text-sm disabled:opacity-40 hover:bg-gray-50"
            >
              «
            </button>
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="px-3 py-1 rounded border border-gray-300 text-sm disabled:opacity-40 hover:bg-gray-50"
            >
              ‹ Anterior
            </button>

            <span className="text-sm text-gray-600 px-2">
              Página {page + 1} de {totalPages}
            </span>

            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="px-3 py-1 rounded border border-gray-300 text-sm disabled:opacity-40 hover:bg-gray-50"
            >
              Siguiente ›
            </button>
            <button
              onClick={() => setPage(totalPages - 1)}
              disabled={page >= totalPages - 1}
              className="px-2 py-1 rounded border border-gray-300 text-sm disabled:opacity-40 hover:bg-gray-50"
            >
              »
            </button>
          </div>
        )}

        {!loading && totalCount > 0 && (
          <div className="text-sm text-gray-500 text-center">
            Mostrando {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCount)} de {totalCount} posts
          </div>
        )}
      </div>
    </div>
  );
}
