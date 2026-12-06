const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup() {
  const assets = ['/index.html', '/manifest.json', '/static/js/main.js'];
  const template = fs.readFileSync(path.join(__dirname, '../public/service-worker.js'), 'utf8')
    .replace('__BUILD_ID__', 'test').replace('__PRECACHE_MANIFEST__', JSON.stringify(assets));
  const handlers = {};
  const storage = new Map();
  const messages = [];
  let skipWaiting = 0;
  let failInstall = false;
  let fetcher = async () => new Response('network');
  const caches = {
    async open(name) {
      if (!storage.has(name)) storage.set(name, new Map());
      const files = storage.get(name);
      return {
        async addAll(items) {
          if (failInstall) throw new Error('offline');
          for (const item of items) files.set(item, item === '/index.html' ? '<html>Bibliavida</html>' : item === '/manifest.json' ? '{"name":"Bibliavida"}' : 'bundle');
        },
        async match(item) { return files.has(item) ? new Response(files.get(item)) : undefined; },
      };
    },
    async keys() { return [...storage.keys()]; },
    async delete(name) { return storage.delete(name); },
  };
  const self = {
    location: { origin: 'https://bibliavida.example' },
    addEventListener(name, handler) { handlers[name] = handler; },
    clients: { async claim() {}, async matchAll() { return [{ postMessage: message => messages.push(message) }]; } },
    skipWaiting() { skipWaiting += 1; },
  };
  vm.runInNewContext(template, { self, caches, URL, fetch: (...args) => fetcher(...args) });
  function dispatch(type, data = {}) {
    let promise;
    handlers[type]({ ...data, waitUntil(value) { promise = value; }, respondWith(value) { promise = value; } });
    return promise;
  }
  function request(pathname, mode = 'cors', method = 'GET') {
    return { url: `https://bibliavida.example${pathname}`, mode, method };
  }
  return { dispatch, request, caches, storage, messages, skipCount: () => skipWaiting,
    offline() { fetcher = async () => { throw new TypeError('offline'); }; },
    failInstall() { failInstall = true; } };
}

test('App shell and navigation remain available after going offline', async () => {
  const worker = setup();
  await worker.dispatch('install');
  worker.offline();
  const chapter = await worker.dispatch('fetch', { request: worker.request('/leitura/G%C3%AAnesis/10', 'navigate') });
  assert.match(await chapter.text(), /Bibliavida/);
  const manifest = await worker.dispatch('fetch', { request: worker.request('/manifest.json') });
  assert.match(await manifest.text(), /Bibliavida/);
});
test('API, mutations and third-party requests are never intercepted or cached', () => {
  const worker = setup();
  for (const pathname of ['/api', '/api/bible/versions', '/api/bible/chapter', '/api/bible/search', '/api/auth/session', '/api/progress', '/api/auth/password-reset/request', '/bible-nvi.json']) {
    assert.equal(worker.dispatch('fetch', { request: worker.request(pathname) }), undefined);
  }
  assert.equal(worker.dispatch('fetch', { request: worker.request('/manifest.json', 'cors', 'POST') }), undefined);
  assert.equal(worker.dispatch('fetch', { request: { url: 'https://other.example/file', method: 'GET' } }), undefined);
});
test('updates wait for user action and only remove Bibliavida caches', async () => {
  const worker = setup();
  await worker.caches.open('bibliavida-old');
  await worker.caches.open('another-app');
  await worker.dispatch('install');
  assert.equal(worker.skipCount(), 0);
  worker.dispatch('message', { data: { type: 'SKIP_WAITING' } });
  assert.equal(worker.skipCount(), 1);
  await worker.dispatch('activate');
  assert.deepEqual(await worker.caches.keys(), ['another-app', 'bibliavida-test']);
  assert.equal(worker.messages[0].type, 'OFFLINE_READY');
});
test('failed pre-cache prevents installation instead of claiming offline support', async () => {
  const worker = setup();
  worker.failInstall();
  await assert.rejects(worker.dispatch('install'), /offline/);
});
