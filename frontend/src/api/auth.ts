import { request, ApiError } from './client';
import type { LoginPayload, RegisterPayload, UserView } from '../types/api';
import { sessionManager } from './sessionManager';

let pendingCurrentUser: { generation: number; promise: Promise<UserView> } | null = null;
sessionManager.registerCacheClear(() => { pendingCurrentUser = null; });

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
        skipSessionAbort: true,
      });
      return; // HTTP 200/204 from POST /api/auth/logout -> logout confirmed by server
    } catch {
      // POST logout returned error (401, 403 like CSRF rejection, network error, 500, etc.)
      // Perform control check GET /api/auth/me to verify whether session is actually terminated
    }

    let activeUser: UserView | null = null;
    try {
      activeUser = await request<UserView>('/api/auth/me', {
        method: 'GET',
        skipSessionAbort: true,
        skipGenerationCheck: true,
      });
    } catch (checkErr) {
      if (checkErr instanceof ApiError && (checkErr.status === 401 || checkErr.status === 403)) {
        // Control check confirms: server has no active authorized session
        return;
      }
      // Network error or other failure during control check -> logout cannot be confirmed
      throw new ApiError(
        0,
        'Не удалось завершить сеанс. Попробуйте ещё раз',
        'Шығу қатесі'
      );
    }

    if (activeUser && activeUser.id) {
      // Control check shows session is still active on server!
      throw new ApiError(
        403,
        'Не удалось завершить сеанс. Попробуйте ещё раз',
        'Шығу қатесі'
      );
    }
  },

  me: (): Promise<UserView> => {
    const generation = sessionManager.getGeneration();
    if (pendingCurrentUser?.generation === generation) return pendingCurrentUser.promise;

    // Share only an in-flight check; completed auth results are never cached.
    const promise = request<UserView>('/api/auth/me', {
      method: 'GET',
    });
    pendingCurrentUser = { generation, promise };
    const clearPending = () => {
      if (pendingCurrentUser?.promise === promise) pendingCurrentUser = null;
    };
    void promise.then(clearPending, clearPending);
    return promise;
  },

  changePassword: (currentPassword: string, newPassword: string): Promise<UserView> =>
    request<UserView>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  startRecovery: (identifier: string, channel: 'EMAIL' | 'SMS'): Promise<void> =>
    request<void>('/api/auth/recovery/start', {
      method: 'POST',
      body: JSON.stringify({ identifier, channel }),
    }),
  completeEmailRecovery: (token: string, newPassword: string): Promise<void> =>
    request<void>('/api/auth/recovery/email/complete', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),
  completeSmsRecovery: (identifier: string, code: string, newPassword: string): Promise<void> =>
    request<void>('/api/auth/recovery/sms/complete', {
      method: 'POST',
      body: JSON.stringify({ identifier, code, newPassword }),
    }),
};
