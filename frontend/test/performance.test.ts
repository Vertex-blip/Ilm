import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { getCachedData, invalidateReadCache } from '../src/api/readCache';
import { sessionManager, SessionExpiredError } from '../src/api/sessionManager';
import { ApiError } from '../src/api/client';
import { authApi } from '../src/api/auth';
import { learningApi } from '../src/api/learning';
import { statsApi } from '../src/api/stats';
import { studentApi } from '../src/api/students';
import { aiApi } from '../src/api/ai';
import { adminApi } from '../src/api/admin';
import type { UserView } from '../src/types/api';

const teacher: UserView = {
  id: 1, email: 'teacher@example.com', fullName: 'Teacher', role: 'TEACHER',
  status: 'ACTIVE', mustChangePassword: false, createdAt: '', updatedAt: '',
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json' },
});

describe('Fast display reads preserve session and mutation safety', () => {
  let originalFetch: typeof fetch;
  beforeEach(() => {
    originalFetch = globalThis.fetch;
    sessionManager.onLogin(teacher);
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    sessionManager.resetSession();
  });

  it('shares a pending journal request and reuses its result on a second screen', async () => {
    let calls = 0;
    let resolve!: (response: Response) => void;
    globalThis.fetch = (() => {
      calls += 1;
      return new Promise<Response>((done) => { resolve = done; });
    }) as typeof fetch;
    const first = learningApi.getQuranJournal('2026-10-06');
    const second = learningApi.getQuranJournal('2026-10-06');
    assert.equal(calls, 1);
    resolve(json([{ id: 41 }]));
    assert.deepEqual(await first, await second);
    assert.deepEqual(await learningApi.getQuranJournal('2026-10-06'), [{ id: 41 }]);
    assert.equal(calls, 1);
  });

  it('dashboard and statistics share the same backend summary for thirty seconds', async () => {
    let calls = 0;
    globalThis.fetch = (async () => { calls += 1; return json({ totalStudents: 8 }); }) as typeof fetch;
    await statsApi.getStaffSummary();
    await statsApi.getStaffSummary();
    assert.equal(calls, 1);
  });

  it('refreshes after the cache expires', async () => {
    const originalNow = Date.now;
    let now = originalNow();
    let calls = 0;
    Date.now = () => now;
    globalThis.fetch = (async () => { calls += 1; return json({ totalStudents: calls }); }) as typeof fetch;
    try {
      await statsApi.getStaffSummary();
      now += 30_001;
      assert.equal((await statsApi.getStaffSummary()).totalStudents, 2);
    } finally { Date.now = originalNow; }
  });

  it('lesson saves invalidate both journal and dashboard data', async () => {
    const counts = new Map<string, number>();
    globalThis.fetch = (async (url: string | URL | Request) => {
      const endpoint = String(url);
      counts.set(endpoint, (counts.get(endpoint) ?? 0) + 1);
      if (endpoint === '/api/auth/csrf') return json({ token: 'test-token' });
      return endpoint === '/api/stats' ? json({ totalStudents: 8 }) : json([]);
    }) as typeof fetch;
    await learningApi.getQuranJournal('2026-10-06');
    await statsApi.getStaffSummary();
    await learningApi.saveLesson(41, '2026-10-06', { status: 'COMPLETED' });
    await learningApi.getQuranJournal('2026-10-06');
    await statsApi.getStaffSummary();
    assert.equal(counts.get('/api/students/quran-journal?date=2026-10-06'), 2);
    assert.equal(counts.get('/api/stats'), 2);
  });

  it('student writes also clear cached summaries and profile details', async () => {
    const counts = new Map<string, number>();
    globalThis.fetch = (async (url: string | URL | Request) => {
      const endpoint = String(url);
      counts.set(endpoint, (counts.get(endpoint) ?? 0) + 1);
      if (endpoint === '/api/auth/csrf') return json({ token: 'test-token' });
      return json({ id: 41 });
    }) as typeof fetch;
    await studentApi.getStudent(41);
    await statsApi.getStaffSummary();
    await studentApi.changeGroup(41, 'GROUP_2');
    await studentApi.getStudent(41);
    await statsApi.getStaffSummary();
    assert.equal(counts.get('/api/students/41'), 2);
    assert.equal(counts.get('/api/stats'), 2);
  });

  const mutations = [
    {
      name: 'a student write with a lost response', fails: true,
      execute: () => studentApi.changeGroup(41, 'GROUP_2'),
    },
    {
      name: 'an AI text confirmation without a confirmation ID or returned actions', fails: false,
      execute: () => aiApi.chat({ conversationId: 'chat-1', message: 'Иә, растаймын' }),
    },
    {
      name: 'an AI confirmation with a lost response', fails: true,
      execute: () => aiApi.chat({ conversationId: 'chat-1', message: 'Иә, растаймын', confirmationId: 'pending-1' }),
    },
    {
      name: 'an administrator blocking a student', fails: false,
      execute: () => adminApi.status(41, 'BLOCKED'),
    },
    {
      name: 'an administrator status write with a lost response', fails: true,
      execute: () => adminApi.status(41, 'BLOCKED'),
    },
    {
      name: 'an administrator permanently deleting a teacher', fails: false,
      execute: () => adminApi.deleteTeacher(41),
    },
    {
      name: 'a teacher deletion with a lost response', fails: true,
      execute: () => adminApi.deleteTeacher(41),
    },
  ];
  for (const mutation of mutations) {
    it(`${mutation.name} invalidates student lists and learning display data`, async () => {
      const reads = new Map<string, number>();
      let writes = 0;
      globalThis.fetch = (async (url: string | URL | Request, options?: RequestInit) => {
        const endpoint = String(url);
        if (endpoint === '/api/auth/csrf') return json({ token: 'test-token' });
        if (options?.method !== 'GET') {
          writes += 1;
          if (mutation.fails) throw new TypeError('response lost after write');
          return json({ actions: [], readyToConfirm: false, pendingAction: null, status: 'BLOCKED' });
        }
        reads.set(endpoint, (reads.get(endpoint) ?? 0) + 1);
        return json(endpoint === '/api/students' || endpoint.includes('quran-journal') ? [{ id: 41 }] : { id: 41, totalStudents: 1 });
      }) as typeof fetch;
      const readDisplay = () => Promise.all([
        studentApi.getStudentsList(), studentApi.getStudent(41), statsApi.getStaffSummary(),
        learningApi.getQuranJournal('2026-10-06'),
      ]);
      await readDisplay();
      await readDisplay();
      assert.ok([...reads.values()].every((count) => count === 1));
      if (mutation.fails) await assert.rejects(mutation.execute(), ApiError);
      else await mutation.execute();
      await readDisplay();
      assert.equal(writes, 1);
      assert.equal(reads.size, 4);
      assert.ok([...reads.values()].every((count) => count === 2));
    });
  }

  it('teacher deletion sends one CSRF-protected DELETE and accepts an empty 204 response', async () => {
    sessionManager.onLogin({ ...teacher, role: 'ADMIN' });
    const calls: Array<{ endpoint: string; method: string }> = [];
    globalThis.fetch = (async (url: string | URL | Request, options?: RequestInit) => {
      const endpoint = String(url);
      calls.push({ endpoint, method: options?.method ?? 'GET' });
      if (endpoint === '/api/auth/csrf') return json({ token: 'delete-test-token' });
      assert.equal(endpoint, '/api/admin/teachers/41');
      assert.equal(options?.method, 'DELETE');
      assert.equal(options?.credentials, 'include');
      assert.equal(new Headers(options?.headers).get('X-CSRF-TOKEN'), 'delete-test-token');
      assert.equal(options?.body, undefined);
      return new Response(null, { status: 204 });
    }) as typeof fetch;
    assert.equal(await adminApi.deleteTeacher(41), undefined);
    assert.deepEqual(calls, [
      { endpoint: '/api/auth/csrf', method: 'GET' },
      { endpoint: '/api/admin/teachers/41', method: 'DELETE' },
    ]);
  });

  it('teacher deletion surfaces a permission failure without replaying it or substituting a status change', async () => {
    let writes = 0;
    globalThis.fetch = (async (url: string | URL | Request, options?: RequestInit) => {
      if (String(url) === '/api/auth/csrf') return json({ token: 'test-token' });
      assert.equal(String(url), '/api/admin/teachers/41');
      assert.equal(options?.method, 'DELETE');
      writes += 1;
      return json({ message: 'Access denied', code: 'ACCESS_DENIED' }, 403);
    }) as typeof fetch;
    await assert.rejects(adminApi.deleteTeacher(41), (error: unknown) => error instanceof ApiError && error.status === 403);
    assert.equal(writes, 1);
  });

  it('a late response from an invalidated read cannot repopulate the cache', async () => {
    let resolveOld!: (response: Response) => void;
    let calls = 0;
    globalThis.fetch = (() => {
      calls += 1;
      return calls === 1 ? new Promise<Response>((done) => { resolveOld = done; })
        : Promise.resolve(json({ totalStudents: 12 }));
    }) as typeof fetch;
    const old = statsApi.getStaffSummary();
    const discarded = assert.rejects(old, SessionExpiredError);
    invalidateReadCache();
    assert.equal((await statsApi.getStaffSummary()).totalStudents, 12);
    resolveOld(json({ totalStudents: 3 }));
    await discarded;
    assert.equal((await statsApi.getStaffSummary()).totalStudents, 12);
    assert.equal(calls, 2);
  });

  it('a new account cannot read the previous account summary or pending response', async () => {
    let resolveOld!: (response: Response) => void;
    let calls = 0;
    globalThis.fetch = (() => {
      calls += 1;
      return calls === 1 ? new Promise<Response>((done) => { resolveOld = done; })
        : Promise.resolve(json({ totalStudents: 2 }));
    }) as typeof fetch;
    const old = statsApi.getStaffSummary();
    const discarded = assert.rejects(old, SessionExpiredError);
    sessionManager.onLogout();
    sessionManager.onLogin({ ...teacher, id: 2, email: 'another@example.com' });
    assert.equal((await statsApi.getStaffSummary()).totalStudents, 2);
    resolveOld(json({ totalStudents: 99 }));
    await discarded;
    assert.equal((await statsApi.getStaffSummary()).totalStudents, 2);
  });

  it('permission failures are surfaced and never cached as empty data', async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return calls === 1 ? json({ message: 'Access denied' }, 403) : json([]);
    }) as typeof fetch;
    await assert.rejects(learningApi.getQuranJournal('2026-10-06'), (error: unknown) =>
      error instanceof ApiError && error.status === 403);
    assert.deepEqual(await learningApi.getQuranJournal('2026-10-06'), []);
    assert.equal(calls, 2);
  });

  it('unconfirmed writes invalidate data because the server might have committed', async () => {
    let reads = 0;
    globalThis.fetch = (async (url: string | URL | Request, options?: RequestInit) => {
      if (String(url) === '/api/auth/csrf') return json({ token: 'test-token' });
      if (options?.method === 'PUT') throw new TypeError('connection closed');
      reads += 1;
      return json([]);
    }) as typeof fetch;
    await learningApi.getQuranJournal('2026-10-06');
    await assert.rejects(learningApi.saveLesson(41, '2026-10-06', { status: 'COMPLETED' }), ApiError);
    await learningApi.getQuranJournal('2026-10-06');
    assert.equal(reads, 2);
  });

  it('auth checks and anonymous reads always contact the server', async () => {
    let calls = 0;
    globalThis.fetch = (async () => { calls += 1; return json(teacher); }) as typeof fetch;
    await authApi.me();
    await authApi.me();
    assert.equal(calls, 2);
    sessionManager.onLogout();
    await getCachedData('/api/stats');
    await getCachedData('/api/stats');
    assert.equal(calls, 4);
  });
});
