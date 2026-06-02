import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

const LINKEDIN_COMPANY_RE = /^https?:\/\/(www\.)?linkedin\.com\/company\/[a-zA-Z0-9_%-]+\/?$/;

function normalizeUrl(url) {
  // Elimina trailing slash para comparar de forma consistente
  return url.trim().replace(/\/$/, '');
}

function isValidLinkedinCompanyUrl(url) {
  return LINKEDIN_COMPANY_RE.test(url.trim());
}

export default function EmpresasTab({ userId }) {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formMode, setFormMode] = useState('single'); // 'single' | 'bulk'
  const [newCompany, setNewCompany] = useState({ url: '', name: '' });
  const [bulkText, setBulkText] = useState('');
  const [bulkResult, setBulkResult] = useState(null); // { inserted, skipped }
  const [bulkLoading, setBulkLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadCompanies();
  }, [userId]);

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
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddCompany = async (e) => {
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

    const normalizedUrl = normalizeUrl(newCompany.url);
    const alreadyExists = companies.some((c) => normalizeUrl(c.url) === normalizedUrl);
    if (alreadyExists) {
      setError('Esta empresa ya está en tu lista');
      return;
    }

    try {
      const { error } = await supabase
        .from('target_companies')
        .insert({ user_id: userId, url: newCompany.url, name: newCompany.name, active: true });

      if (error) throw error;
      setNewCompany({ url: '', name: '' });
      setShowForm(false);
      loadCompanies();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleBulkImport = async () => {
    setError('');
    setBulkResult(null);
    setBulkLoading(true);

    try {
      // 1. Parsear líneas
      const lines = bulkText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

      // 2. Filtrar URLs válidas de LinkedIn
      const validUrls = lines.filter(isValidLinkedinCompanyUrl);
      const invalidCount = lines.length - validUrls.length;

      // 3. Deduplicar dentro del input (normalizado)
      const seenInInput = new Set();
      const uniqueFromInput = [];
      for (const url of validUrls) {
        const norm = normalizeUrl(url);
        if (!seenInInput.has(norm)) {
          seenInInput.add(norm);
          uniqueFromInput.push(url);
        }
      }
      const duplicatesInInput = validUrls.length - uniqueFromInput.length;

      // 4. Filtrar las que ya existen en la BBDD
      const existingNormalized = new Set(companies.map((c) => normalizeUrl(c.url)));
      const toInsert = uniqueFromInput.filter((url) => !existingNormalized.has(normalizeUrl(url)));
      const alreadyInDb = uniqueFromInput.length - toInsert.length;

      // 5. Insertar en bloque
      if (toInsert.length > 0) {
        const rows = toInsert.map((url) => ({
          user_id: userId,
          url,
          name: extractCompanySlug(url), // nombre provisional desde la URL
          active: true,
        }));

        const { error } = await supabase.from('target_companies').insert(rows);
        if (error) throw error;
      }

      setBulkResult({
        inserted: toInsert.length,
        invalidCount,
        duplicatesInInput,
        alreadyInDb,
      });
      setBulkText('');
      loadCompanies();
    } catch (err) {
      setError(err.message);
    } finally {
      setBulkLoading(false);
    }
  };

  // Extrae el slug de la URL como nombre provisional
  function extractCompanySlug(url) {
    const match = url.match(/linkedin\.com\/company\/([^/?#]+)/);
    return match ? match[1].replace(/-/g, ' ') : url;
  }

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

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Empresas</h2>
        <button
          onClick={() => { setShowForm(!showForm); setError(''); setBulkResult(null); }}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          {showForm ? 'Cancelar' : '+ Agregar Empresa'}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {showForm && (
        <div className="bg-white p-6 rounded-lg shadow space-y-4">
          {/* Selector de modo */}
          <div className="flex gap-2 border-b pb-4">
            <button
              onClick={() => { setFormMode('single'); setBulkResult(null); setError(''); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                formMode === 'single' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Una empresa
            </button>
            <button
              onClick={() => { setFormMode('bulk'); setBulkResult(null); setError(''); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                formMode === 'bulk' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Importar en bloque
            </button>
          </div>

          {formMode === 'single' ? (
            <form onSubmit={handleAddCompany} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nombre de la empresa
                </label>
                <input
                  type="text"
                  value={newCompany.name}
                  onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Ej: Microsoft"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  URL de LinkedIn
                </label>
                <input
                  type="url"
                  value={newCompany.url}
                  onChange={(e) => setNewCompany({ ...newCompany, url: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="https://www.linkedin.com/company/microsoft/"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition"
              >
                Agregar Empresa
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  URLs de LinkedIn (una por línea)
                </label>
                <p className="text-xs text-gray-500 mb-2">
                  Pega el listado de URLs. Las URLs inválidas o repetidas se descartarán automáticamente.
                </p>
                <textarea
                  value={bulkText}
                  onChange={(e) => { setBulkText(e.target.value); setBulkResult(null); }}
                  rows={10}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                  placeholder={`https://www.linkedin.com/company/microsoft/\nhttps://www.linkedin.com/company/google/\nhttps://www.linkedin.com/company/apple/`}
                />
                <p className="text-xs text-gray-400 mt-1">
                  Formato válido: <code>https://www.linkedin.com/company/nombre-empresa/</code>
                </p>
              </div>

              {/* Preview en tiempo real */}
              {bulkText.trim() && (
                <BulkPreview text={bulkText} existingUrls={companies.map((c) => normalizeUrl(c.url))} />
              )}

              {/* Resultado de la importación */}
              {bulkResult && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-1 text-sm">
                  <p className="font-semibold text-green-800">Importación completada</p>
                  <p className="text-green-700">✅ Insertadas: <strong>{bulkResult.inserted}</strong></p>
                  {bulkResult.invalidCount > 0 && (
                    <p className="text-orange-600">⚠️ URLs inválidas descartadas: <strong>{bulkResult.invalidCount}</strong></p>
                  )}
                  {bulkResult.duplicatesInInput > 0 && (
                    <p className="text-orange-600">⚠️ Duplicadas en el listado: <strong>{bulkResult.duplicatesInInput}</strong></p>
                  )}
                  {bulkResult.alreadyInDb > 0 && (
                    <p className="text-orange-600">⚠️ Ya existían en la BBDD: <strong>{bulkResult.alreadyInDb}</strong></p>
                  )}
                </div>
              )}

              <button
                onClick={handleBulkImport}
                disabled={bulkLoading || !bulkText.trim()}
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium"
              >
                {bulkLoading ? 'Importando...' : '📥 Importar URLs'}
              </button>
            </div>
          )}
        </div>
      )}

      {companies.length > 0 && (
        <div className="mb-4">
          <input
            type="text"
            placeholder="Buscar empresa..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}

      {filteredCompanies.length === 0 ? (
        <div className="bg-white p-8 rounded-lg shadow text-center">
          <p className="text-gray-500">
            {companies.length === 0
              ? 'No tienes empresas agregadas aún'
              : 'No hay resultados para tu búsqueda'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredCompanies.map((company) => (
            <div
              key={company.id}
              className="bg-white p-4 rounded-lg shadow flex justify-between items-center"
            >
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-800">{company.name}</h3>
                <p className="text-sm text-gray-600 truncate">{company.url}</p>
                <p className="text-xs text-gray-400 mt-1">
                  {company.active ? '✅ Activa' : '⏸️ Inactiva'}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => handleToggleActive(company.id, company.active)}
                  className={`px-3 py-1 rounded text-sm transition ${
                    company.active
                      ? 'bg-green-100 text-green-700 hover:bg-green-200'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {company.active ? 'Activa' : 'Inactiva'}
                </button>
                <button
                  onClick={() => handleDeleteCompany(company.id)}
                  className="px-3 py-1 bg-red-100 text-red-700 rounded text-sm hover:bg-red-200 transition"
                >
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="text-sm text-gray-600">
        Total: {companies.length} empresa(s)
      </div>
    </div>
  );
}

// Componente de preview en tiempo real mientras se escribe
function BulkPreview({ text, existingUrls }) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const validUrls = lines.filter(isValidLinkedinCompanyUrl);
  const invalidCount = lines.length - validUrls.length;

  const seenInInput = new Set();
  const uniqueFromInput = [];
  for (const url of validUrls) {
    const norm = normalizeUrl(url);
    if (!seenInInput.has(norm)) {
      seenInInput.add(norm);
      uniqueFromInput.push(url);
    }
  }
  const duplicatesInInput = validUrls.length - uniqueFromInput.length;

  const existingSet = new Set(existingUrls);
  const toInsert = uniqueFromInput.filter((url) => !existingSet.has(normalizeUrl(url)));
  const alreadyInDb = uniqueFromInput.length - toInsert.length;

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm space-y-1">
      <p className="font-medium text-gray-700">Vista previa</p>
      <p className="text-gray-600">📋 Líneas detectadas: <strong>{lines.length}</strong></p>
      <p className="text-green-700">✅ Se insertarán: <strong>{toInsert.length}</strong></p>
      {invalidCount > 0 && <p className="text-orange-600">⚠️ URLs inválidas: <strong>{invalidCount}</strong></p>}
      {duplicatesInInput > 0 && <p className="text-orange-600">⚠️ Duplicadas en el listado: <strong>{duplicatesInInput}</strong></p>}
      {alreadyInDb > 0 && <p className="text-orange-600">⚠️ Ya en la BBDD: <strong>{alreadyInDb}</strong></p>}
    </div>
  );
}
