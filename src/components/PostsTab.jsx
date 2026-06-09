import { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';
import { btn, input, STATUS, Icon, Spinner, StatusBadge, Pagination, EmptyState, PageHeader } from './ui.jsx';

const PAGE_SIZE = 20;

// ── FilterPanel ───────────────────────────────────────────────────────────────
function FilterPanel({
  authors, lists,
  appliedDateFrom, appliedDateTo, appliedAuthors, appliedListIds,
  statusFilter, setStatusFilter,
  selectedListIds, setSelectedListIds,
  hasActiveFilters, onApply, onClear,
}) {
  const [draftAuthors, setDraftAuthors] = useState(appliedAuthors);
  const [draftListIds, setDraftListIds] = useState(appliedListIds);
  const [statusOpen, setStatusOpen] = useState(false);
  const [authorSearch, setAuthorSearch] = useState('');
  const [listSearch, setListSearch] = useState('');

  // Calendar state
  const today = new Date();
  const [calYear, setCalYear]   = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [draftFrom, setDraftFrom] = useState(appliedDateFrom || '');
  const [draftTo,   setDraftTo]   = useState(appliedDateTo   || '');

  useEffect(() => {
    setDraftAuthors(appliedAuthors);
    setDraftListIds(appliedListIds);
    setDraftFrom(appliedDateFrom || '');
    setDraftTo(appliedDateTo     || '');
  }, [appliedDateFrom, appliedDateTo, appliedAuthors, appliedListIds]);

  const toggleAuthor = (a) =>
    setDraftAuthors(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]);

  const toggleList = (id) =>
    setDraftListIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const handleApply = () => onApply(draftFrom, draftTo, draftAuthors, draftListIds);

  const filteredAuthors = authorSearch
    ? authors.filter(a => a.toLowerCase().includes(authorSearch.toLowerCase()))
    : authors;

  const filteredLists = listSearch
    ? lists.filter(l => l.name.toLowerCase().includes(listSearch.toLowerCase()))
    : lists;

  const handleDayClick = (dateStr) => {
    if (!draftFrom || (draftFrom && draftTo)) {
      setDraftFrom(dateStr); setDraftTo('');
    } else {
      if (dateStr < draftFrom) { setDraftFrom(dateStr); setDraftTo(''); }
      else                     { setDraftTo(dateStr); }
    }
  };

  const calDays = () => {
    const first = new Date(calYear, calMonth, 1);
    const last  = new Date(calYear, calMonth + 1, 0);
    const days  = [];
    for (let i = 0; i < first.getDay(); i++) days.push(null);
    for (let d = 1; d <= last.getDate(); d++) days.push(d);
    return days;
  };

  const toDateStr = (y, m, d) =>
    `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const prevMonth = () => { if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); } else setCalMonth(m => m - 1); };
  const nextMonth = () => { if (calMonth === 11) { setCalMonth(0);  setCalYear(y => y + 1); } else setCalMonth(m => m + 1); };

  return (
    <>
      <div className="flex-1 overflow-y-auto space-y-4 min-h-0">
        {/* Header */}
        <div className="flex justify-between items-center">
          <span className="text-sm font-medium text-gray-900">Filtros</span>
          {hasActiveFilters && (
            <button onClick={onClear} className="text-xs text-gray-500 hover:text-gray-700">Limpiar</button>
          )}
        </div>

        {/* Calendario de rango */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Fecha publicación</p>
          {(draftFrom || draftTo) && (
            <p className="text-xs text-blue-600">{draftFrom || '…'} → {draftTo || '…'}</p>
          )}
          <div className="select-none">
            {/* Cabecera mes */}
            <div className="flex items-center justify-between mb-2">
              <button onClick={prevMonth} className="p-1 rounded hover:bg-gray-100">
                <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
              <span className="text-xs font-medium text-gray-700">{MONTHS[calMonth]} {calYear}</span>
              <button onClick={nextMonth} className="p-1 rounded hover:bg-gray-100">
                <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </button>
            </div>
            {/* Días semana */}
            <div className="grid grid-cols-7 mb-1">
              {['D','L','M','X','J','V','S'].map(d => (
                <span key={d} className="text-center text-[10px] text-gray-400 font-medium">{d}</span>
              ))}
            </div>
            {/* Días */}
            <div className="grid grid-cols-7 gap-y-0.5">
              {calDays().map((d, i) => {
                if (!d) return <span key={i} />;
                const str = toDateStr(calYear, calMonth, d);
                const isFrom = str === draftFrom;
                const isTo   = str === draftTo;
                const inRange = draftFrom && draftTo && str > draftFrom && str < draftTo;
                return (
                  <button key={i} onClick={() => handleDayClick(str)}
                    className={`text-[11px] h-6 w-full rounded transition-colors ${
                      isFrom || isTo
                        ? 'bg-blue-600 text-white'
                        : inRange
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-gray-700 hover:bg-gray-100'
                    }`}>
                    {d}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-gray-100" />

        {/* Autor */}
        {authors.length > 0 && (
          <>
            <div>
              <div className="flex justify-between items-center mb-2">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Autor</p>
                {draftAuthors.length > 0 && (
                  <button onClick={() => setDraftAuthors([])} className="text-xs text-gray-500 hover:text-gray-700">
                    Quitar todos
                  </button>
                )}
              </div>
              <input
                value={authorSearch}
                onChange={e => setAuthorSearch(e.target.value)}
                placeholder="Buscar autor..."
                className="w-full text-xs border border-gray-200 rounded px-2 py-1 mb-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <div className="space-y-0.5 max-h-40 overflow-y-auto">
                {filteredAuthors.map(author => {
                  const active = draftAuthors.includes(author);
                  return (
                    <button key={author} onClick={() => toggleAuthor(author)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-sm transition-colors flex items-center gap-2 ${
                        active ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
                      }`}>
                      <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                        active ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-300'
                      }`}>
                        {active && <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 12 12"><path d="M10 3L5 8.5 2 5.5l-.7.7L5 10l5.7-7.3z"/></svg>}
                      </span>
                      <span className="truncate text-xs">{author}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="border-t border-gray-100" />
          </>
        )}

        {/* Listas */}
        {lists.length > 0 && (
          <>
            <div>
              <div className="flex justify-between items-center mb-2">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Listas</p>
                {draftListIds.length > 0 && (
                  <button onClick={() => setDraftListIds([])} className="text-xs text-gray-500 hover:text-gray-700">
                    Quitar todas
                  </button>
                )}
              </div>
              <input
                value={listSearch}
                onChange={e => setListSearch(e.target.value)}
                placeholder="Buscar lista..."
                className="w-full text-xs border border-gray-200 rounded px-2 py-1 mb-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <div className="space-y-0.5 max-h-40 overflow-y-auto">
                {filteredLists.map(list => {
                  const active = draftListIds.includes(list.id);
                  return (
                    <button key={list.id} onClick={() => toggleList(list.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-sm transition-colors flex items-center gap-2 ${
                        active ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
                      }`}>
                      <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                        active ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-300'
                      }`}>
                        {active && <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 12 12"><path d="M10 3L5 8.5 2 5.5l-.7.7L5 10l5.7-7.3z"/></svg>}
                      </span>
                      <span className="truncate text-xs">{list.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="border-t border-gray-100" />
          </>
        )}

        {/* Estado */}
        <div>
          <button
            onClick={() => setStatusOpen(o => !o)}
            className="w-full flex justify-between items-center text-xs font-medium text-gray-500 uppercase tracking-wider mb-1"
          >
            <span>Estado</span>
            <span className="flex items-center gap-1">
              {statusFilter !== 'all' && (
                <span className="text-blue-600 normal-case font-normal">
                  {{ sent: 'Enviados', extracted: 'Extraídos', failed: 'Errores' }[statusFilter]}
                </span>
              )}
              <svg className={`w-3.5 h-3.5 transition-transform ${statusOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
            </span>
          </button>
          {statusOpen && (
            <div className="space-y-0.5 mt-1">
              {[
                { value: 'all',       label: 'Todos' },
                { value: 'sent',      label: 'Enviados' },
                { value: 'extracted', label: 'Extraídos' },
                { value: 'failed',    label: 'Errores' },
              ].map(f => (
                <button key={f.value} onClick={() => { setStatusFilter(f.value); setStatusOpen(false); }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md text-sm transition-colors ${
                    statusFilter === f.value ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
                  }`}>
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Aplicar (fecha + autores + listas) */}
      <div className="pt-3 mt-2 border-t border-gray-100 shrink-0">
        <button onClick={handleApply} className={`${btn.primary} w-full justify-center`}>
          Aplicar filtros
        </button>
      </div>
    </>
  );
}

// ── PostCard ──────────────────────────────────────────────────────────────────
function PostCard({ post, formatDate }) {
  const s = STATUS[post.status] || STATUS.extracted;

  const isRepost       = post.is_repost;
  const hasOwnComment  = isRepost && !!post.repost_comment?.trim();
  const isSilentRepost = isRepost && !post.repost_comment?.trim();

  return (
    <div className={`bg-white rounded-lg border border-gray-200 border-l-4 ${s.border} p-3 hover:border-gray-300 transition-colors`}>

      {/* Fila 1: metadata */}
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <StatusBadge status={post.status} />

        {/* Fuente: empresa o persona */}
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
          post.source_type === 'person' ? 'bg-purple-50 text-purple-700' : 'bg-gray-100 text-gray-600'
        }`}>
          {post.source_type === 'person' ? '👤 Persona' : '🏢 Empresa'}
        </span>

        {/* Badge repost */}
        {isRepost && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
            Repost
          </span>
        )}

        {/* Autor del contenido original */}
        {post.author_name && (
          <span className="text-xs text-gray-400 truncate max-w-[120px]">{post.author_name}</span>
        )}

        {/* Fecha */}
        <span className="ml-auto text-xs text-gray-400 shrink-0">
          {post.fecha_post ? formatDate(post.fecha_post) : formatDate(post.created_at)}
        </span>
      </div>

      {/* Comentario propio al repostear (Tipo B con texto) */}
      {hasOwnComment && (
        <div className="flex gap-2 mb-2">
          <div className="w-0.5 bg-gray-200 shrink-0 rounded-full" />
          <p className="text-xs text-gray-500 italic line-clamp-2">{post.repost_comment}</p>
        </div>
      )}

      {/* Quién reposteó en silencio (Tipo A) */}
      {isSilentRepost && post.reposted_by && (
        <p className="text-xs text-gray-400 mb-1.5">
          Reposteado por <span className="font-medium text-gray-600">{post.reposted_by}</span>
        </p>
      )}

      {/* Título del contenido original */}
      <p className="text-sm font-medium text-gray-900 line-clamp-2 mb-1">
        {post.titulo || '(sin título)'}
      </p>

      {/* Fuente del artículo si existe */}
      {post.article_source && (
        <p className="text-xs text-gray-400 mb-0.5">{post.article_source}</p>
      )}

      {/* URL */}
      {post.url && (
        <a href={post.url} target="_blank" rel="noopener noreferrer"
          className="text-xs text-gray-400 hover:text-blue-600 truncate block transition-colors">
          {post.url}
        </a>
      )}
    </div>
  );
}

// ── PostsTab ──────────────────────────────────────────────────────────────────
export default function PostsTab({ userId }) {
  const [posts, setPosts]           = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading]       = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [authors, setAuthors]       = useState([]);

  const [statusFilter, setStatusFilter]       = useState('all');
  const [repostFilter, setRepostFilter]       = useState('all');
  const [searchTerm, setSearchTerm]           = useState('');
  const [dateFrom, setDateFrom]               = useState('');
  const [dateTo, setDateTo]                   = useState('');
  const [selectedAuthors, setSelectedAuthors] = useState([]);
  const [selectedListIds, setSelectedListIds] = useState([]);
  const [lists, setLists]                     = useState([]);
  const [page, setPage]                       = useState(0);

  useEffect(() => {
    supabase.from('posts').select('author_name').eq('user_id', userId).not('author_name', 'is', null)
      .then(({ data }) => {
        if (data) setAuthors([...new Set(data.map(r => r.author_name).filter(Boolean))].sort());
      });
    supabase.from('lists').select('id, name').eq('user_id', userId).order('name')
      .then(({ data }) => { if (data) setLists(data); });
  }, [userId]);

  useEffect(() => { setPage(0); }, [statusFilter, repostFilter, dateFrom, dateTo, selectedAuthors, selectedListIds]);
  useEffect(() => { loadPosts(); }, [userId, statusFilter, repostFilter, dateFrom, dateTo, selectedAuthors, selectedListIds, page]);

  const loadPosts = async () => {
    try {
      setLoading(true);
      let q = supabase.from('posts').select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('fecha_post', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (statusFilter !== 'all')       q = q.eq('status', statusFilter);
      if (repostFilter === 'original')  q = q.eq('is_repost', false);
      if (repostFilter === 'repost')    q = q.eq('is_repost', true);
      if (dateFrom)                     q = q.gte('fecha_post', `${dateFrom}T00:00:00`);
      if (dateTo)                       q = q.lte('fecha_post', `${dateTo}T23:59:59`);
      if (selectedAuthors.length)       q = q.in('author_name', selectedAuthors);
      if (selectedListIds.length) {
        const { data: items } = await supabase
          .from('list_items').select('url, source_type').eq('user_id', userId).in('list_id', selectedListIds);
        const urls = [...new Set((items || []).map(i => i.url))];
        console.log('[list filter] urls from list_items:', urls);
        if (urls.length) {
          // Buscar un post de muestra para ver qué campo contiene la URL
          const { data: samplePosts } = await supabase.from('posts').select('author_id, author_name, url').eq('user_id', userId).limit(3);
          console.log('[list filter] sample posts fields:', samplePosts);
          const [{ data: companies }, { data: people }] = await Promise.all([
            supabase.from('target_companies').select('url, name').eq('user_id', userId).in('url', urls),
            supabase.from('target_people').select('url, name').eq('user_id', userId).in('url', urls),
          ]);
          console.log('[list filter] resolved companies:', companies, 'people:', people);
          const names = [...(companies || []), ...(people || [])].map(r => r.name).filter(Boolean);
          console.log('[list filter] names to filter by:', names);
          if (names.length) q = q.in('author_name', names);
          else { setPosts([]); setTotalCount(0); setLoading(false); return; }
        } else {
          setPosts([]); setTotalCount(0); setLoading(false); return;
        }
      }

      const { data, error, count } = await q;
      if (error) throw error;
      setPosts(data || []);
      setTotalCount(count ?? 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = (df, dt, da, dl) => {
    setDateFrom(df); setDateTo(dt); setSelectedAuthors(da); setSelectedListIds(dl);
    setShowFilters(false);
  };

  const clearFilters = () => {
    setDateFrom(''); setDateTo(''); setSelectedAuthors([]); setSelectedListIds([]);
    setStatusFilter('all'); setRepostFilter('all'); setSearchTerm('');
    setShowFilters(false);
  };

  const removeAuthor = (a) => setSelectedAuthors(prev => prev.filter(x => x !== a));

  const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const hasActiveFilters = dateFrom || dateTo || statusFilter !== 'all' || repostFilter !== 'all' || searchTerm || selectedAuthors.length > 0 || selectedListIds.length > 0;
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const visiblePosts = searchTerm
    ? posts.filter(p =>
        (p.titulo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.url || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.repost_comment || '').toLowerCase().includes(searchTerm.toLowerCase())
      )
    : posts;

  const filterPanelProps = {
    authors, lists,
    appliedDateFrom: dateFrom, appliedDateTo: dateTo, appliedAuthors: selectedAuthors, appliedListIds: selectedListIds,
    statusFilter, setStatusFilter,
    selectedListIds, setSelectedListIds,
    hasActiveFilters, onApply: handleApply, onClear: clearFilters,
  };

  return (
    <div className="flex flex-col md:flex-row gap-5">

      {/* Sidebar filtros */}
      <aside className="md:w-52 md:shrink-0">
        <div className="md:hidden">
          <button onClick={() => setShowFilters(!showFilters)}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-md border text-sm font-medium transition-colors ${
              hasActiveFilters ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}>
            <span className="flex items-center gap-1.5">
              <Icon.Filter />
              Filtros{hasActiveFilters ? ' (activos)' : ''}
            </span>
            <Icon.ChevronDown />
          </button>
          {showFilters && (
            <div className="bg-white rounded-lg border border-gray-200 p-4 mt-2 flex flex-col" style={{ maxHeight: '70vh' }}>
              <FilterPanel {...filterPanelProps} />
            </div>
          )}
        </div>
        <div className="hidden md:flex flex-col bg-white rounded-lg border border-gray-200 p-4 sticky top-4"
          style={{ maxHeight: 'calc(100vh - 6rem)' }}>
          <FilterPanel {...filterPanelProps} />
        </div>
      </aside>

      {/* Contenido */}
      <div className="flex-1 min-w-0 space-y-3">

        <PageHeader
          title="Posts"
          meta={!loading ? `${totalCount} posts${hasActiveFilters ? ' · filtros activos' : ''}` : null}
          actions={
            <button onClick={loadPosts} className={btn.secondary}>
              <Icon.Refresh />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
          }
        />

        {/* Buscador */}
        <div className="relative">
          <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="8"/><path strokeLinecap="round" d="m21 21-4.35-4.35"/>
          </svg>
          <input type="text" placeholder="Buscar por título, URL o comentario…" value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-md text-sm placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors" />
        </div>

        {/* Chips filtros activos */}
        {(selectedAuthors.length > 0 || dateFrom || dateTo) && (
          <div className="flex flex-wrap gap-1.5">
            {selectedAuthors.map(a => (
              <span key={a} className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 text-gray-700 rounded-md text-xs font-medium">
                {a}
                <button onClick={() => removeAuthor(a)} className="text-gray-400 hover:text-gray-700"><Icon.X /></button>
              </span>
            ))}
            {(dateFrom || dateTo) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 text-gray-700 rounded-md text-xs font-medium">
                {dateFrom || '…'} → {dateTo || '…'}
                <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="text-gray-400 hover:text-gray-700"><Icon.X /></button>
              </span>
            )}
          </div>
        )}

        {/* Lista */}
        {loading ? (
          <div className="flex items-center justify-center py-16"><Spinner /></div>
        ) : visiblePosts.length === 0 ? (
          <EmptyState
            message="No hay posts para mostrar"
            action={hasActiveFilters ? { label: 'Limpiar filtros', onClick: clearFilters } : null}
          />
        ) : (
          <div className="space-y-2">
            {visiblePosts.map(post => (
              <PostCard key={post.id} post={post} formatDate={formatDate} />
            ))}
          </div>
        )}

        {/* Paginación */}
        {!loading && totalPages > 1 && (
          <div className="pt-1">
            <Pagination page={page} totalPages={totalPages} onPage={setPage} />
            <p className="text-xs text-gray-400 text-center mt-2">
              {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCount)} de {totalCount}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
