'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getCurrentUser } from '@/lib/auth/session';
import type { AuthState, AuthUser } from '@/types';

interface AuthContextValue extends AuthState {
  refresh: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const initialState: AuthState = { status: 'loading', user: null, error: null };

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(initialState);

  const refresh = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', error: null }));
    try {
      const user = await getCurrentUser();
      setState({ status: user ? 'authenticated' : 'unauthenticated', user, error: null });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to verify session.';
      setState({ status: 'unauthenticated', user: null, error: message });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      refresh,
      setUser: (user) => setState({ status: user ? 'authenticated' : 'unauthenticated', user, error: null }),
    }),
    [state, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function useOptionalAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  // Safe fallback for components rendered outside provider during tests/composition.
  return (
    ctx ?? {
      ...initialState,
      status: 'unauthenticated',
      refresh: async () => undefined,
      setUser: () => undefined,
    }
  );
}
