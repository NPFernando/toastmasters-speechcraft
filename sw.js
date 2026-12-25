/* Speaking Club Companion – offline helper.
   Pages: network first (so updates arrive), cached copy when offline.
   Other files from this site: cached copy first. Connections to other sites are left alone. */
var CACHE = "speechcraft-v28";
var CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return /^speechcraft-v\d+$/.test(k) && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
async function serve(req, navigation) {
  var cache;
  try { cache = await caches.open(CACHE); }
  catch (err) { return fetch(req); }
  var key = navigation ? "./index.html" : req;
  if (!navigation) {
    var hit = await cache.match(key);
    if (hit) return hit;
  }
  var res;
  try {
    res = await fetch(req);
  } catch (err) {
    if (navigation) {
      var fallback = await cache.match(key) || await cache.match("./");
      if (fallback) return fallback;
    }
    throw err;
  }
  if (!res.ok) {
    if (navigation && res.status >= 500) return await cache.match(key) || await cache.match("./") || res;
    return res;
  }
  if (res.status === 200 && !res.redirected &&
      (!navigation || /^text\/html\b/i.test(res.headers.get("content-type") || ""))) {
    // A full cache should never prevent an online response.
    await cache.put(key, res.clone()).catch(function () {});
  }
  return res;
}
self.addEventListener("fetch", function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  var navigation = req.mode === "navigate";
  var scope = self.registration.scope;
  if (navigation && url.origin + url.pathname !== scope && url.origin + url.pathname !== scope + "index.html") return;
  e.respondWith(serve(req, navigation));
});
