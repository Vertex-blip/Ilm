import type { UserView } from '../types/api';

export class SessionExpiredError extends Error {
  constructor(message: string = 'Session expired or request discarded due to session change') {
    super(message);
    this.name = 'SessionExpiredError';
  }
}

export function isSessionOrAbortError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof SessionExpiredError) return true;
  if (err instanceof Error && (err.name === 'AbortError' || err.message?.includes('aborted') || err.message?.includes('Session expired'))) {
    return true;
  }
  if (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'AbortError') {
    return true;
  }
  return false;
}

export function formatUserIdentity(user: UserView | null | undefined): string | null {
  if (!user || !user.id) return null;
  return `${user.id}:${user.role}:${user.email}`;
}

type CacheClearCallback = () => void;

class SessionManager {
  private generation: number = 1;
  private currentUserIdentity: string | null = null;
  private abortController: AbortController = new AbortController();
  private cacheClearListeners: Set<CacheClearCallback> = new Set();
  private expiryListeners: Set<CacheClearCallback> = new Set();

  onExpired(callback: CacheClearCallback): () => void {
    this.expiryListeners.add(callback);
    return () => { this.expiryListeners.delete(callback); };
  }

  expireSession(): void {
    this.advanceGeneration(null);
    this.expiryListeners.forEach((callback) => callback());
  }

  /**
   * Get current monotonic session generation counter
   */
  getGeneration(): number {
    return this.generation;
  }

  /**
   * Check if given generation is still active
   */
  isCurrentGeneration(gen: number): boolean {
    return this.generation === gen;
  }

  /**
   * Get current user identity string (e.g. "12:TEACHER:user@example.com")
   */
  getUserIdentity(): string | null {
    return this.currentUserIdentity;
  }

  /**
   * Get the AbortSignal linked to the current active session
   */
  getAbortSignal(): AbortSignal {
    return this.abortController.signal;
  }

  /**
   * Register a cache or state invalidator to be called on session changes
   */
  registerCacheClear(cb: CacheClearCallback): () => void {
    this.cacheClearListeners.add(cb);
    return () => {
      this.cacheClearListeners.delete(cb);
    };
  }

  /**
   * Increment generation, abort all active in-flight requests, and clear all caches
   */
  advanceGeneration(newUserIdentity: string | null = null): number {
    this.generation += 1;
    this.currentUserIdentity = newUserIdentity;

    // Abort pending requests from the old session
    try {
      this.abortController.abort();
    } catch {
      // Ignore abort errors
    }
    this.abortController = new AbortController();

    // Clear all registered caches
    this.cacheClearListeners.forEach((callback) => {
      try {
        callback();
      } catch (err) {
        console.error('Error during cache invalidation:', err);
      }
    });

    return this.generation;
  }

  /**
   * Explicitly notify that a user has logged in
   */
  onLogin(user: UserView): void {
    const newIdentity = formatUserIdentity(user);
    this.advanceGeneration(newIdentity);
  }

  /**
   * Explicitly notify that logout succeeded
   */
  onLogout(): void {
    this.advanceGeneration(null);
  }

  /**
   * Sync active session identity with user returned from me()
   */
  syncUser(user: UserView | null): void {
    const newIdentity = formatUserIdentity(user);
    if (this.currentUserIdentity !== newIdentity) {
      this.advanceGeneration(newIdentity);
    }
  }

  /**
   * Reset session completely
   */
  resetSession(): void {
    this.advanceGeneration(null);
  }
}

export const sessionManager = new SessionManager();
