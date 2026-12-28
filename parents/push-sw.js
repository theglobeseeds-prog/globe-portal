/* The Globe, parents' page: shows the notification. The push is empty, so these words are the same for every parent and
   name no child. ../sw.js keeps the copies of the page files, as on the portal. */
importScripts("../sw.js");

self.addEventListener("push", function (e) {
  e.waitUntil(Promise.all([
    self.registration.showNotification("The Globe School", { body: "There is something new from the school. Touch to open.", icon: "../app_icon_192.png", tag: "globe-school", renotify: true }),
    self.navigator.setAppBadge ? self.navigator.setAppBadge().catch(function () {}) : null,
    pages().then(function (l) { l.forEach(function (c) { c.postMessage("new"); }); })
  ]));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(pages().then(function (l) { 
    if (!l.length) return self.clients.openWindow(self.registration.scope + "?new");      // the page then shows first what is new
    l[0].postMessage("open"); return l[0].focus();
  }));
});
function pages() {
  return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (l) { return l.filter(function (c) { return c.url.indexOf(self.registration.scope) === 0; }); });
}
