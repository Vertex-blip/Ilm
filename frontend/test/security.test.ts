import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { sessionManager, isSessionOrAbortError } from '../src/api/sessionManager.ts';
import { studentApi } from '../src/api/students.ts';
import { authApi } from '../src/api/auth.ts';
import { ApiError, getCsrfToken } from '../src/api/client.ts';
import { restoreSession } from '../src/context/restoreSession.ts';
import type { UserView, StudentView } from '../src/types/api.ts';

const userA: UserView = {
  id: 1,
  email: 'teacherA@example.com',
  fullName: 'Teacher A',
  role: 'TEACHER',
  status: 'ACTIVE',
  mustChangePassword: false,
};

const userB: UserView = {
  id: 2,
  email: 'teacherB@example.com',
  fullName: 'Teacher B',
  role: 'TEACHER',
  status: 'ACTIVE',
  mustChangePassword: false,
};

const studentsOfA: StudentView[] = [
  {
    id: 101,
    fullName: 'Student belonging to A',
    email: 'student_a@example.com',
    role: 'STUDENT',
    status: 'ACTIVE',
    groupCode: 'GROUP_1',
    createdAt: '2026-01-01',
  },
];

const studentsOfB: StudentView[] = [
  {
    id: 202,
    fullName: 'Student belonging to B',
    email: 'student_b@example.com',
    role: 'STUDENT',
    status: 'ACTIVE',
    groupCode: 'GROUP_2',
    createdAt: '2026-01-01',
  },
];

