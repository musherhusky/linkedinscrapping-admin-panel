import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { btn, input, Spinner, PageHeader } from './ui.jsx';

function Toggle({ checked, onChange }) {
  return (
    <button type="button" onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${checked ? 'bg-blue-600' : 'bg-gray-200'}`}>
      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
    </button>
  );
}

function SettingRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-6 py-4">
      <div>
        <p className="text-sm font-medium text-gray-900">{label}</p>
        <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{description}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} />
    </div>
  );
}

export default function ConfigTab({ userId }) {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => { loadConfig(); }, [userId]);

  const loadConfig = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.from('user_settings').select('*').eq('user_id', userId).single();
      if (error && error.code === 'PGRST116') {
        setConfig({ user_id: userId, send_to_hallon: true, apify_enabled: true, auto_execution_enabled: true, max_posts_per_company: 5, posted_limit: '24h', hallon_sid: 26230, hallon_tema_id: 513257 });
      } else if (error) {
        throw error;
      } else {
        setConfig(data);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const handleSave = async () => {
    setError(''); setSuccess(''); setSaving(true);
    try {
      const { error } = await supabase.from('user_settings').upsert(config, { onConflict: 'user_id' });
      if (error) throw error;
      setSuccess('Guardado correctamente');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="flex items-center justify-center py-16"><Spinner /></div>;
  if (!config) return null;

  return (
    <div className="max-w-lg space-y-4">
      <PageHeader
        title="Configuración"
        actions={
          <button onClick={handleSave} disabled={saving} className={btn.primary}>
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        }
      />
      {error   && <div className="px-3 py-2.5 rounded-md bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>}
      {success && <div className="px-3 py-2.5 rounded-md bg-green-50 border border-green-200 text-green-700 text-sm">{success}</div>}

      {/* Toggles */}
      <div className="bg-white rounded-lg border border-gray-200 px-4 divide-y divide-gray-100">
        <SettingRow
          label="Enviar a plataforma"
          description="Si está desactivado, los posts se guardan pero no se publican."
          checked={config.send_to_hallon}
          onChange={v => setConfig({ ...config, send_to_hallon: v })}
        />
        <SettingRow
          label="Ejecutar Apify"
          description="Si está desactivado, no se extraerán posts de LinkedIn."
          checked={config.apify_enabled}
          onChange={v => setConfig({ ...config, apify_enabled: v })}
        />
        <SettingRow
          label="Ejecución automática"
          description="Ejecutar automáticamente cada día a las 8 AM."
          checked={config.auto_execution_enabled}
          onChange={v => setConfig({ ...config, auto_execution_enabled: v })}
        />
      </div>

      {/* Ajustes numéricos */}
      <div className="bg-white rounded-lg border border-gray-200 px-4 divide-y divide-gray-100">
        <div className="py-4">
          <p className="text-sm font-medium text-gray-900 mb-0.5">Máx. posts por empresa</p>
          <p className="text-xs text-gray-500 mb-3">Número máximo de posts a extraer por empresa o persona</p>
          <input type="number" min="1" max="100" value={config.max_posts_per_company}
            onChange={e => setConfig({ ...config, max_posts_per_company: parseInt(e.target.value) })}
            className="w-24 px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500" />
        </div>
        <div className="py-4">
          <p className="text-sm font-medium text-gray-900 mb-0.5">Período de búsqueda</p>
          <p className="text-xs text-gray-500 mb-3">Desde cuándo buscar posts nuevos</p>
          <select value={config.posted_limit}
            onChange={e => setConfig({ ...config, posted_limit: e.target.value })}
            className="px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500">
            <option value="24h">Últimas 24 horas</option>
            <option value="7d">Últimos 7 días</option>
            <option value="30d">Últimos 30 días</option>
            <option value="all">Todos</option>
          </select>
        </div>
      </div>

    </div>
  );
}
