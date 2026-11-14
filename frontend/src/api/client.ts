import type { ApiErrorResponse } from '../types/api';
import { sessionManager, SessionExpiredError, isSessionOrAbortError } from './sessionManager';

export class ApiError extends Error {
  status: number;
  errorTitle: string;
  code?: string;

  constructor(status: number, message: string, errorTitle: string = 'Қате', code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorTitle = errorTitle;
    this.code = code;
  }
}

// In-memory cached CSRF token
let cachedCsrfToken: string | null = null;
let csrfFetchingPromise: { generation: number; promise: Promise<string> } | null = null;
let csrfVersion = 0;
const AUTH_TIMEOUT_MS = 35_000;
const REQUEST_TIMEOUT_MS = 60_000;
const AI_TIMEOUT_MS = 110_000;

function requestTimeout(endpoint: string): { signal: AbortSignal; cancel: () => void } {
  const duration = endpoint.startsWith('/api/ai/') ? AI_TIMEOUT_MS
    : endpoint.startsWith('/api/auth/') ? AUTH_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
  if (typeof AbortSignal.timeout === 'function') {
    return { signal: AbortSignal.timeout(duration), cancel: () => {} };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException('The operation timed out', 'TimeoutError'));
  }, duration);
  return { signal: controller.signal, cancel: () => clearTimeout(timer) };
}

/**
 * Fetch fresh CSRF token from Spring Security endpoint
 */
