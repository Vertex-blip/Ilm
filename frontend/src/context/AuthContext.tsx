import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { UserView, LoginPayload, RegisterPayload } from '../types/api';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';

interface AuthContextType {
  user: UserView | null;
  isLoading: boolean;
  error: string | null;
  login: (payload: LoginPayload) => Promise<UserView>;
  register: (payload: RegisterPayload) => Promise<UserView>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserView | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const currentUser = await authApi.me();
      setUser(currentUser);
    } catch (err) {
      if (err instanceof ApiError) {
        // 401/403 means user is simply not logged in
        if (err.status === 401 || err.status === 403) {
          setUser(null);
        } else {
          setError(err.message);
        }
      } else {
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (payload: LoginPayload): Promise<UserView> => {
    setError(null);
    try {
      const loggedInUser = await authApi.login(payload);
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
    try {
      await authApi.logout();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setUser(null);
      setError(null);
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

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
