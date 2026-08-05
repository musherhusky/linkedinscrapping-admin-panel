import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import AddToListDropdown from './AddToListDropdown';
import CategoryMultiSelect from './CategoryMultiSelect';

const LINKEDIN_PERSON_RE = /^https?:\/\/(www\.)?linkedin\.com\/in\/[^\s/?#]+\/?$/;
const PAGE_SIZE = 20;

function normalizeUrl(url) {
  return url.trim().replace(/\/$/, '');
}

function isValidLinkedinPersonUrl(url) {
  return LINKEDIN_PERSON_RE.test(url.trim());
}

function extractPersonSlug(url) {
  const match = url.match(/linkedin\.com\/in\/([^/?#]+)/);
  return match ? match[1].replace(/-/g, ' ') : url;
}

function analyzeBulkText(text, existingUrls) {
  const existingSet = new Set(existingUrls);
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const invalid = [];
  const validUrls = [];

  for (const line of lines) {
    if (isValidLinkedinPersonUrl(line)) validUrls.push(line);
    else invalid.push(line);
  }

  const seenInInput = new Set();
  const duplicatesInInput = [];
  const uniqueFromInput = [];

  for (const url of validUrls) {
    const norm = normalizeUrl(url);
    if (seenInInput.has(norm)) duplicatesInInput.push(url);
    else { seenInInput.add(norm); uniqueFromInput.push(url); }
  }

  const alreadyInDb = [];
  const toInsert = [];
  for (const url of uniqueFromInput) {
    if (existingSet.has(normalizeUrl(url))) alreadyInDb.push(url);
    else toInsert.push(url);
  }

  return { lines, invalid, duplicatesInInput, alreadyInDb, toInsert };
}

export default function PersonasTab({ userId, plan }) {
  const { t } = useTranslation();
  const [people, setPeople]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [showForm, setShowForm]   = useState(false);
  const [formMode, setFormMode]   = useState('single');
  const [newPerson, setNewPerson] = useState({ url: '', name: '' });
  const [bulkText, setBulkText]   = useState('');
  const [bulkResult, setBulkResult] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [error, setError]         = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage]           = useState(0);
  const [totalUrlsCount, setTotalUrlsCount] = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});
  const [editingItem, setEditingItem] = useState(null);
  const [originalCategoryIds, setOriginalCategoryIds] = useState([]);

  const maxUrls = plan?.plans?.max_urls ?? null;
  const atLimit = maxUrls !== null && totalUrlsCount >= maxUrls;

  // Traduce el error del trigger de límite (URL_LIMIT_REACHED) a un texto i18n
  const friendlyError = (err) => {
    const msg = err?.message || '';
    if (msg.includes('URL_LIMIT_REACHED')) {
      const m = msg.match(/allows (\d+)/);
      return t('common.urlLimitReached', { max: m ? m[1] : (maxUrls ?? '') });
    }
    return msg;
  };

  useEffect(() => { loadPeople(); }, [userId]);
  useEffect(() => { setPage(0); }, [searchTerm]);

  const loadTotalUrlsCount = async () => {
    const [{ count: companiesCount }, { count: peopleCount }, { count: termsCount }] = await Promise.all([
      supabase.from('target_companies').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_people').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_search_terms').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    ]);
    setTotalUrlsCount((companiesCount || 0) + (peopleCount || 0) + (termsCount || 0));
  };

  const loadPeople = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('target_people')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setPeople(data || []);
      await loadTotalUrlsCount();
      await loadCategoryNames((data || []).map((p) => p.id));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const loadCategoryNames = async (personIds) => {
    if (personIds.length === 0) { setCategoryNamesByItem({}); return; }
    const { data } = await supabase
      .from('category_items')
      .select('item_id, categories(name)')
      .eq('user_id', userId)
      .eq('item_type', 'person');
    const map = {};
    (data || []).forEach((row) => {
      if (!row.categories) return;
      if (!map[row.item_id]) map[row.item_id] = [];
      map[row.item_id].push(row.categories.name);
    });
    setCategoryNamesByItem(map);
  };

  const resetForm = () => {
    setNewPerson({ url: '', name: '' });
    setSelectedCategoryIds([]);
    setOriginalCategoryIds([]);
    setEditingItem(null);
  };

  const handleToggleForm = () => {
    if (atLimit && !showForm) return;
    setShowForm(!showForm);
    setError('');
    setBulkResult(null);
    resetForm();
  };

  const handleEditClick = async (person) => {
    setError('');
    const { data, error } = await supabase
      .from('category_items')
      .select('category_id')
      .eq('user_id', userId)
      .eq('item_type', 'person')
      .eq('item_id', person.id);
    if (error) {
      setError(friendlyError(error));
      return;
    }
    const currentIds = (data || []).map((row) => row.category_id);
    setOriginalCategoryIds(currentIds);
    setSelectedCategoryIds(currentIds);
    setNewPerson({ url: person.url, name: person.name });
    setEditingItem(person);
    setFormMode('single');
    setShowForm(true);
  };

  const handleSavePerson = async (e) => {
    e.preventDefault();
    setError('');
    if (!newPerson.url || !newPerson.name) { setError('URL y nombre son requeridos'); return; }
    if (!isValidLinkedinPersonUrl(newPerson.url)) {
      setError('La URL debe ser un perfil válido de LinkedIn (ej: https://www.linkedin.com/in/nombre/)');
      return;
    }
    const alreadyExists = people.some(
      (p) => p.id !== editingItem?.id && normalizeUrl(p.url) === normalizeUrl(newPerson.url)
    );
    if (alreadyExists) {
      setError('Esta persona ya está en tu lista');
      return;
    }
    if (!editingItem && atLimit) {
      setError(`Has alcanzado el límite de ${maxUrls} URLs de tu plan ${plan?.plans?.name || ''}`);
      return;
    }
    try {
      let personId;
      if (editingItem) {
        const { error } = await supabase
          .from('target_people')
          .update({ url: newPerson.url, name: newPerson.name })
          .eq('id', editingItem.id);
        if (error) throw error;
        personId = editingItem.id;
      } else {
        const { data, error } = await supabase
          .from('target_people')
          .insert({ user_id: userId, url: newPerson.url, name: newPerson.name, active: true })
          .select()
          .single();
        if (error) throw error;
        personId = data.id;
      }

      let categoryError = null;
      const toAdd = selectedCategoryIds.filter((id) => !originalCategoryIds.includes(id));
      const toRemove = originalCategoryIds.filter((id) => !selectedCategoryIds.includes(id));

      if (toAdd.length > 0) {
        const rows = toAdd.map((categoryId) => ({
          category_id: categoryId, user_id: userId, item_type: 'person', item_id: personId,
        }));
        const { error: addError } = await supabase.from('category_items').insert(rows);
        if (addError) categoryError = addError;
      }
      if (toRemove.length > 0 && !categoryError) {
        const { error: removeError } = await supabase
          .from('category_items')
          .delete()
          .eq('user_id', userId)
          .eq('item_type', 'person')
          .eq('item_id', personId)
          .in('category_id', toRemove);
        if (removeError) categoryError = removeError;
      }

      resetForm();
      setShowForm(false);
      loadPeople();

      if (categoryError) {
        setError(`La persona se guardó, pero no se pudieron actualizar las categorías: ${friendlyError(categoryError)}`);
      }
    } catch (err) { setError(friendlyError(err)); }
  };

  const handleBulkImport = async () => {
    setError(''); setBulkResult(null); setBulkLoading(true);
    try {
      const analysis = analyzeBulkText(bulkText, people.map((p) => normalizeUrl(p.url)));
      if (analysis.toInsert.length > 0) {
        if (maxUrls !== null) {
          const available = maxUrls - totalUrlsCount;
          if (available <= 0) {
            setError(`Has alcanzado el límite de ${maxUrls} URLs de tu plan ${plan?.plans?.name || ''}`);
            setBulkLoading(false);
            return;
          }
          analysis.toInsert = analysis.toInsert.slice(0, available);
        }
        const rows = analysis.toInsert.map((url) => ({
          user_id: userId, url, name: extractPersonSlug(url), active: true,
        }));
        const { error } = await supabase.from('target_people').insert(rows);
        if (error) throw error;
      }
      setBulkResult(analysis);
      setBulkText('');
      loadPeople();
    } catch (err) { setError(friendlyError(err)); }
    finally { setBulkLoading(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm(t('people.confirmDelete'))) return;
    try {
      const { error } = await supabase.from('target_people').delete().eq('id', id);
      if (error) throw error;
      loadPeople();
    } catch (err) { setError(friendlyError(err)); }
  };

  const handleToggleActive = async (id, current) => {
    try {
      const { error } = await supabase.from('target_people').update({ active: !current }).eq('id', id);
      if (error) throw error;
      loadPeople();
    } catch (err) { setError(friendlyError(err)); }
  };

  const filtered = people.filter((p) =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.url.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const bulkAnalysis = bulkText.trim()
    ? analyzeBulkText(bulkText, people.map((p) => normalizeUrl(p.url)))
    : null;

  if (loading) return (
    <div className="flex items-center justify-center py-16"><Spinner /></div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('people.title')}
        meta={`${people.length} · ${people.filter(p => p.active).length} ${t('people.active').toLowerCase()}${maxUrls !== null ? ` · ${totalUrlsCount}/${maxUrls} URLs` : ''}`}
        actions={
          <div className="relative group">
            <button
              onClick={handleToggleForm}
              disabled={atLimit && !showForm}
              className={`${btn.primary} ${atLimit && !showForm ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {showForm ? t('people.cancel') : t('people.add')}
            </button>
            {atLimit && !showForm && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-ink text-bg text-xs rounded-lg px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
                Has alcanzado el límite de {maxUrls} URLs de tu plan {plan?.plans?.name || ''}
              </div>
            )}
          </div>
        }
      />

      {error && (
        <div className="px-3 py-2.5 rounded-md bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad text-sm">{error}</div>
      )}

      {showForm && (
        <div className="bg-panel p-6 rounded-xl border border-line space-y-4">
          {!editingItem && (
            <div className="flex gap-1 bg-panel2 p-1 rounded-lg border-b-0 pb-0 mb-4">
              <button onClick={() => { setFormMode('single'); setBulkResult(null); setError(''); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${formMode === 'single' ? 'bg-panel text-ink shadow-sm' : 'text-mut hover:text-ink'}`}>
                {t('people.single')}
              </button>
              <button onClick={() => { setFormMode('bulk'); setBulkResult(null); setError(''); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${formMode === 'bulk' ? 'bg-panel text-ink shadow-sm' : 'text-mut hover:text-ink'}`}>
                {t('people.bulk')}
              </button>
            </div>
          )}

          {(editingItem || formMode === 'single') ? (
            <form onSubmit={handleSavePerson} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-ink2 mb-2">{t('people.nameLabel')}</label>
                <input type="text" value={newPerson.name}
                  onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })}
                  className={input}
                  placeholder="Ej: John Doe" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink2 mb-2">{t('people.urlLabel')}</label>
                <input type="url" value={newPerson.url}
                  onChange={(e) => setNewPerson({ ...newPerson, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/in/johndoe/" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink2 mb-2">{t('categories.fieldLabel')}</label>
                <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                {editingItem ? t('people.saveBtn') : t('people.addBtn')}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-ink2 mb-1">{t('people.urlsLabel')}</label>
                <p className="text-xs text-mut mb-2">{t('people.urlsHelp')}</p>
                <textarea value={bulkText}
                  onChange={(e) => { setBulkText(e.target.value); setBulkResult(null); }}
                  rows={10}
                  className={`${input} font-mono`}
                  placeholder={`https://www.linkedin.com/in/johndoe/\nhttps://www.linkedin.com/in/janedoe/`} />
                <p className="text-xs text-mut mt-1">
                  Formato válido: <code>https://www.linkedin.com/in/nombre/</code>
                </p>
              </div>

              {bulkAnalysis && !bulkResult && <BulkPreview analysis={bulkAnalysis} />}
              {bulkResult && <BulkResultPanel result={bulkResult} />}

              <button onClick={handleBulkImport} disabled={bulkLoading || !bulkText.trim()}
                className={`${btn.primary} w-full justify-center py-2`}>
                {bulkLoading ? t('people.importing') : t('people.importBtn')}
              </button>
            </div>
          )}
        </div>
      )}

      {people.length > 0 && (
        <input type="text" placeholder={t('people.searchPlaceholder')}
          value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
          className={input} />
      )}

      {filtered.length === 0 ? (
        <div className="bg-panel p-8 rounded-xl border border-line text-center">
          <p className="text-mut">
            {people.length === 0 ? t('people.noAdded') : t('people.noSearch')}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3">
            {paged.map((person) => (
              <div key={person.id} className="bg-panel p-4 rounded-xl border border-line flex justify-between items-center">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-ink">{person.name}</h3>
                  <p className="text-sm text-mut truncate">{person.url}</p>
                  <p className="text-xs text-mut mt-1">{person.active ? `● ${t('people.active')}` : `○ ${t('people.inactive')}`}</p>
                  {categoryNamesByItem[person.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[person.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-panel2 text-ink2">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2 shrink-0 items-center">
                  <AddToListDropdown userId={userId} url={person.url} sourceType="person" />
                  <button
                    onClick={() => handleEditClick(person)}
                    className="p-1.5 rounded text-mut hover:text-ink hover:bg-panel2 transition"
                    title={t('people.edit')}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                    </svg>
                  </button>
                  <button onClick={() => handleToggleActive(person.id, person.active)}
                    className={`px-3 py-1 rounded text-sm transition ${person.active ? 'bg-[color-mix(in_srgb,var(--good)_18%,transparent)] text-good hover:bg-[color-mix(in_srgb,var(--good)_28%,transparent)]' : 'bg-panel2 text-ink2 hover:bg-line2'}`}>
                    {person.active ? t('people.active') : t('people.inactive')}
                  </button>
                  <button onClick={() => handleDelete(person.id)}
                    className="px-3 py-1 bg-[color-mix(in_srgb,var(--bad)_18%,transparent)] text-bad rounded text-sm hover:bg-[color-mix(in_srgb,var(--bad)_28%,transparent)] transition">
                    {t('people.delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 flex-wrap">
              <button onClick={() => setPage(0)} disabled={page === 0} className="px-2 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">«</button>
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="px-3 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">{t('people.prev')}</button>
              <span className="text-sm text-ink2 px-2">{t('people.page', { page: page + 1, total: totalPages })}</span>
              <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="px-3 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">{t('people.next')}</button>
              <button onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} className="px-2 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">»</button>
            </div>
          )}

          <div className="text-xs text-mut text-center">
            {t('people.showingOf', { from: page * PAGE_SIZE + 1, to: Math.min((page + 1) * PAGE_SIZE, filtered.length), total: filtered.length })}
          </div>
        </>
      )}
    </div>
  );
}

function BulkPreview({ analysis }) {
  const { t } = useTranslation();
  const { lines, toInsert, invalid, duplicatesInInput, alreadyInDb } = analysis;
  return (
    <div className="border border-line rounded-lg overflow-hidden text-sm">
      <div className="bg-panel2 px-4 py-2 font-medium text-ink2 border-b border-line">{t('companies.preview')}</div>
      <div className="p-4 space-y-3">
        <div className="flex gap-6 flex-wrap">
          <span className="text-ink2">{t('companies.detected')} <strong>{lines.length}</strong></span>
          <span className="text-good">{t('companies.toInsert')} <strong>{toInsert.length}</strong></span>
          {invalid.length > 0 && <span className="text-bad">{t('companies.invalid')} <strong>{invalid.length}</strong></span>}
          {duplicatesInInput.length > 0 && <span className="text-warn">{t('companies.duplicates')} <strong>{duplicatesInInput.length}</strong></span>}
          {alreadyInDb.length > 0 && <span className="text-warn">{t('companies.alreadyInDb')} <strong>{alreadyInDb.length}</strong></span>}
        </div>
        {invalid.length > 0 && <UrlList title={`${t('companies.invalid')} URLs`} urls={invalid} colorClass="text-bad bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border-[color-mix(in_srgb,var(--bad)_30%,transparent)]" />}
        {duplicatesInInput.length > 0 && <UrlList title={t('companies.duplicates')} urls={duplicatesInInput} colorClass="text-warn bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] border-[color-mix(in_srgb,var(--warn)_30%,transparent)]" />}
        {alreadyInDb.length > 0 && <UrlList title={t('companies.alreadyInDb')} urls={alreadyInDb} colorClass="text-warn bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] border-[color-mix(in_srgb,var(--warn)_30%,transparent)]" />}
      </div>
    </div>
  );
}

function BulkResultPanel({ result }) {
  const { t } = useTranslation();
  const { toInsert, invalid, duplicatesInInput, alreadyInDb } = result;
  return (
    <div className="border border-[color-mix(in_srgb,var(--good)_30%,transparent)] rounded-lg overflow-hidden text-sm">
      <div className="bg-[color-mix(in_srgb,var(--good)_10%,transparent)] px-4 py-2 font-medium text-good border-b border-[color-mix(in_srgb,var(--good)_30%,transparent)]">{t('companies.importDone')}</div>
      <div className="p-4 space-y-3">
        <div className="flex gap-6 flex-wrap">
          <span className="text-good">{t('companies.toInsert')} <strong>{toInsert.length}</strong></span>
          {invalid.length > 0 && <span className="text-bad">{t('companies.invalid')} <strong>{invalid.length}</strong></span>}
          {duplicatesInInput.length > 0 && <span className="text-warn">{t('companies.duplicates')} <strong>{duplicatesInInput.length}</strong></span>}
          {alreadyInDb.length > 0 && <span className="text-warn">{t('companies.alreadyInDb')} <strong>{alreadyInDb.length}</strong></span>}
        </div>
        {invalid.length > 0 && <UrlList title={`${t('companies.invalid')} URLs`} urls={invalid} colorClass="text-bad bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border-[color-mix(in_srgb,var(--bad)_30%,transparent)]" />}
        {duplicatesInInput.length > 0 && <UrlList title={t('companies.duplicates')} urls={duplicatesInInput} colorClass="text-warn bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] border-[color-mix(in_srgb,var(--warn)_30%,transparent)]" />}
        {alreadyInDb.length > 0 && <UrlList title={t('companies.alreadyInDb')} urls={alreadyInDb} colorClass="text-warn bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] border-[color-mix(in_srgb,var(--warn)_30%,transparent)]" />}
      </div>
    </div>
  );
}

function UrlList({ title, urls, colorClass }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? urls : urls.slice(0, 3);
  return (
    <div className={`border rounded-xl p-3 ${colorClass}`}>
      <p className="font-medium mb-2">{title}</p>
      <ul className="space-y-1">
        {visible.map((url, i) => <li key={i} className="font-mono text-xs break-all">{url}</li>)}
      </ul>
      {urls.length > 3 && (
        <button onClick={() => setExpanded(!expanded)} className="mt-2 text-xs underline opacity-70 hover:opacity-100">
          {expanded ? t('companies.showLess') : t('companies.showMore', { n: urls.length - 3 })}
        </button>
      )}
    </div>
  );
}
