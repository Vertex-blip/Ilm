import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { isSessionOrAbortError, sessionManager } from '../api/sessionManager';
import type { UserView } from '../types/api';

export type RestoreSessionResult =
  | { status: 'authenticated'; user: UserView }
  | { status: 'anonymous' }
  | { status: 'error'; message: string }
  | { status: 'ignored' };

let pendingRestoration: { generation: number; promise: Promise<RestoreSessionResult> } | null = null;
sessionManager.registerCacheClear(() => { pendingRestoration = null; });

export function restoreSession(): Promise<RestoreSessionResult> {
  const generation = sessionManager.getGeneration();
  if (pendingRestoration?.generation === generation) return pendingRestoration.promise;

  // Repeated mounts must share identity synchronization as well as the request.
  const promise = restoreSessionForGeneration(generation);
  pendingRestoration = { generation, promise };
  const clearPending = () => {
    if (pendingRestoration?.promise === promise) pendingRestoration = null;
  };
  void promise.then(clearPending, clearPending);
  return promise;
}

async function restoreSessionForGeneration(generation: number): Promise<RestoreSessionResult> {
  try {
    const user = await authApi.me();
    if (!sessionManager.isCurrentGeneration(generation)) return { status: 'ignored' };
    sessionManager.syncUser(user);
    return { status: 'authenticated', user };
  } catch (error) {
    if (!sessionManager.isCurrentGeneration(generation) || isSessionOrAbortError(error)) {
      return { status: 'ignored' };
    }
    if (error instanceof ApiError && error.status !== 401 && error.status !== 403) {
      return { status: 'error', message: error.message };
    }
    sessionManager.syncUser(null);
    return { status: 'anonymous' };
  }
}
