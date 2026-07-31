import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import PeriodButtons from './PeriodButtons';
import ThemeToggle from './ThemeToggle';
import { useTopbarSlot } from './TopbarSlot';
import { periodHours } from '../lib/periods';
import { normalizeContentTypes } from '../lib/contentType';

const PAGE_SIZE = 20;

// ── FilterPanel ───────────────────────────────────────────────────────────────
function FilterPanel({
  authors, lists,
  appliedDateFrom, appliedDateTo, appliedAuthors, appliedListIds,
  statusFilter, setStatusFilter,
  selectedListIds, setSelectedListIds,
  appliedPeriod,
  hasActiveFilters, onApply, onClear,
}) {
  const { t, i18n } = useTranslation();
  const [draftAuthors, setDraftAuthors] = useState(appliedAuthors);
  const [draftListIds, setDraftListIds] = useState(appliedListIds);
  const [statusOpen, setStatusOpen] = useState(false);
  const [authorSearch, setAuthorSearch] = useState('');
  const [listSearch, setListSearch] = useState('');

  const today = new Date();
  const [calYear, setCalYear]   = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [draftFrom, setDraftFrom] = useState(appliedDateFrom || '');
  const [draftTo,   setDraftTo]   = useState(appliedDateTo   || '');
  const [draftPeriod, setDraftPeriod] = useState(appliedPeriod || null);

  useEffect(() => {
    setDraftAuthors(appliedAuthors);
    setDraftListIds(appliedListIds);
    setDraftFrom(appliedDateFrom || '');
    setDraftTo(appliedDateTo     || '');
    setDraftPeriod(appliedPeriod || null);
  }, [appliedDateFrom, appliedDateTo, appliedAuthors, appliedListIds, appliedPeriod]);

  const toggleAuthor = (a) =>
    setDraftAuthors(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]);

  const toggleList = (id) =>
    setDraftListIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const handleApply = () => onApply(draftFrom, draftTo, draftAuthors, draftListIds, draftPeriod);

  // Quick period buttons -> exact rolling window (same semantics as the Dashboard).
  // A period and a manual calendar range are mutually exclusive.
  // Toggling a period applies immediately (no "Apply filters" needed), keeping the
  // panel open so other filters can still be adjusted.
  const applyPeriod = (key) => {
    const next = draftPeriod === key ? null : key;
    setDraftPeriod(next);
    setDraftFrom(''); setDraftTo('');
    onApply('', '', draftAuthors, draftListIds, next, true);
  };

  const filteredAuthors = authorSearch
    ? authors.filter(a => a.toLowerCase().includes(authorSearch.toLowerCase()))
    : authors;

  const filteredLists = listSearch
    ? lists.filter(l => l.name.toLowerCase().includes(listSearch.toLowerCase()))
    : lists;

  const handleDayClick = (dateStr) => {
    setDraftPeriod(null); // un rango manual anula el periodo rápido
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
    const startOffset = (first.getDay() + 6) % 7; // semana empieza en lunes
    for (let i = 0; i < startOffset; i++) days.push(null);
    for (let d = 1; d <= last.getDate(); d++) days.push(d);
    return days;
  };

  const toDateStr = (y, m, d) =>
    `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const MONTHS_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const MONTHS_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const MONTHS = i18n.language === 'es' ? MONTHS_ES : MONTHS_EN;
  const DAY_LETTERS_EN = ['M','T','W','T','F','S','S'];
  const DAY_LETTERS_ES = ['L','M','X','J','V','S','D'];
  const DAY_LETTERS = i18n.language === 'es' ? DAY_LETTERS_ES : DAY_LETTERS_EN;

  const prevMonth = () => { if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); } else setCalMonth(m => m - 1); };
  const nextMonth = () => { if (calMonth === 11) { setCalMonth(0);  setCalYear(y => y + 1); } else setCalMonth(m => m + 1); };

  const statusOptions = [
    { value: 'all',       label: t('posts.statusAll') },
    { value: 'sent',      label: t('posts.statusSent') },
    { value: 'extracted', label: t('posts.statusExtracted') },
    { value: 'failed',    label: t('posts.statusFailed') },
  ];

  return (
    <>
      <div className="flex-1 overflow-y-auto space-y-4 min-h-0">
        <div className="flex justify-between items-center">
          <span className="text-sm font-medium text-ink">{t('posts.filters')}</span>
          {hasActiveFilters && (
            <button onClick={onClear} className="text-xs text-mut hover:text-ink">{t('posts.clearFilters')}</button>
          )}
        </div>

        {/* Periodo rápido */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-mut uppercase tracking-wider">{t('posts.period')}</p>
          <PeriodButtons value={draftPeriod} onChange={applyPeriod} fill />
        </div>

        <div className="border-t border-line" />

        {/* Calendario de rango */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-mut uppercase tracking-wider">{t('posts.dateRange')}</p>
          {(draftFrom || draftTo) && (
            <p className="text-xs text-acc">{draftFrom || '…'} → {draftTo || '…'}</p>
          )}
          <div className="select-none">
            <div className="flex items-center justify-between mb-2">
              <button onClick={prevMonth} className="p-1 rounded hover:bg-panel2">
                <svg className="w-3.5 h-3.5 text-mut" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
              <span className="text-xs font-medium text-ink2">{MONTHS[calMonth]} {calYear}</span>
              <button onClick={nextMonth} className="p-1 rounded hover:bg-panel2">
                <svg className="w-3.5 h-3.5 text-mut" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </button>
            </div>
            <div className="grid grid-cols-7 mb-1">
              {DAY_LETTERS.map((d, i) => (
                <span key={i} className="text-center text-[10px] text-mut font-medium">{d}</span>
              ))}
            </div>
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
                      isFrom || isTo ? 'bg-acc text-white'
                        : inRange ? 'bg-acc-soft text-acc-deep'
                        : 'text-ink2 hover:bg-panel2'
                    }`}>
                    {d}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-line" />

        {/* Autor */}
        {authors.length > 0 && (
          <>
            <div>
              <div className="flex justify-between items-center mb-2">
                <p className="text-xs font-medium text-mut uppercase tracking-wider">{t('posts.author')}</p>
                {draftAuthors.length > 0 && (
                  <button onClick={() => setDraftAuthors([])} className="text-xs text-mut hover:text-ink">
                    {t('posts.removeAll')}
                  </button>
                )}
              </div>
              <input
                value={authorSearch}
                onChange={e => setAuthorSearch(e.target.value)}
                placeholder={t('posts.searchAuthor')}
                className="w-full text-xs bg-panel2 text-ink border border-line rounded px-2 py-1 mb-1.5 placeholder:text-mut focus:outline-none focus:ring-1 focus:ring-acc"
              />
              <div className="space-y-0.5 max-h-40 overflow-y-auto">
                {filteredAuthors.map(author => {
                  const active = draftAuthors.includes(author);
                  return (
                    <button key={author} onClick={() => toggleAuthor(author)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-sm transition-colors flex items-center gap-2 ${
                        active ? 'bg-acc-soft text-acc-deep' : 'text-ink2 hover:bg-panel2'
                      }`}>
                      <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                        active ? 'bg-acc border-acc text-white' : 'border-line'
                      }`}>
                        {active && <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 12 12"><path d="M10 3L5 8.5 2 5.5l-.7.7L5 10l5.7-7.3z"/></svg>}
                      </span>
                      <span className="truncate text-xs">{author}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="border-t border-line" />
          </>
        )}

        {/* Listas */}
        {lists.length > 0 && (
          <>
            <div>
              <div className="flex justify-between items-center mb-2">
                <p className="text-xs font-medium text-mut uppercase tracking-wider">{t('nav.lists')}</p>
                {draftListIds.length > 0 && (
                  <button onClick={() => setDraftListIds([])} className="text-xs text-mut hover:text-ink">
                    {t('posts.removeAll')}
                  </button>
                )}
              </div>
              <input
                value={listSearch}
                onChange={e => setListSearch(e.target.value)}
                placeholder={t('posts.searchList')}
                className="w-full text-xs bg-panel2 text-ink border border-line rounded px-2 py-1 mb-1.5 placeholder:text-mut focus:outline-none focus:ring-1 focus:ring-acc"
              />
              <div className="space-y-0.5 max-h-40 overflow-y-auto">
                {filteredLists.map(list => {
                  const active = draftListIds.includes(list.id);
                  return (
                    <button key={list.id} onClick={() => toggleList(list.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-sm transition-colors flex items-center gap-2 ${
                        active ? 'bg-acc-soft text-acc-deep' : 'text-ink2 hover:bg-panel2'
                      }`}>
                      <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                        active ? 'bg-acc border-acc text-white' : 'border-line'
                      }`}>
                        {active && <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 12 12"><path d="M10 3L5 8.5 2 5.5l-.7.7L5 10l5.7-7.3z"/></svg>}
                      </span>
                      <span className="truncate text-xs">{list.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="border-t border-line" />
          </>
        )}

        {/* Estado */}
        <div>
          <button
            onClick={() => setStatusOpen(o => !o)}
            className="w-full flex justify-between items-center text-xs font-medium text-mut uppercase tracking-wider mb-1"
          >
            <span>{t('posts.status')}</span>
            <span className="flex items-center gap-1">
              {statusFilter !== 'all' && (
                <span className="text-acc normal-case font-normal">
                  {statusOptions.find(s => s.value === statusFilter)?.label}
                </span>
              )}
              <svg className={`w-3.5 h-3.5 transition-transform ${statusOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
            </span>
          </button>
          {statusOpen && (
            <div className="space-y-0.5 mt-1">
              {statusOptions.map(f => (
                <button key={f.value} onClick={() => { setStatusFilter(f.value); setStatusOpen(false); }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md text-sm transition-colors ${
                    statusFilter === f.value ? 'bg-acc-soft text-acc-deep' : 'text-ink2 hover:bg-panel2'
                  }`}>
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="pt-3 mt-2 border-t border-line shrink-0">
        <button onClick={handleApply} className={`${btn.primary} w-full justify-center`}>
          {t('posts.applyFilters')}
        </button>
      </div>
    </>
  );
}

// ── PostCard ──────────────────────────────────────────────────────────────────
function PostCard({ post, formatDate }) {
  const { t } = useTranslation();

  const isRepost       = post.is_repost;
  const hasOwnComment  = isRepost && !!post.repost_comment?.trim();
  const isSilentRepost = isRepost && !post.repost_comment?.trim();

  return (
    <div className="bg-panel rounded-lg border border-line p-3 hover:border-line2 transition-colors">

      <div className="flex items-center gap-2 flex-wrap mb-2">
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
          post.source_type === 'person' ? 'bg-[color-mix(in_srgb,var(--tag-persona)_14%,transparent)] text-[var(--tag-persona)]' :
          post.source_type === 'term' ? 'bg-[color-mix(in_srgb,var(--tag-termino)_14%,transparent)] text-[var(--tag-termino)]' :
          'bg-panel2 text-ink2'
        }`}>
          {post.source_type === 'person' ? `👤 ${t('posts.sourcePerson')}` :
           post.source_type === 'term' ? `🔍 ${t('posts.sourceTerm', { term: post.search_term })}` :
           `🏢 ${t('posts.sourceCompany')}`}
        </span>

        {isRepost && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-[color-mix(in_srgb,var(--warn)_12%,transparent)] text-warn">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
            {t('posts.repost')}
          </span>
        )}

        <ContentTypeBadges value={post.content_type} />

        {post.author_name && (
          <span className="text-xs text-mut truncate max-w-[120px]">{post.author_name}</span>
        )}

        <span className="ml-auto text-xs text-mut shrink-0">
          {post.fecha_post ? formatDate(post.fecha_post) : formatDate(post.created_at)}
        </span>
      </div>

      {hasOwnComment && (
        <div className="flex gap-2 mb-2">
          <div className="w-0.5 bg-line2 shrink-0 rounded-full" />
          <p className="text-xs text-mut italic line-clamp-2">{post.repost_comment}</p>
        </div>
      )}

      {isSilentRepost && post.reposted_by && (
        <p className="text-xs text-mut mb-1.5">
          {t('posts.repostedBy')} <span className="font-medium text-ink2">{post.reposted_by}</span>
        </p>
      )}

      <p className="text-sm font-medium text-ink line-clamp-2 mb-1">
        {post.titulo || t('posts.noTitle')}
      </p>

      {post.article_source && (
        <p className="text-xs text-mut mb-0.5">{post.article_source}</p>
      )}

      {post.url && (
        <a href={post.url} target="_blank" rel="noopener noreferrer"
          className="text-xs text-mut hover:text-acc truncate block transition-colors">
          {post.url}
        </a>
      )}

      <ReactionsBar reactions={post.reactions} likes={post.likes} comments={post.comments} shares={post.shares} />
    </div>
  );
}

// Small per-post tags for posts.content_type. `repost` is intentionally omitted
// because the cards already render a dedicated Repost badge from is_repost.
const CONTENT_TYPE_META = {
  image: { emoji: '🖼️', cls: 'bg-indigo-50 text-indigo-700' },
  video: { emoji: '🎬', cls: 'bg-pink-50 text-pink-700' },
  link:  { emoji: '🔗', cls: 'bg-acc-soft text-acc-deep' },
  text:  { emoji: '📝', cls: 'bg-panel2 text-ink2' },
};

function ContentTypeBadges({ value }) {
  const { t } = useTranslation();
  const types = normalizeContentTypes(value).filter((ct) => ct !== 'repost');
  if (types.length === 0) return null;
  return types.map((ct) => {
    const meta = CONTENT_TYPE_META[ct] || { emoji: '', cls: 'bg-panel2 text-ink2' };
    return (
      <span key={ct} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${meta.cls}`}>
        {meta.emoji && <span>{meta.emoji}</span>}
        {t(`posts.contentType.${ct}`, ct)}
      </span>
    );
  });
}

// Compact card used by the grid ("cards") view.
function PostGridCard({ post, formatDate }) {
  const { t } = useTranslation();
  const isRepost = post.is_repost;

  return (
    <div className="bg-panel rounded-lg border border-line p-3 hover:border-line2 transition-colors flex flex-col h-full">
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
          post.source_type === 'person' ? 'bg-[color-mix(in_srgb,var(--tag-persona)_14%,transparent)] text-[var(--tag-persona)]' :
          post.source_type === 'term' ? 'bg-[color-mix(in_srgb,var(--tag-termino)_14%,transparent)] text-[var(--tag-termino)]' :
          'bg-panel2 text-ink2'
        }`}>
          {post.source_type === 'person' ? `👤 ${t('posts.sourcePerson')}` :
           post.source_type === 'term' ? `🔍 ${t('posts.sourceTerm', { term: post.search_term })}` :
           `🏢 ${t('posts.sourceCompany')}`}
        </span>
        {isRepost && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-[color-mix(in_srgb,var(--warn)_12%,transparent)] text-warn">
            {t('posts.repost')}
          </span>
        )}
        <ContentTypeBadges value={post.content_type} />
      </div>

      {post.author_name && (
        <p className="text-xs text-mut truncate mb-1">{post.author_name}</p>
      )}

      <p className="text-sm font-medium text-ink line-clamp-3 mb-1">
        {post.titulo || t('posts.noTitle')}
      </p>

      {post.url && (
        <a href={post.url} target="_blank" rel="noopener noreferrer"
          className="text-xs text-mut hover:text-acc truncate block transition-colors">
          {post.url}
        </a>
      )}

      <div className="mt-auto">
        <ReactionsBar reactions={post.reactions} likes={post.likes} comments={post.comments} shares={post.shares} />
        <p className="text-xs text-mut mt-2">
          {post.fecha_post ? formatDate(post.fecha_post) : formatDate(post.created_at)}
        </p>
      </div>
    </div>
  );
}

const REACTION_EMOJIS = {
  LIKE: '👍', PRAISE: '👏', EMPATHY: '❤️',
  INTEREST: '🤔', ENTERTAINMENT: '😄', APPRECIATION: '🙏',
};

function ReactionsBar({ reactions, likes, comments, shares }) {
  const { t } = useTranslation();
  const hasReactions = Array.isArray(reactions) && reactions.length > 0;
  const hasAny = hasReactions || likes || comments || shares;
  if (!hasAny) return null;

  return (
    <div className="flex items-center gap-3 mt-2 pt-2 border-t border-line flex-wrap">
      {hasReactions
        ? reactions.map(r => {
            const emoji = REACTION_EMOJIS[r.type];
            if (!emoji || !r.count) return null;
            return (
              <span key={r.type} className="inline-flex items-center gap-1 text-xs text-mut" title={t(`posts.reactions.${r.type}`, r.type)}>
                <span>{emoji}</span>
                <span>{r.count.toLocaleString()}</span>
              </span>
            );
          })
        : likes > 0 && (
            <span className="inline-flex items-center gap-1 text-xs text-mut">
              <span>👍</span><span>{likes.toLocaleString()}</span>
            </span>
          )
      }
      {comments > 0 && (
        <span className="inline-flex items-center gap-1 text-xs text-mut" title={t('dashboard.kpis.comments')}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
          </svg>
          <span>{comments.toLocaleString()}</span>
        </span>
      )}
      {shares > 0 && (
        <span className="inline-flex items-center gap-1 text-xs text-mut" title={t('dashboard.kpis.shares')}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/>
          </svg>
          <span>{shares.toLocaleString()}</span>
        </span>
      )}
    </div>
  );
}

// ── PostsTab ──────────────────────────────────────────────────────────────────
export default function PostsTab({ userId }) {
  const { t, i18n } = useTranslation();
  const [posts, setPosts]           = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading]       = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [authors, setAuthors]       = useState([]);
  const [viewMode, setViewMode]     = useState(() => {
    try { return localStorage.getItem('postsViewMode') === 'cards' ? 'cards' : 'list'; }
    catch { return 'list'; }
  });
  const [filtersOpen, setFiltersOpen] = useState(() => {
    try { return localStorage.getItem('postsFiltersOpen') !== 'false'; }
    catch { return true; }
  });

  const [statusFilter, setStatusFilter]       = useState('all');
  const [repostFilter, setRepostFilter]       = useState('all');
  const [searchTerm, setSearchTerm]           = useState('');
  const [dateFrom, setDateFrom]               = useState('');
  const [dateTo, setDateTo]                   = useState('');
  const [period, setPeriod]                   = useState(null);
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

  useEffect(() => { setPage(0); }, [statusFilter, repostFilter, dateFrom, dateTo, period, selectedAuthors, selectedListIds]);
  useEffect(() => { loadPosts(); }, [userId, statusFilter, repostFilter, dateFrom, dateTo, period, selectedAuthors, selectedListIds, page]);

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
      if (period) {
        // Ventana rodante exacta (mismas semánticas que el Dashboard)
        const fromISO = new Date(Date.now() - periodHours(period) * 60 * 60 * 1000).toISOString();
        q = q.gte('fecha_post', fromISO);
      } else {
        if (dateFrom)                   q = q.gte('fecha_post', `${dateFrom}T00:00:00`);
        if (dateTo)                     q = q.lte('fecha_post', `${dateTo}T23:59:59`);
      }
      if (selectedAuthors.length)       q = q.in('author_name', selectedAuthors);
      if (selectedListIds.length) {
        const { data: items } = await supabase
          .from('list_items').select('url').eq('user_id', userId).in('list_id', selectedListIds);
        const urls = [...new Set((items || []).map(i => i.url))];
        if (urls.length) {
          const slugs = urls
            .map(u => { const m = u.match(/linkedin\.com\/(?:in|company)\/([^/?#]+)/); return m ? m[1] : null; })
            .filter(Boolean);
          if (slugs.length) {
            const orFilter = slugs.map(s => `url.ilike.*posts/${s}*`).join(',');
            q = q.or(orFilter);
          } else {
            setPosts([]); setTotalCount(0); setLoading(false); return;
          }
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

  const changeView = (mode) => {
    setViewMode(mode);
    try { localStorage.setItem('postsViewMode', mode); } catch { /* ignore */ }
  };

  const toggleFilters = () => {
    setFiltersOpen((open) => {
      const next = !open;
      try { localStorage.setItem('postsFiltersOpen', String(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const handleApply = (df, dt, da, dl, p, keepOpen = false) => {
    setDateFrom(df); setDateTo(dt); setSelectedAuthors(da); setSelectedListIds(dl);
    setPeriod(p ?? null);
    if (!keepOpen) setShowFilters(false);
  };

  const clearFilters = () => {
    setDateFrom(''); setDateTo(''); setPeriod(null); setSelectedAuthors([]); setSelectedListIds([]);
    setStatusFilter('all'); setRepostFilter('all'); setSearchTerm('');
    setShowFilters(false);
  };

  const removeAuthor = (a) => setSelectedAuthors(prev => prev.filter(x => x !== a));

  const formatDate = (d) => {
    if (!d) return '—';
    const locale = i18n.language === 'es' ? 'es-ES' : 'en-US';
    return new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const hasActiveFilters = dateFrom || dateTo || period || statusFilter !== 'all' || repostFilter !== 'all' || searchTerm || selectedAuthors.length > 0 || selectedListIds.length > 0;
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
    appliedPeriod: period,
    statusFilter, setStatusFilter,
    selectedListIds, setSelectedListIds,
    hasActiveFilters, onApply: handleApply, onClear: clearFilters,
  };

  const postControls = (
    <>
      <button onClick={toggleFilters} aria-pressed={filtersOpen} title={t('posts.filters')}
        className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-sm font-medium transition-colors ${
          filtersOpen ? 'border-[color-mix(in_srgb,var(--acc)_30%,transparent)] bg-acc-soft text-acc-deep' : 'border-line bg-panel text-ink2 hover:bg-panel2'
        }`}>
        <Icon.Filter />
        <span className="hidden lg:inline">{t('posts.filters')}</span>
      </button>
      <div className="flex bg-panel2 rounded-md p-0.5 gap-0.5">
        <button onClick={() => changeView('list')} aria-label={t('posts.viewList')} title={t('posts.viewList')}
          aria-pressed={viewMode === 'list'}
          className={`p-1.5 rounded transition-colors ${viewMode === 'list' ? 'bg-panel text-ink shadow-sm' : 'text-mut hover:text-ink'}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
          </svg>
        </button>
        <button onClick={() => changeView('cards')} aria-label={t('posts.viewCards')} title={t('posts.viewCards')}
          aria-pressed={viewMode === 'cards'}
          className={`p-1.5 rounded transition-colors ${viewMode === 'cards' ? 'bg-panel text-ink shadow-sm' : 'text-mut hover:text-ink'}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 5a1 1 0 011-1h5a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm9 0a1 1 0 011-1h5a1 1 0 011 1v5a1 1 0 01-1 1h-5a1 1 0 01-1-1V5zM4 14a1 1 0 011-1h5a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1v-5zm9 0a1 1 0 011-1h5a1 1 0 011 1v5a1 1 0 01-1 1h-5a1 1 0 01-1-1v-5z"/>
          </svg>
        </button>
      </div>
    </>
  );
  const refreshBtn = (
    <button onClick={loadPosts} className={btn.secondary}>
      <Icon.Refresh />
      <span className="hidden sm:inline">{t('posts.refresh')}</span>
    </button>
  );

  useTopbarSlot(() => ({
    title: t('posts.title'),
    actions: <div className="flex items-center gap-2">{postControls}<ThemeToggle />{refreshBtn}</div>,
  }), [filtersOpen, viewMode]);

  return (
    <div className="space-y-3">

      <div className="md:hidden">
        <PageHeader
          title={t('posts.title')}
          meta={!loading ? `${totalCount} posts${hasActiveFilters ? ` · ${t('posts.activeFilters')}` : ''}` : null}
          actions={<div className="flex items-center gap-2">{postControls}{refreshBtn}</div>}
        />
      </div>

      <div className="flex flex-col md:flex-row gap-5">

        <aside className={`${filtersOpen ? 'md:w-60' : 'md:w-0'} md:shrink-0 md:order-last`}>
          <div className="md:hidden">
            <button onClick={() => setShowFilters(!showFilters)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md border text-sm font-medium transition-colors ${
                hasActiveFilters ? 'border-[color-mix(in_srgb,var(--acc)_30%,transparent)] bg-acc-soft text-acc-deep' : 'border-line bg-panel text-ink2 hover:bg-panel2'
              }`}>
              <span className="flex items-center gap-1.5">
                <Icon.Filter />
                {t('posts.filters')}{hasActiveFilters ? ` (${t('posts.activeFilters')})` : ''}
              </span>
              <Icon.ChevronDown />
            </button>
            {showFilters && (
              <div className="bg-panel rounded-lg border border-line p-4 mt-2 flex flex-col" style={{ maxHeight: '70vh' }}>
                <FilterPanel {...filterPanelProps} />
              </div>
            )}
          </div>
          {filtersOpen && (
            <div className="hidden md:flex flex-col bg-panel rounded-lg border border-line p-4 sticky top-4"
              style={{ maxHeight: 'calc(100vh - 6rem)' }}>
              <FilterPanel {...filterPanelProps} />
            </div>
          )}
        </aside>

        <div className="flex-1 min-w-0 space-y-3">

          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-mut" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="8"/><path strokeLinecap="round" d="m21 21-4.35-4.35"/>
            </svg>
            <input type="text" placeholder={t('posts.search')} value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-panel2 text-ink border border-line rounded-md text-sm placeholder:text-mut focus:outline-none focus:ring-1 focus:ring-acc focus:border-acc transition-colors" />
          </div>

          {(selectedAuthors.length > 0 || dateFrom || dateTo || period) && (
            <div className="flex flex-wrap gap-1.5">
              {selectedAuthors.map(a => (
                <span key={a} className="inline-flex items-center gap-1 px-2 py-0.5 bg-panel2 text-ink2 rounded-md text-xs font-medium">
                  {a}
                  <button onClick={() => removeAuthor(a)} className="text-mut hover:text-ink"><Icon.X /></button>
                </span>
              ))}
              {period && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-panel2 text-ink2 rounded-md text-xs font-medium">
                  {t(`period.${period}`)}
                  <button onClick={() => setPeriod(null)} className="text-mut hover:text-ink"><Icon.X /></button>
                </span>
              )}
              {(dateFrom || dateTo) && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-panel2 text-ink2 rounded-md text-xs font-medium">
                  {dateFrom || '…'} → {dateTo || '…'}
                  <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="text-mut hover:text-ink"><Icon.X /></button>
                </span>
              )}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-16"><Spinner /></div>
          ) : visiblePosts.length === 0 ? (
            <EmptyState
              message={t('posts.noResults')}
              action={hasActiveFilters ? { label: t('common.clearFilters'), onClick: clearFilters } : null}
            />
          ) : viewMode === 'cards' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {visiblePosts.map(post => (
                <PostGridCard key={post.id} post={post} formatDate={formatDate} />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {visiblePosts.map(post => (
                <PostCard key={post.id} post={post} formatDate={formatDate} />
              ))}
            </div>
          )}

          {!loading && totalPages > 1 && (
            <div className="pt-1">
              <Pagination page={page} totalPages={totalPages} onPage={setPage} />
              <p className="text-xs text-mut text-center mt-2">
                {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCount)} / {totalCount}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
