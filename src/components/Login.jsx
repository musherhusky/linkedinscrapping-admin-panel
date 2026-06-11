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

  return (
    <div className="min-h-screen flex">
      {/* Panel izquierdo — solo desktop */}
      <div className="hidden lg:flex lg:w-1/2 bg-blue-600 flex-col justify-between p-12">
        <Logo />
        <div>
          <h2 className="text-3xl font-semibold text-white leading-snug mb-4">
            {t('login.tagline')}
          </h2>
          <p className="text-blue-200 text-sm leading-relaxed">
            {t('login.taglineSubtitle')}
          </p>
        </div>
        <p className="text-blue-300 text-xs">© 2026 BusinessClipping</p>
      </div>

      {/* Panel derecho — formulario */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-white">
        <div className="w-full max-w-sm">
          {/* Logo visible solo en mobile */}
          <div className="lg:hidden mb-8">
            <Logo />
          </div>

          <h1 className="text-2xl font-semibold text-gray-900 mb-1">{t('login.title')}</h1>
          <p className="text-sm text-gray-500 mb-8">{t('login.subtitle')}</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('login.email')}</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="tu@email.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('login.password')}</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-lg">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition mt-2"
            >
              {loading ? t('login.loading') : t('login.submit')}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            {t('login.noAccount')}{' '}
            <button onClick={onSwitchToSignup} className="text-blue-600 hover:text-blue-700 font-medium">
              {t('login.signup')}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
