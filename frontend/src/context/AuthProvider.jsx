import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './auth-context';
import * as authApi from '../api/auth';
import { setCsrfToken, setUnauthorizedHandler } from '../api/client';

export default function AuthProvider({ children }) {
  // justSignedIn: the person has just submitted a sign-in or register form. It lets the
  // sign-in pages forward them to their dashboard once, without ever silently signing
  // anybody in when they come back to those pages later.
  const [state, setState] = useState({ status: 'loading', user: null, justSignedIn: false });

  const startSession = useCallback(({ user, csrfToken }, justSignedIn = false) => {
    setCsrfToken(csrfToken);
    setState({ status: 'authenticated', user, justSignedIn });
  }, []);

  const clearSession = useCallback(() => {
    setCsrfToken(null);
    setState({ status: 'anonymous', user: null, justSignedIn: false });
  }, []);

  // Called once the dashboard has appeared, so the sign-in pages stop forwarding.
  const acknowledgeSignIn = useCallback(() => {
    setState((current) => (current.justSignedIn ? { ...current, justSignedIn: false } : current));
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
      startSession(data, true);
      return data.user;
    },
    [startSession],
  );

  const register = useCallback(
    async ({ fullName, email, password }) => {
      await authApi.register({ fullName, email, password });
      return login({ email, password, portal: 'applicant' });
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
    () => ({ ...state, login, register, logout, acknowledgeSignIn }),
    [state, login, register, logout, acknowledgeSignIn],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}