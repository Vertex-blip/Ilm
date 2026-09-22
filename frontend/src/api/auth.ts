import { request, invalidateCsrfToken } from './client';
import type { LoginPayload, RegisterPayload, UserView } from '../types/api';

export const authApi = {
  login: async (payload: LoginPayload): Promise<UserView> => {
    return request<UserView>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  register: async (payload: RegisterPayload): Promise<UserView> => {
    return request<UserView>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout: async (): Promise<void> => {
    try {
      await request<void>('/api/auth/logout', {
        method: 'POST',
      });
    } finally {
      invalidateCsrfToken();
    }
  },

  me: async (): Promise<UserView> => {
    return request<UserView>('/api/auth/me', {
      method: 'GET',
    });
  },
  changePassword: (currentPassword: string, newPassword: string): Promise<UserView> =>
    request<UserView>('/api/auth/change-password', {
      method: 'POST', body: JSON.stringify({ currentPassword, newPassword }),
    }),
};
