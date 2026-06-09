import { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';

export default function AddToListDropdown({ userId, url, sourceType }) {
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState([]);
  const [inLists, setInLists] = useState(new Set());
  const [newListName, setNewListName] = useState('');
  const [showNewInput, setShowNewInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);

  // Cerrar al clicar fuera
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const loadLists = async () => {
    setLoading(true);
    const [{ data: listsData }, { data: itemsData }] = await Promise.all([
      supabase.from('lists').select('id, name').eq('user_id', userId).order('name'),
      supabase.from('list_items').select('list_id').eq('user_id', userId).eq('url', url),
    ]);
    setLists(listsData || []);
    setInLists(new Set((itemsData || []).map(i => i.list_id)));
    setLoading(false);
  };

  const handleOpen = () => {
    setOpen(o => !o);
    if (!open) loadLists();
  };

  const handleToggleList = async (listId) => {
    if (inLists.has(listId)) {
      await supabase.from('list_items').delete().eq('list_id', listId).eq('url', url);
      setInLists(prev => { const s = new Set(prev); s.delete(listId); return s; });
    } else {
      await supabase.from('list_items').insert({ list_id: listId, user_id: userId, url, source_type: sourceType });
      setInLists(prev => new Set([...prev, listId]));
    }
  };

  const handleCreateAndAdd = async () => {
    if (!newListName.trim()) return;
    const { data: newList } = await supabase
      .from('lists').insert({ user_id: userId, name: newListName.trim() }).select().single();
    if (newList) {
      await supabase.from('list_items').insert({ list_id: newList.id, user_id: userId, url, source_type: sourceType });
      setLists(prev => [...prev, newList].sort((a, b) => a.name.localeCompare(b.name)));
      setInLists(prev => new Set([...prev, newList.id]));
    }
    setNewListName('');
    setShowNewInput(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={handleOpen}
        title="Añadir a lista"
        className="p-1.5 rounded text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-lg border border-gray-200 shadow-lg z-20 py-1">
          {loading ? (
            <p className="px-3 py-2 text-xs text-gray-400">Cargando...</p>
          ) : (
            <>
              {lists.length === 0 && !showNewInput && (
                <p className="px-3 py-2 text-xs text-gray-400">No hay listas creadas</p>
              )}
              {lists.map(list => (
                <button key={list.id} onClick={() => handleToggleList(list.id)}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-gray-50 transition-colors">
                  <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                    inLists.has(list.id) ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-300'
                  }`}>
                    {inLists.has(list.id) && (
                      <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 12 12"><path d="M10 3L5 8.5 2 5.5l-.7.7L5 10l5.7-7.3z"/></svg>
                    )}
                  </span>
                  <span className="truncate text-gray-700">{list.name}</span>
                </button>
              ))}

              <div className="border-t border-gray-100 mt-1 pt-1">
                {showNewInput ? (
                  <div className="px-2 py-1.5 flex gap-1">
                    <input
                      autoFocus
                      value={newListName}
                      onChange={e => setNewListName(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handleCreateAndAdd(); if (e.key === 'Escape') setShowNewInput(false); }}
                      placeholder="Nombre de la lista"
                      className="flex-1 text-xs border border-gray-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <button onClick={handleCreateAndAdd} className="text-xs text-blue-600 font-medium hover:text-blue-700 px-1">
                      OK
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setShowNewInput(true)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 transition-colors">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/>
                    </svg>
                    Nueva lista
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