export async function getCsrfToken(forceFresh = false): Promise<string> {
  if (forceFresh) invalidateCsrfToken();
  const generation = sessionManager.getGeneration();
  const version = csrfVersion;
  if (cachedCsrfToken && !forceFresh) {
    return cachedCsrfToken;
  }

  if (csrfFetchingPromise?.generation === generation) {
    return csrfFetchingPromise.promise;
  }

  const promise = (async () => {
    const timeout = requestTimeout('/api/auth/csrf');
    const combined = mergeSignals(sessionManager.getAbortSignal(), timeout.signal);
    try {
      const response = await fetch('/api/auth/csrf', {
        method: 'GET',
        credentials: 'include',
        signal: combined.signal,
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch CSRF token: ${response.status}`);
      }

      const data = (await response.json()) as { token: string };
      if (!sessionManager.isCurrentGeneration(generation) || version !== csrfVersion) {
        throw new SessionExpiredError('CSRF token belongs to an old session');
      }
      cachedCsrfToken = data.token;
      return data.token;
    } catch (err) {
      if (!isSessionOrAbortError(err)) console.error('Error obtaining CSRF token:', err);
      if (timeout.signal.aborted || (err instanceof Error && err.name === 'TimeoutError')) {
        throw new ApiError(0, 'Сервер ұзақ жауап берді. Қайта байқап көріңіз.', 'Байланыс қатесі');
      }
      throw err;
    } finally {
      combined.dispose();
      timeout.cancel();
    }
  })();

  csrfFetchingPromise = { generation, promise };
  const clearPending = () => {
    if (csrfFetchingPromise?.promise === promise) csrfFetchingPromise = null;
  };
  void promise.then(clearPending, clearPending);
  return promise;
}

/**
 * Reset cached CSRF token (e.g. on logout or when invalid)
 */
export function invalidateCsrfToken() {
  cachedCsrfToken = null;
  csrfFetchingPromise = null;
  csrfVersion += 1;
}

// Automatically clear CSRF token when session changes
sessionManager.registerCacheClear(invalidateCsrfToken);

export interface RequestOptions extends RequestInit {
  isRetry?: boolean;
  skipSessionAbort?: boolean;
  skipGenerationCheck?: boolean;
}

function mergeSignals(...signals: Array<AbortSignal | undefined | null>): {
  signal: AbortSignal;
  dispose: () => void;
} {
  const activeSignals = signals.filter((signal): signal is AbortSignal => !!signal);
  if (activeSignals.length === 1) return { signal: activeSignals[0], dispose: () => {} };
  if (typeof AbortSignal.any === 'function') {
    return { signal: AbortSignal.any(activeSignals), dispose: () => {} };
  }
  const controller = new AbortController();
  const listeners = activeSignals.map((signal) => {
    const onAbort = () => {
      controller.abort(signal.reason);
      dispose();
    };
    return { signal, onAbort };
  });
  const dispose = () => {
    for (const { signal, onAbort } of listeners) signal.removeEventListener('abort', onAbort);
  };
  const alreadyAborted = activeSignals.find((signal) => signal.aborted);
  if (alreadyAborted) {
    controller.abort(alreadyAborted.reason);
  } else {
    for (const { signal, onAbort } of listeners) signal.addEventListener('abort', onAbort, { once: true });
  }
  return { signal: controller.signal, dispose };
}

/**
 * Centralized API requester with automatic CSRF token management, session generation check, and error handling
 */
export async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const requestGen = sessionManager.getGeneration();
  const assertCurrentSession = () => {
    if (!options.skipGenerationCheck && !sessionManager.isCurrentGeneration(requestGen)) {
      throw new SessionExpiredError('Request discarded because session changed');
    }
  };
  const method = (options.method || 'GET').toUpperCase();
  const requiresCsrf = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (requiresCsrf) {
    const csrf = await getCsrfToken();
    headers['X-CSRF-TOKEN'] = csrf;
  }

  if (options.body && typeof options.body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  // Awaiting a cached CSRF token still yields: never send an old account's write
  // using the cookies or abort signal of a newly signed-in account.
  assertCurrentSession();

  const timeout = requestTimeout(endpoint);
  const combined = mergeSignals(
    timeout.signal, options.signal,
    options.skipSessionAbort ? undefined : sessionManager.getAbortSignal(),
  );

  try {
    const response = await fetch(endpoint, {
      ...options,
      method,
      headers,
      signal: combined.signal,
      credentials: 'include', // Ensure HttpOnly session cookies are transmitted
    });

    // Check generation immediately after response
    assertCurrentSession();

    if (response.status === 204) {
      return {} as T;
    }

    const contentType = response.headers.get('content-type');
    const isJson = contentType && contentType.includes('application/json');

    if (!response.ok) {
      let errorMessage = 'Серверде қате орын алды';
      let errorTitle = 'Қате';
      let errorCode: string | undefined;

      if (isJson) {
        try {
          const errorData = (await response.json()) as ApiErrorResponse;
          errorMessage = errorData.message || errorMessage;
          errorTitle = errorData.error || errorTitle;
          errorCode = errorData.code;
        } catch {
          // keep fallback
        }
      }

      // Headers can arrive before the body. An older response must not retry a
      // write or expire the current account while its error body was streaming.
      assertCurrentSession();

      // Retry only a rejected CSRF check; never replay a forbidden write.
      if (response.status === 403 && requiresCsrf && !options.isRetry &&
          (errorCode === 'CSRF_INVALID' || errorMessage === 'Invalid CSRF token')) {
        invalidateCsrfToken();
        await getCsrfToken(true);
        assertCurrentSession();
        return request<T>(endpoint, { ...options, isRetry: true });
      }

      const publicAuth = endpoint === '/api/auth/login' || endpoint === '/api/auth/register'
        || endpoint.startsWith('/api/auth/recovery/');
      if (response.status === 401 && !publicAuth && sessionManager.isCurrentGeneration(requestGen)
          && sessionManager.getUserIdentity()) {
        sessionManager.expireSession();
        if (endpoint !== '/api/auth/logout' && !options.skipGenerationCheck) {
          throw new SessionExpiredError();
        }
      }

      // Map common status codes to human-readable text
      if (response.status === 401) {
        errorMessage = publicAuth ? 'Логин немесе құпия сөз қате енгізілді' : 'Сессия аяқталды. Қайта кіріңіз.';
        errorTitle = 'Кіру қатесі';
      } else if (response.status === 403) {
        if (!errorMessage || errorMessage === 'Access denied') {
          errorMessage = 'Бұл әрекетті орындауға рұқсат жоқ немесе сессия аяқталды';
        }
        errorTitle = 'Рұқсат жоқ';
      } else if (response.status === 404) {
        errorMessage = 'Сұралған ақпарат табылмады';
        errorTitle = 'Табылмады';
      } else if (response.status === 409) {
        if (errorMessage === 'Request conflicts with existing data' || errorMessage === 'Conflict') {
          errorMessage = 'Бұл деректер жүйеде тіркелген немесе қайшылық туындады';
        }
        errorTitle = 'Қайшылық';
      }

      throw new ApiError(response.status, errorMessage, errorTitle, errorCode);
    }

    const data = isJson ? await response.json() : await response.text();
    assertCurrentSession();
    return data as T;
  } catch (error) {
    assertCurrentSession();
    if (error instanceof ApiError || error instanceof SessionExpiredError) {
      throw error;
    }
    if (timeout.signal.aborted || (error instanceof Error && error.name === 'TimeoutError')) {
      throw new ApiError(0, 'Сервер ұзақ жауап берді. Қайта байқап көріңіз.', 'Байланыс қатесі');
    }
    if (isSessionOrAbortError(error)) {
      throw error;
    }
    // Network errors, connection refused, offline
    throw new ApiError(
      0,
      'Интернет немесе сервермен байланыс жоқ. Қосылымды тексеріңіз.',
      'Байланыс қатесі'
    );
  } finally {
    combined.dispose();
    timeout.cancel();
  }
}
