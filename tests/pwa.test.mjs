import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createServiceWorker } from '../scripts/pwa-worker.mjs';

function worker({ offline = false, cached } = {}) {
  const handlers = {}; const deleted = []; const saved = []; const fetched = [];
  let skips = 0;
  const cache = { addAll: async () => {}, match: async () => cached, put: async (...args) => saved.push(args) };
  vm.runInNewContext(createServiceWorker({ version: 'new', precache: ['/offline.html'], assets: ['/assets/ui.js'] }), {
    URL, Response,
    self: { location: { origin: 'https://ddd.test' }, addEventListener: (name, fn) => { handlers[name] = fn; }, clients: { claim: async () => {} }, skipWaiting: () => { skips++; } },
    caches: { open: async () => cache, keys: async () => ['ddd-pwa-old', 'ddd-pwa-new', 'unrelated-cache'], delete: async name => deleted.push(name) },
    fetch: async request => { fetched.push(request.url); if (offline) throw new Error('offline'); return { ok: true, type: 'basic', headers: new Headers(), clone() { return this; } }; },
  });
  return { handlers, deleted, saved, fetched, skips: () => skips };
}
function request(path, options = {}) {
  return { url: new URL(path, 'https://ddd.test').href, method: 'GET', mode: 'cors', headers: new Headers(), ...options };
}
test('PWA leaves photos, API, authenticated, query-string and cross-origin requests on network', () => {
  const w = worker();
  for (const req of [request('/api/attendance-photo?id=private'), request('/photo.webp'), request('/assets/ui.js?v=1'), request('https://other.test/assets/ui.js'), request('/assets/ui.js', { method: 'POST' }), request('/assets/ui.js', { headers: new Headers({ authorization: 'Bearer example' }) })]) {
    let intercepted = false;
    w.handlers.fetch({ request: req, respondWith: () => { intercepted = true; } });
    assert.equal(intercepted, false);
  }
});
test('offline navigation serves explanatory offline page without caching account HTML', async () => {
  const offlinePage = new Response('Offline'); const w = worker({ offline: true, cached: offlinePage });
  let result;
  w.handlers.fetch({ request: request('/', { mode: 'navigate' }), respondWith: p => { result = p; } });
  assert.equal(await result, offlinePage);
  assert.equal(w.saved.length, 0);
});
test('public static assets use cached copies', async () => {
  const cached = new Response('UI'); const w = worker({ cached }); let result;
  w.handlers.fetch({ request: request('/assets/ui.js'), respondWith: p => { result = p; } });
  assert.equal(await result, cached);
  assert.equal(w.fetched.length, 0);
});
test('updates remove only older DDD caches and wait for an explicit update message', async () => {
  const w = worker(); let activation;
  w.handlers.activate({ waitUntil: p => { activation = p; } }); await activation;
  assert.deepEqual(w.deleted, ['ddd-pwa-old']);
  assert.equal(w.skips(), 0);
  w.handlers.message({ data: { type: 'SKIP_WAITING' } });
  assert.equal(w.skips(), 1);
});
