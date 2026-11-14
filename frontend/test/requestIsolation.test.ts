import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getCsrfToken, request } from '../src/api/client';
import { sessionManager, SessionExpiredError } from '../src/api/sessionManager';
import type { UserView } from '../src/types/api';

const firstUser: UserView = {
  id: 1, email: 'first@example.com', fullName: 'First', role: 'TEACHER',
  status: 'ACTIVE', mustChangePassword: false,
};
const nextUser = { ...firstUser, id: 2, email: 'next@example.com' };

describe('Request isolation while response bodies stream', () => {
  let originalFetch: typeof fetch;
  beforeEach(() => {
    originalFetch = globalThis.fetch;
    sessionManager.onLogin(firstUser);
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    sessionManager.resetSession();
  });

  for (const format of ['json', 'text'] as const) {
    it(`discards a late ${format} body after the account changes`, async () => {
      let finish!: (value: unknown) => void;
      let started!: () => void;
      const reading = new Promise<void>((resolve) => { started = resolve; });
      const body = new Promise<unknown>((resolve) => { finish = resolve; });
      const response = new Response(null, {
        headers: { 'Content-Type': format === 'json' ? 'application/json' : 'text/plain' },
      });
      Object.defineProperty(response, format, { value: () => { started(); return body; } });
      globalThis.fetch = async () => response;

      const pending = request('/api/students/41');
      const rejected = assert.rejects(pending, SessionExpiredError);
      await reading;
      sessionManager.onLogin(nextUser);
      finish(format === 'json' ? { privateNote: 'first account' } : 'first account');
      await rejected;
      assert.equal(sessionManager.getUserIdentity(), '2:TEACHER:next@example.com');
    });
  }

  it('a late unauthorized error cannot sign out the next account', async () => {
    let finish!: (value: unknown) => void;
    let started!: () => void;
    const reading = new Promise<void>((resolve) => { started = resolve; });
    const body = new Promise<unknown>((resolve) => { finish = resolve; });
    const response = new Response(null, {
      status: 401, headers: { 'Content-Type': 'application/json' },
    });
    Object.defineProperty(response, 'json', { value: () => { started(); return body; } });
    globalThis.fetch = async () => response;
    let expirations = 0;
    const unsubscribe = sessionManager.onExpired(() => { expirations += 1; });
    try {
      const pending = request('/api/students/41');
      const rejected = assert.rejects(pending, SessionExpiredError);
      await reading;
      sessionManager.onLogin(nextUser);
      finish({ message: 'Session expired' });
      await rejected;
      assert.equal(expirations, 0);
      assert.equal(sessionManager.getUserIdentity(), '2:TEACHER:next@example.com');
    } finally {
      unsubscribe();
    }
  });

  it('does not dispatch a write after its cached CSRF await crosses an account change', async () => {
    const calls: string[] = [];
    globalThis.fetch = async (url) => {
      calls.push(String(url));
      return new Response(JSON.stringify({ token: 'first-token' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    };
    await getCsrfToken();
    const pending = request('/api/students/41/group', {
      method: 'PUT', body: JSON.stringify({ groupCode: 'GROUP_2' }),
    });
    const rejected = assert.rejects(pending, SessionExpiredError);
    sessionManager.onLogin(nextUser);
    await rejected;
    assert.deepEqual(calls, ['/api/auth/csrf']);
  });
});
