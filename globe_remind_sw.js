/* GLOBE portal: shows "Reminder for Check-In" and "Reminder for Check-Out". Its scope is ./remind/, where no page is, so it
   never takes part in loading pages (that is sw.js). The message holds only IN or OUT and the time: no name. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

var HOME = new URL("./", self.location.href).href;
self.addEventListener("push", function (e) {
  var d = {}, at = "";
  try { d = e.data.json(); at = /^\d{1,2}:\d\d [AP]M$/.test(d.t) ? d.t : ""; } catch (x) {}
  var say = {
    IN: ["Reminder for Check-In", (at ? "Check-in time is " + at + ". " : "") + "Please open The Globe app and punch in."],
    OUT: ["Reminder for Check-Out", (at ? "Check-out time is " + at + ". " : "") + "Please punch out before you leave."],
    TEST: ["Punch reminders are on", "This phone will remind you before check-in and check-out."]
  }[d.k] || ["Punch reminder", "Please open The Globe app and check your punch."];
  e.waitUntil(self.registration.showNotification(say[0], { body: say[1], icon: HOME + "app_icon_192.png", tag: "punch-" + (d.k || "X") + "-" + (d.d || ""), data: d.k || "" }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (l) {
    l = l.filter(function (c) { return c.url.indexOf(HOME) === 0 && c.url.indexOf(HOME + "parents/") !== 0 && c.frameType !== "nested"; });
    return l.length ? l[0].focus() : self.clients.openWindow(HOME);
  }));
});
