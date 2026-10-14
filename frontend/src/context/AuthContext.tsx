import React, { useState, useEffect, useCallback } from 'react';
import type { UserView, LoginPayload, RegisterPayload } from '../types/api';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { sessionManager, isSessionOrAbortError } from '../api/sessionManager';
import { AuthContext } from './authContextValue';
import { restoreSession } from './restoreSession';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserView | null>(null);
  const [expectsSession] = useState(() => {
    try { return localStorage.getItem('ilm-session-hint') === '1'; } catch { return false; }
  });
  const [isLoading, setIsLoading] = useState(expectsSession);
  const [error, setError] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  useEffect(() => {
    if (!expectsSession || !isLoading || user) return;
    // Keep the live check running while giving a slow connection a way forward.
    const timer = setTimeout(() => {
      setRestoreError('Серверге қосылу ұзаққа созылды. Жауап келгенде автоматты түрде ашылады.');
      setIsLoading(false);
    }, 6_000);
    return () => clearTimeout(timer);
  }, [expectsSession, isLoading, user]);

  const refreshUser = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setRestoreError(null);
    const requestGen = sessionManager.getGeneration();
    try {
      const currentUser = await authApi.me();
      // Guard against race conditions and late responses after logout/user change
      if (!sessionManager.isCurrentGeneration(requestGen)) {
        return;
      }
      sessionManager.syncUser(currentUser);
      setUser(currentUser);
      setRestoreError(null);
      try { localStorage.setItem('ilm-session-hint', '1'); } catch { /* storage unavailable */ }
      setIsLoading(false);
    } catch (err) {
      if (!sessionManager.isCurrentGeneration(requestGen) || isSessionOrAbortError(err)) {
        return;
      }
      if (err instanceof ApiError) {
        // 401/403 means user is simply not logged in
        if (err.status === 401 || err.status === 403) {
          sessionManager.syncUser(null);
          setUser(null);
          setRestoreError(null);
          try { localStorage.removeItem('ilm-session-hint'); } catch { /* storage unavailable */ }
          setIsLoading(false);
        } else {
          setError(err.message);
          if (expectsSession) setRestoreError(err.message);
        }
      } else {
        sessionManager.syncUser(null);
        setUser(null);
        setIsLoading(false);
      }
    } finally {
      if (sessionManager.isCurrentGeneration(requestGen)) {
        setIsLoading(false);
      }
    }
  }, [expectsSession]);

  useEffect(() => sessionManager.onExpired(() => {
    setUser(null);
    setError(null);
    setRestoreError(null);
    setIsLoading(false);
    try { localStorage.removeItem('ilm-session-hint'); } catch { /* storage unavailable */ }
  }), []);

  useEffect(() => {
    let active = true;
    void restoreSession().then((result) => {
      if (!active || result.status === 'ignored') return;
      if (result.status === 'authenticated') {
        setUser(result.user);
        setRestoreError(null);
        try { localStorage.setItem('ilm-session-hint', '1'); } catch { /* storage unavailable */ }
      }
      if (result.status === 'anonymous') {
        setUser(null);
        setRestoreError(null);
        try { localStorage.removeItem('ilm-session-hint'); } catch { /* storage unavailable */ }
      }
      if (result.status === 'error') {
        setError(result.message);
        if (expectsSession) setRestoreError(result.message);
      }
      setIsLoading(false);
    });
    return () => { active = false; };
  }, [expectsSession]);

  const login = async (payload: LoginPayload): Promise<UserView> => {
    setError(null);
    try {
      const loggedInUser = await authApi.login(payload);
      sessionManager.onLogin(loggedInUser);
      setUser(loggedInUser);
      setRestoreError(null);
      try { localStorage.setItem('ilm-session-hint', '1'); } catch { /* storage unavailable */ }
      return loggedInUser;
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Жүйеге кіру кезінде қате орын алды');
      }
      throw err;
    }
  };

  const register = async (payload: RegisterPayload): Promise<UserView> => {
    setError(null);
    try {
      const newUser = await authApi.register(payload);
      // Backend automatically sets new registrations to status PENDING
      sessionManager.onLogin(newUser);
      setUser(newUser);
      setRestoreError(null);
      try { localStorage.setItem('ilm-session-hint', '1'); } catch { /* storage unavailable */ }
      return newUser;
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Тіркелу кезінде қате орын алды');
      }
      throw err;
    }
  };

  const logout = async (): Promise<void> => {
    setError(null);
    try {
      // 1. First server must confirm session termination
      await authApi.logout();

      // 2. Server confirmed logout: advance generation, abort requests, clear all caches
      sessionManager.onLogout();
      setUser(null);
      setError(null);
      setRestoreError(null);
      try { localStorage.removeItem('ilm-session-hint'); } catch { /* storage unavailable */ }
    } catch (err) {
      // 3. If logout is not confirmed, DO NOT pretend logout succeeded
      console.error('Logout error:', err);
      const message =
        err instanceof ApiError
          ? err.message
          : 'Жүйеден шығу мүмкін болмады. Интернет немесе сервермен байланысты тексеріңіз.';
      setError(message);
      throw err;
    }
  };

  const clearError = () => {
    setError(null);
    setRestoreError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        error,
        restoreError,
        login,
        register,
        logout,
        refreshUser,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
