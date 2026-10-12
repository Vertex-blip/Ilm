import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { hasTelegramLaunchParameters } from '../src/bootstrap';

const origin = 'https://ilm.example';
const paths = ['/index.html', '/assets/app-build.js', '/assets/style-build.css', '/ilm-logo.png'];
const template = readFileSync(resolve('pwa/sw.js'), 'utf8');
const source = template.replace('__BUILD_VERSION__', 'test-build').replace('__PRECACHE_URLS__', JSON.stringify(paths));
const cacheName = 'ilm-shell-test-build';

function publicResponse(path: string): Response {
  const type = path.endsWith('.html') ? 'text/html' : path.endsWith('.js') ? 'text/javascript'
    : path.endsWith('.css') ? 'text/css' : 'image/png';
  return new Response(path, { headers: { 'Content-Type': type } });
}

function workerHarness() {
  const handlers = new Map<string, (event: unknown) => void>();
  const storage = new Map<string, Map<string, Response>>();
  const networkCalls: Array<{ path: string; options: RequestInit }> = [];
  let network = async (path: string): Promise<Response> => publicResponse(path);
  let storageFailure: 'open' | 'match' | null = null;
  let onCacheWrite = (_path: string) => {};
  runInNewContext(source, {
    self: { location: { origin }, addEventListener: (name: string, handler: (event: unknown) => void) => handlers.set(name, handler) },
    URL, Set, Promise, Error,
    caches: {
      keys: async () => [...storage.keys()],
      delete: async (name: string) => storage.delete(name),
      open: async (name: string) => {
        if (storageFailure === 'open') throw new Error('Storage is unavailable');
        if (!storage.has(name)) storage.set(name, new Map());
        const entries = storage.get(name)!;
        return {
          match: async (path: string) => {
            if (storageFailure === 'match') throw new Error('Cache is unreadable');
            return entries.get(path)?.clone();
          },
          put: async (path: string, response: Response) => {
            entries.set(path, response);
            onCacheWrite(path);
          },
        };
      },
    },
    fetch: async (path: string, options: RequestInit) => {
      networkCalls.push({ path, options });
      return network(path);
    },
  });
  return {
    storage, networkCalls,
    setNetwork(callback: typeof network) { network = callback; },
    failStorage(operation: typeof storageFailure) { storageFailure = operation; },
    observeCacheWrites(callback: typeof onCacheWrite) { onCacheWrite = callback; },
    lifecycle(type: 'install' | 'activate') {
      let promise!: Promise<void>;
      handlers.get(type)!({ waitUntil: (value: Promise<void>) => { promise = value; } });
      return promise;
    },
    request(path: string, mode = 'cors', method = 'GET'): Promise<Response> | undefined {
      let response: Promise<Response> | undefined;
      handlers.get('fetch')!({
        request: { url: new URL(path, origin).href, mode, method },
        respondWith: (value: Promise<Response>) => { response = value; },
      });
      return response;
    },
  };
}

