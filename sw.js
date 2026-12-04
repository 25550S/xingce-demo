/* 行测成长记 · 仅在 https GitHub Pages 上注册，file:// 不用 */
var VER = (function () {
  try { return new URL(self.location.href).searchParams.get('v') || '1'; }
  catch (e) { return '1'; }
})();
var CACHE = 'xingce-shell-' + VER;
var PRE = ['./', './index.html', './app-ver.json', './csmap-presets.json', './csmap-era-notes.json', './csmap-panel.js', './csmap-simple.json', './csmap.css', './tiku/qb.json', './tiku/zhengzhi.json'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(PRE.map(function (u) { return c.add(new Request(u, {cache: 'reload'})).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('xingce-shell-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  var path = url.pathname || '';
  var isDoc = req.mode === 'navigate' || /\.html$/.test(path) || /\/$/.test(path) || /app-ver\.json$/.test(path);
  var isTiku = /\/tiku\//.test(path);
  var isCdnFig = /(jsdelivr|githack|raw\.githubusercontent)/.test(url.host) && /\/tiku\//.test(path);
  if (isDoc) {
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (r) { return r || caches.match('./index.html') || caches.match('./'); });
    }));
    return;
  }
  if (isTiku || isCdnFig) {
    e.respondWith(caches.open(CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok) c.put(req, res.clone());
          return res;
        });
      });
    }).catch(function () { return fetch(req); }));
  }
});
