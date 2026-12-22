import { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import Login from './components/Login';
import Signup from './components/Signup';
import Dashboard from './components/Dashboard';
import MFAChallenge from './components/MFAChallenge';
import ResetPassword from './components/ResetPassword';

const BROWSER_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

export default function App() {
  const [session, setSession] = useState(null);
  const [isSignup, setIsSignup] = useState(false);
  const [loading, setLoading] = useState(true);
  const [needsMFA, setNeedsMFA] = useState(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  // Guardar timezone del usuario silenciosamente al autenticarse
  useEffect(() => {
    if (!session?.user?.id) return;
    supabase.from('user_settings')
      .upsert({ user_id: session.user.id, timezone: BROWSER_TZ }, { onConflict: 'user_id' });
  }, [session?.user?.id]);

  useEffect(() => {
    async function checkSession(s) {
      if (!s) { setNeedsMFA(false); return; }
      const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      setNeedsMFA(
        data?.nextLevel === 'aal2' && data?.currentLevel !== 'aal2'
      );
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      checkSession(session).finally(() => setLoading(false));
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        setSession(session);
        return;
      }
      setSession(session);
      checkSession(session);
    });

    return () => subscription?.unsubscribe();
  }, []);

  const handleCancelMFA = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return isSignup ? (
      <Signup onSwitchToLogin={() => setIsSignup(false)} />
    ) : (
      <Login onSwitchToSignup={() => setIsSignup(true)} />
    );
  }

  if (isPasswordRecovery) {
    return <ResetPassword onDone={() => setIsPasswordRecovery(false)} />;
  }

  if (needsMFA) {
    return <MFAChallenge onCancel={handleCancelMFA} />;
  }

  return <Dashboard session={session} timezone={BROWSER_TZ} />;
}
