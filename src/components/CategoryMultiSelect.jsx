import { useState, useEffect } from 'react';
import { input } from './ui.jsx';
import { supabase } from '../supabaseClient';

export default function CategoryMultiSelect({ userId, selectedIds, onChange }) {
  const [categories, setCategories] = useState([]);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCategories();
  }, [userId]);

  const loadCategories = async () => {
    const { data } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', userId)
      .order('name');
    setCategories(data || []);
  };

  const toggle = (id) => {
    if (selectedIds.includes(id)) onChange(selectedIds.filter((x) => x !== id));
    else onChange([...selectedIds, id]);
  };

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setError('');
    setCreating(true);
    try {
      const { data, error } = await supabase
        .from('categories')
        .insert({ user_id: userId, name: trimmed })
        .select()
        .single();
      if (error) throw error;
      setCategories((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
      onChange([...selectedIds, data.id]);
      setNewName('');
    } catch (err) {
      setError(err.message.includes('duplicate') ? 'Ya tienes una categoría con ese nombre' : err.message);
    } finally {
      setCreating(false);
    }
  };

  const label = selectedIds.length === 0
    ? 'Sin categoría'
    : `${selectedIds.length} categoría${selectedIds.length !== 1 ? 's' : ''} seleccionada${selectedIds.length !== 1 ? 's' : ''}`;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`${input} text-left flex items-center justify-between`}
      >
        <span>{label}</span>
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/>
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg p-2 max-h-64 overflow-y-auto">
            {categories.length === 0 ? (
              <p className="text-xs text-gray-400 px-2 py-1.5">No tienes categorías todavía</p>
            ) : (
              <div className="space-y-0.5 mb-2">
                {categories.map((cat) => {
                  const active = selectedIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggle(cat.id)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-gray-50 transition text-left"
                    >
                      <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        active ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-300'
                      }`}>
                        {active && (
                          <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 12 12"><path d="M10 3L5 8.5 2 5.5l-.7.7L5 10l5.7-7.3z"/></svg>
                        )}
                      </span>
                      <span className="text-sm text-gray-700 truncate">{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="border-t border-gray-100 pt-2">
              {error && <p className="text-xs text-red-600 mb-1">{error}</p>}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreate(); } }}
                  placeholder="Nueva categoría..."
                  className="flex-1 px-2 py-1 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={creating || !newName.trim()}
                  className="px-2 py-1 bg-blue-600 text-white text-xs rounded-md hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
