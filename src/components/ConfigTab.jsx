import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import UsageWidget from './UsageWidget';

function Toggle({ checked, onChange, disabled = false }) {
  return (
    <button type="button" onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'focus:ring-2 focus:ring-acc focus:ring-offset-2'
      } ${checked && !disabled ? 'bg-acc' : 'bg-line2'}`}>
      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-panel shadow transition duration-200 ${checked && !disabled ? 'translate-x-4' : 'translate-x-0'}`} />
    </button>
  );
}

function SettingRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-6 py-4">
      <div>
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="text-xs text-mut mt-0.5 leading-relaxed">{description}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} />
    </div>
  );
}

function utcHourToLocal(hourUtc, timezone) {
  const date = new Date();
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: timezone });
}

function PlanStatus({ plan }) {
  const { t } = useTranslation();
  if (!plan) return null;

  const { status, trial_end_date, plans: planInfo } = plan;

  let message = '';
  let colorClass = 'bg-[color-mix(in_srgb,var(--acc)_8%,transparent)] border-[color-mix(in_srgb,var(--acc)_30%,transparent)] text-acc-deep';

  if (status === 'trialing') {
    const daysLeft = Math.max(0, Math.ceil((new Date(trial_end_date) - new Date()) / (1000 * 60 * 60 * 24)));
    message = t('config.planTrial', { days: daysLeft, s: daysLeft !== 1 ? 's' : '' });
    colorClass = 'bg-[color-mix(in_srgb,var(--acc)_8%,transparent)] border-[color-mix(in_srgb,var(--acc)_30%,transparent)] text-acc-deep';
  } else if (status === 'active') {
    message = t('config.planActive', { name: planInfo?.name || plan.plan_id });
    colorClass = 'bg-[color-mix(in_srgb,var(--good)_10%,transparent)] border-[color-mix(in_srgb,var(--good)_30%,transparent)] text-good';
  } else if (status === 'past_due') {
    message = t('config.planPastDue');
    colorClass = 'bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] border-[color-mix(in_srgb,var(--warn)_30%,transparent)] text-warn';
  } else if (status === 'cancelled') {
    message = t('config.planCancelled');
    colorClass = 'bg-panel2 border-line text-ink2';
  } else if (status === 'expired') {
    message = t('config.planExpired');
    colorClass = 'bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad';
  }

  return (
    <div className={`px-4 py-3 rounded-lg border text-sm ${colorClass}`}>
      {message}
    </div>
  );
}

