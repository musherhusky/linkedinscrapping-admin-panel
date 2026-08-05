# Editar Empresas/Personas/Términos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users edit an existing Empresa/Persona/Término's base fields (name/URL or term text) and its assigned categories, by reusing the existing add-form in an "edit mode" triggered from a new pencil icon on each row.

**Architecture:** Each tab gains an `editingItem` state (the full row being edited, or `null`). A new "Editar" icon button per row fetches that item's current `category_id`s, pre-fills the form, and flips it into edit mode (submit does `UPDATE` + a category diff instead of `INSERT`). No schema changes — this reuses `target_companies`/`target_people`/`target_search_terms` and the existing `category_items` join table. Given how extensively each handler function changes, this plan gives the **complete new file content** for each of the six files (three tabs × two branches) rather than incremental find/replace fragments.

**Tech Stack:** React 18 + Vite, Supabase. `v2` additionally uses `react-i18next` and CSS custom-property design tokens.

## Global Constraints

- Editable: name + URL (Empresas/Personas), term text (Términos), and assigned categories.
- Not editable: the Activa/Inactiva toggle (unchanged) and bulk import (add-only, unchanged; hidden while editing).
- Duplicate-URL/term validation must exclude the item currently being edited.
- In `v2`, editing an already-active item must NOT be blocked by the `atLimit` plan-limit check — no new slot is being consumed.
- Category diff on save: only insert newly-added `category_id`s and delete newly-removed ones; untouched selections must not generate any query.
- No automated test framework exists in this repo — verification is build checks plus a documented manual QA pass.
- Each task ends in its own commit.

---

## Task 1: Wire edit into `EmpresasTab.jsx` (develop)

**Files:**
- Modify: `src/components/EmpresasTab.jsx` (full file replacement)

**Interfaces:**
- Consumes: `CategoryMultiSelect` from `./CategoryMultiSelect` (unchanged, `{ userId, selectedIds, onChange }`).
- No new exports — `EmpresasTab({ userId })` keeps the same signature.

- [ ] **Step 1: Replace the entire contents of `src/components/EmpresasTab.jsx`**

```jsx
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
    const { data } = await supabase
      .from('category_items')
      .select('category_id')
      .eq('user_id', userId)
      .eq('item_type', 'company')
      .eq('item_id', company.id);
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
```

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/EmpresasTab.jsx
git commit -m "feat(editar): allow editing Empresas (fields + categories)"
```

---

## Task 2: Wire edit into `PersonasTab.jsx` (develop)

**Files:**
- Modify: `src/components/PersonasTab.jsx` (full file replacement)

**Interfaces:**
- Same pattern as Task 1, adapted for `target_people` / `item_type: 'person'`.

- [ ] **Step 1: Replace the entire contents of `src/components/PersonasTab.jsx`**

```jsx
import { useState, useEffect } from 'react';
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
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

