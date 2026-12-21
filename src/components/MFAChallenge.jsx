import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export default function MFAChallenge({ onCancel }) {
  const [code, setCode] = useState('');
  const [factorId, setFactorId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.auth.mfa.listFactors().then(({ data }) => {
      const totp = data?.totp?.[0];
      if (totp) setFactorId(totp.id);
    });
  }, []);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!factorId) return;
    setLoading(true);
    setError('');
    try {
      const { data: challenge } = await supabase.auth.mfa.challenge({ factorId });
      const { error } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: code.replace(/\s/g, ''),
      });
      if (error) throw error;
      // Session upgrades automatically — App.jsx catches onAuthStateChange
    } catch (err) {
      setError('Código incorrecto. Inténtalo de nuevo.');
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-panel px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-acc-fill flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-ink">Verificación en dos pasos</h1>
          <p className="text-sm text-mut mt-1">Introduce el código de tu aplicación de autenticación</p>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          <input
            type="text"
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="000 000"
            maxLength={7}
            className="w-full px-3 py-3 border border-line rounded-lg text-center text-2xl font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-acc focus:border-transparent transition bg-panel text-ink"
            autoFocus
            required
          />

          {error && (
            <div className="bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad text-sm px-3 py-2.5 rounded-lg text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !factorId || code.replace(/\s/g, '').length < 6}
            className="w-full bg-acc-fill text-white py-2.5 rounded-lg text-sm font-medium hover:bg-acc-fill-h disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {loading ? 'Verificando…' : 'Verificar'}
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="w-full text-sm text-mut hover:text-ink transition text-center py-1"
          >
            Cancelar y cerrar sesión
          </button>
        </form>
      </div>
    </div>
  );
}
