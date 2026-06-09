import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { btn, input, Spinner, PageHeader } from './ui.jsx';

function Toggle({ checked, onChange, disabled = false }) {
  return (
    <button type="button" onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'focus:ring-2 focus:ring-blue-500 focus:ring-offset-2'
      } ${checked && !disabled ? 'bg-blue-600' : 'bg-gray-200'}`}>
      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${checked && !disabled ? 'translate-x-4' : 'translate-x-0'}`} />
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

function utcHourToLocal(hourUtc, timezone) {
  const date = new Date();
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: timezone });
}

function PlanStatus({ plan }) {
  if (!plan) return null;

  const { status, trial_end_date, plans: planInfo } = plan;

  let message = '';
  let colorClass = 'bg-blue-50 border-blue-200 text-blue-800';

  if (status === 'trialing') {
    const daysLeft = Math.max(0, Math.ceil((new Date(trial_end_date) - new Date()) / (1000 * 60 * 60 * 24)));
    message = `Periodo de prueba — ${daysLeft} día${daysLeft !== 1 ? 's' : ''} restante${daysLeft !== 1 ? 's' : ''}`;
    colorClass = 'bg-blue-50 border-blue-200 text-blue-800';
  } else if (status === 'active') {
    message = `Plan ${planInfo?.name || plan.plan_id} activo`;
    colorClass = 'bg-green-50 border-green-200 text-green-800';
  } else if (status === 'past_due') {
    message = '⚠️ Pago pendiente — actualiza tu método de pago';
    colorClass = 'bg-amber-50 border-amber-200 text-amber-800';
  } else if (status === 'cancelled') {
    message = 'Plan cancelado';
    colorClass = 'bg-gray-50 border-gray-200 text-gray-600';
  } else if (status === 'expired') {
    message = 'Tu periodo de prueba ha expirado — elige un plan';
    colorClass = 'bg-red-50 border-red-200 text-red-700';
  }

  return (
    <div className={`px-4 py-3 rounded-lg border text-sm ${colorClass}`}>
      {message}
    </div>
  );
}

function SyncHoursSection({ userId, plan, timezone }) {
  const [syncHours, setSyncHours] = useState([]);
  const [loadingHours, setLoadingHours] = useState(true);
  const [savingHour, setSavingHour] = useState(null);
  const [hourError, setHourError] = useState('');

  const syncsPerDay = plan?.plans?.syncs_per_day ?? 1;
  const tz = timezone || 'UTC';

  useEffect(() => {
    loadSyncHours();
  }, [userId]);

  const loadSyncHours = async () => {
    try {
      setLoadingHours(true);
      const { data } = await supabase
        .from('user_sync_hours')
        .select('id, hour_utc')
        .eq('user_id', userId)
        .order('hour_utc');
      setSyncHours(data || []);
    } catch {
      setSyncHours([]);
    } finally {
      setLoadingHours(false);
    }
  };

  const handleChangeHour = async (index, oldHourUtc, newHourUtc) => {
    setHourError('');
    newHourUtc = parseInt(newHourUtc, 10);

    // Validar que no esté duplicada
    const otherHours = syncHours.filter((_, i) => i !== index).map(h => h.hour_utc);
    if (otherHours.includes(newHourUtc)) {
      setHourError('No puedes seleccionar la misma hora dos veces');
      return;
    }

    setSavingHour(index);
    try {
      await supabase.from('user_sync_hours').delete().eq('user_id', userId).eq('hour_utc', oldHourUtc);
      await supabase.from('user_sync_hours').insert({ user_id: userId, hour_utc: newHourUtc });
      await loadSyncHours();
    } catch (err) {
      setHourError(err.message);
    } finally {
      setSavingHour(null);
    }
  };

  if (syncsPerDay >= 24) {
    return (
      <div className="space-y-2">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Horas de sincronización</p>
        <p className="text-sm text-gray-600">
          Tu plan Corporate sincroniza automáticamente cada hora del día.
        </p>
      </div>
    );
  }

  if (loadingHours) {
    return <div className="flex items-center gap-2 text-sm text-gray-500"><Spinner /> Cargando horas...</div>;
  }

  const hours = Array.from({ length: syncsPerDay }, (_, i) => syncHours[i]?.hour_utc ?? 7);

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-0.5">Horas de sincronización</p>
        <p className="text-xs text-gray-400">
          Horario en tu zona horaria ({tz}). Almacenado en UTC.
        </p>
      </div>

      {hourError && (
        <p className="text-xs text-red-600">{hourError}</p>
      )}

      <div className="space-y-2">
        {hours.map((hourUtc, index) => (
          <div key={index} className="flex items-center gap-3">
            <label className="text-xs text-gray-500 w-16 shrink-0">
              Sync {syncsPerDay > 1 ? index + 1 : ''}
            </label>
            <select
              value={hourUtc}
              onChange={(e) => handleChangeHour(index, hourUtc, e.target.value)}
              disabled={savingHour === index}
              className={`${input} flex-1 text-sm`}
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {utcHourToLocal(h, tz)} (UTC {String(h).padStart(2, '0')}:00)
                </option>
              ))}
            </select>
            {savingHour === index && <Spinner />}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ConfigTab({ userId, plan, timezone }) {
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
        setConfig({ user_id: userId, send_to_hallon: true, apify_enabled: true, auto_execution_enabled: true, max_posts_per_company: 5, posted_limit: '24h', hallon_sid: 26230, hallon_tema_id: 513257, timezone: 'UTC' });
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

      {/* Estado del plan */}
      <PlanStatus plan={plan} />

      {/* Toggles */}
      <div className="bg-white rounded-lg border border-gray-200 px-4 divide-y divide-gray-100">
        <SettingRow
          label="Enviar a plataforma"
          description="Si está desactivado, los posts se guardan pero no se publican."
          checked={config.send_to_hallon}
          onChange={v => setConfig({ ...config, send_to_hallon: v })}
        />
        {(() => {
          const planId = plan?.plan_id;
          const canUseAI = planId === 'pro' || planId === 'corporate';
          return (
            <div className="flex items-start justify-between gap-6 py-4">
              <div>
                <p className="text-sm font-medium text-gray-900 flex items-center gap-1.5">
                  Análisis IA
                  {!canUseAI && (
                    <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m0 0v2m0-2h2m-2 0H10m2-6V7a4 4 0 00-8 0v4"/>
                      <rect x="3" y="11" width="18" height="11" rx="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </p>
                <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
                  {canUseAI
                    ? 'Activa el análisis automático de contenido mediante IA.'
                    : 'Disponible en el plan Pro. Actualiza tu plan para activarlo.'}
                </p>
              </div>
              <Toggle
                checked={canUseAI && !!config.ai_analysis}
                onChange={canUseAI ? v => setConfig({ ...config, ai_analysis: v }) : () => {}}
                disabled={!canUseAI}
              />
            </div>
          );
        })()}
      </div>

      {/* Horas de sincronización */}
      <div className="bg-white rounded-lg border border-gray-200 px-4 py-4">
        <SyncHoursSection userId={userId} plan={plan} timezone={timezone || config.timezone || 'UTC'} />
      </div>
    </div>
  );
}
