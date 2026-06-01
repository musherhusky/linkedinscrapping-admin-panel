import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export default function EmpresasTab({ userId }) {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newCompany, setNewCompany] = useState({ url: '', name: '' });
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

    try {
      const { error } = await supabase
        .from('target_companies')
        .insert({
          user_id: userId,
          url: newCompany.url,
          name: newCompany.name,
          active: true,
        });

      if (error) throw error;

      setNewCompany({ url: '', name: '' });
      setShowForm(false);
      loadCompanies();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteCompany = async (id) => {
    if (!confirm('¿Eliminar esta empresa?')) return;

    try {
      const { error } = await supabase
        .from('target_companies')
        .delete()
        .eq('id', id);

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
          onClick={() => setShowForm(!showForm)}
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
        <div className="bg-white p-6 rounded-lg shadow">
          <form onSubmit={handleAddCompany} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nombre de la empresa
              </label>
              <input
                type="text"
                value={newCompany.name}
                onChange={(e) =>
                  setNewCompany({ ...newCompany, name: e.target.value })
                }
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
                onChange={(e) =>
                  setNewCompany({ ...newCompany, url: e.target.value })
                }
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
              <div className="flex-1">
                <h3 className="font-semibold text-gray-800">{company.name}</h3>
                <p className="text-sm text-gray-600 truncate">{company.url}</p>
                <p className="text-xs text-gray-400 mt-1">
                  {company.active ? '✅ Activa' : '⏸️ Inactiva'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    handleToggleActive(company.id, company.active)
                  }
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
