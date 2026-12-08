import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { AuthContext, useAuth } from './AuthContext';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const loadSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (!isMounted) return;
      setSession(data.session);
      setLoading(false);
    };

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!isMounted) return;
      setSession(newSession);
      if (event === 'PASSWORD_RECOVERY' && window.location.pathname !== '/reset-password') {
        window.location.replace('/reset-password');
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ session, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function AuthLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--ink)]">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-6 py-8 shadow-lg backdrop-blur-sm">
        <Loader2 className="h-10 w-10 animate-spin text-[var(--brand)]" />
        <p className="text-sm font-medium">Checking authentication…</p>
      </div>
    </div>
  );
}

export function RequireAuth({ children }) {
  const { session, loading } = useAuth();

  if (loading) {
    return <AuthLoader />;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export function RedirectIfAuthenticated({ children }) {
  const { session, loading } = useAuth();

  if (loading) {
    return <AuthLoader />;
  }

  if (session) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
