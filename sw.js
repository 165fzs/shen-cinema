/* 双人影院 PWA Service Worker：缓存同源页面外壳、本地脚本与图标，视频/音乐/接口不拦截 */
const CACHE = 'shen-cinema-shell-v13';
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
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put('./index.html', fresh.clone()).catch(() => {});
        return fresh;
      } catch (e) {
        const cache = await caches.open(CACHE);
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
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