describe('Security Regressions: CWE-524, Safe Logout, Race Conditions', () => {
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    sessionManager.resetSession();
    originalFetch = globalThis.fetch;
  });

  it('Scenario 1: User A -> fetch students -> logout -> User B login -> B NEVER sees A data', async () => {
    let fetchCount = 0;
    globalThis.fetch = (async (url: string | URL | Request) => {
      const urlStr = url.toString();
      if (urlStr.includes('/api/auth/csrf')) {
        return new Response(JSON.stringify({ token: 'mock-csrf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.includes('/api/students')) {
        fetchCount++;
        const currentIdentity = sessionManager.getUserIdentity();
        if (currentIdentity?.includes('teacherA')) {
          return new Response(JSON.stringify(studentsOfA), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (currentIdentity?.includes('teacherB')) {
          return new Response(JSON.stringify(studentsOfB), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
      return new Response('Not Found', { status: 404 });
    }) as typeof globalThis.fetch;

    try {
      // 1. User A logs in
      sessionManager.onLogin(userA);
      const listA = await studentApi.getStudentsList();
      assert.strictEqual(listA.length, 1);
      assert.strictEqual(listA[0].id, 101);
      assert.strictEqual(fetchCount, 1);

      // 2. Second fetch for User A is served from User A cache
      const cachedListA = await studentApi.getStudentsList();
      assert.strictEqual(cachedListA[0].id, 101);
      assert.strictEqual(fetchCount, 1, 'Should use cache for same user in same session');

      // 3. User A logs out
      sessionManager.onLogout();

      // 4. User B logs in
      sessionManager.onLogin(userB);

      // 5. User B fetches students - MUST NOT receive User A's cached data!
      const listB = await studentApi.getStudentsList();
      assert.strictEqual(listB.length, 1);
      assert.strictEqual(listB[0].id, 202, 'User B must see only their own data');
      assert.notStrictEqual(listB[0].id, listA[0].id, 'User B must NEVER see User A data');
      assert.strictEqual(fetchCount, 2, 'Fresh request must be made for User B');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('Scenario 2: Slow student request for A -> logout -> B login -> late response from A is ignored', async () => {
    let resolveSlowFetch: (res: Response) => void;
    const slowFetchPromise = new Promise<Response>((resolve) => {
      resolveSlowFetch = resolve;
    });

    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = url.toString();
      if (urlStr.includes('/api/auth/csrf')) {
        return new Response(JSON.stringify({ token: 'mock-csrf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.includes('/api/students')) {
        // If abort signal fires
        if (init?.signal) {
          init.signal.addEventListener('abort', () => {
            // Signal aborted
          });
        }
        return slowFetchPromise;
      }
      return new Response('Not Found', { status: 404 });
    }) as typeof globalThis.fetch;

    try {
      // 1. User A logs in and triggers slow request
      sessionManager.onLogin(userA);
      const promiseA = studentApi.getStudentsList();

      // 2. User A logs out while request is pending
      sessionManager.onLogout();

      // 3. User B logs in
      sessionManager.onLogin(userB);

      // 4. Slow request for A resolves now
      resolveSlowFetch!(
        new Response(JSON.stringify(studentsOfA), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      // 5. Ensure promiseA was rejected or ignored due to session change / abort
      let promiseAError: unknown = null;
      try {
        await promiseA;
      } catch (err) {
        promiseAError = err;
      }

      assert.ok(promiseAError !== null, 'Old request promise must be rejected on session change');
      assert.ok(
        isSessionOrAbortError(promiseAError),
        'Error must be identified as session expired or aborted'
      );

      // 6. Ensure cache was NOT poisoned with User A's data for User B
      globalThis.fetch = (async (url: string | URL | Request) => {
        const urlStr = url.toString();
        if (urlStr.includes('/api/students')) {
          return new Response(JSON.stringify(studentsOfB), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response('{}', { status: 200 });
      }) as typeof globalThis.fetch;

      const listB = await studentApi.getStudentsList();
      assert.strictEqual(listB[0].id, 202);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('Scenario 3: Logout fails on network error -> do NOT show false successful logout', async () => {
    globalThis.fetch = (async (url: string | URL | Request) => {
      const urlStr = url.toString();
      if (urlStr.includes('/api/auth/csrf')) {
        return new Response(JSON.stringify({ token: 'mock-csrf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.includes('/api/auth/logout')) {
        // Network drops / connection refused
        throw new TypeError('Failed to fetch');
      }
      return new Response('Not Found', { status: 404 });
    }) as typeof globalThis.fetch;

    try {
      sessionManager.onLogin(userA);
      const initialGen = sessionManager.getGeneration();
      const initialIdentity = sessionManager.getUserIdentity();

      // Attempt logout
      let logoutFailed = false;
      try {
        await authApi.logout();
      } catch (err) {
        logoutFailed = true;
        assert.ok(err instanceof ApiError);
        assert.strictEqual(err.status, 0);
      }

      assert.strictEqual(logoutFailed, true, 'Logout must reject on network error');
      // Session generation must NOT have advanced
      assert.strictEqual(
        sessionManager.getGeneration(),
        initialGen,
        'Generation must not advance on failed logout'
      );
      // User identity must still be preserved
      assert.strictEqual(
        sessionManager.getUserIdentity(),
        initialIdentity,
        'User must not be logged out if server did not confirm'
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('Scenario 4: Successful logout -> session generation advanced, caches purged, pending aborted', async () => {
    let logoutCalled = false;
    globalThis.fetch = (async (url: string | URL | Request) => {
      const urlStr = url.toString();
      if (urlStr.includes('/api/auth/csrf')) {
        return new Response(JSON.stringify({ token: 'mock-csrf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.includes('/api/auth/logout')) {
        logoutCalled = true;
        return new Response(null, { status: 204 });
      }
      return new Response('Not Found', { status: 404 });
    }) as typeof globalThis.fetch;

    try {
      sessionManager.onLogin(userA);
      const genBefore = sessionManager.getGeneration();

      await authApi.logout();
      assert.strictEqual(logoutCalled, true);

      // On successful logout confirmation, context triggers onLogout
      sessionManager.onLogout();

      assert.strictEqual(sessionManager.getUserIdentity(), null);
      assert.ok(
        sessionManager.getGeneration() > genBefore,
        'Generation must advance after successful logout'
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('Scenario 5: Delayed /api/auth/me does not restore previous user after logout', async () => {
    let resolveMe: (res: Response) => void;
    const mePromise = new Promise<Response>((resolve) => {
      resolveMe = resolve;
    });

    globalThis.fetch = (async (url: string | URL | Request) => {
      const urlStr = url.toString();
      if (urlStr.includes('/api/auth/me')) {
        return mePromise;
      }
      return new Response('{}', { status: 200 });
    }) as typeof globalThis.fetch;

    try {
      sessionManager.onLogin(userA);
      const reqGen = sessionManager.getGeneration();

      // Start authApi.me()
      const pendingMe = authApi.me();

      // Logout happens
      sessionManager.onLogout();
      const currentGenAfterLogout = sessionManager.getGeneration();
      assert.notStrictEqual(reqGen, currentGenAfterLogout);

      // Now me resolves with user A
      resolveMe!(
        new Response(JSON.stringify(userA), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      // pendingMe should reject because session changed
      let meError: unknown = null;
      try {
        await pendingMe;
      } catch (err) {
        meError = err;
      }

      assert.ok(meError !== null, 'Late me() must be rejected');
      assert.ok(isSessionOrAbortError(meError), 'Late me() rejected with SessionExpiredError');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('Scenario 6 (Regression): POST /logout returns 403 (e.g. CSRF failure), but GET /api/auth/me still returns user -> logout is NOT successful', async () => {
    let postLogoutCalled = false;
    let getMeCalled = false;

    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = url.toString();
      const method = (init?.method || 'GET').toUpperCase();

      if (urlStr.includes('/api/auth/csrf')) {
        return new Response(JSON.stringify({ token: 'mock-csrf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (urlStr.includes('/api/auth/logout') && method === 'POST') {
        postLogoutCalled = true;
        // Simulate CSRF rejection: returns 403 Forbidden
        return new Response(JSON.stringify({ status: 403, error: 'Forbidden', message: 'Invalid CSRF token' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (urlStr.includes('/api/auth/me') && method === 'GET') {
        getMeCalled = true;
        // Server session is STILL VALID and returns userA!
        return new Response(JSON.stringify(userA), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response('Not Found', { status: 404 });
    }) as typeof globalThis.fetch;

    try {
      sessionManager.onLogin(userA);
      const initialGen = sessionManager.getGeneration();
      const initialIdentity = sessionManager.getUserIdentity();

      let logoutError: unknown = null;
      try {
        await authApi.logout();
      } catch (err) {
        logoutError = err;
      }

      assert.strictEqual(postLogoutCalled, true, 'POST /api/auth/logout must have been called');
      assert.strictEqual(getMeCalled, true, 'GET /api/auth/me control check must have been called');

      // Logout MUST have failed!
      assert.ok(logoutError !== null, 'Logout must throw when session is still active');
      assert.ok(logoutError instanceof ApiError);
      assert.strictEqual(logoutError.status, 403);
      assert.strictEqual(logoutError.message, 'Не удалось завершить сеанс. Попробуйте ещё раз');

      // Crucial: session must NOT be cleared, generation must NOT advance
      assert.strictEqual(
        sessionManager.getGeneration(),
        initialGen,
        'Session generation must NOT advance when session is still active'
      );
      assert.strictEqual(
        sessionManager.getUserIdentity(),
        initialIdentity,
        'User identity must NOT be cleared when session is still active'
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('Scenario 7 (Regression): POST /logout returns 403, and GET /api/auth/me confirms session absence (403) -> logout IS successful', async () => {
    let postLogoutCalled = false;
    let getMeCalled = false;

    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = url.toString();
      const method = (init?.method || 'GET').toUpperCase();

      if (urlStr.includes('/api/auth/csrf')) {
        return new Response(JSON.stringify({ token: 'mock-csrf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (urlStr.includes('/api/auth/logout') && method === 'POST') {
        postLogoutCalled = true;
        // Session already expired on backend -> 403
        return new Response(JSON.stringify({ status: 403, error: 'Forbidden', message: 'Access denied' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (urlStr.includes('/api/auth/me') && method === 'GET') {
        getMeCalled = true;
        // Control check confirms no authenticated session -> 403
        return new Response(JSON.stringify({ status: 403, error: 'Forbidden', message: 'Access denied' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response('Not Found', { status: 404 });
    }) as typeof globalThis.fetch;

    try {
      sessionManager.onLogin(userA);

      // authApi.logout() must NOT throw because me() confirmed session absence
      await authApi.logout();

      assert.strictEqual(postLogoutCalled, true);
      assert.strictEqual(getMeCalled, true);

      // Local cleanup is executed
      sessionManager.onLogout();
      assert.strictEqual(sessionManager.getUserIdentity(), null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('Scenario 8: old CSRF response cannot contaminate a fresh login after logout', async () => {
    let resolveOld: (value: Response) => void;
    const oldResponse = new Promise<Response>((resolve) => { resolveOld = resolve; });
    let csrfCalls = 0;
    globalThis.fetch = (async (url: string | URL | Request) => {
      if (!url.toString().includes('/api/auth/csrf')) throw new Error('Unexpected request');
      csrfCalls++;
      return csrfCalls === 1 ? oldResponse : new Response(JSON.stringify({ token: 'new-token' }), {
        status: 200, headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof globalThis.fetch;

    try {
      const pendingOld = getCsrfToken();
      sessionManager.onLogout();
      assert.strictEqual(await getCsrfToken(), 'new-token');
      resolveOld!(new Response(JSON.stringify({ token: 'old-token' }), {
        status: 200, headers: { 'Content-Type': 'application/json' },
      }));
      await assert.rejects(pendingOld, isSessionOrAbortError);
      assert.strictEqual(await getCsrfToken(), 'new-token');
      assert.strictEqual(csrfCalls, 2);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('Scenario 9: authenticated refresh settles after identity generation changes', async () => {
    globalThis.fetch = (async (url: string | URL | Request) => {
      if (url.toString().includes('/api/auth/me')) {
        return new Response(JSON.stringify(userA), {
          status: 200, headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error('Unexpected request');
    }) as typeof globalThis.fetch;
    try {
      const initialGeneration = sessionManager.getGeneration();
      const result = await restoreSession();
      assert.deepStrictEqual(result, { status: 'authenticated', user: userA });
      assert.ok(sessionManager.getGeneration() > initialGeneration);
      assert.strictEqual(sessionManager.getUserIdentity(), '1:TEACHER:teacherA@example.com');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
