import { useState, useEffect } from 'react';
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import CategoryMultiSelect from './CategoryMultiSelect';

const LINKEDIN_COMPANY_RE = /^https?:\/\/(www\.)?linkedin\.com\/company\/[^\s/?#]+\/?$/;
const PAGE_SIZE = 20;

function normalizeUrl(url) {
  return url.trim().replace(/\/$/, '');
}

function isValidLinkedinCompanyUrl(url) {
  return LINKEDIN_COMPANY_RE.test(url.trim());
}

function extractCompanySlug(url) {
  const match = url.match(/linkedin\.com\/company\/([^/?#]+)/);
  return match ? match[1].replace(/-/g, ' ') : url;
}

// Analiza el texto bulk y devuelve todas las categorías de URLs
function analyzeBulkText(text, existingUrls) {
  const existingSet = new Set(existingUrls);
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

  const invalid = [];
  const validUrls = [];

  for (const line of lines) {
    if (isValidLinkedinCompanyUrl(line)) {
      validUrls.push(line);
    } else {
      invalid.push(line);
    }
  }

  const seenInInput = new Set();
  const duplicatesInInput = [];
  const uniqueFromInput = [];

  for (const url of validUrls) {
    const norm = normalizeUrl(url);
    if (seenInInput.has(norm)) {
      duplicatesInInput.push(url);
    } else {
      seenInInput.add(norm);
      uniqueFromInput.push(url);
    }
  }

  const alreadyInDb = [];
  const toInsert = [];

  for (const url of uniqueFromInput) {
    if (existingSet.has(normalizeUrl(url))) {
      alreadyInDb.push(url);
    } else {
      toInsert.push(url);
    }
  }

  return { lines, invalid, duplicatesInInput, alreadyInDb, toInsert };
}

export default function EmpresasTab({ userId }) {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formMode, setFormMode] = useState('single');
  const [newCompany, setNewCompany] = useState({ url: '', name: '' });
  const [bulkText, setBulkText] = useState('');
  const [bulkResult, setBulkResult] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});
  const [editingItem, setEditingItem] = useState(null);
  const [originalCategoryIds, setOriginalCategoryIds] = useState([]);

  useEffect(() => {
    loadCompanies();
  }, [userId]);

  // Resetear página al buscar
  useEffect(() => {
    setPage(0);
  }, [searchTerm]);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('target_companies')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCompanies(data || []);
      await loadCategoryNames((data || []).map((c) => c.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadCategoryNames = async (companyIds) => {
    if (companyIds.length === 0) { setCategoryNamesByItem({}); return; }
    const { data } = await supabase
      .from('category_items')
      .select('item_id, categories(name)')
      .eq('user_id', userId)
      .eq('item_type', 'company');
    const map = {};
    (data || []).forEach((row) => {
      if (!row.categories) return;
      if (!map[row.item_id]) map[row.item_id] = [];
      map[row.item_id].push(row.categories.name);
    });
    setCategoryNamesByItem(map);
  };

  const resetForm = () => {
    setNewCompany({ url: '', name: '' });
    setSelectedCategoryIds([]);
    setOriginalCategoryIds([]);
    setEditingItem(null);
  };

  const handleToggleForm = () => {
    setShowForm(!showForm);
    setError('');
    setBulkResult(null);
    resetForm();
  };

  const handleEditClick = async (company) => {
    setError('');
    const { data, error } = await supabase
      .from('category_items')
      .select('category_id')
      .eq('user_id', userId)
      .eq('item_type', 'company')
      .eq('item_id', company.id);
    if (error) {
      setError('No se pudieron cargar las categorías de la empresa. Inténtalo de nuevo.');
      return;
    }
    const currentIds = (data || []).map((row) => row.category_id);
    setOriginalCategoryIds(currentIds);
    setSelectedCategoryIds(currentIds);
    setNewCompany({ url: company.url, name: company.name });
    setEditingItem(company);
    setFormMode('single');
    setShowForm(true);
  };

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    setError('');

    if (!newCompany.url || !newCompany.name) {
      setError('URL y nombre son requeridos');
      return;
    }
    if (!isValidLinkedinCompanyUrl(newCompany.url)) {
      setError('La URL debe ser una URL válida de empresa de LinkedIn (ej: https://www.linkedin.com/company/microsoft/)');
      return;
    }
    const alreadyExists = companies.some(
      (c) => c.id !== editingItem?.id && normalizeUrl(c.url) === normalizeUrl(newCompany.url)
    );
    if (alreadyExists) {
      setError('Esta empresa ya está en tu lista');
      return;
    }

    try {
      let companyId;
      if (editingItem) {
        const { error } = await supabase
          .from('target_companies')
          .update({ url: newCompany.url, name: newCompany.name })
          .eq('id', editingItem.id);
        if (error) throw error;
        companyId = editingItem.id;
      } else {
        const { data, error } = await supabase
          .from('target_companies')
          .insert({ user_id: userId, url: newCompany.url, name: newCompany.name, active: true })
          .select()
          .single();
        if (error) throw error;
        companyId = data.id;
      }

      let categoryError = null;
      const toAdd = selectedCategoryIds.filter((id) => !originalCategoryIds.includes(id));
      const toRemove = originalCategoryIds.filter((id) => !selectedCategoryIds.includes(id));

      if (toAdd.length > 0) {
        const rows = toAdd.map((categoryId) => ({
          category_id: categoryId, user_id: userId, item_type: 'company', item_id: companyId,
        }));
        const { error: addError } = await supabase.from('category_items').insert(rows);
        if (addError) categoryError = addError;
      }
      if (toRemove.length > 0 && !categoryError) {
        const { error: removeError } = await supabase
          .from('category_items')
          .delete()
          .eq('user_id', userId)
          .eq('item_type', 'company')
          .eq('item_id', companyId)
          .in('category_id', toRemove);
        if (removeError) categoryError = removeError;
      }

      resetForm();
      setShowForm(false);
      loadCompanies();

      if (categoryError) {
        setError(`La empresa se guardó, pero no se pudieron actualizar las categorías: ${categoryError.message}`);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleBulkImport = async () => {
    setError('');
    setBulkResult(null);
    setBulkLoading(true);

    try {
      const analysis = analyzeBulkText(bulkText, companies.map((c) => normalizeUrl(c.url)));

      if (analysis.toInsert.length > 0) {
        const rows = analysis.toInsert.map((url) => ({
          user_id: userId,
          url,
          name: extractCompanySlug(url),
          active: true,
        }));
        const { error } = await supabase.from('target_companies').insert(rows);
        if (error) throw error;
      }

      setBulkResult(analysis);
      setBulkText('');
      loadCompanies();
    } catch (err) {
      setError(err.message);
    } finally {
      setBulkLoading(false);
    }
  };

  const handleDeleteCompany = async (id) => {
    if (!confirm('¿Eliminar esta empresa?')) return;
    try {
      const { error } = await supabase.from('target_companies').delete().eq('id', id);
      if (error) throw error;
      loadCompanies();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleActive = async (id, currentActive) => {
    try {
      const { error } = await supabase
        .from('target_companies')
        .update({ active: !currentActive })
        .eq('id', id);
      if (error) throw error;
      loadCompanies();
    } catch (err) {
      setError(err.message);
    }
  };

  const filteredCompanies = companies.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.url.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredCompanies.length / PAGE_SIZE);
  const pagedCompanies = filteredCompanies.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  // Análisis en tiempo real del textarea
  const bulkAnalysis = bulkText.trim()
    ? analyzeBulkText(bulkText, companies.map((c) => normalizeUrl(c.url)))
    : null;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16"><Spinner /></div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Empresas"
        meta={`${companies.length} empresa${companies.length !== 1 ? 's' : ''} · ${companies.filter(c => c.active).length} activa${companies.filter(c => c.active).length !== 1 ? 's' : ''}`}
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
          {/* Selector de modo — oculto mientras se edita */}
          {!editingItem && (
            <div className="flex gap-1 bg-gray-100 p-1 rounded-lg border-b-0 pb-0 mb-4">
              <button
                onClick={() => { setFormMode('single'); setBulkResult(null); setError(''); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  formMode === 'single' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Una empresa
              </button>
              <button
                onClick={() => { setFormMode('bulk'); setBulkResult(null); setError(''); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  formMode === 'bulk' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Importar en bloque
              </button>
            </div>
          )}

          {(editingItem || formMode === 'single') ? (
            <form onSubmit={handleSaveCompany} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Nombre de la empresa</label>
                <input
                  type="text"
                  value={newCompany.name}
                  onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                  className={input}
                  placeholder="Ej: Microsoft"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">URL de LinkedIn</label>
                <input
                  type="url"
                  value={newCompany.url}
                  onChange={(e) => setNewCompany({ ...newCompany, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/company/microsoft/"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Categorías (opcional)</label>
                <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                {editingItem ? 'Guardar cambios' : 'Agregar Empresa'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  URLs de LinkedIn (una por línea)
                </label>
                <p className="text-xs text-gray-500 mb-2">
                  Pega el listado de URLs. Las inválidas o repetidas se descartarán automáticamente.
                </p>
                <textarea
                  value={bulkText}
                  onChange={(e) => { setBulkText(e.target.value); setBulkResult(null); }}
                  rows={10}
                  className={`${input} font-mono`}
                  placeholder={`https://www.linkedin.com/company/microsoft/\nhttps://www.linkedin.com/company/google/\nhttps://www.linkedin.com/company/apple/`}
                />
                <p className="text-xs text-gray-400 mt-1">
                  Formato válido: <code>https://www.linkedin.com/company/nombre-empresa/</code>
                </p>
              </div>

              {/* Preview en tiempo real */}
              {bulkAnalysis && !bulkResult && (
                <BulkPreview analysis={bulkAnalysis} />
              )}

              {/* Resultado tras importar */}
              {bulkResult && (
                <BulkResultPanel result={bulkResult} />
              )}

              <button
                onClick={handleBulkImport}
                disabled={bulkLoading || !bulkText.trim()}
                className={`${btn.primary} w-full justify-center py-2`}
              >
                {bulkLoading ? 'Importando...' : '📥 Importar URLs'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Buscador */}
      {companies.length > 0 && (
        <input
          type="text"
          placeholder="Buscar empresa..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={input}
        />
      )}

      {/* Lista paginada */}
      {filteredCompanies.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-gray-200 text-center">
          <p className="text-gray-500">
            {companies.length === 0 ? 'No tienes empresas agregadas aún' : 'No hay resultados para tu búsqueda'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3">
            {pagedCompanies.map((company) => (
              <div key={company.id} className="bg-white p-4 rounded-xl border border-gray-200 overflow-hidden flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800 truncate">{company.name}</h3>
                  <p className="text-sm text-gray-500 truncate">{company.url}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {company.active ? '● Activa' : '○ Inactiva'}
                  </p>
                  {categoryNamesByItem[company.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[company.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2 w-full sm:w-auto sm:shrink-0 items-center">
                  <button
                    onClick={() => handleEditClick(company)}
                    className="p-1.5 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                    title="Editar"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                    </svg>
                  </button>
                  <button
                    onClick={() => handleToggleActive(company.id, company.active)}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded text-sm transition ${
                      company.active
                        ? 'bg-green-100 text-green-700 hover:bg-green-200'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {company.active ? 'Activa' : 'Inactiva'}
                  </button>
                  <button
                    onClick={() => handleDeleteCompany(company.id)}
                    className={btn.danger}
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Paginación */}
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
            Mostrando {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filteredCompanies.length)} de {filteredCompanies.length} empresa(s)
            {searchTerm && ` (filtrado de ${companies.length})`}
          </div>
        </>
      )}
    </div>
  );
}

function BulkPreview({ analysis }) {
  const { lines, toInsert, invalid, duplicatesInInput, alreadyInDb } = analysis;
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden text-sm">
      <div className="bg-gray-50 px-4 py-2 font-medium text-gray-700 border-b border-gray-200">
        Vista previa
      </div>
      <div className="p-4 space-y-3">
        <div className="flex gap-6 flex-wrap">
          <span className="text-gray-600">📋 Detectadas: <strong>{lines.length}</strong></span>
          <span className="text-green-700">✅ Se insertarán: <strong>{toInsert.length}</strong></span>
          {invalid.length > 0 && <span className="text-red-600">❌ Inválidas: <strong>{invalid.length}</strong></span>}
          {duplicatesInInput.length > 0 && <span className="text-orange-600">⚠️ Duplicadas: <strong>{duplicatesInInput.length}</strong></span>}
          {alreadyInDb.length > 0 && <span className="text-orange-600">🔁 Ya en BBDD: <strong>{alreadyInDb.length}</strong></span>}
        </div>

        {invalid.length > 0 && (
          <UrlList title="❌ URLs inválidas" urls={invalid} colorClass="text-red-700 bg-red-50 border-red-200" />
        )}
        {duplicatesInInput.length > 0 && (
          <UrlList title="⚠️ Duplicadas en el listado" urls={duplicatesInInput} colorClass="text-orange-700 bg-orange-50 border-orange-200" />
        )}
        {alreadyInDb.length > 0 && (
          <UrlList title="🔁 Ya existen en la BBDD" urls={alreadyInDb} colorClass="text-orange-700 bg-orange-50 border-orange-200" />
        )}
      </div>
    </div>
  );
}

function BulkResultPanel({ result }) {
  const { toInsert, invalid, duplicatesInInput, alreadyInDb } = result;
  return (
    <div className="border border-green-200 rounded-lg overflow-hidden text-sm">
      <div className="bg-green-50 px-4 py-2 font-medium text-green-800 border-b border-green-200">
        Importación completada
      </div>
      <div className="p-4 space-y-3">
        <div className="flex gap-6 flex-wrap">
          <span className="text-green-700">✅ Insertadas: <strong>{toInsert.length}</strong></span>
          {invalid.length > 0 && <span className="text-red-600">❌ Inválidas: <strong>{invalid.length}</strong></span>}
          {duplicatesInInput.length > 0 && <span className="text-orange-600">⚠️ Duplicadas: <strong>{duplicatesInInput.length}</strong></span>}
          {alreadyInDb.length > 0 && <span className="text-orange-600">🔁 Ya en BBDD: <strong>{alreadyInDb.length}</strong></span>}
        </div>

        {invalid.length > 0 && (
          <UrlList title="❌ URLs inválidas descartadas" urls={invalid} colorClass="text-red-700 bg-red-50 border-red-200" />
        )}
        {duplicatesInInput.length > 0 && (
          <UrlList title="⚠️ Duplicadas en el listado (descartadas)" urls={duplicatesInInput} colorClass="text-orange-700 bg-orange-50 border-orange-200" />
        )}
        {alreadyInDb.length > 0 && (
          <UrlList title="🔁 Ya existían en la BBDD (descartadas)" urls={alreadyInDb} colorClass="text-orange-700 bg-orange-50 border-orange-200" />
        )}
      </div>
    </div>
  );
}

function UrlList({ title, urls, colorClass }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? urls : urls.slice(0, 3);

  return (
    <div className={`border rounded-xl p-3 ${colorClass}`}>
      <p className="font-medium mb-2">{title}</p>
      <ul className="space-y-1">
        {visible.map((url, i) => (
          <li key={i} className="font-mono text-xs break-all">{url}</li>
        ))}
      </ul>
      {urls.length > 3 && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-2 text-xs underline opacity-70 hover:opacity-100"
        >
          {expanded ? 'Ver menos' : `Ver ${urls.length - 3} más...`}
        </button>
      )}
    </div>
  );
}
