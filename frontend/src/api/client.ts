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
let csrfFetchingPromise: Promise<string> | null = null;

/**
 * Fetch fresh CSRF token from Spring Security endpoint
 */
export async function getCsrfToken(forceFresh = false): Promise<string> {
  if (cachedCsrfToken && !forceFresh) {
    return cachedCsrfToken;
  }

  if (csrfFetchingPromise && !forceFresh) {
    return csrfFetchingPromise;
  }

  csrfFetchingPromise = (async () => {
    try {
      const response = await fetch('/api/auth/csrf', {
        method: 'GET',
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch CSRF token: ${response.status}`);
      }

      const data = (await response.json()) as { token: string };
      cachedCsrfToken = data.token;
      return data.token;
    } catch (err) {
      console.error('Error obtaining CSRF token:', err);
      throw err;
    } finally {
      csrfFetchingPromise = null;
    }
  })();

  return csrfFetchingPromise;
}

/**
 * Reset cached CSRF token (e.g. on logout or when invalid)
 */
export function invalidateCsrfToken() {
  cachedCsrfToken = null;
}

// Automatically clear CSRF token when session changes
sessionManager.registerCacheClear(invalidateCsrfToken);

export interface RequestOptions extends RequestInit {
  isRetry?: boolean;
  skipSessionAbort?: boolean;
  skipGenerationCheck?: boolean;
}

function mergeSignals(sig1: AbortSignal, sig2?: AbortSignal | null): AbortSignal {
  if (!sig2) return sig1;
  if (typeof AbortSignal.any === 'function') {
    return AbortSignal.any([sig1, sig2]);
  }
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (sig1.aborted || sig2.aborted) {
    controller.abort();
    return controller.signal;
  }
  sig1.addEventListener('abort', onAbort, { once: true });
  sig2.addEventListener('abort', onAbort, { once: true });
  return controller.signal;
}

/**
 * Centralized API requester with automatic CSRF token management, session generation check, and error handling
 */
export async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const requestGen = sessionManager.getGeneration();
  const method = (options.method || 'GET').toUpperCase();
  const requiresCsrf = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (requiresCsrf) {
    try {
      const csrf = await getCsrfToken();
      headers['X-CSRF-TOKEN'] = csrf;
    } catch {
      // Proceed; backend will reject if token is absent
    }
  }

  if (options.body && typeof options.body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let signal = options.signal;
  if (!options.skipSessionAbort) {
    signal = mergeSignals(sessionManager.getAbortSignal(), options.signal);
  }

  try {
    const response = await fetch(endpoint, {
      ...options,
      method,
      headers,
      signal,
      credentials: 'include', // Ensure HttpOnly session cookies are transmitted
    });

    // Check generation immediately after response
    if (!options.skipGenerationCheck && !sessionManager.isCurrentGeneration(requestGen)) {
      throw new SessionExpiredError('Request discarded because session changed');
    }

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

      // Retry only a rejected CSRF check; never replay a forbidden write.
      if (response.status === 403 && requiresCsrf && !options.isRetry &&
          (errorCode === 'CSRF_INVALID' || errorMessage === 'Invalid CSRF token')) {
        invalidateCsrfToken();
        await getCsrfToken(true);
        return request<T>(endpoint, { ...options, isRetry: true });
      }

      const publicAuth = endpoint === '/api/auth/login' || endpoint === '/api/auth/register';
      if (response.status === 401 && !publicAuth && sessionManager.getUserIdentity()) {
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

    // Verify generation again before parsing data
    if (!options.skipGenerationCheck && !sessionManager.isCurrentGeneration(requestGen)) {
      throw new SessionExpiredError('Request discarded because session changed');
    }

    if (isJson) {
      return (await response.json()) as T;
    }

    return (await response.text()) as unknown as T;
  } catch (error) {
    if (error instanceof ApiError || error instanceof SessionExpiredError) {
      throw error;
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
  }
}
