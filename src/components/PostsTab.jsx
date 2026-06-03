import { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';

const PAGE_SIZE = 20;

// ── FilterPanel ──────────────────────────────────────────────────────────────
// Las fechas usan refs (inputs no controlados) para que React no toque el DOM
// mientras el picker nativo de iOS/Android está abierto.
function FilterPanel({
  authors,
  appliedDateFrom,
  appliedDateTo,
  appliedAuthors,
  statusFilter,
  setStatusFilter,
  hasActiveFilters,
  onApply,
  onClear,
}) {
  const dateFromRef = useRef(null);
  const dateToRef   = useRef(null);
  const [draftAuthors, setDraftAuthors] = useState(appliedAuthors);

  // Cuando se limpian los filtros desde fuera, resetear inputs y autores
  useEffect(() => {
    if (dateFromRef.current) dateFromRef.current.value = appliedDateFrom;
    if (dateToRef.current)   dateToRef.current.value   = appliedDateTo;
    setDraftAuthors(appliedAuthors);
  }, [appliedDateFrom, appliedDateTo, appliedAuthors]);

  const toggleAuthor = (author) =>
    setDraftAuthors((prev) =>
      prev.includes(author) ? prev.filter((a) => a !== author) : [...prev, author]
    );

  const handleApply = () => {
    onApply(
      dateFromRef.current?.value || '',
      dateToRef.current?.value   || '',
      draftAuthors,
    );
  };

  // El botón se habilita siempre (no podemos comparar sin estado reactivo en las fechas)
  // El usuario decide cuándo aplicar.

  return (
    <>
      {/* Área scrollable */}
      <div className="flex-1 overflow-y-auto space-y-5 min-h-0">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-semibold text-gray-900">Filtros</h3>
          {hasActiveFilters && (
            <button onClick={onClear} className="text-xs text-blue-600 hover:underline">
              Limpiar todo
            </button>
          )}
        </div>

        {/* Fecha publicación — inputs NO controlados */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">📅 Fecha publicación</p>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Desde</label>
            <input
              ref={dateFromRef}
              type="date"
              defaultValue={appliedDateFrom}
              className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Hasta</label>
            <input
              ref={dateToRef}
              type="date"
              defaultValue={appliedDateTo}
              className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {(appliedDateFrom || appliedDateTo) && (
            <p className="text-xs text-blue-600">
              Aplicado: {appliedDateFrom || '…'} → {appliedDateTo || '…'}
            </p>
          )}
        </div>

        <hr />

        {/* Autor multi-select */}
        {authors.length > 0 && (
          <>
            <div className="space-y-1">
              <div className="flex justify-between items-center mb-2">
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">👤 Autor</p>
                {draftAuthors.length > 0 && (
                  <button onClick={() => setDraftAuthors([])} className="text-xs text-blue-600 hover:underline">
                    Quitar todos
                  </button>
                )}
              </div>
              <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                {authors.map((author) => {
                  const active = draftAuthors.includes(author);
                  return (
                    <button
                      key={author}
                      onClick={() => toggleAuthor(author)}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition flex items-center gap-2 ${
                        active ? 'bg-blue-100 text-blue-800' : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 text-xs ${
                        active ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-400'
                      }`}>
                        {active && '✓'}
                      </span>
                      <span className="truncate">{author}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <hr />
          </>
        )}

        {/* Estado — aplica inmediatamente */}
        <div className="space-y-1">
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Estado</p>
          {[
            { value: 'all',       label: 'Todos' },
            { value: 'sent',      label: '✅ Enviados' },
            { value: 'extracted', label: '💾 Extraídos' },
            { value: 'failed',    label: '❌ Errores' },
          ].map((f) => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition ${
                statusFilter === f.value ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Botón aplicar */}
      <div className="pt-4 mt-2 border-t border-gray-200 shrink-0">
        <button
          onClick={handleApply}
          className="w-full py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors"
        >
          Aplicar filtros
        </button>
      </div>
    </>
  );
}

// ── PostsTab ─────────────────────────────────────────────────────────────────
export default function PostsTab({ userId }) {
  const [posts, setPosts]           = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading]       = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [authors, setAuthors]       = useState([]);

  // Filtros aplicados (disparan la query)
  const [statusFilter, setStatusFilter]     = useState('all');
  const [searchTerm, setSearchTerm]         = useState('');
  const [dateFrom, setDateFrom]             = useState('');
  const [dateTo, setDateTo]                 = useState('');
  const [selectedAuthors, setSelectedAuthors] = useState([]);

  const [page, setPage] = useState(0);

  useEffect(() => {
    const loadAuthors = async () => {
      const { data } = await supabase
        .from('posts')
        .select('author_name')
        .eq('user_id', userId)
        .not('author_name', 'is', null);
      if (data) {
        const unique = [...new Set(data.map((r) => r.author_name).filter(Boolean))].sort();
        setAuthors(unique);
      }
    };
    loadAuthors();
  }, [userId]);

  useEffect(() => { setPage(0); }, [statusFilter, dateFrom, dateTo, selectedAuthors]);
  useEffect(() => { loadPosts(); }, [userId, statusFilter, dateFrom, dateTo, selectedAuthors, page]);

  const loadPosts = async () => {
    try {
      setLoading(true);
      const from = page * PAGE_SIZE;
      const to   = from + PAGE_SIZE - 1;

      let query = supabase
        .from('posts')
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('fecha_post', { ascending: false })
        .range(from, to);

      if (statusFilter !== 'all')        query = query.eq('status', statusFilter);
      if (dateFrom)                       query = query.gte('fecha_post', `${dateFrom}T00:00:00`);
      if (dateTo)                         query = query.lte('fecha_post', `${dateTo}T23:59:59`);
      if (selectedAuthors.length > 0)     query = query.in('author_name', selectedAuthors);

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

  const handleApply = (draftDateFrom, draftDateTo, draftAuthors) => {
    setDateFrom(draftDateFrom);
    setDateTo(draftDateTo);
    setSelectedAuthors(draftAuthors);
    setShowFilters(false);
  };

  const clearFilters = () => {
    setDateFrom(''); setDateTo(''); setSelectedAuthors([]);
    setStatusFilter('all'); setSearchTerm('');
    setShowFilters(false);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const getStatusBadge = (status) => {
    const styles = { sent: 'text-green-700 bg-green-50', extracted: 'text-blue-700 bg-blue-50', failed: 'text-red-700 bg-red-50' };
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

  const hasActiveFilters = dateFrom || dateTo || statusFilter !== 'all' || searchTerm || selectedAuthors.length > 0;
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const visiblePosts = searchTerm
    ? posts.filter((p) => {
        const term = searchTerm.toLowerCase();
        return (p.titulo || '').toLowerCase().includes(term) || (p.url || '').toLowerCase().includes(term);
      })
    : posts;

  const filterPanelProps = {
    authors,
    appliedDateFrom: dateFrom,
    appliedDateTo:   dateTo,
    appliedAuthors:  selectedAuthors,
    statusFilter,
    setStatusFilter,
    hasActiveFilters,
    onApply:  handleApply,
    onClear:  clearFilters,
  };

  return (
    <div className="flex flex-col md:flex-row gap-4 md:gap-6">

      {/* ── Sidebar ── */}
      <aside className="md:w-56 md:shrink-0">

        {/* Mobile */}
        <div className="md:hidden">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`w-full flex justify-between items-center px-4 py-2.5 rounded-lg border text-sm font-medium transition ${
              hasActiveFilters ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-gray-300 text-gray-700'
            }`}
          >
            <span>🔍 Filtros{hasActiveFilters ? ' (activos)' : ''}</span>
            <span>{showFilters ? '▲' : '▼'}</span>
          </button>
          {showFilters && (
            <div className="bg-white rounded-lg shadow p-4 mt-2 flex flex-col" style={{ maxHeight: '75vh' }}>
              <FilterPanel {...filterPanelProps} />
            </div>
          )}
        </div>

        {/* Desktop */}
        <div
          className="hidden md:flex flex-col bg-white rounded-lg shadow p-4 sticky top-4"
          style={{ maxHeight: 'calc(100vh - 6rem)' }}
        >
          <FilterPanel {...filterPanelProps} />
        </div>
      </aside>

      {/* ── Contenido principal ── */}
      <div className="flex-1 min-w-0 space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-semibold text-gray-900">
            Posts
            {!loading && (
              <span className="ml-2 text-sm sm:text-base font-normal text-gray-500">
                ({totalCount} total)
              </span>
            )}
          </h2>
          <button onClick={loadPosts} className="px-3 py-1.5 sm:px-4 sm:py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition">
            🔄 Actualizar
          </button>
        </div>

        {/* Chips filtros aplicados */}
        {(selectedAuthors.length > 0 || dateFrom || dateTo) && (
          <div className="flex flex-wrap gap-2">
            {selectedAuthors.map((a) => (
              <span key={a} className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                👤 {a}
                <button onClick={() => setSelectedAuthors(selectedAuthors.filter(x => x !== a))} className="hover:text-blue-600 font-bold">×</button>
              </span>
            ))}
            {(dateFrom || dateTo) && (
              <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                📅 {dateFrom || '…'} → {dateTo || '…'}
                <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="hover:text-blue-600 font-bold">×</button>
              </span>
            )}
          </div>
        )}

        {/* Buscador */}
        <input
          type="text"
          placeholder="Buscar por título o URL..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        />

        {/* Lista */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-600 border-t-transparent mx-auto"></div>
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="bg-white p-8 rounded-xl border border-gray-200 text-center">
            <p className="text-gray-500">No hay posts para mostrar</p>
            {hasActiveFilters && (
              <button onClick={clearFilters} className="mt-3 text-sm text-blue-600 hover:underline">Limpiar filtros</button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {visiblePosts.map((post) => (
              <div key={post.id} className={`bg-white p-4 rounded-xl border-l-4 ${getBorderColor(post.status)}`}>
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      {getStatusBadge(post.status)}
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        post.source_type === 'person'
                          ? 'bg-purple-50 text-purple-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}>
                        {post.source_type === 'person' ? '👤 Persona' : '🏢 Empresa'}
                      </span>
                      {post.author_name && (
                        <span className="px-2 py-1 rounded text-xs bg-gray-100 text-gray-600">✍️ {post.author_name}</span>
                      )}
                    </div>
                    <p className="font-medium text-gray-800 mb-1 line-clamp-2">{post.titulo || '(sin título)'}</p>
                    {post.url && (
                      <a href={post.url} target="_blank" rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 text-sm truncate block mb-2">
                        {post.url}
                      </a>
                    )}
                    <div className="flex gap-4 text-xs text-gray-500 flex-wrap">
                      {post.fecha_post && <span>Publicado: {formatDate(post.fecha_post)}</span>}
                      <span>Extraído: {formatDate(post.created_at)}</span>
                      {post.sent_to_published_at && <span>Enviado: {formatDate(post.sent_to_published_at)}</span>}
                    </div>
                  </div>
                  {post.external_id && (
                    <div className="text-right shrink-0">
                      <p className="text-xs text-gray-500">External ID</p>
                      <p className="text-sm font-mono text-sm font-semibold text-gray-900">{post.external_id}</p>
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
            <button onClick={() => setPage(0)} disabled={page === 0} className="px-2 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors">«</button>
            <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors">‹ Anterior</button>
            <span className="text-sm text-gray-600 px-2">Página {page + 1} de {totalPages}</span>
            <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors">Siguiente ›</button>
            <button onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} className="px-2 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors">»</button>
          </div>
        )}

        {!loading && totalCount > 0 && (
          <div className="text-xs text-gray-400 text-center">
            Mostrando {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCount)} de {totalCount} posts
          </div>
        )}
      </div>
    </div>
  );
}
