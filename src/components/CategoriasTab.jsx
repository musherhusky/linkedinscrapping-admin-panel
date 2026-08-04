import { useState, useEffect, useRef } from 'react';
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';

export default function CategoriasTab({ userId }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [error, setError] = useState('');
  const skipBlurRef = useRef(false);

  useEffect(() => { loadCategories(); }, [userId]);

  const loadCategories = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', userId)
      .order('name');
    setCategories(data || []);
    setLoading(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setError('');
    const { error } = await supabase.from('categories').insert({ user_id: userId, name: trimmed });
    if (error) {
      setError(error.message.includes('duplicate') ? 'Ya tienes una categoría con ese nombre' : error.message);
      return;
    }
    setNewName('');
    setShowNewForm(false);
    loadCategories();
  };

  const handleRename = async (id) => {
    if (!editingName.trim()) return;
    const { error } = await supabase.from('categories').update({ name: editingName.trim() }).eq('id', id).eq('user_id', userId);
    if (error) {
      setError(error.message.includes('duplicate') ? 'Ya tienes una categoría con ese nombre' : error.message);
      return;
    }
    setEditingId(null);
    loadCategories();
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar esta categoría?')) return;
    await supabase.from('categories').delete().eq('id', id).eq('user_id', userId);
    loadCategories();
  };

  if (loading) return <div className="flex items-center justify-center py-16"><Spinner /></div>;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Categorías"
        meta={`${categories.length} categoría${categories.length !== 1 ? 's' : ''}`}
        actions={
          <button onClick={() => { setShowNewForm(!showNewForm); setError(''); }} className={btn.primary}>
            {showNewForm ? 'Cancelar' : '+ Nueva categoría'}
          </button>
        }
      />

      {error && <div className="px-3 py-2.5 rounded-md bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>}

      {showNewForm && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl border border-gray-200 p-4 flex gap-2">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nombre de la categoría"
            className={`${input} flex-1`}
            required
          />
          <button type="submit" className={btn.primary}>Crear</button>
        </form>
      )}

      {categories.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500 text-sm">
          No tienes categorías creadas aún
        </div>
      ) : (
        <div className="space-y-2">
          {categories.map((cat) => {
            return (
              <div key={cat.id} className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-3">
                {editingId === cat.id ? (
                  <input
                    autoFocus
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { skipBlurRef.current = true; handleRename(cat.id); }
                      if (e.key === 'Escape') { skipBlurRef.current = true; setEditingId(null); }
                    }}
                    onBlur={() => {
                      if (skipBlurRef.current) { skipBlurRef.current = false; return; }
                      handleRename(cat.id);
                    }}
                    className={`${input} flex-1`}
                  />
                ) : (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{cat.name}</p>
                  </div>
                )}

                <div className="flex gap-1 shrink-0">
                  {editingId !== cat.id && (
                    <button
                      onClick={() => { setEditingId(cat.id); setEditingName(cat.name); }}
                      className="p-1.5 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                      title="Renombrar"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                      </svg>
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(cat.id)}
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
