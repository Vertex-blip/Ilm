import { request } from './client';
import type { RequestOptions } from './client';
import { sessionManager, SessionExpiredError } from './sessionManager';

interface CachedRead {
  data: unknown;
  expiresAt: number;
}

interface PendingRead {
  promise: Promise<unknown>;
  controller: AbortController;
}

const CACHE_TTL_MS = 30_000;
const MAX_CACHED_READS = 100;
const cachedReads = new Map<string, CachedRead>();
const pendingReads = new Map<string, PendingRead>();
let cacheVersion = 0;

export function invalidateReadCache(): void {
  cacheVersion += 1;
  cachedReads.clear();
  for (const pending of pendingReads.values()) pending.controller.abort();
  pendingReads.clear();
}

sessionManager.registerCacheClear(invalidateReadCache);

/** Short-lived display data only; auth/session/permission checks always use request directly. */
export function getCachedData<T>(endpoint: string): Promise<T> {
  const identity = sessionManager.getUserIdentity();
  if (!identity) return request<T>(endpoint);

  const generation = sessionManager.getGeneration();
  const version = cacheVersion;
  const key = `${generation}:${identity}:${endpoint}`;
  const cached = cachedReads.get(key);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.data as T);
  const pending = pendingReads.get(key);
  if (pending) return pending.promise as Promise<T>;

  const controller = new AbortController();
  const promise = request<T>(endpoint, { signal: controller.signal }).then((data) => {
    if (cacheVersion !== version || !sessionManager.isCurrentGeneration(generation)
      || sessionManager.getUserIdentity() !== identity) {
      throw new SessionExpiredError('Display data changed while the request was pending');
    }
    for (const [oldKey, entry] of cachedReads) {
      if (entry.expiresAt <= Date.now()) cachedReads.delete(oldKey);
    }
    if (cachedReads.size >= MAX_CACHED_READS) {
      const oldestKey = cachedReads.keys().next().value;
      if (oldestKey !== undefined) cachedReads.delete(oldestKey);
    }
    cachedReads.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
    return data;
  });
  pendingReads.set(key, { promise, controller });
  const clearPending = () => {
    if (pendingReads.get(key)?.promise === promise) pendingReads.delete(key);
  };
  void promise.then(clearPending, clearPending);
  return promise;
}

export async function writeData<T>(endpoint: string, options: RequestOptions): Promise<T> {
  try {
    return await request<T>(endpoint, options);
  } finally {
    // A disconnected response may still have committed; never reuse pre-write display data.
    invalidateReadCache();
  }
}
