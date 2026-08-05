import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import CategoryMultiSelect from './CategoryMultiSelect';

const PAGE_SIZE = 20;

function normalizeTerm(term) {
  return term.trim().toLowerCase();
}

export default function TerminosTab({ userId, plan }) {
  const { t } = useTranslation();
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newTerm, setNewTerm] = useState('');
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [totalUrlsCount, setTotalUrlsCount] = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});
  const [editingItem, setEditingItem] = useState(null);
  const [originalCategoryIds, setOriginalCategoryIds] = useState([]);

  const maxUrls = plan?.plans?.max_urls ?? null;
  const atLimit = maxUrls !== null && totalUrlsCount >= maxUrls;

  const friendlyError = (err) => {
    const msg = err?.message || '';
    if (msg.includes('URL_LIMIT_REACHED')) {
      const m = msg.match(/allows (\d+)/);
      return t('common.urlLimitReached', { max: m ? m[1] : (maxUrls ?? '') });
    }
    return msg;
  };

  useEffect(() => {
    loadTerms();
  }, [userId]);

  useEffect(() => {
    setPage(0);
  }, [searchTerm]);

  const loadTotalUrlsCount = async () => {
    const [{ count: companiesCount }, { count: peopleCount }, { count: termsCount }] = await Promise.all([
      supabase.from('target_companies').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_people').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_search_terms').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    ]);
    setTotalUrlsCount((companiesCount || 0) + (peopleCount || 0) + (termsCount || 0));
  };

  const loadTerms = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('target_search_terms')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTerms(data || []);
      await loadTotalUrlsCount();
      await loadCategoryNames((data || []).map((termRow) => termRow.id));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const loadCategoryNames = async (termIds) => {
    if (termIds.length === 0) { setCategoryNamesByItem({}); return; }
    const { data } = await supabase
      .from('category_items')
      .select('item_id, categories(name)')
      .eq('user_id', userId)
      .eq('item_type', 'term');
    const map = {};
    (data || []).forEach((row) => {
      if (!row.categories) return;
      if (!map[row.item_id]) map[row.item_id] = [];
      map[row.item_id].push(row.categories.name);
    });
    setCategoryNamesByItem(map);
  };

  const resetForm = () => {
    setNewTerm('');
    setSelectedCategoryIds([]);
    setOriginalCategoryIds([]);
    setEditingItem(null);
  };

  const handleToggleForm = () => {
    if (atLimit && !showForm) return;
    setShowForm(!showForm);
    setError('');
    resetForm();
  };

  const handleEditClick = async (termRow) => {
    setError('');
    const { data, error } = await supabase
      .from('category_items')
      .select('category_id')
      .eq('user_id', userId)
      .eq('item_type', 'term')
      .eq('item_id', termRow.id);
    if (error) {
      setError(friendlyError(error));
      return;
    }
    const currentIds = (data || []).map((row) => row.category_id);
    setOriginalCategoryIds(currentIds);
    setSelectedCategoryIds(currentIds);
    setNewTerm(termRow.term);
    setEditingItem(termRow);
    setShowForm(true);
  };

  const handleSaveTerm = async (e) => {
    e.preventDefault();
    setError('');

    const trimmed = newTerm.trim();
    if (!trimmed) {
      setError(t('terms.empty'));
      return;
    }
    const alreadyExists = terms.some(
      (tRow) => tRow.id !== editingItem?.id && normalizeTerm(tRow.term) === normalizeTerm(trimmed)
    );
    if (alreadyExists) {
      setError(t('terms.alreadyExists'));
      return;
    }
    if (!editingItem && atLimit) {
      setError(t('common.urlLimitReached', { max: maxUrls }));
      return;
    }

    try {
      let termId;
      if (editingItem) {
        const { error } = await supabase
          .from('target_search_terms')
          .update({ term: trimmed })
          .eq('id', editingItem.id);
        if (error) throw error;
        termId = editingItem.id;
      } else {
        const { data, error } = await supabase
          .from('target_search_terms')
          .insert({ user_id: userId, term: trimmed, active: true })
          .select()
          .single();
        if (error) throw error;
        termId = data.id;
      }

      let categoryError = null;
      const toAdd = selectedCategoryIds.filter((id) => !originalCategoryIds.includes(id));
      const toRemove = originalCategoryIds.filter((id) => !selectedCategoryIds.includes(id));

      if (toAdd.length > 0) {
        const rows = toAdd.map((categoryId) => ({
          category_id: categoryId, user_id: userId, item_type: 'term', item_id: termId,
        }));
        const { error: addError } = await supabase.from('category_items').insert(rows);
        if (addError) categoryError = addError;
      }
      if (toRemove.length > 0 && !categoryError) {
        const { error: removeError } = await supabase
          .from('category_items')
          .delete()
          .eq('user_id', userId)
          .eq('item_type', 'term')
          .eq('item_id', termId)
          .in('category_id', toRemove);
        if (removeError) categoryError = removeError;
      }

      resetForm();
      setShowForm(false);
      loadTerms();

      if (categoryError) {
        setError(`El término se guardó, pero no se pudieron actualizar las categorías: ${friendlyError(categoryError)}`);
      }
    } catch (err) {
      setError(friendlyError(err));
    }
  };

  const handleDeleteTerm = async (id) => {
    if (!confirm(t('terms.confirmDelete'))) return;
    try {
      const { error } = await supabase.from('target_search_terms').delete().eq('id', id);
      if (error) throw error;
      loadTerms();
    } catch (err) {
      setError(friendlyError(err));
    }
  };

  const handleToggleActive = async (id, currentActive) => {
    try {
      const { error } = await supabase
        .from('target_search_terms')
        .update({ active: !currentActive })
        .eq('id', id);
      if (error) throw error;
      loadTerms();
    } catch (err) {
      setError(friendlyError(err));
    }
  };

  const filteredTerms = terms.filter((tRow) =>
    tRow.term.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredTerms.length / PAGE_SIZE);
  const pagedTerms = filteredTerms.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16"><Spinner /></div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('terms.title')}
        meta={`${terms.length} · ${terms.filter(tRow => tRow.active).length} ${t('terms.active').toLowerCase()}${maxUrls !== null ? ` · ${totalUrlsCount}/${maxUrls} URLs` : ''}`}
        actions={
          <div className="relative group">
            <button
              onClick={handleToggleForm}
              disabled={atLimit && !showForm}
              className={`${btn.primary} ${atLimit && !showForm ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {showForm ? t('terms.cancel') : t('terms.add')}
            </button>
            {atLimit && !showForm && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-ink text-bg text-xs rounded-lg px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
                {t('common.urlLimitReached', { max: maxUrls })}
              </div>
            )}
          </div>
        }
      />

      {error && (
        <div className="px-3 py-2.5 rounded-md bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad text-sm">
          {error}
        </div>
      )}

      {showForm && (
        <div className="bg-panel p-6 rounded-xl border border-line space-y-4">
          <form onSubmit={handleSaveTerm} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-ink2 mb-2">{t('terms.termLabel')}</label>
              <input
                type="text"
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                className={input}
                placeholder="Ej: inteligencia artificial"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink2 mb-2">{t('categories.fieldLabel')}</label>
              <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
            </div>
            <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
              {editingItem ? t('terms.saveBtn') : t('terms.addBtn')}
            </button>
          </form>
        </div>
      )}

      {terms.length > 0 && (
        <input
          type="text"
          placeholder={t('terms.searchPlaceholder')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={input}
        />
      )}

      {filteredTerms.length === 0 ? (
        <div className="bg-panel p-8 rounded-xl border border-line text-center">
          <p className="text-mut">
            {terms.length === 0 ? t('terms.noAdded') : t('terms.noSearch')}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3">
            {pagedTerms.map((termRow) => (
              <div key={termRow.id} className="bg-panel p-4 rounded-xl border border-line flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-ink truncate">{termRow.term}</h3>
                  <p className="text-xs text-mut mt-1">
                    {termRow.active ? `● ${t('terms.active')}` : `○ ${t('terms.inactive')}`}
                  </p>
                  {categoryNamesByItem[termRow.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[termRow.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-panel2 text-ink2">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2 w-full sm:w-auto sm:shrink-0">
                  <button
                    onClick={() => handleEditClick(termRow)}
                    className="p-1.5 rounded text-mut hover:text-ink hover:bg-panel2 transition"
                    title={t('terms.edit')}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                    </svg>
                  </button>
                  <button
                    onClick={() => handleToggleActive(termRow.id, termRow.active)}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded text-sm transition ${
                      termRow.active
                        ? 'bg-[color-mix(in_srgb,var(--good)_18%,transparent)] text-good hover:bg-[color-mix(in_srgb,var(--good)_28%,transparent)]'
                        : 'bg-panel2 text-ink2 hover:bg-line2'
                    }`}
                  >
                    {termRow.active ? t('terms.active') : t('terms.inactive')}
                  </button>
                  <button
                    onClick={() => handleDeleteTerm(termRow.id)}
                    className={btn.danger}
                  >
                    {t('terms.delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 flex-wrap">
              <button onClick={() => setPage(0)} disabled={page === 0} className="px-2 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">«</button>
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="px-3 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">{t('terms.prev')}</button>
              <span className="text-sm text-ink2 px-2">{t('terms.page', { page: page + 1, total: totalPages })}</span>
              <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="px-3 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">{t('terms.next')}</button>
              <button onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} className="px-2 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">»</button>
            </div>
          )}

          <div className="text-xs text-mut text-center">
            {t('terms.showingOf', { from: page * PAGE_SIZE + 1, to: Math.min((page + 1) * PAGE_SIZE, filteredTerms.length), total: filteredTerms.length })}
          </div>
        </>
      )}
    </div>
  );
}
