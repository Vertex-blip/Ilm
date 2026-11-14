import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startHomeSectionRequest } from '../src/screens/student/homeSections';
import type { HomeSectionState } from '../src/screens/student/homeSections';
import { sessionManager } from '../src/api/sessionManager';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

const settle = () => new Promise<void>((done) => setImmediate(done));

describe('Independent student home sections', () => {
  beforeEach(() => sessionManager.resetSession());
  afterEach(() => sessionManager.resetSession());

  it('shows fast sections while slower requests remain pending or fail', async () => {
    const stats = deferred<number>();
    const lessons = deferred<string[]>();
    const statsUpdates: HomeSectionState<number>[] = [];
    const lessonUpdates: HomeSectionState<string[]>[] = [];
    startHomeSectionRequest(() => stats.promise, (state) => statsUpdates.push(state), 'Failed');
    startHomeSectionRequest(() => lessons.promise, (state) => lessonUpdates.push(state), 'Failed');
    await settle();
    stats.resolve(12);
    await settle();
    assert.deepEqual(statsUpdates, [{ status: 'loading' }, { status: 'loaded', data: 12 }]);
    assert.deepEqual(lessonUpdates, [{ status: 'loading' }]);
    lessons.reject(new Error('Lessons unavailable'));
    await settle();
    assert.deepEqual(lessonUpdates.at(-1), { status: 'error', message: 'Lessons unavailable' });
    assert.deepEqual(statsUpdates.at(-1), { status: 'loaded', data: 12 });
  });

  it('does not replace a failed section with empty success, and retries can recover', async () => {
    const updates: HomeSectionState<number[]>[] = [];
    const update = (state: HomeSectionState<number[]>) => updates.push(state);
    startHomeSectionRequest(() => Promise.reject(new Error('Offline')), update, 'Failed');
    await settle();
    assert.deepEqual(updates.at(-1), { status: 'error', message: 'Offline' });
    startHomeSectionRequest(() => Promise.resolve([1, 2]), update, 'Failed');
    assert.deepEqual(updates.at(-1), { status: 'loading' });
    await settle();
    assert.deepEqual(updates.at(-1), { status: 'loaded', data: [1, 2] });
  });

  it('discards a late success or rejection after its screen unmounts', async () => {
    for (const fails of [false, true]) {
      const pending = deferred<number>();
      const updates: HomeSectionState<number>[] = [];
      const dispose = startHomeSectionRequest(() => pending.promise, (state) => updates.push(state), 'Failed');
      await settle();
      dispose();
      if (fails) pending.reject(new Error('Late failure'));
      else pending.resolve(99);
      await settle();
      assert.deepEqual(updates, [{ status: 'loading' }]);
    }
  });

  it('discards old account data and errors after the session generation changes', async () => {
    for (const fails of [false, true]) {
      const pending = deferred<number>();
      const updates: HomeSectionState<number>[] = [];
      startHomeSectionRequest(() => pending.promise, (state) => updates.push(state), 'Failed');
      await settle();
      sessionManager.onLogout();
      if (fails) pending.reject(new Error('Old account failure'));
      else pending.resolve(99);
      await settle();
      assert.deepEqual(updates, [{ status: 'loading' }]);
    }
  });

  it('does not initiate a discarded StrictMode mount request and handles synchronous failures', async () => {
    let requests = 0;
    const updates: HomeSectionState<number>[] = [];
    const dispose = startHomeSectionRequest(() => { requests += 1; return Promise.resolve(1); }, (state) => updates.push(state), 'Failed');
    dispose();
    await settle();
    assert.equal(requests, 0);
    startHomeSectionRequest<number>(() => { throw new Error('Immediate failure'); }, (state) => updates.push(state), 'Failed');
    await settle();
    assert.deepEqual(updates.at(-1), { status: 'error', message: 'Immediate failure' });
  });
});
