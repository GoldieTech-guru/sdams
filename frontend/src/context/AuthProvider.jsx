import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './auth-context';
import * as authApi from '../api/auth';
import { setCsrfToken, setUnauthorizedHandler } from '../api/client';

export default function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null });

  const startSession = useCallback(({ user, csrfToken }) => {
    setCsrfToken(csrfToken);
    setState({ status: 'authenticated', user });
  }, []);

  const clearSession = useCallback(() => {
    setCsrfToken(null);
    setState({ status: 'anonymous', user: null });
  }, []);

  // On first load (and after a page refresh), ask the server who we are.
  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((data) => {
        if (!cancelled) startSession(data);
      })
      .catch(() => {
        if (!cancelled) clearSession();
      });
    return () => {
      cancelled = true;
    };
  }, [startSession, clearSession]);

  // If any later request finds the session has ended, sign out locally.
  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const login = useCallback(
    async (credentials) => {
      const data = await authApi.login(credentials);
      startSession(data);
      return data.user;
    },
    [startSession],
  );

  const register = useCallback(
    async ({ fullName, email, password }) => {
      await authApi.register({ fullName, email, password });
      return login({ email, password });
    },
    [login],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({ ...state, login, register, logout }),
    [state, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}