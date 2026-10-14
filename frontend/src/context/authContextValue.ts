import { createContext } from 'react';
import type { UserView, LoginPayload, RegisterPayload } from '../types/api';

export interface AuthContextType {
  user: UserView | null;
  isLoading: boolean;
  error: string | null;
  restoreError: string | null;
  login: (payload: LoginPayload) => Promise<UserView>;
  register: (payload: RegisterPayload) => Promise<UserView>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  clearError: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