function SyncHoursSection({ userId, plan, timezone }) {
  const { t } = useTranslation();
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

    const otherHours = syncHours.filter((_, i) => i !== index).map(h => h.hour_utc);
    if (otherHours.includes(newHourUtc)) {
      setHourError(t('config.duplicateHour'));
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
        <p className="text-xs font-medium text-mut uppercase tracking-wider">{t('config.syncHours')}</p>
        <p className="text-sm text-ink2">{t('config.syncAllDay')}</p>
      </div>
    );
  }

  if (loadingHours) {
    return <div className="flex items-center gap-2 text-sm text-mut"><Spinner /> {t('config.loadingHours')}</div>;
  }

  const hours = Array.from({ length: syncsPerDay }, (_, i) => syncHours[i]?.hour_utc ?? 7);

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-medium text-mut uppercase tracking-wider mb-0.5">{t('config.syncHours')}</p>
        <p className="text-xs text-mut">{t('config.syncHoursSubtitle', { tz })}</p>
      </div>

      {hourError && (
        <p className="text-xs text-bad">{hourError}</p>
      )}

      <div className="space-y-2">
        {hours.map((hourUtc, index) => (
          <div key={index} className="flex items-center gap-3">
            <label className="text-xs text-mut w-16 shrink-0">
              {t('config.syncLabel', { n: syncsPerDay > 1 ? index + 1 : '' })}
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
  const { t } = useTranslation();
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
      setSuccess(t('config.saved'));
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="flex items-center justify-center py-16"><Spinner /></div>;
  if (!config) return null;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('config.title')}
        actions={
          <button onClick={handleSave} disabled={saving} className={btn.primary}>
            {saving ? t('config.saving') : t('config.save')}
          </button>
        }
      />
      {error   && <div className="px-3 py-2.5 rounded-md bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad text-sm">{error}</div>}
      {success && <div className="px-3 py-2.5 rounded-md bg-[color-mix(in_srgb,var(--good)_10%,transparent)] border border-[color-mix(in_srgb,var(--good)_30%,transparent)] text-good text-sm">{success}</div>}

      {/* Estado del plan */}
      <PlanStatus plan={plan} />

      {/* Toggles */}
      <div className="bg-panel rounded-lg border border-line px-4 divide-y divide-line">
        <SettingRow
          label={t('config.sendToPlatform')}
          description={t('config.sendToPlatformDesc')}
          checked={config.send_to_hallon}
          onChange={v => setConfig({ ...config, send_to_hallon: v })}
        />
        {(() => {
          const planId = plan?.plan_id;
          const canUseAI = planId === 'pro' || planId === 'corporate';
          return (
            <div className="flex items-start justify-between gap-6 py-4">
              <div>
                <p className="text-sm font-medium text-ink flex items-center gap-1.5">
                  {t('config.aiAnalysis')}
                  {!canUseAI && (
                    <svg className="w-3.5 h-3.5 text-mut" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m0 0v2m0-2h2m-2 0H10m2-6V7a4 4 0 00-8 0v4"/>
                      <rect x="3" y="11" width="18" height="11" rx="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </p>
                <p className="text-xs text-mut mt-0.5 leading-relaxed">
                  {canUseAI ? t('config.aiAnalysisActive') : t('config.aiAnalysisLocked')}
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
      <div className="bg-panel rounded-lg border border-line px-4 py-4">
        <SyncHoursSection userId={userId} plan={plan} timezone={timezone || config.timezone || 'UTC'} />
      </div>

      {/* Consumo de créditos */}
      <UsageWidget userId={userId} />

      {/* Cambiar contraseña */}
      <PasswordSection />

      {/* Autenticación en dos pasos */}
      <MFASection />
    </div>
  );
}

function PasswordSection() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (next !== confirm) { setError('Las contraseñas no coinciden'); return }
    if (next.length < 8) { setError('La contraseña debe tener al menos 8 caracteres'); return }
    setLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email: user.email, password: current })
      if (signInErr) throw new Error('La contraseña actual no es correcta')
      const { error: updateErr } = await supabase.auth.updateUser({ password: next })
      if (updateErr) throw updateErr
      setSuccess('Contraseña actualizada correctamente')
      setCurrent(''); setNext(''); setConfirm(''); setOpen(false)
      setTimeout(() => setSuccess(''), 4000)
    } catch (err) {
      setError(err.message)
    } finally { setLoading(false) }
  }

  return (
    <div className="bg-panel rounded-lg border border-line px-4 py-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-ink">Contraseña</p>
          <p className="text-xs text-mut mt-0.5">Cambia tu contraseña de acceso</p>
        </div>
        {!open && (
          <button onClick={() => setOpen(true)} className={btn.secondary + ' text-xs'}>Cambiar</button>
        )}
      </div>

      {success && <p className="text-xs text-good">{success}</p>}

      {open && (
        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          <div>
            <label className="block text-xs text-mut mb-1">Contraseña actual</label>
            <input type="password" value={current} onChange={e => setCurrent(e.target.value)}
              className="w-full px-3 py-2 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-acc bg-panel text-ink"
              placeholder="••••••••" required autoFocus />
          </div>
          <div>
            <label className="block text-xs text-mut mb-1">Nueva contraseña</label>
            <input type="password" value={next} onChange={e => setNext(e.target.value)}
              className="w-full px-3 py-2 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-acc bg-panel text-ink"
              placeholder="Mínimo 8 caracteres" required />
          </div>
          <div>
            <label className="block text-xs text-mut mb-1">Confirmar nueva contraseña</label>
            <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
              className="w-full px-3 py-2 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-acc bg-panel text-ink"
              placeholder="••••••••" required />
          </div>
          {error && <p className="text-xs text-bad">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={loading} className={btn.primary + ' text-xs'}>
              {loading ? 'Guardando…' : 'Guardar contraseña'}
            </button>
            <button type="button" onClick={() => { setOpen(false); setError(''); setCurrent(''); setNext(''); setConfirm('') }}
              className={btn.secondary + ' text-xs'}>Cancelar</button>
          </div>
        </form>
      )}
    </div>
  )
}

function MFASection() {
  const [factors, setFactors] = useState(null)
  const [enrolling, setEnrolling] = useState(false)
  const [qr, setQr] = useState(null)
  const [factorId, setFactorId] = useState(null)
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = async () => {
    const { data } = await supabase.auth.mfa.listFactors()
    setFactors(data?.totp ?? [])
  }

  useEffect(() => { load() }, [])

  const startEnroll = async () => {
    setError(''); setEnrolling(true)
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' })
    if (error) { setError(error.message); setEnrolling(false); return }
    setQr(data.totp.qr_code)
    setFactorId(data.id)
  }

  const confirmEnroll = async (e) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const { data: challenge } = await supabase.auth.mfa.challenge({ factorId })
      const { error } = await supabase.auth.mfa.verify({ factorId, challengeId: challenge.id, code: code.replace(/\s/g, '') })
      if (error) throw error
      setSuccess('Autenticación en dos pasos activada')
      setEnrolling(false); setQr(null); setFactorId(null); setCode('')
      load()
      setTimeout(() => setSuccess(''), 4000)
    } catch {
      setError('Código incorrecto. Inténtalo de nuevo.')
      setCode('')
    } finally { setLoading(false) }
  }

  const unenroll = async (id) => {
    setError('')
    const { error } = await supabase.auth.mfa.unenroll({ factorId: id })
    if (error) { setError(error.message); return }
    setSuccess('Autenticación en dos pasos desactivada')
    load()
    setTimeout(() => setSuccess(''), 4000)
  }

  if (factors === null) return null

  const verified = factors.filter(f => f.status === 'verified')
  const active = verified.length > 0

  return (
    <div className="bg-panel rounded-lg border border-line px-4 py-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-ink">Autenticación en dos pasos</p>
          <p className="text-xs text-mut mt-0.5">
            {active ? 'Activa — tu cuenta requiere un código TOTP al iniciar sesión' : 'Añade una capa extra de seguridad con una app de autenticación'}
          </p>
        </div>
        {active ? (
          <span className="text-[10px] font-semibold uppercase tracking-wide text-good bg-[color-mix(in_srgb,var(--good)_12%,transparent)] px-2 py-0.5 rounded-full">Activa</span>
        ) : (
          !enrolling && (
            <button onClick={startEnroll} className={btn.secondary + ' text-xs'}>Activar</button>
          )
        )}
      </div>

      {error && <p className="text-xs text-bad">{error}</p>}
      {success && <p className="text-xs text-good">{success}</p>}

      {/* Flujo de alta */}
      {enrolling && qr && (
        <div className="space-y-3 pt-1">
          <p className="text-xs text-mut">1. Escanea este código QR con Google Authenticator, Authy u otra app TOTP</p>
          <div className="flex justify-center">
            <img src={qr} alt="QR MFA" className="w-36 h-36 rounded-lg border border-line" />
          </div>
          <p className="text-xs text-mut">2. Introduce el código de 6 dígitos para confirmar</p>
          <form onSubmit={confirmEnroll} className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              value={code}
              onChange={e => setCode(e.target.value)}
              placeholder="000 000"
              maxLength={7}
              className="flex-1 px-3 py-2 border border-line rounded-lg text-center font-mono tracking-widest text-sm focus:outline-none focus:ring-2 focus:ring-acc bg-panel text-ink"
              autoFocus
              required
            />
            <button type="submit" disabled={loading || code.replace(/\s/g,'').length < 6} className={btn.primary + ' text-xs'}>
              {loading ? 'Verificando…' : 'Confirmar'}
            </button>
            <button type="button" onClick={() => { setEnrolling(false); setQr(null); setFactorId(null) }} className={btn.secondary + ' text-xs'}>
              Cancelar
            </button>
          </form>
        </div>
      )}

      {/* Lista de factores activos */}
      {active && verified.map(f => (
        <div key={f.id} className="flex items-center justify-between pt-1 border-t border-line">
          <span className="text-xs text-mut">App de autenticación · activada el {new Date(f.created_at).toLocaleDateString('es-ES')}</span>
          <button onClick={() => unenroll(f.id)} className="text-xs text-bad hover:underline">Desactivar</button>
        </div>
      ))}
    </div>
  )
}
