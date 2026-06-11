import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import { btn, input, Spinner, PageHeader } from './ui.jsx';

// ── Lista detalle ─────────────────────────────────────────────────────────────
function ListDetail({ list, userId, onBack }) {
  const { t } = useTranslation();
  const [items, setItems]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [tab, setTab]             = useState('company');
  const [showAdd, setShowAdd]     = useState(false);
  const [companies, setCompanies] = useState([]);
  const [people, setPeople]       = useState([]);
  const [draftUrls, setDraftUrls] = useState(new Set());
  const [saving, setSaving]       = useState(false);
  const [addTab, setAddTab]       = useState('company');

  useEffect(() => { loadItems(); }, [list.id]);

  const loadItems = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('list_items').select('*').eq('list_id', list.id).eq('user_id', userId).order('source_type');
    setItems(data || []);
    setLoading(false);
  };

  const openAddPanel = async () => {
    const [{ data: c }, { data: p }] = await Promise.all([
      supabase.from('target_companies').select('url, name').eq('user_id', userId).eq('active', true).order('name'),
      supabase.from('target_people').select('url, name').eq('user_id', userId).eq('active', true).order('name'),
    ]);
    setCompanies(c || []);
    setPeople(p || []);
    setDraftUrls(new Set(items.map(i => i.url)));
    setShowAdd(true);
  };

  const handleSave = async () => {
    setSaving(true);
    const currentUrls = new Set(items.map(i => i.url));
    const urlsToAdd    = [...draftUrls].filter(u => !currentUrls.has(u));
    const urlsToRemove = [...currentUrls].filter(u => !draftUrls.has(u));

    const sourceOf = (url) => {
      if (companies.some(c => c.url === url)) return 'company';
      if (people.some(p => p.url === url)) return 'person';
      return 'company';
    };

    const ops = [];
    if (urlsToAdd.length)
      ops.push(supabase.from('list_items').insert(
        urlsToAdd.map(url => ({ list_id: list.id, user_id: userId, url, source_type: sourceOf(url) }))
      ));
    if (urlsToRemove.length)
      ops.push(supabase.from('list_items').delete().eq('list_id', list.id).in('url', urlsToRemove));

    await Promise.all(ops);
    await loadItems();
    setSaving(false);
    setShowAdd(false);
  };

  const handleDeleteItem = async (url) => {
    await supabase.from('list_items').delete().eq('list_id', list.id).eq('url', url);
    setItems(prev => prev.filter(i => i.url !== url));
  };

  const toggle = (url) => setDraftUrls(prev => {
    const s = new Set(prev);
    s.has(url) ? s.delete(url) : s.add(url);
    return s;
  });

  const companyItems = items.filter(i => i.source_type === 'company');
  const personItems  = items.filter(i => i.source_type === 'person');
  const nameOf = (url, type) => {
    if (type === 'company') return companies.find(c => c.url === url)?.name || url;
    return people.find(p => p.url === url)?.name || url;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={list.name}
        meta={`${items.length} URL${items.length !== 1 ? 's' : ''}`}
        actions={
          <div className="flex gap-2">
            <button onClick={onBack} className={btn.secondary}>{t('lists.back')}</button>
            <button onClick={openAddPanel} className={btn.primary}>{t('lists.manageUrls')}</button>
          </div>
        }
      />

      {/* Pestañas */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {[{ id: 'company', label: `${t('nav.companies')} (${companyItems.length})` }, { id: 'person', label: `${t('nav.people')} (${personItems.length})` }].map(tp => (
          <button key={tp.id} onClick={() => setTab(tp.id)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${tab === tp.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {tp.label}
          </button>
        ))}
      </div>

      {loading ? <div className="flex justify-center py-8"><Spinner /></div> : (
        <div className="space-y-2">
          {(tab === 'company' ? companyItems : personItems).length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400 text-sm">
              {tab === 'company' ? t('lists.noCompanies') : t('lists.noPeople')}
            </div>
          ) : (
            (tab === 'company' ? companyItems : personItems).map(item => (
              <div key={item.id} className="bg-white rounded-lg border border-gray-200 px-4 py-3 flex justify-between items-center">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">{nameOf(item.url, item.source_type)}</p>
                  <p className="text-xs text-gray-400 truncate">{item.url}</p>
                </div>
                <button onClick={() => handleDeleteItem(item.url)}
                  className="ml-4 shrink-0 text-xs px-2.5 py-1 rounded bg-red-50 text-red-600 hover:bg-red-100 transition">
                  {t('lists.delete')}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Panel añadir URLs */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-xl w-full max-w-md flex flex-col" style={{ maxHeight: '80vh' }}>
            <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center shrink-0">
              <span className="font-medium text-gray-900">{t('lists.manageTitle')}</span>
              <button onClick={() => setShowAdd(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>

            {/* Pestañas */}
            <div className="px-5 pt-3 flex gap-1 bg-gray-50 shrink-0">
              {[{ id: 'company', label: t('nav.companies') }, { id: 'person', label: t('nav.people') }].map(tp => (
                <button key={tp.id} onClick={() => setAddTab(tp.id)}
                  className={`px-3 py-1.5 rounded-t-md text-sm font-medium transition border-b-2 ${addTab === tp.id ? 'border-blue-600 text-blue-700 bg-white' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                  {tp.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3 space-y-1">
              {(addTab === 'company' ? companies : people).length === 0 ? (
                <p className="text-sm text-gray-400 py-4 text-center">
                  {addTab === 'company' ? t('lists.noActiveCompanies') : t('lists.noActivePeople')}
                </p>
              ) : (
                (addTab === 'company' ? companies : people).map(item => (
                  <button key={item.url} onClick={() => toggle(item.url)}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-gray-50 transition text-left">
                    <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      draftUrls.has(item.url) ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-300'
                    }`}>
                      {draftUrls.has(item.url) && (
                        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 12 12"><path d="M10 3L5 8.5 2 5.5l-.7.7L5 10l5.7-7.3z"/></svg>
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-gray-800 font-medium truncate">{item.name}</p>
                      <p className="text-xs text-gray-400 truncate">{item.url}</p>
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="px-5 py-4 border-t border-gray-100 flex gap-2 shrink-0">
              <button onClick={() => setShowAdd(false)} className={`${btn.secondary} flex-1 justify-center`}>{t('lists.cancel')}</button>
              <button onClick={handleSave} disabled={saving} className={`${btn.primary} flex-1 justify-center`}>
                {saving ? t('lists.saving') : t('lists.saveChanges')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── ListasTab principal ───────────────────────────────────────────────────────
export default function ListasTab({ userId }) {
  const { t, i18n } = useTranslation();
  const [lists, setLists]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [selectedList, setSelectedList] = useState(null);
  const [newListName, setNewListName]   = useState('');
  const [showNewForm, setShowNewForm]   = useState(false);
  const [editingId, setEditingId]       = useState(null);
  const [editingName, setEditingName]   = useState('');
  const [error, setError]               = useState('');

  useEffect(() => { loadLists(); }, [userId]);

  const loadLists = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('lists')
      .select('*, list_items(count)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    setLists(data || []);
    setLoading(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const { error } = await supabase.from('lists').insert({ user_id: userId, name: newListName.trim() });
    if (error) { setError(error.message); return; }
    setNewListName('');
    setShowNewForm(false);
    loadLists();
  };

  const handleRename = async (id) => {
    if (!editingName.trim()) return;
    await supabase.from('lists').update({ name: editingName.trim(), updated_at: new Date().toISOString() }).eq('id', id).eq('user_id', userId);
    setEditingId(null);
    loadLists();
  };

  const handleDelete = async (id) => {
    if (!confirm(t('lists.confirmDelete'))) return;
    await supabase.from('lists').delete().eq('id', id).eq('user_id', userId);
    loadLists();
  };

  const formatDate = (d) => new Date(d).toLocaleDateString(i18n.language === 'es' ? 'es-ES' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });

  // Vista detalle
  if (selectedList) {
    return <ListDetail list={selectedList} userId={userId} onBack={() => { setSelectedList(null); loadLists(); }} />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('lists.title')}
        meta={`${lists.length}`}
        actions={
          <button onClick={() => { setShowNewForm(!showNewForm); setError(''); }} className={btn.primary}>
            {showNewForm ? t('lists.cancel') : t('lists.add')}
          </button>
        }
      />

      {error && <div className="px-3 py-2.5 rounded-md bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>}

      {showNewForm && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl border border-gray-200 p-4 flex gap-2">
          <input
            autoFocus
            value={newListName}
            onChange={e => setNewListName(e.target.value)}
            placeholder={t('lists.namePlaceholder')}
            className={`${input} flex-1`}
            required
          />
          <button type="submit" className={btn.primary}>{t('lists.create')}</button>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : lists.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400 text-sm">
          {t('lists.noLists')}
        </div>
      ) : (
        <div className="space-y-2">
          {lists.map(list => {
            const count = list.list_items?.[0]?.count ?? 0;
            return (
              <div key={list.id} className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-3">
                {editingId === list.id ? (
                  <input
                    autoFocus
                    value={editingName}
                    onChange={e => setEditingName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleRename(list.id); if (e.key === 'Escape') setEditingId(null); }}
                    onBlur={() => handleRename(list.id)}
                    className={`${input} flex-1`}
                  />
                ) : (
                  <button onClick={() => setSelectedList(list)} className="flex-1 text-left min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{list.name}</p>
                    <p className="text-xs text-gray-400">{count} URL{count !== 1 ? 's' : ''} · {formatDate(list.created_at)}</p>
                  </button>
                )}

                <div className="flex gap-1 shrink-0">
                  {editingId !== list.id && (
                    <button
                      onClick={() => { setEditingId(list.id); setEditingName(list.name); }}
                      className="p-1.5 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
                      title="Renombrar"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                      </svg>
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(list.id)}
                    className="p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                    title="Eliminar"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
