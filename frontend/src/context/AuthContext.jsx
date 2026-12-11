import { useCallback, useEffect, useMemo, useState } from 'react';
import { SESSION_STORAGE_KEY, UNAUTHORIZED_EVENT } from '../constants/auth';
import { getStoredSession } from '../services/api';
import { loginRequest, registerRequest } from '../services/authService';
import { AuthContext } from './authContextInstance';

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(() => getStoredSession());

  const persistSession = useCallback((nextSession) => {
    if (nextSession?.token && nextSession?.user) {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
      setSession(nextSession);
    } else {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      setSession(null);
    }
  }, []);

  const logout = useCallback(() => {
    persistSession(null);
  }, [persistSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      setSession(null);
    };

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await loginRequest(credentials);
      persistSession({ token: data.token, user: data.user });
      return data;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload) => {
      const data = await registerRequest(payload);
      persistSession({ token: data.token, user: data.user });
      return data;
    },
    [persistSession]
  );

  const value = useMemo(
    () => ({
      user: session?.user || null,
      token: session?.token || null,
      isAuthenticated: Boolean(session?.token && session?.user),
      isAdmin: session?.user?.role === 'admin',
      login,
      register,
      logout,
    }),
    [session, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
