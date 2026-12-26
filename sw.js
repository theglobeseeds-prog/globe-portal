/* GLOBE portal: lets the portal open as a phone app.
   Keeps copies of the page files only (HTML, CSS, JS, pictures of the site). Staff and student data come from
   script.google.com, which this file never touches. Pages are always checked with the site first, so a new version shows at once. */
var STORE = "globe-pages-1";
var FILE = /\.(html|css|js|webp|png|webmanifest)$/;

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return n !== STORE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || !(url.pathname.slice(-1) === "/" || FILE.test(url.pathname))) return;
  var key = url.origin + url.pathname;                     // one copy per file, whatever comes after the "?"
  e.respondWith(fetch(url.href, { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
    if (res.ok && !res.redirected) { var copy = res.clone(); e.waitUntil(caches.open(STORE).then(function (c) { return c.put(key, copy); })); }
    return res;
  }).catch(function () {
    return caches.match(key).then(function (hit) { return hit || Response.error(); });
  }));
});