describe('Public PWA shell cache', () => {
  it('preloads only fixed public files without sending a session cookie', async () => {
    const worker = workerHarness();
    await worker.lifecycle('install');
    assert.deepEqual(worker.networkCalls.map((call) => call.path), paths);
    assert.ok(worker.networkCalls.every((call) => call.options.credentials === 'omit'));
    assert.deepEqual([...worker.storage.get(cacheName)!.keys()], paths);
  });

  it('consumes fetched bodies while other files wait for available HTTP connections', { timeout: 1000 }, async () => {
    const worker = workerHarness();
    const waiting: Array<() => void> = [];
    let occupied = 0;
    const startAvailable = () => {
      while (occupied < 2 && waiting.length) {
        occupied += 1;
        waiting.shift()!();
      }
    };
    worker.setNetwork((path) => new Promise<Response>((resolveResponse) => {
      waiting.push(() => resolveResponse(publicResponse(path)));
      startAvailable();
    }));
    worker.observeCacheWrites(() => {
      occupied -= 1;
      startAvailable();
    });
    await worker.lifecycle('install');
    assert.equal(occupied, 0);
    assert.equal(worker.storage.get(cacheName)!.size, paths.length);
  });

  it('waits for late writes before deleting a failed installation cache', async () => {
    const worker = workerHarness();
    let resolveLate!: (response: Response) => void;
    worker.setNetwork((path) => path.endsWith('.png')
      ? new Promise<Response>((resolveResponse) => { resolveLate = resolveResponse; })
      : Promise.resolve(path.endsWith('.js') ? new Response('missing', { status: 404 }) : publicResponse(path)));
    const install = worker.lifecycle('install');
    const failed = assert.rejects(install, /Incomplete application shell/);
    // Let the cache open and the other public files finish while the last body is pending.
    await new Promise<void>((resolveTurn) => setImmediate(resolveTurn));
    assert.equal(worker.storage.has(cacheName), true);
    resolveLate(publicResponse('/ilm-logo.png'));
    await failed;
    assert.equal(worker.storage.has(cacheName), false);
  });

  it('opens the cached shell and matching build assets without waiting for the network', async () => {
    const worker = workerHarness();
    await worker.lifecycle('install');
    worker.networkCalls.length = 0;
    worker.setNetwork(async () => { throw new TypeError('offline'); });
    assert.equal(await (await worker.request('/?tgWebAppVersion=8.0', 'navigate'))!.text(), '/index.html');
    assert.equal(await (await worker.request('/assets/app-build.js'))!.text(), '/assets/app-build.js');
    assert.equal(worker.networkCalls.length, 0);
  });

  it('never intercepts APIs, mutations, unknown assets, private navigations, or external URLs', () => {
    const worker = workerHarness();
    for (const [path, mode, method] of [
      ['/api/auth/me', 'cors', 'GET'], ['/api/students', 'navigate', 'GET'],
      ['/index.html', 'cors', 'POST'], ['/api/auth/logout', 'cors', 'POST'],
      ['/private', 'navigate', 'GET'], ['/assets/unknown.js', 'cors', 'GET'],
      ['/assets/app-build.js?private=1', 'cors', 'GET'],
      ['https://external.example/assets/app-build.js', 'cors', 'GET'],
    ]) assert.equal(worker.request(path, mode, method), undefined, path);
    assert.equal(worker.networkCalls.length, 0);
    assert.equal(worker.storage.size, 0);
  });

  it('rejects an incomplete deployment instead of activating a broken shell', async () => {
    const worker = workerHarness();
    worker.setNetwork(async (path) => path.endsWith('.js') ? new Response('missing', { status: 404 }) : publicResponse(path));
    await assert.rejects(worker.lifecycle('install'), /Incomplete application shell/);
    assert.equal(worker.storage.has(cacheName), false);
  });

  it('rejects HTML rewritten over a missing JavaScript chunk', async () => {
    const worker = workerHarness();
    worker.setNetwork(async (path) => publicResponse(path.endsWith('.js') ? '/index.html' : path));
    await assert.rejects(worker.lifecycle('install'), /Incomplete application shell/);
    assert.equal(worker.storage.has(cacheName), false);
  });

  it('removes previous shell versions only after the new complete worker activates', async () => {
    const worker = workerHarness();
    worker.storage.set('ilm-shell-old-build', new Map());
    worker.storage.set('another-app-cache', new Map());
    await worker.lifecycle('install');
    assert.equal(worker.storage.has('ilm-shell-old-build'), true);
    await worker.lifecycle('activate');
    assert.equal(worker.storage.has('ilm-shell-old-build'), false);
    assert.equal(worker.storage.has('another-app-cache'), true);
    assert.equal(worker.storage.has(cacheName), true);
  });

  it('restores an evicted public asset, while refusing to persist error responses', async () => {
    const worker = workerHarness();
    assert.equal((await worker.request('/assets/app-build.js'))!.status, 200);
    assert.equal(worker.storage.get(cacheName)!.has('/assets/app-build.js'), true);
    worker.setNetwork(async () => new Response('server error', { status: 503 }));
    assert.equal((await worker.request('/assets/style-build.css'))!.status, 503);
    assert.equal(worker.storage.get(cacheName)!.has('/assets/style-build.css'), false);
  });

  for (const operation of ['open', 'match'] as const) {
    it(`uses the online public shell if cache ${operation} fails`, async () => {
      const worker = workerHarness();
      worker.failStorage(operation);
      const response = (await worker.request('/', 'navigate'))!;
      assert.equal(response.status, 200);
      assert.equal(await response.text(), '/index.html');
      assert.deepEqual(worker.networkCalls.map((call) => call.path), ['/index.html']);
    });
  }
});

describe('Telegram SDK launch detection', () => {
  it('ordinary PWA and account recovery launches skip the external SDK', () => {
    assert.equal(hasTelegramLaunchParameters({ hash: '', search: '' }), false);
    assert.equal(hasTelegramLaunchParameters({ hash: '#reset=example', search: '' }), false);
  });
  it('detects Telegram launch data in either supported URL component', () => {
    assert.equal(hasTelegramLaunchParameters({ hash: '#tgWebAppData=user%3D123&tgWebAppVersion=8.0', search: '' }), true);
    assert.equal(hasTelegramLaunchParameters({ hash: '', search: '?tgWebAppVersion=8.0' }), true);
  });
});
