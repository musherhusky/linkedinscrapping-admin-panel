import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
        checked ? 'bg-blue-600' : 'bg-gray-200'
      }`}
    >
      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
        checked ? 'translate-x-4' : 'translate-x-0'
      }`} />
    </button>
  );
}

function SettingRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-900">{label}</p>
        <p className="text-sm text-gray-500 mt-0.5">{description}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} />
    </div>
  );
}

export default function ConfigTab({ userId }) {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => { loadConfig(); }, [userId]);

  const loadConfig = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('user_settings').select('*').eq('user_id', userId).single();

      if (error && error.code === 'PGRST116') {
        setConfig({
          user_id: userId,
          send_to_hallon: true,
          apify_enabled: true,
          auto_execution_enabled: true,
          max_posts_per_company: 5,
          posted_limit: '24h',
          hallon_sid: 26230,
          hallon_tema_id: 513257,
        });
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
    setError(''); setSuccess(''); setSaving(true);
    try {
      const { error } = await supabase
        .from('user_settings').upsert(config, { onConflict: 'user_id' });
      if (error) throw error;
      setSuccess('Configuración guardada correctamente');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-600 border-t-transparent" />
    </div>
  );

  if (!config) return null;

  return (
    <div className="max-w-xl space-y-5">
      {error && <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-xl">{error}</div>}
      {success && <div className="bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-3 rounded-xl">{success}</div>}

      {/* Toggles */}
      <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 px-5">
        <SettingRow
          label="Enviar a plataforma"
          description="Si está desactivado, los posts se guardan pero no se envían."
          checked={config.send_to_hallon}
          onChange={(v) => setConfig({ ...config, send_to_hallon: v })}
        />
        <SettingRow
          label="Ejecutar Apify"
          description="Si está desactivado, no se extraerán posts de LinkedIn."
          checked={config.apify_enabled}
          onChange={(v) => setConfig({ ...config, apify_enabled: v })}
        />
        <SettingRow
          label="Ejecución automática"
          description="Ejecutar automáticamente cada día a las 8 AM."
          checked={config.auto_execution_enabled}
          onChange={(v) => setConfig({ ...config, auto_execution_enabled: v })}
        />
      </div>

      {/* Campos numéricos */}
      <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 px-5">
        <div className="py-4">
          <label className="block text-sm font-medium text-gray-900 mb-1">
            Máx. posts por empresa
          </label>
          <p className="text-sm text-gray-500 mb-3">Número máximo de posts a extraer por empresa</p>
          <input
            type="number" min="1" max="100"
            value={config.max_posts_per_company}
            onChange={(e) => setConfig({ ...config, max_posts_per_company: parseInt(e.target.value) })}
            className="w-32 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <div className="py-4">
          <label className="block text-sm font-medium text-gray-900 mb-1">
            Período de búsqueda
          </label>
          <p className="text-sm text-gray-500 mb-3">Desde cuándo buscar posts nuevos</p>
          <select
            value={config.posted_limit}
            onChange={(e) => setConfig({ ...config, posted_limit: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="24h">Últimas 24 horas</option>
            <option value="7d">Últimos 7 días</option>
            <option value="30d">Últimos 30 días</option>
            <option value="all">Todos los posts</option>
          </select>
        </div>
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full bg-blue-600 text-white py-2.5 rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {saving ? 'Guardando...' : 'Guardar cambios'}
      </button>
    </div>
  );
}
