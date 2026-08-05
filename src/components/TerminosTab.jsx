import { useState, useEffect } from 'react';
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import CategoryMultiSelect from './CategoryMultiSelect';

const PAGE_SIZE = 20;

function normalizeTerm(term) {
  return term.trim().toLowerCase();
}

export default function TerminosTab({ userId }) {
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newTerm, setNewTerm] = useState('');
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});
  const [editingItem, setEditingItem] = useState(null);
  const [originalCategoryIds, setOriginalCategoryIds] = useState([]);

  useEffect(() => {
    loadTerms();
  }, [userId]);

  useEffect(() => {
    setPage(0);
  }, [searchTerm]);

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
      await loadCategoryNames((data || []).map((t) => t.id));
    } catch (err) {
      setError(err.message);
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
      setError('No se pudieron cargar las categorías del término. Inténtalo de nuevo.');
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
      setError('El término no puede estar vacío');
      return;
    }
    const alreadyExists = terms.some(
      (t) => t.id !== editingItem?.id && normalizeTerm(t.term) === normalizeTerm(trimmed)
    );
    if (alreadyExists) {
      setError('Este término ya está en tu lista');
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
        setError(`El término se guardó, pero no se pudieron actualizar las categorías: ${categoryError.message}`);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteTerm = async (id) => {
    if (!confirm('¿Eliminar este término?')) return;
    try {
      const { error } = await supabase.from('target_search_terms').delete().eq('id', id);
      if (error) throw error;
      loadTerms();
    } catch (err) {
      setError(err.message);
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
      setError(err.message);
    }
  };

  const filteredTerms = terms.filter((t) =>
    t.term.toLowerCase().includes(searchTerm.toLowerCase())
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
        title="Términos"
        meta={`${terms.length} término${terms.length !== 1 ? 's' : ''} · ${terms.filter(t => t.active).length} activo${terms.filter(t => t.active).length !== 1 ? 's' : ''}`}
        actions={
          <button onClick={handleToggleForm} className={btn.primary}>
            {showForm ? 'Cancelar' : '+ Agregar'}
          </button>
        }
      />

      {error && (
        <div className="px-3 py-2.5 rounded-md bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      {showForm && (
        <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-4">
          <form onSubmit={handleSaveTerm} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Término de búsqueda</label>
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
              <label className="block text-sm font-medium text-gray-700 mb-2">Categorías (opcional)</label>
              <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
            </div>
            <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
              {editingItem ? 'Guardar cambios' : 'Agregar Término'}
            </button>
          </form>
        </div>
      )}

      {terms.length > 0 && (
        <input
          type="text"
          placeholder="Buscar término..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={input}
        />
      )}

      {filteredTerms.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-gray-200 text-center">
          <p className="text-gray-500">
            {terms.length === 0 ? 'No tienes términos agregados aún' : 'No hay resultados para tu búsqueda'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3">
            {pagedTerms.map((term) => (
              <div key={term.id} className="bg-white p-4 rounded-xl border border-gray-200 overflow-hidden flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800 truncate">{term.term}</h3>
                  <p className="text-xs text-gray-400 mt-1">
                    {term.active ? '● Activo' : '○ Inactivo'}
                  </p>
                  {categoryNamesByItem[term.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[term.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2 w-full sm:w-auto sm:shrink-0">
                  <button
                    onClick={() => handleEditClick(term)}
                    className="p-1.5 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                    title="Editar"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                    </svg>
                  </button>
                  <button
                    onClick={() => handleToggleActive(term.id, term.active)}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded text-sm transition ${
                      term.active
                        ? 'bg-green-100 text-green-700 hover:bg-green-200'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {term.active ? 'Activo' : 'Inactivo'}
                  </button>
                  <button
                    onClick={() => handleDeleteTerm(term.id)}
                    className={btn.danger}
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 flex-wrap">
              <button
                onClick={() => setPage(0)}
                disabled={page === 0}
                className="px-2 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >«</button>
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >‹ Anterior</button>
              <span className="text-sm text-gray-600 px-2">
                Página {page + 1} de {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >Siguiente ›</button>
              <button
                onClick={() => setPage(totalPages - 1)}
                disabled={page >= totalPages - 1}
                className="px-2 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >»</button>
            </div>
          )}

          <div className="text-xs text-gray-400 text-center">
            Mostrando {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filteredTerms.length)} de {filteredTerms.length} término(s)
            {searchTerm && ` (filtrado de ${terms.length})`}
          </div>
        </>
      )}
    </div>
  );
}
