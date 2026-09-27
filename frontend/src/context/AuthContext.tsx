import React, { useState, useEffect, useCallback } from 'react';
import type { UserView, LoginPayload, RegisterPayload } from '../types/api';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { sessionManager, isSessionOrAbortError } from '../api/sessionManager';
import { AuthContext } from './authContextValue';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserView | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const requestGen = sessionManager.getGeneration();
    try {
      const currentUser = await authApi.me();
      // Guard against race conditions and late responses after logout/user change
      if (!sessionManager.isCurrentGeneration(requestGen)) {
        return;
      }
      sessionManager.syncUser(currentUser);
      setUser(currentUser);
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
          setIsLoading(false);
        } else {
          setError(err.message);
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
  }, []);

  useEffect(() => sessionManager.onExpired(() => {
    setUser(null);
    setError(null);
    setIsLoading(false);
  }), []);

  useEffect(() => {
    let active = true;
    const requestGen = sessionManager.getGeneration();
    authApi.me().then((currentUser) => {
      if (!active || !sessionManager.isCurrentGeneration(requestGen)) return;
      sessionManager.syncUser(currentUser);
      setUser(currentUser);
    }).catch((err: unknown) => {
      if (!active || !sessionManager.isCurrentGeneration(requestGen) || isSessionOrAbortError(err)) return;
      if (err instanceof ApiError && err.status !== 401 && err.status !== 403) {
        setError(err.message);
        return;
      }
      sessionManager.syncUser(null);
      setUser(null);
    }).finally(() => {
      if (active && sessionManager.isCurrentGeneration(requestGen)) setIsLoading(false);
    });
    return () => { active = false; };
  }, []);

  const login = async (payload: LoginPayload): Promise<UserView> => {
    setError(null);
    try {
      const loggedInUser = await authApi.login(payload);
      sessionManager.onLogin(loggedInUser);
      setUser(loggedInUser);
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

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        error,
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
