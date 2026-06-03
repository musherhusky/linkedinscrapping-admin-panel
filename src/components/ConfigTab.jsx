import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export default function ConfigTab({ userId }) {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadConfig();
  }, [userId]);

  const loadConfig = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code === 'PGRST116') {
        // No existe, crear valores por defecto
        const newConfig = {
          user_id: userId,
          send_to_hallon: true,
          apify_enabled: true,
          auto_execution_enabled: true,
          max_posts_per_company: 5,
          posted_limit: '24h',
          hallon_sid: 26230,
          hallon_tema_id: 513257,
        };
        setConfig(newConfig);
      } else if (error) {
        throw error;
      } else {
        setConfig(data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const { error } = await supabase
        .from('user_settings')
        .upsert(config, { onConflict: 'user_id' });

      if (error) throw error;
      setSuccess('Configuración guardada correctamente');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
      </div>
    );
  }

  if (!config) return null;

  return (
    <div className="w-full max-w-2xl space-y-6">
      <h2 className="text-lg font-semibold text-gray-900">Configuración</h2>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
          {success}
        </div>
      )}

      <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-6">
        {/* Enviar a Hallon */}
        <div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.send_to_hallon}
              onChange={(e) =>
                setConfig({ ...config, send_to_hallon: e.target.checked })
              }
              className="w-5 h-5 text-blue-600 rounded focus:ring-2"
            />
            <span className="text-lg font-medium text-gray-700">
              📤 Enviar a Hallon
            </span>
          </label>
          <p className="text-sm text-gray-600 ml-8 mt-1">
            Si está deshabilitado, solo se guardarán los posts pero no se
            enviarán a Hallon
          </p>
        </div>

        {/* Ejecutar Actor */}
        <div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.apify_enabled}
              onChange={(e) =>
                setConfig({ ...config, apify_enabled: e.target.checked })
              }
              className="w-5 h-5 text-blue-600 rounded focus:ring-2"
            />
            <span className="text-lg font-medium text-gray-700">
              🤖 Ejecutar Apify
            </span>
          </label>
          <p className="text-sm text-gray-600 ml-8 mt-1">
            Si está deshabilitado, no se extraerán posts de LinkedIn
          </p>
        </div>

        {/* Ejecución automática */}
        <div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.auto_execution_enabled}
              onChange={(e) =>
                setConfig({
                  ...config,
                  auto_execution_enabled: e.target.checked,
                })
              }
              className="w-5 h-5 text-blue-600 rounded focus:ring-2"
            />
            <span className="text-lg font-medium text-gray-700">
              ⏰ Ejecución automática
            </span>
          </label>
          <p className="text-sm text-gray-600 ml-8 mt-1">
            Si está habilitado, se ejecutará automáticamente cada día a las 8 AM
          </p>
        </div>

        <hr className="my-6" />

        {/* Máx posts */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            📊 Máx posts por empresa
          </label>
          <input
            type="number"
            min="1"
            max="100"
            value={config.max_posts_per_company}
            onChange={(e) =>
              setConfig({
                ...config,
                max_posts_per_company: parseInt(e.target.value),
              })
            }
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
          <p className="text-sm text-gray-600 mt-1">
            Número máximo de posts a extraer por empresa
          </p>
        </div>

        {/* Período de búsqueda */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            📅 Período de búsqueda
          </label>
          <select
            value={config.posted_limit}
            onChange={(e) =>
              setConfig({ ...config, posted_limit: e.target.value })
            }
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="24h">Últimas 24 horas</option>
            <option value="7d">Últimos 7 días</option>
            <option value="30d">Últimos 30 días</option>
            <option value="all">Todos los posts</option>
          </select>
          <p className="text-sm text-gray-600 mt-1">
            Desde cuándo buscar posts nuevos
          </p>
        </div>

        <hr className="my-6" />

        {/* Botón guardar */}
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium"
        >
          {saving ? '💾 Guardando...' : '💾 Guardar cambios'}
        </button>
      </div>
    </div>
  );
}
