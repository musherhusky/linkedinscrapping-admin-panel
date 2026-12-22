import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="32" height="32" rx="8" fill="#2563EB"/>
        <text x="5" y="23" fontFamily="Georgia, serif" fontSize="20" fontWeight="bold" fill="white">B</text>
        <circle cx="24" cy="10" r="5" fill="#1D4ED8" stroke="white" strokeWidth="1.5"/>
        <path d="M21 10 L27 10 M24 7 L24 13" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
      <span className="font-semibold text-white text-base">BusinessClipping</span>
    </div>
  );
}

export default function Login({ onSwitchToSignup }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const { t } = useTranslation();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      setResetSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Panel izquierdo — solo desktop */}
      <div className="hidden lg:flex lg:w-1/2 bg-acc-fill flex-col justify-between p-12">
        <Logo />
        <div>
          <h2 className="text-3xl font-semibold text-white leading-snug mb-4">
            {t('login.tagline')}
          </h2>
          <p className="text-acc-soft text-sm leading-relaxed">
            {t('login.taglineSubtitle')}
          </p>
        </div>
        <p className="text-acc-soft text-xs">© 2026 BusinessClipping</p>
      </div>

      {/* Panel derecho — formulario */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-panel">
        <div className="w-full max-w-sm">
          {/* Logo visible solo en mobile */}
          <div className="lg:hidden mb-8">
            <Logo />
          </div>

          {forgotMode ? (
            <>
              <h1 className="text-2xl font-semibold text-ink mb-1">Recuperar contraseña</h1>
              <p className="text-sm text-mut mb-8">Te enviamos un enlace para restablecer tu contraseña</p>

              {resetSent ? (
                <div className="space-y-3">
                  <div className="bg-[color-mix(in_srgb,var(--good)_10%,transparent)] border border-[color-mix(in_srgb,var(--good)_30%,transparent)] text-good text-sm px-3 py-3 rounded-lg">
                    Revisa tu correo — te hemos enviado un enlace de recuperación.
                  </div>
                  {window.location.origin !== 'http://localhost:3000' && (
                    <div className="bg-panel2 border border-line rounded-lg px-3 py-3 space-y-1.5">
                      <p className="text-xs text-mut">Si el enlace del email apunta a <code className="font-mono text-ink bg-line px-1 rounded">localhost:3000</code>, sustitúyelo por:</p>
                      <div className="flex items-center gap-2">
                        <code className="text-xs font-mono text-acc break-all flex-1">{window.location.origin}</code>
                        <button
                          type="button"
                          onClick={() => navigator.clipboard.writeText(window.location.origin)}
                          className="shrink-0 text-xs text-mut hover:text-ink border border-line rounded px-2 py-1"
                        >
                          Copiar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleForgot} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-ink2 mb-1.5">{t('login.email')}</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2.5 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-acc focus:border-transparent transition"
                      placeholder="tu@email.com"
                      required
                      autoFocus
                    />
                  </div>
                  {error && (
                    <div className="bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad text-sm px-3 py-2.5 rounded-lg">
                      {error}
                    </div>
                  )}
                  <button type="submit" disabled={loading}
                    className="w-full bg-acc-fill text-white py-2.5 rounded-lg text-sm font-medium hover:bg-acc-fill-h disabled:opacity-50 disabled:cursor-not-allowed transition mt-2">
                    {loading ? 'Enviando…' : 'Enviar enlace'}
                  </button>
                </form>
              )}

              <p className="text-center text-sm text-mut mt-6">
                <button onClick={() => { setForgotMode(false); setResetSent(false); setError(''); }}
                  className="text-acc hover:text-acc-deep font-medium">
                  Volver al inicio de sesión
                </button>
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-semibold text-ink mb-1">{t('login.title')}</h1>
              <p className="text-sm text-mut mb-8">{t('login.subtitle')}</p>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-ink2 mb-1.5">{t('login.email')}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2.5 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-acc focus:border-transparent transition"
                    placeholder="tu@email.com"
                    required
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-sm font-medium text-ink2">{t('login.password')}</label>
                    <button type="button" onClick={() => { setForgotMode(true); setError(''); }}
                      className="text-xs text-acc hover:text-acc-deep">
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2.5 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-acc focus:border-transparent transition"
                    placeholder="••••••••"
                    required
                  />
                </div>

                {error && (
                  <div className="bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad text-sm px-3 py-2.5 rounded-lg">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-acc-fill text-white py-2.5 rounded-lg text-sm font-medium hover:bg-acc-fill-h disabled:opacity-50 disabled:cursor-not-allowed transition mt-2"
                >
                  {loading ? t('login.loading') : t('login.submit')}
                </button>
              </form>

              <p className="text-center text-sm text-mut mt-6">
                {t('login.noAccount')}{' '}
                <button onClick={onSwitchToSignup} className="text-acc hover:text-acc-deep font-medium">
                  {t('login.signup')}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
