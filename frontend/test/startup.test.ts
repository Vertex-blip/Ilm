import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { authApi } from '../src/api/auth';
import { ApiError, getCsrfToken } from '../src/api/client';
import { sessionManager, SessionExpiredError } from '../src/api/sessionManager';
import { restoreSession } from '../src/context/restoreSession';
import type { UserView } from '../src/types/api';

const teacher: UserView = {
  id: 1, email: 'teacher@example.com', fullName: 'Teacher', role: 'TEACHER',
  status: 'ACTIVE', mustChangePassword: false, createdAt: '', updatedAt: '',
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json' },
});
const abortableFetch: typeof fetch = async (_url, options) => new Promise<Response>((_resolve, reject) => {
  const signal = options?.signal;
  if (signal?.aborted) reject(signal.reason);
  else signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
});

describe('Fast and safe session startup', () => {
  let originalFetch: typeof fetch;
  beforeEach(() => {
    originalFetch = globalThis.fetch;
    sessionManager.resetSession();
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    sessionManager.resetSession();
  });

  it('concurrent auth checks share one request, and completed checks always revalidate', async () => {
    let calls = 0;
    let resolve!: (response: Response) => void;
    globalThis.fetch = (() => {
      calls += 1;
      return calls === 1 ? new Promise<Response>((done) => { resolve = done; })
        : Promise.resolve(json(teacher));
    }) as typeof fetch;
    const first = authApi.me();
    const second = authApi.me();
    assert.equal(first, second);
    assert.equal(calls, 1);
    resolve(json(teacher));
    assert.deepEqual(await first, teacher);
    assert.deepEqual(await second, teacher);
    await authApi.me();
    assert.equal(calls, 2);
  });

  it('repeated startup mounts share identity synchronization and both settle authenticated', async () => {
    let calls = 0;
    let resolve!: (response: Response) => void;
    globalThis.fetch = (() => {
      calls += 1;
      return new Promise<Response>((done) => { resolve = done; });
    }) as typeof fetch;
    const firstMount = restoreSession();
    const secondMount = restoreSession();
    const initialGeneration = sessionManager.getGeneration();
    assert.equal(firstMount, secondMount);
    assert.equal(calls, 1);
    resolve(json(teacher));
    assert.deepEqual(await firstMount, { status: 'authenticated', user: teacher });
    assert.deepEqual(await secondMount, { status: 'authenticated', user: teacher });
    assert.ok(sessionManager.getGeneration() > initialGeneration);
    assert.equal(sessionManager.getUserIdentity(), '1:TEACHER:teacher@example.com');
  });

  it('an old auth check cannot be shared with a new account or clear its pending check', async () => {
    const responses: Array<(response: Response) => void> = [];
    globalThis.fetch = (() => new Promise<Response>((resolve) => { responses.push(resolve); })) as typeof fetch;
    sessionManager.onLogin(teacher);
    const old = authApi.me();
    const discarded = assert.rejects(old, SessionExpiredError);
    sessionManager.onLogout();
    const anotherTeacher = { ...teacher, id: 2, email: 'another@example.com' };
    sessionManager.onLogin(anotherTeacher);
    const current = authApi.me();
    assert.notEqual(old, current);
    responses[0](json(teacher));
    await discarded;
    assert.equal(authApi.me(), current);
    responses[1](json(anotherTeacher));
    assert.deepEqual(await current, anotherTeacher);
    assert.equal(responses.length, 2);
  });

  it('a failed startup check is never reused on the next attempt', async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return calls === 1 ? json({ message: 'Unavailable' }, 503) : json(teacher);
    }) as typeof fetch;
    assert.equal((await restoreSession()).status, 'error');
    assert.deepEqual(await restoreSession(), { status: 'authenticated', user: teacher });
    assert.equal(calls, 2);
  });

  it('an auth timeout still settles startup when AbortSignal.any is unavailable', async () => {
    const originalAny = Object.getOwnPropertyDescriptor(AbortSignal, 'any')!;
    const originalTimeout = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout')!;
    const timeout = new AbortController();
    const durations: number[] = [];
    Object.defineProperty(AbortSignal, 'any', { configurable: true, value: undefined });
    Object.defineProperty(AbortSignal, 'timeout', {
      configurable: true, value: (duration: number) => { durations.push(duration); return timeout.signal; },
    });
    globalThis.fetch = abortableFetch;
    try {
      const restoration = restoreSession();
      timeout.abort(new DOMException('The operation timed out', 'TimeoutError'));
      assert.deepEqual(await restoration, {
        status: 'error', message: 'Сервер ұзақ жауап берді. Қайта байқап көріңіз.',
      });
      assert.deepEqual(durations, [35_000]);
    } finally {
      Object.defineProperty(AbortSignal, 'any', originalAny);
      Object.defineProperty(AbortSignal, 'timeout', originalTimeout);
    }
  });

  it('a real session cancellation remains ignored with the signal fallback', async () => {
    const originalAny = Object.getOwnPropertyDescriptor(AbortSignal, 'any')!;
    Object.defineProperty(AbortSignal, 'any', { configurable: true, value: undefined });
    globalThis.fetch = abortableFetch;
    try {
      const restoration = restoreSession();
      sessionManager.onLogout();
      assert.deepEqual(await restoration, { status: 'ignored' });
    } finally {
      Object.defineProperty(AbortSignal, 'any', originalAny);
    }
  });

  it('retries a timed-out session check without logging out or requiring a login request', async () => {
    const originalTimeout = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout')!;
    const timeouts: AbortController[] = [];
    const endpoints: string[] = [];
    Object.defineProperty(AbortSignal, 'timeout', {
      configurable: true, value: () => {
        const controller = new AbortController();
        timeouts.push(controller);
        return controller.signal;
      },
    });
    globalThis.fetch = async (url, options) => {
      endpoints.push(String(url));
      return endpoints.length === 1 ? abortableFetch(url, options) : json(teacher);
    };
    try {
      const generation = sessionManager.getGeneration();
      const first = restoreSession();
      timeouts[0].abort(new DOMException('The operation timed out', 'TimeoutError'));
      assert.equal((await first).status, 'error');
      assert.equal(sessionManager.getGeneration(), generation);
      assert.deepEqual(await restoreSession(), { status: 'authenticated', user: teacher });
      assert.deepEqual(endpoints, ['/api/auth/me', '/api/auth/me']);
    } finally {
      Object.defineProperty(AbortSignal, 'timeout', originalTimeout);
    }
  });

  it('a legacy fetch that reports only AbortError still settles an auth timeout', async () => {
    const originalTimeout = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout')!;
    const timeout = new AbortController();
    Object.defineProperty(AbortSignal, 'timeout', { configurable: true, value: () => timeout.signal });
    globalThis.fetch = async (_url, options) => new Promise<Response>((_resolve, reject) => {
      options?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    });
    try {
      const restoration = restoreSession();
      timeout.abort();
      assert.equal((await restoration).status, 'error');
    } finally {
      Object.defineProperty(AbortSignal, 'timeout', originalTimeout);
    }
  });

  it('older browsers get a portable timeout that settles startup and clears its timer', async () => {
    const originalAny = Object.getOwnPropertyDescriptor(AbortSignal, 'any')!;
    const originalTimeout = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout')!;
    const originalSetTimeout = globalThis.setTimeout;
    const originalClearTimeout = globalThis.clearTimeout;
    let expire!: () => void;
    const durations: number[] = [];
    const cleared: number[] = [];
    Object.defineProperty(AbortSignal, 'any', { configurable: true, value: undefined });
    Object.defineProperty(AbortSignal, 'timeout', { configurable: true, value: undefined });
    globalThis.setTimeout = ((callback: () => void, duration: number) => {
      expire = callback;
      durations.push(duration);
      return 17;
    }) as typeof setTimeout;
    globalThis.clearTimeout = ((timer: number) => { cleared.push(timer); }) as typeof clearTimeout;
    globalThis.fetch = abortableFetch;
    try {
      const restoration = restoreSession();
      expire();
      assert.equal((await restoration).status, 'error');
      assert.deepEqual(durations, [35_000]);
      assert.deepEqual(cleared, [17]);
    } finally {
      globalThis.setTimeout = originalSetTimeout;
      globalThis.clearTimeout = originalClearTimeout;
      Object.defineProperty(AbortSignal, 'any', originalAny);
      Object.defineProperty(AbortSignal, 'timeout', originalTimeout);
    }
  });

  it('the signal fallback also surfaces a CSRF timeout as a connection error', async () => {
    const originalAny = Object.getOwnPropertyDescriptor(AbortSignal, 'any')!;
    const originalTimeout = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout')!;
    const timeout = new AbortController();
    const durations: number[] = [];
    Object.defineProperty(AbortSignal, 'any', { configurable: true, value: undefined });
    Object.defineProperty(AbortSignal, 'timeout', {
      configurable: true, value: (duration: number) => { durations.push(duration); return timeout.signal; },
    });
    globalThis.fetch = abortableFetch;
    try {
      const pending = getCsrfToken();
      const failure = assert.rejects(pending, (error: unknown) =>
        error instanceof ApiError && error.status === 0 && error.message.includes('Сервер ұзақ'));
      timeout.abort(new DOMException('The operation timed out', 'TimeoutError'));
      await failure;
      assert.deepEqual(durations, [35_000]);
    } finally {
      Object.defineProperty(AbortSignal, 'any', originalAny);
      Object.defineProperty(AbortSignal, 'timeout', originalTimeout);
    }
  });
});
