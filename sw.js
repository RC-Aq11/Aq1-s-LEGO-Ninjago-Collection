/* 阿琦的乐高忍者收藏册 · 行政中心 PWA Service Worker
   build 2026-12-24bm · cache version njo-shell-bm-v1
   发布新版本时请同时递增 VERSION（例如 bm-v2），旧 cache 会在 activate 清掉。
   离线策略：页面导航 network-first（在线始终拿新 index，离线回落到缓存的 index）；
   同源静态资源（manifest / 字体 / 图标）cache-first 并回写。*/

const VERSION = 'bm-v1';
const CACHE = 'njo-shell-' + VERSION;
const SCOPE = self.registration.scope;
const abs = (p) => new URL(p, SCOPE).href;
const ROOT_URL = abs('./');
const INDEX_URL = abs('index.html');
const ROOT_PATH = new URL(ROOT_URL).pathname;
const INDEX_PATH = new URL(INDEX_URL).pathname;
const SCOPE_PATH = new URL(SCOPE).pathname;
const ASSETS = [
  ROOT_URL,
  INDEX_URL,
  abs('manifest.json'),
  abs('special-gothic.woff2'),
  abs('icon-180.png'),
  abs('icon-192.png'),
  abs('icon-512.png')
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith('njo-shell-') && key !== CACHE)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(SCOPE_PATH)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok && (url.pathname === ROOT_PATH || url.pathname === INDEX_PATH)) {
          const cache = await caches.open(CACHE);
          // 根地址与 index.html 同步写回：两份缓存永远对应同一次导航拿到的最新页面
          const indexCopy = response.clone();
          const rootCopy = response.clone();
          await Promise.all([
            cache.put(INDEX_URL, indexCopy),
            cache.put(ROOT_URL, rootCopy)
          ]);
        }
        return response;
      } catch (_) {
        const cache = await caches.open(CACHE);
        return (await cache.match(INDEX_URL)) || (await cache.match(ROOT_URL)) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request);
    if (hit) return hit;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (_) {
      return (await cache.match(request)) || Response.error();
    }
  })());
});