export default function PersonasTab({ userId }) {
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
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});
  const [editingItem, setEditingItem] = useState(null);
  const [originalCategoryIds, setOriginalCategoryIds] = useState([]);

  useEffect(() => { loadPeople(); }, [userId]);
  useEffect(() => { setPage(0); }, [searchTerm]);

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
      await loadCategoryNames((data || []).map((p) => p.id));
    } catch (err) {
      setError(err.message);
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
    setShowForm(!showForm);
    setError('');
    setBulkResult(null);
    resetForm();
  };

  const handleEditClick = async (person) => {
    setError('');
    const { data } = await supabase
      .from('category_items')
      .select('category_id')
      .eq('user_id', userId)
      .eq('item_type', 'person')
      .eq('item_id', person.id);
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
        setError(`La persona se guardó, pero no se pudieron actualizar las categorías: ${categoryError.message}`);
      }
    } catch (err) { setError(err.message); }
  };

  const handleBulkImport = async () => {
    setError(''); setBulkResult(null); setBulkLoading(true);
    try {
      const analysis = analyzeBulkText(bulkText, people.map((p) => normalizeUrl(p.url)));
      if (analysis.toInsert.length > 0) {
        const rows = analysis.toInsert.map((url) => ({
          user_id: userId, url, name: extractPersonSlug(url), active: true,
        }));
        const { error } = await supabase.from('target_people').insert(rows);
        if (error) throw error;
      }
      setBulkResult(analysis);
      setBulkText('');
      loadPeople();
    } catch (err) { setError(err.message); }
    finally { setBulkLoading(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar esta persona?')) return;
    try {
      const { error } = await supabase.from('target_people').delete().eq('id', id);
      if (error) throw error;
      loadPeople();
    } catch (err) { setError(err.message); }
  };

  const handleToggleActive = async (id, current) => {
    try {
      const { error } = await supabase.from('target_people').update({ active: !current }).eq('id', id);
      if (error) throw error;
      loadPeople();
    } catch (err) { setError(err.message); }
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
        title="Personas"
        meta={`${people.length} persona${people.length !== 1 ? 's' : ''} · ${people.filter(p => p.active).length} activa${people.filter(p => p.active).length !== 1 ? 's' : ''}`}
        actions={
          <button onClick={handleToggleForm} className={btn.primary}>
            {showForm ? 'Cancelar' : '+ Agregar Persona'}
          </button>
        }
      />

      {error && (
        <div className="px-3 py-2.5 rounded-md bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>
      )}

      {showForm && (
        <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-4">
          {!editingItem && (
            <div className="flex gap-1 bg-gray-100 p-1 rounded-lg border-b-0 pb-0 mb-4">
              <button onClick={() => { setFormMode('single'); setBulkResult(null); setError(''); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${formMode === 'single' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                Una persona
              </button>
              <button onClick={() => { setFormMode('bulk'); setBulkResult(null); setError(''); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${formMode === 'bulk' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                Importar en bloque
              </button>
            </div>
          )}

          {(editingItem || formMode === 'single') ? (
            <form onSubmit={handleSavePerson} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Nombre</label>
                <input type="text" value={newPerson.name}
                  onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })}
                  className={input}
                  placeholder="Ej: John Doe" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">URL de LinkedIn</label>
                <input type="url" value={newPerson.url}
                  onChange={(e) => setNewPerson({ ...newPerson, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/in/johndoe/" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Categorías (opcional)</label>
                <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                {editingItem ? 'Guardar cambios' : 'Agregar Persona'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">URLs de LinkedIn (una por línea)</label>
                <p className="text-xs text-gray-500 mb-2">Las inválidas o repetidas se descartarán automáticamente.</p>
                <textarea value={bulkText}
                  onChange={(e) => { setBulkText(e.target.value); setBulkResult(null); }}
                  rows={10}
                  className={`${input} font-mono`}
                  placeholder={`https://www.linkedin.com/in/johndoe/\nhttps://www.linkedin.com/in/janedoe/`} />
                <p className="text-xs text-gray-400 mt-1">
                  Formato válido: <code>https://www.linkedin.com/in/nombre/</code>
                </p>
              </div>

              {bulkAnalysis && !bulkResult && <BulkPreview analysis={bulkAnalysis} />}
              {bulkResult && <BulkResultPanel result={bulkResult} />}

              <button onClick={handleBulkImport} disabled={bulkLoading || !bulkText.trim()}
                className={`${btn.primary} w-full justify-center py-2`}>
                {bulkLoading ? 'Importando...' : '📥 Importar URLs'}
              </button>
            </div>
          )}
        </div>
      )}

      {people.length > 0 && (
        <input type="text" placeholder="Buscar persona..."
          value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
          className={input} />
      )}

      {filtered.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-gray-200 text-center">
          <p className="text-gray-500">
            {people.length === 0 ? 'No tienes personas agregadas aún' : 'No hay resultados para tu búsqueda'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3">
            {paged.map((person) => (
              <div key={person.id} className="bg-white p-4 rounded-xl border border-gray-200 flex justify-between items-center">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800">{person.name}</h3>
                  <p className="text-sm text-gray-500 truncate">{person.url}</p>
                  <p className="text-xs text-gray-400 mt-1">{person.active ? '● Activa' : '○ Inactiva'}</p>
                  {categoryNamesByItem[person.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[person.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2 shrink-0 items-center">
                  <button
                    onClick={() => handleEditClick(person)}
                    className="p-1.5 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                    title="Editar"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                    </svg>
                  </button>
                  <button onClick={() => handleToggleActive(person.id, person.active)}
                    className={`px-3 py-1 rounded text-sm transition ${person.active ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                    {person.active ? 'Activa' : 'Inactiva'}
                  </button>
                  <button onClick={() => handleDelete(person.id)}
                    className="px-3 py-1 bg-red-100 text-red-700 rounded text-sm hover:bg-red-200 transition">
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 flex-wrap">
              <button onClick={() => setPage(0)} disabled={page === 0} className="px-2 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors">«</button>
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors">‹ Anterior</button>
              <span className="text-sm text-gray-600 px-2">Página {page + 1} de {totalPages}</span>
              <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors">Siguiente ›</button>
              <button onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} className="px-2 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors">»</button>
            </div>
          )}

          <div className="text-xs text-gray-400 text-center">
            Mostrando {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} de {filtered.length} persona(s)
            {searchTerm && ` (filtrado de ${people.length})`}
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
      <div className="bg-gray-50 px-4 py-2 font-medium text-gray-700 border-b border-gray-200">Vista previa</div>
      <div className="p-4 space-y-3">
        <div className="flex gap-6 flex-wrap">
          <span className="text-gray-600">📋 Detectadas: <strong>{lines.length}</strong></span>
          <span className="text-green-700">✅ Se insertarán: <strong>{toInsert.length}</strong></span>
          {invalid.length > 0 && <span className="text-red-600">❌ Inválidas: <strong>{invalid.length}</strong></span>}
          {duplicatesInInput.length > 0 && <span className="text-orange-600">⚠️ Duplicadas: <strong>{duplicatesInInput.length}</strong></span>}
          {alreadyInDb.length > 0 && <span className="text-orange-600">🔁 Ya en BBDD: <strong>{alreadyInDb.length}</strong></span>}
        </div>
        {invalid.length > 0 && <UrlList title="❌ URLs inválidas" urls={invalid} colorClass="text-red-700 bg-red-50 border-red-200" />}
        {duplicatesInInput.length > 0 && <UrlList title="⚠️ Duplicadas en el listado" urls={duplicatesInInput} colorClass="text-orange-700 bg-orange-50 border-orange-200" />}
        {alreadyInDb.length > 0 && <UrlList title="🔁 Ya existen en la BBDD" urls={alreadyInDb} colorClass="text-orange-700 bg-orange-50 border-orange-200" />}
      </div>
    </div>
  );
}

function BulkResultPanel({ result }) {
  const { toInsert, invalid, duplicatesInInput, alreadyInDb } = result;
  return (
    <div className="border border-green-200 rounded-lg overflow-hidden text-sm">
      <div className="bg-green-50 px-4 py-2 font-medium text-green-800 border-b border-green-200">Importación completada</div>
      <div className="p-4 space-y-3">
        <div className="flex gap-6 flex-wrap">
          <span className="text-green-700">✅ Insertadas: <strong>{toInsert.length}</strong></span>
          {invalid.length > 0 && <span className="text-red-600">❌ Inválidas: <strong>{invalid.length}</strong></span>}
          {duplicatesInInput.length > 0 && <span className="text-orange-600">⚠️ Duplicadas: <strong>{duplicatesInInput.length}</strong></span>}
          {alreadyInDb.length > 0 && <span className="text-orange-600">🔁 Ya en BBDD: <strong>{alreadyInDb.length}</strong></span>}
        </div>
        {invalid.length > 0 && <UrlList title="❌ URLs inválidas descartadas" urls={invalid} colorClass="text-red-700 bg-red-50 border-red-200" />}
        {duplicatesInInput.length > 0 && <UrlList title="⚠️ Duplicadas (descartadas)" urls={duplicatesInInput} colorClass="text-orange-700 bg-orange-50 border-orange-200" />}
        {alreadyInDb.length > 0 && <UrlList title="🔁 Ya existían en la BBDD (descartadas)" urls={alreadyInDb} colorClass="text-orange-700 bg-orange-50 border-orange-200" />}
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
        {visible.map((url, i) => <li key={i} className="font-mono text-xs break-all">{url}</li>)}
      </ul>
      {urls.length > 3 && (
        <button onClick={() => setExpanded(!expanded)} className="mt-2 text-xs underline opacity-70 hover:opacity-100">
          {expanded ? 'Ver menos' : `Ver ${urls.length - 3} más...`}
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/PersonasTab.jsx
git commit -m "feat(editar): allow editing Personas (fields + categories)"
```

---

## Task 3: Wire edit into `TerminosTab.jsx` (develop)

**Files:**
- Modify: `src/components/TerminosTab.jsx` (full file replacement)

**Interfaces:**
- Same pattern as Tasks 1-2, adapted for `target_search_terms` / `item_type: 'term'` — single field (`term`) instead of name+URL, no bulk mode.

- [ ] **Step 1: Replace the entire contents of `src/components/TerminosTab.jsx`**

```jsx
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
    const { data } = await supabase
      .from('category_items')
      .select('category_id')
      .eq('user_id', userId)
      .eq('item_type', 'term')
      .eq('item_id', termRow.id);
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
```

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/TerminosTab.jsx
git commit -m "feat(editar): allow editing Términos (texto + categorías)"
```

---

## Task 4: Manual verification (develop)

**Files:** none (verification only)

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

- [ ] **Step 2: Edit base fields**

Log in. On **Empresas**, click the pencil icon on an existing row — confirm the form opens pre-filled with that company's name/URL, the mode toggle (Una empresa / Importar en bloque) is hidden, and the submit button says "Guardar cambios". Change the name, submit, confirm the row updates in place. Repeat for **Personas** and **Términos** (Términos has no mode toggle to hide, since it never had one).

- [ ] **Step 3: Edit categories only**

Click edit on a row that already has categories assigned — confirm the category selector opens with exactly those categories pre-checked. Uncheck one, check a different one, save. Confirm the row's tags reflect the change (removed one, added the other) without touching the name/URL.

- [ ] **Step 4: Duplicate validation excludes self**

Edit a company without changing its URL at all, save — confirm no "ya está en tu lista" error (this exercises the self-exclusion fix; without it, saving unchanged would incorrectly flag itself as a duplicate).

- [ ] **Step 5: Cancel discards edit state**

Click edit on a row, change the name, click "Cancelar" without saving. Reopen the add form via "+ Agregar" — confirm it's empty (not showing the previous edit's stale data) and says "Agregar Empresa" again, not "Guardar cambios".

---

## Task 5: Merge `develop` into `main`

**Files:** none (git operation only)

- [ ] **Step 1: Switch to `main` and merge**

```bash
git checkout main
git merge develop --no-edit
```

Expected: clean merge, no conflicts (this plan's changes are confined to the three tab files, already fully owned by this feature).

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 3: Push**

```bash
git push origin main
```

This deploys to production via Vercel. No DB migration is needed — this feature only adds `UPDATE`/`DELETE` queries against existing tables.

---

## Task 6: i18n keys for edit (v2)

**Files:**
- Modify: `src/i18n/locales/es.json`
- Modify: `src/i18n/locales/en.json`

**Interfaces:**
- Produces: `t('companies.edit')`, `t('companies.saveBtn')`, `t('people.edit')`, `t('people.saveBtn')`, `t('terms.edit')`, `t('terms.saveBtn')` — consumed by Tasks 7-9.

- [ ] **Step 1: Add keys to `src/i18n/locales/es.json`**

At line 168, find:

```json
    "confirmDelete": "¿Eliminar esta empresa?",
```

Replace with:

```json
    "confirmDelete": "¿Eliminar esta empresa?",
    "edit": "Editar",
    "saveBtn": "Guardar cambios",
```

At line 195 (now shifted by +2 from the previous edit — search for this exact text, don't rely on the line number), find:

```json
    "confirmDelete": "¿Eliminar este término?",
```

Replace with:

```json
    "confirmDelete": "¿Eliminar este término?",
    "edit": "Editar",
    "saveBtn": "Guardar cambios",
```

Find:

```json
    "confirmDelete": "¿Eliminar esta persona?",
```

Replace with:

```json
    "confirmDelete": "¿Eliminar esta persona?",
    "edit": "Editar",
    "saveBtn": "Guardar cambios",
```

(Do NOT touch the `lists.confirmDelete` or `categories.confirmDelete` lines — those are different namespaces with the same value pattern; only the three above — `companies`, `terms`, `people` — get the new keys.)

- [ ] **Step 2: Add the mirrored keys to `src/i18n/locales/en.json`**

Same three edits, English text:

Find:

```json
    "confirmDelete": "Delete this company?",
```

Replace with:

```json
    "confirmDelete": "Delete this company?",
    "edit": "Edit",
    "saveBtn": "Save changes",
```

Find:

```json
    "confirmDelete": "Delete this term?",
```

Replace with:

```json
    "confirmDelete": "Delete this term?",
    "edit": "Edit",
    "saveBtn": "Save changes",
```

Find:

```json
    "confirmDelete": "Delete this person?",
```

Replace with:

```json
    "confirmDelete": "Delete this person?",
    "edit": "Edit",
    "saveBtn": "Save changes",
```

- [ ] **Step 3: Verify**

Run: `node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/es.json'))" && node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/en.json'))"`
Expected: no output (both valid JSON).

- [ ] **Step 4: Commit**

```bash
git add src/i18n/locales/es.json src/i18n/locales/en.json
git commit -m "feat(editar): add edit/save i18n keys (v2)"
```

---

## Task 7: Wire edit into `EmpresasTab.jsx` (v2)

**Files:**
- Modify: `src/components/EmpresasTab.jsx` (full file replacement)

**Interfaces:**
- Consumes: `t('companies.edit')`, `t('companies.saveBtn')` from Task 6; `friendlyError`, `atLimit` (existing, unchanged behavior — edit path must NOT be gated by `atLimit`).

- [ ] **Step 1: Replace the entire contents of `src/components/EmpresasTab.jsx`**

```jsx
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import AddToListDropdown from './AddToListDropdown';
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

export default function EmpresasTab({ userId, plan }) {
  const { t } = useTranslation();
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
  const [totalUrlsCount, setTotalUrlsCount] = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});
  const [editingItem, setEditingItem] = useState(null);
  const [originalCategoryIds, setOriginalCategoryIds] = useState([]);

  const maxUrls = plan?.plans?.max_urls ?? null; // null = ilimitado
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

  useEffect(() => {
    loadCompanies();
  }, [userId]);

  const loadTotalUrlsCount = async () => {
    const [{ count: companiesCount }, { count: peopleCount }, { count: termsCount }] = await Promise.all([
      supabase.from('target_companies').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_people').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_search_terms').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    ]);
    setTotalUrlsCount((companiesCount || 0) + (peopleCount || 0) + (termsCount || 0));
  };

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
      await loadTotalUrlsCount();
      await loadCategoryNames((data || []).map((c) => c.id));
    } catch (err) {
      setError(friendlyError(err));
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
    if (atLimit && !showForm) return;
    setShowForm(!showForm);
    setError('');
    setBulkResult(null);
    resetForm();
  };

  const handleEditClick = async (company) => {
    setError('');
    const { data } = await supabase
      .from('category_items')
      .select('category_id')
      .eq('user_id', userId)
      .eq('item_type', 'company')
      .eq('item_id', company.id);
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
    // El límite de plan solo aplica al ALTA — editar un ítem ya activo no suma un slot nuevo.
    if (!editingItem && atLimit) {
      setError(`Has alcanzado el límite de ${maxUrls} URLs de tu plan ${plan?.plans?.name || ''}`);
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
        setError(`La empresa se guardó, pero no se pudieron actualizar las categorías: ${friendlyError(categoryError)}`);
      }
    } catch (err) {
      setError(friendlyError(err));
    }
  };

  const handleBulkImport = async () => {
    setError('');
    setBulkResult(null);
    setBulkLoading(true);

    try {
      const analysis = analyzeBulkText(bulkText, companies.map((c) => normalizeUrl(c.url)));

      if (analysis.toInsert.length > 0) {
        // Comprobar límite para bulk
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
      setError(friendlyError(err));
    } finally {
      setBulkLoading(false);
    }
  };

  const handleDeleteCompany = async (id) => {
    if (!confirm(t('companies.confirmDelete'))) return;
    try {
      const { error } = await supabase.from('target_companies').delete().eq('id', id);
      if (error) throw error;
      loadCompanies();
    } catch (err) {
      setError(friendlyError(err));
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
      setError(friendlyError(err));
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
        title={t('companies.title')}
        meta={`${companies.length} · ${companies.filter(c => c.active).length} ${t('companies.active').toLowerCase()}${maxUrls !== null ? ` · ${totalUrlsCount}/${maxUrls} URLs` : ''}`}
        actions={
          <div className="relative group">
            <button
              onClick={handleToggleForm}
              disabled={atLimit && !showForm}
              className={`${btn.primary} ${atLimit && !showForm ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {showForm ? t('companies.cancel') : t('companies.add')}
            </button>
            {atLimit && !showForm && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-ink text-bg text-xs rounded-lg px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
                {t('companies.showingOf', { from: maxUrls, to: maxUrls, total: maxUrls })}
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
          {/* Selector de modo — oculto mientras se edita */}
          {!editingItem && (
            <div className="flex gap-1 bg-panel2 p-1 rounded-lg border-b-0 pb-0 mb-4">
              <button
                onClick={() => { setFormMode('single'); setBulkResult(null); setError(''); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  formMode === 'single' ? 'bg-panel text-ink shadow-sm' : 'text-mut hover:text-ink'
                }`}
              >
                {t('companies.single')}
              </button>
              <button
                onClick={() => { setFormMode('bulk'); setBulkResult(null); setError(''); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  formMode === 'bulk' ? 'bg-panel text-ink shadow-sm' : 'text-mut hover:text-ink'
                }`}
              >
                {t('companies.bulk')}
              </button>
            </div>
          )}

          {(editingItem || formMode === 'single') ? (
            <form onSubmit={handleSaveCompany} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-ink2 mb-2">{t('companies.nameLabel')}</label>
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
                <label className="block text-sm font-medium text-ink2 mb-2">{t('companies.urlLabel')}</label>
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
                <label className="block text-sm font-medium text-ink2 mb-2">{t('categories.fieldLabel')}</label>
                <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                {editingItem ? t('companies.saveBtn') : t('companies.addBtn')}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-ink2 mb-1">
                  {t('companies.urlsLabel')}
                </label>
                <p className="text-xs text-mut mb-2">
                  {t('companies.urlsHelp')}
                </p>
                <textarea
                  value={bulkText}
                  onChange={(e) => { setBulkText(e.target.value); setBulkResult(null); }}
                  rows={10}
                  className={`${input} font-mono`}
                  placeholder={`https://www.linkedin.com/company/microsoft/\nhttps://www.linkedin.com/company/google/\nhttps://www.linkedin.com/company/apple/`}
                />
                <p className="text-xs text-mut mt-1">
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
                {bulkLoading ? t('companies.importing') : t('companies.importBtn')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Buscador */}
      {companies.length > 0 && (
        <input
          type="text"
          placeholder={t('companies.searchPlaceholder')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={input}
        />
      )}

      {/* Lista paginada */}
      {filteredCompanies.length === 0 ? (
        <div className="bg-panel p-8 rounded-xl border border-line text-center">
          <p className="text-mut">
            {companies.length === 0 ? t('companies.noAdded') : t('companies.noSearch')}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3">
            {pagedCompanies.map((company) => (
              <div key={company.id} className="bg-panel p-4 rounded-xl border border-line flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 relative">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-ink truncate">{company.name}</h3>
                  <p className="text-sm text-mut truncate">{company.url}</p>
                  <p className="text-xs text-mut mt-1">
                    {company.active ? `● ${t('companies.active')}` : `○ ${t('companies.inactive')}`}
                  </p>
                  {categoryNamesByItem[company.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[company.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-panel2 text-ink2">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2 w-full sm:w-auto sm:shrink-0 items-center">
                  <AddToListDropdown userId={userId} url={company.url} sourceType="company" />
                  <button
                    onClick={() => handleEditClick(company)}
                    className="p-1.5 rounded text-mut hover:text-ink hover:bg-panel2 transition"
                    title={t('companies.edit')}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                    </svg>
                  </button>
                  <button
                    onClick={() => handleToggleActive(company.id, company.active)}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded text-sm transition ${
                      company.active
                        ? 'bg-[color-mix(in_srgb,var(--good)_18%,transparent)] text-good hover:bg-[color-mix(in_srgb,var(--good)_28%,transparent)]'
                        : 'bg-panel2 text-ink2 hover:bg-line2'
                    }`}
                  >
                    {company.active ? t('companies.active') : t('companies.inactive')}
                  </button>
                  <button
                    onClick={() => handleDeleteCompany(company.id)}
                    className={btn.danger}
                  >
                    {t('companies.delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Paginación */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 flex-wrap">
              <button onClick={() => setPage(0)} disabled={page === 0} className="px-2 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">«</button>
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="px-3 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">{t('companies.prev')}</button>
              <span className="text-sm text-ink2 px-2">{t('companies.page', { page: page + 1, total: totalPages })}</span>
              <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="px-3 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">{t('companies.next')}</button>
              <button onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} className="px-2 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">»</button>
            </div>
          )}

          <div className="text-xs text-mut text-center">
            {t('companies.showingOf', { from: page * PAGE_SIZE + 1, to: Math.min((page + 1) * PAGE_SIZE, filteredCompanies.length), total: filteredCompanies.length })}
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
      <div className="bg-panel2 px-4 py-2 font-medium text-ink2 border-b border-line">
        {t('companies.preview')}
      </div>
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
      <div className="bg-[color-mix(in_srgb,var(--good)_10%,transparent)] px-4 py-2 font-medium text-good border-b border-[color-mix(in_srgb,var(--good)_30%,transparent)]">
        {t('companies.importDone')}
      </div>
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
        {visible.map((url, i) => (
          <li key={i} className="font-mono text-xs break-all">{url}</li>
        ))}
      </ul>
      {urls.length > 3 && (
        <button onClick={() => setExpanded(!expanded)} className="mt-2 text-xs underline opacity-70 hover:opacity-100">
          {expanded ? t('companies.showLess') : t('companies.showMore', { n: urls.length - 3 })}
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/EmpresasTab.jsx
git commit -m "feat(editar): allow editing Empresas (fields + categories, v2)"
```

---

## Task 8: Wire edit into `PersonasTab.jsx` (v2)

**Files:**
- Modify: `src/components/PersonasTab.jsx` (full file replacement)

**Interfaces:**
- Same pattern as Task 7, adapted for `target_people` / `item_type: 'person'` / `t('people.edit')` / `t('people.saveBtn')`.

- [ ] **Step 1: Replace the entire contents of `src/components/PersonasTab.jsx`**

```jsx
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
    const { data } = await supabase
      .from('category_items')
      .select('category_id')
      .eq('user_id', userId)
      .eq('item_type', 'person')
      .eq('item_id', person.id);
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
```

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/PersonasTab.jsx
git commit -m "feat(editar): allow editing Personas (fields + categories, v2)"
```

---

## Task 9: Wire edit into `TerminosTab.jsx` (v2)

**Files:**
- Modify: `src/components/TerminosTab.jsx` (full file replacement)

**Interfaces:**
- Same pattern as Tasks 7-8, adapted for `target_search_terms` / `item_type: 'term'` / `t('terms.edit')` / `t('terms.saveBtn')` — no bulk mode.

- [ ] **Step 1: Replace the entire contents of `src/components/TerminosTab.jsx`**

```jsx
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
    const { data } = await supabase
      .from('category_items')
      .select('category_id')
      .eq('user_id', userId)
      .eq('item_type', 'term')
      .eq('item_id', termRow.id);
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
```

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

Run: `node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/es.json'))" && node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/en.json'))"`
Expected: no output (still valid, unaffected by this task).

- [ ] **Step 3: Commit**

```bash
git add src/components/TerminosTab.jsx
git commit -m "feat(editar): allow editing Términos (texto + categorías, v2)"
```

---

## Task 10: Manual verification (v2)

**Files:** none (verification only)

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

- [ ] **Step 2: Repeat the develop verification flow**

Same steps as Task 4 (edit base fields with mode-toggle hidden, edit categories only with correct pre-selection, self-exclusion on duplicate validation, cancel discards edit state) — through `v2`'s `Configuración` sub-nav instead of top-level sidebar tabs. Confirm the edit icon's tooltip and the "Guardar cambios" button text render correctly in both Spanish and English (toggle the language switcher).

- [ ] **Step 3: Plan-limit interaction (v2-only)**

With a test account at or near its plan's `max_urls`, confirm the "+ Agregar"/"+ Add" button is disabled (existing `atLimit` behavior, unchanged) but that clicking the pencil icon on an existing active item still opens the edit form normally and saving succeeds — confirming the limit check doesn't block editing.

---

## Self-Review Notes

- **Spec coverage:** editable fields + categories (Tasks 1-3, 7-9), pencil-icon UI reusing the add form (all six tab tasks), category pre-load + diff on save (all six), duplicate-check self-exclusion (all six), `atLimit` not blocking edit (Tasks 7, 8, 9 — develop has no plan-limit system so Tasks 1-3 don't need this), branch parity + merge to main (Task 5).
- **Type consistency:** `editingItem`/`originalCategoryIds`/`resetForm`/`handleEditClick`/`handleToggleForm` are named identically across all six files; `item_type` values (`'company'`/`'person'`/`'term'`) match the existing `category_items` schema and the values already used by the add path (unchanged from the Categorías feature). `t('companies.edit')`/`t('companies.saveBtn')` and the `people`/`terms` equivalents (Task 6) are consumed with matching names in Tasks 7-9.
- **No placeholders:** all six tab files are given as complete, ready-to-paste replacements; no TBD/TODO; i18n edits give exact before/after JSON.
