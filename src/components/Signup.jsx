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
      <span className="font-semibold text-gray-900 text-base">BusinessClipping</span>
    </div>
  );
}

export default function Signup({ onSwitchToLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { t } = useTranslation();

  const handleSignup = async (e) => {
    e.preventDefault();
    setError(''); setSuccess(''); setLoading(true);
    if (password !== confirmPassword) { setError('Las contraseñas no coinciden'); setLoading(false); return; }
    try {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;

      // Crear plan Free trial y hora de sync por defecto
      if (data?.user?.id) {
        const userId = data.user.id;
        const now = new Date().toISOString();
        const trialEnd = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
        await Promise.all([
          supabase.from('user_plans').insert({
            user_id: userId,
            plan_id: 'free',
            status: 'trialing',
            trial_start_date: now,
            trial_end_date: trialEnd,
            current_period_start: now,
          }),
          supabase.from('user_sync_hours').insert({ user_id: userId, hour_utc: 7 }),
        ]);
      }

      setSuccess('¡Registro exitoso! Revisa tu email para confirmar tu cuenta.');
      setEmail(''); setPassword(''); setConfirmPassword('');
      setTimeout(() => onSwitchToLogin(), 2000);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex">
      {/* Panel izquierdo — solo desktop */}
      <div className="hidden lg:flex lg:w-1/2 bg-blue-600 flex-col justify-between p-12">
        <Logo />
        <div>
          <h2 className="text-3xl font-semibold text-white leading-snug mb-4">
            {t('signup.title')}
          </h2>
          <p className="text-blue-200 text-sm leading-relaxed">
            {t('signup.subtitle')}
          </p>
        </div>
        <p className="text-blue-300 text-xs">© 2026 BusinessClipping</p>
      </div>

      {/* Panel derecho — formulario */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-white">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-8"><Logo /></div>

          <h1 className="text-2xl font-semibold text-gray-900 mb-1">{t('signup.title')}</h1>
          <p className="text-sm text-gray-500 mb-8">{t('signup.subtitle')}</p>

          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('signup.email')}</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="tu@email.com" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('signup.password')}</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="••••••••" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('signup.confirmPassword', 'Confirm password')}</label>
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="••••••••" required />
            </div>

            {error && <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-lg">{error}</div>}
            {success && <div className="bg-green-50 border border-green-200 text-green-700 text-sm px-3 py-2.5 rounded-lg">{success}</div>}

            <button type="submit" disabled={loading}
              className="w-full bg-blue-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition mt-2">
              {loading ? t('signup.loading') : t('signup.submit')}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            {t('signup.hasAccount')}{' '}
            <button onClick={onSwitchToLogin} className="text-blue-600 hover:text-blue-700 font-medium">
              {t('signup.signin')}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
