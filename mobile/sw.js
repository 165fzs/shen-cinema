/* 双人影院 PWA Service Worker：缓存同源页面外壳、本地脚本与图标，视频/音乐/接口不拦截 */
const CACHE = 'shen-cinema-shell-v36';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon.png', './vendor/hls.min.js', './vendor/mqtt.min.js', './vendor/pako.min.js'];
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      await Promise.allSettled(SHELL.map(u => cache.add(new Request(u, {cache: 'reload'})).catch(() => {})));
    } catch (e) {}
    self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // 秒开优先：命中离线壳立即返回并在后台刷新；首次/断网时才等网络
    const cachePromise = caches.open(CACHE);
    const refreshPromise = fetch(req).then(async (resp) => {
      if (resp && resp.ok) {
        try { const cache = await cachePromise; await cache.put('./index.html', resp.clone()); } catch (e) {}
      }
      return resp;
    }).catch(() => null);
    event.respondWith((async () => {
      try {
        const cache = await cachePromise;
        const cached = (await cache.match('./index.html')) || (await cache.match('./'));
        if (cached) return cached;
        const fresh = await refreshPromise;
        return fresh || Response.error();
      } catch (e) {
        return Response.error();
      }
    })());
    event.waitUntil(refreshPromise.then(() => {}).catch(() => {}));
    return;
  }
  if (!/\.(?:html|webmanifest|js|css|png|svg|ico)$/i.test(url.pathname) && !url.pathname.endsWith('/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, {ignoreSearch: true});
    if (hit) {
      fetch(req).then(resp => { if (resp && resp.ok) cache.put(req, resp.clone()).catch(() => {}); }).catch(() => {});
      return hit;
    }
    try {
      const resp = await fetch(req);
      if (resp && resp.ok) cache.put(req, resp.clone()).catch(() => {});
      return resp;
    } catch (e) {
      if (req.destination === 'document') return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
