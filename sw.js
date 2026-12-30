/* 一起玩 PWA Service Worker：离线壳缓存 + 广告/恶意域名拦截 + 安全响应头加固 */
const CACHE = 'shen-cinema-shell-v100';
const SHELL = ['./', './index.html', './backend.json', './android-latest.json', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon.png', './vendor/hls.min.js', './vendor/mqtt.min.js', './vendor/pako.min.js', './remote.html', './pc.html', './download.html', './version.json'];
const CSP = "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' 'unsafe-eval' blob:; script-src-elem 'self' 'unsafe-inline' 'wasm-unsafe-eval' 'unsafe-eval' blob:; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; media-src 'self' data: blob: https: http:; connect-src 'self' https: http: wss: ws: blob: data:; worker-src 'self' blob:; frame-src 'self' https://165fzs.github.io https://cdn.jsdelivr.net https://fastly.jsdelivr.net blob:; child-src 'self' https://165fzs.github.io https://cdn.jsdelivr.net https://fastly.jsdelivr.net blob:; object-src 'none'; base-uri 'self'; form-action 'self'; manifest-src 'self'; font-src 'self' data:; frame-ancestors 'none';";
const BLOCK_HOSTS = [
  'doubleclick.net','googlesyndication.com','googleadservices.com','adservice.google.com','googletagservices.com',
  'popads.net','popcash.net','propellerads.com','propellerclick.com','onclickads.net','adsterra.com','exoclick.com',
  'juicyads.com','trafficjunky.net','taboola.com','outbrain.com','mgid.com','revcontent.com','criteo.com','criteo.net',
  'adnxs.com','pubmatic.com','rubiconproject.com','openx.net','zedo.com','amazon-adsystem.com','moatads.com',
  'quantserve.com','scorecardresearch.com','adroll.com','yandexadexchange.net','coinhive.com','coin-hive.com',
  'cryptoloot.pro','webminepool.com','jsecoin.com','adf.ly','shorte.st','ouo.io','adfoc.us','linkvertise.com','hilltopads.net','clickadu.com','trafficstars.com','plugrush.com','adcash.com','bidvertiser.com','popmyads.com'
];
function isBlockedHost(host){
  const h = String(host || '').toLowerCase();
  return BLOCK_HOSTS.some(d => h === d || h.endsWith('.' + d));
}
function hardenResponse(resp, isNav){
  if(!resp || resp.status === 0 || resp.status === 204 || resp.status === 304 || resp.status === 206) return resp;
  try{
    const out = new Headers();
    ['content-type','content-range','accept-ranges','etag','last-modified','cache-control','expires'].forEach(k=>{
      const v = resp.headers.get(k); if(v) out.set(k, v);
    });
    out.set('X-Content-Type-Options', 'nosniff');
    out.set('Referrer-Policy', 'no-referrer');
    out.set('X-Robots-Tag', 'noindex, nofollow, noarchive, noimageindex');
    out.set('Cross-Origin-Resource-Policy', 'same-origin');
    out.set('Permissions-Policy', 'geolocation=(self), microphone=(self), camera=(self), payment=(), usb=()');
    if(isNav){
      out.set('Content-Security-Policy', CSP);
      out.set('X-Frame-Options', 'DENY');
      out.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    }
    return new Response(resp.body, {status: resp.status, statusText: resp.statusText, headers: out});
  }catch(e){ return resp; }
}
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
    try {
      const list = await self.clients.matchAll({type: 'window'});
      list.forEach(c => { try { c.postMessage({type: 'SW_ACTIVATED', cache: CACHE}); } catch (e) {} });
    } catch (e) {}
  })());
});
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (isBlockedHost(url.hostname)) {
    event.respondWith(new Response('Blocked by site shield', {status: 403, headers: {'Content-Type': 'text/plain; charset=utf-8', 'X-Blocked-By': 'cinema-shield'}}));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    const pth = url.pathname;
    const isShellPage = (pth === '/' || pth === '/index.html' || pth === '/shen-cinema/' || pth === '/shen-cinema/index.html');
    if (isShellPage) {
      // v1.4.51：首页改 network-first（1.5s 超时回落缓存），避免新版发布后首次打开仍是旧页面配新后端
      const cachePromise = caches.open(CACHE);
      const networkPromise = fetch(req).then(async (resp) => {
        if (resp && resp.ok) {
          try { const cache = await cachePromise; await cache.put('./index.html', resp.clone()); } catch (e) {}
        }
        return resp;
      }).catch(() => null);
      event.respondWith((async () => {
        try {
          const cache = await cachePromise;
          const cached = (await cache.match('./index.html')) || (await cache.match('./'));
          const fresh = await Promise.race([
            networkPromise,
            new Promise(resolve => setTimeout(() => resolve(null), 1500))
          ]);
          if (fresh && fresh.ok) return hardenResponse(fresh, true);
          if (cached) return hardenResponse(cached, true);
          const late = await networkPromise;
          return late ? hardenResponse(late, true) : Response.error();
        } catch (e) {
          try {
            const cache = await cachePromise;
            const cached = (await cache.match('./index.html')) || (await cache.match('./'));
            if (cached) return hardenResponse(cached, true);
          } catch (e2) {}
          return Response.error();
        }
      })());
      event.waitUntil(networkPromise.then(() => {}).catch(() => {}));
      return;
    }
    // 子页面（remote.html）：网络优先，失败回退缓存；不覆盖首页壳
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const resp = await fetch(req);
        if (resp && resp.ok) {
          cache.put(req, resp.clone()).catch(() => {});
          return resp;
        }
      } catch (e) {}
      const hit = await cache.match(url.pathname === '/shen-cinema/remote.html' ? './remote.html' : req, {ignoreSearch: true});
      return hit || Response.error();
    })());
    return;
  }
  // 配置/版本清单：网络优先，失败回退缓存；云端停掉时也能读到上次可用线路
  if (/\.json$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      let ctrl = null, tm = null;
      try {
        ctrl = new AbortController();
        tm = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 2500);
        const resp = await fetch(req, {signal: ctrl.signal});
        if (tm) clearTimeout(tm);
        if (resp && resp.ok) { cache.put(req, resp.clone()).catch(() => {}); return resp; }
        const hit = await cache.match(req, {ignoreSearch: true});
        return hit || resp;
      } catch (e) {
        if (tm) clearTimeout(tm);
        const hit = await cache.match(req, {ignoreSearch: true});
        return hit || Response.error();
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
      return hardenResponse(hit, false);
    }
    try {
      const resp = await fetch(req);
      if (resp && resp.ok) cache.put(req, resp.clone()).catch(() => {});
      return hardenResponse(resp, false);
    } catch (e) {
      if (req.destination === 'document') return hardenResponse((await cache.match('./index.html')) || Response.error(), true);
      return Response.error();
    }
  })());
});
