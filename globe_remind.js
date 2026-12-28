/* GLOBE portal: punch reminders on this phone. Used by index.html only, after globe_app.js.
   One phone gets the reminders of one employee: the one who logged in last and said yes here. Log out stops them on this phone;
   the next login of the same employee brings them back by itself. Closing the app does not stop them.
   localStorage "punchRemind": { owner: whose reminders come here, yes: [employees who said yes on this phone], later: {id: day} }. */
(function () {
  var KEY = "punchRemind", UA = navigator.userAgent, iPhone = /iPhone|iPad/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  var phone = iPhone || /Android/i.test(UA), can = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;
  var BASE = new URL("./", location.href).href, me = "", run = 0, info = null, sub = null, busy = false, said = "", line = Promise.resolve();

  function keep() { try { var k = JSON.parse(localStorage.getItem(KEY)) || {}; return { owner: k.owner || "", yes: k.yes || [], later: k.later || {} }; } catch (e) { return { owner: "", yes: [], later: {} }; } }
  function save(k) { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch (e) {} }
  function own(id) { var k = keep(); k.owner = id; save(k); }
  function yes(id, on) { var k = keep(); k.yes = k.yes.filter(function (x) { return x !== id; }); if (on) k.yes = [id].concat(k.yes).slice(0, 5); save(k); }
  function today() { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); }
  function el(id) { return document.getElementById(id); }

  /* ---------- the phone's own part ---------- */
  function worker() {      // getRegistration also finds the one of the whole portal, so the scope is compared
    return navigator.serviceWorker.getRegistration(BASE + "remind/").then(function (r) { return r && r.scope === BASE + "remind/" ? r : null; });
  }
  function find() { return worker().then(function (r) { return r ? r.pushManager.getSubscription() : null; }); }
  function drop() {      // after this nothing can reach this phone, whatever the server still knows
    own(""); sub = null;
    return worker().then(function (r) {
      if (!r) return;
      return Promise.all([r.pushManager.getSubscription().then(function (s) { return s && s.unsubscribe(); }),
        r.getNotifications().then(function (l) { l.forEach(function (n) { n.close(); }); })]);
    });
  }
  function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function parts(s) { return { pushEndpoint: s.endpoint, pushKey: b64(s.getKey("p256dh")), pushAuth: b64(s.getKey("auth")) }; }
  function tell(s, more) { return api(Object.assign({ action: "setReminder" }, parts(s), more)); }
  function name() { return (/iPhone|iPad/.exec(UA) || /Android [\d.]+/.exec(UA) || ["Phone"])[0]; }

  function add(id, turn) {      // this phone now belongs to this employee
    var key = Uint8Array.from(atob(info.key.replace(/-/g, "+").replace(/_/g, "/")), function (c) { return c.charCodeAt(0); });
    var opt = { userVisibleOnly: true, applicationServerKey: key };
    return navigator.serviceWorker.register("globe_remind_sw.js", { scope: "./remind/", updateViaCache: "none" }).then(function (r) {
      return new Promise(function (ok, no) {      // subscribe needs an active worker; "ready" would wait for the one of the whole portal
        if (r.active) return ok(r);
        var w = r.installing || r.waiting, t = setTimeout(function () { no(new Error("slow")); }, 15000);
        w.addEventListener("statechange", function () { if (w.state === "activated") { clearTimeout(t); ok(r); } if (w.state === "redundant") { clearTimeout(t); no(new Error("no worker")); } });
      });
    }).then(function (r) {
      return r.pushManager.subscribe(opt).catch(function (e) {      // an old one with another key is in the way
        return r.pushManager.getSubscription().then(function (s) { if (!s) throw e; return s.unsubscribe().then(function () { return r.pushManager.subscribe(opt); }); });
      });
    }).then(function (s) {
      if (turn !== run) return drop();
      return tell(s, { on: true, device: name() }).then(function () {
        if (turn !== run) return drop();
        sub = s; own(id); info.mine = true; info.elsewhere = false;
      });
    });
  }

  /* ---------- after login ---------- */
  function enter(user) {
    var id = String(user.id || "").toUpperCase(), turn = ++run;
    me = id; info = null; sub = null; said = ""; draw();
    if (!phone) return;
    line = line.catch(function () {}).then(function () {
      if (!can || keep().owner === id) return;
      return find().then(function (s) {      // the reminders of the employee before must stop, also without internet
        if (!s) return;
        if (turn === run) tell(s, { on: false }).catch(function () {});
        return drop();
      });
    }).then(function () { return new Promise(function (ok) { setTimeout(ok, 2500); }); })      // Home loads its figures first
      .then(function () { return turn === run && can ? find() : null; }).then(function (s) {
        if (turn !== run) return;
        return api({ action: "getReminder", pushEndpoint: s ? s.endpoint : "" }).then(function (d) {
          if (turn !== run) return;
          info = d; sub = d.open && d.mine ? s : null;
          if (!d.open || d.mine) return;
          if (d.elsewhere) return s && drop();
          if (can && Notification.permission === "granted" && keep().yes.indexOf(id) !== -1) return add(id, turn);
          return s && drop();
        });
      }).catch(function (e) { console.warn("Reminders:", e && e.message); }).then(function () { if (turn === run) draw(); });
  }

  function leave(real) {      // Log out
    var s = sub; run++; me = ""; info = null; draw();
    if (s) { tell(s, { on: false, logout: true }).catch(function () {}); GlobeSecure.clear(); }      // the server ends the login in the same call
    else real();
    if (can) line = line.catch(function () {}).then(drop).catch(function () {});
  }

  /* ---------- buttons ---------- */
  function turnOn() {
    if (busy || !info) return;
    var turn = run, id = me; busy = true; said = ""; draw();
    Promise.resolve(Notification.requestPermission()).then(function (p) {
      if (p !== "granted") throw new Error(p === "denied" ? "" : "Press “Turn on” again, then “Allow”.");
      line = line.catch(function () {}).then(function () { return add(id, turn).catch(function () { throw new Error("This phone could not turn on reminders. Check the internet and try again."); }); });
      return line;
    }).then(function () {
      if (turn !== run) return;
      yes(id, true); said = "Done. A test notification comes now.";
      api({ action: "testReminder" }).catch(function (e) { if (turn === run) { said = e.message; draw(); } });
      sheet();
    }).catch(function (e) { if (turn === run) said = e.message; }).then(function () { busy = false; draw(); });
  }
  function turnOff() {
    if (busy || !sub) return;
    var turn = run, id = me, s = sub; busy = true; said = ""; draw();
    yes(id, false);
    tell(s, { on: false }).catch(function () {});
    line = line.catch(function () {}).then(drop).catch(function () {}).then(function () { busy = false; if (turn === run && info) { info.mine = false; } draw(); });
  }
  function later() { var k = keep(); k.later = {}; k.later[me] = today(); save(k); draw(); }

  /* ---------- what is shown ---------- */
  function state() {
    if (!info || !info.open) return "";
    if (sub && info.mine) return "on";
    if (!can) return iPhone && navigator.standalone !== true ? "add" : "none";
    if (Notification.permission === "denied") return "blocked";
    return "off";
  }
  function times() {
    var one = function (t) { return [t[0] && "check-in " + t[0], t[1] && "check-out " + t[1]].filter(Boolean).join(", "); }, a = one(info.times), s = info.saturday ? one(info.saturday) : null;
    return a || s ? "Your times: " + (a || "none on weekdays") + "." + (s === null ? "" : " Saturday: " + (s || "no reminder") + ".") : "The office has not entered your times yet.";
  }
  function text(s) {
    return {
      on: "This phone reminds you " + (info && info.before) + " minutes before check-in and check-out.",
      off: "Your phone tells you about " + (info && info.before) + " minutes before check-in and check-out." + (info && info.elsewhere ? " They come to your other phone now. If you turn them on here, that one stops." : ""),
      add: "On iPhone, reminders work only from the Home Screen.",
      none: "This browser cannot show reminders. Open the portal in Chrome.",
      blocked: "Notifications are blocked on this phone. Open the phone's Settings, Apps, Chrome or The Globe, Notifications, and allow them. Then open this page again."
    }[s];
  }
  var STEPS = ["Open this page in Safari", "Tap the Share button", "Tap “Add to Home Screen”, then “Add”", "Open The Globe from the Home Screen, sign in, and press “Turn on”"];
  function list() { return "<ol>" + STEPS.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol>"; }

  function draw() {
    var s = state(), card = el("remindCard"), item = el("remindMenu"), note = el("remindNote");
    if (!card) return;
    var show = phone && s && s !== "on" && (s !== "off" || !info.elsewhere) && keep().later[me] !== today();
    card.hidden = !show;
    card.innerHTML = !show ? "" : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10M10 20a2.200 2.200 0 0 0 4 0"/></svg>' +
      "<div><h2>Punch reminders</h2><p>" + text(s) + "</p>" + (s === "add" ? list() : s === "off" ? "<p>" + safe(times()) + "</p>" : "") + (said ? '<p class="rm-say" role="status">' + safe(said) + "</p>" : "") +
      '<div class="rm-btns">' + (s === "off" ? '<button type="button" class="rm-go"' + (busy ? " disabled" : "") + ">" + (busy ? "Please wait" : "Turn on") + "</button>" : "") + '<button type="button" class="rm-no">Not today</button></div></div>';
    if (show) { if (card.querySelector(".rm-go")) card.querySelector(".rm-go").onclick = turnOn; card.querySelector(".rm-no").onclick = later; }
    item.hidden = !s || (!phone && s !== "on"); item.textContent = "Punch reminders: " + (s === "on" ? "on" : "off");
    note.hidden = s !== "on";
    var box = document.querySelector(".rm-sheet"); if (box) { if (s) fill(box, s); else box.close(); }
  }
  function sheet() {
    var box = document.querySelector(".rm-sheet"), s = state();
    if (!s) return;
    if (!box) { box = document.createElement("dialog"); box.className = "ga-sheet rm-sheet"; box.onclose = function () { box.remove(); }; document.body.appendChild(box); fill(box, s); box.showModal(); }
    el("userMenu").open = false;
  }
  function fill(box, s) {
    box.innerHTML = '<img src="app_icon_192.png" alt=""><h2>Punch reminders are ' + (s === "on" ? "on" : "off") + "</h2><p>" + text(s) + "</p>" + (s === "add" ? list() : "<p>" + safe(times()) + "</p>") +
      (s === "on" ? '<p class="rm-tip">Log out stops them on this phone until you sign in again. To keep them, just close the app.</p>' : "") + (said ? '<p class="rm-say" role="status">' + safe(said) + "</p>" : "") +
      (s === "off" ? '<button type="button" class="rm-go"' + (busy ? " disabled" : "") + ">" + (busy ? "Please wait" : "Turn on") + "</button>" : s === "on" ? '<button type="button" class="rm-off">Turn off on this phone</button>' : "") + '<button type="button" class="rm-x">Close</button>';
    var on = function (c, f) { var b = box.querySelector(c); if (b) b.onclick = f; };
    on(".rm-go", turnOn); on(".rm-off", turnOff); on(".rm-x", function () { box.close(); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var open = window.openDashboard, out = GlobeSecure.logout, row = document.querySelector("#dashHome .top-row"), menu = document.querySelector("#userMenu > div");
    if (!open || !row || !menu) return;
    var css = document.createElement("style");
    css.textContent = "#remindCard{display:flex;gap:14px;align-items:flex-start;margin:0 0 18px;padding:16px 18px;border-radius:18px;background:#fff;box-shadow:0 6px 20px #12304a1f;border-left:4px solid #d3a044}#remindCard[hidden],#remindMenu[hidden],#remindNote[hidden]{display:none}" +
      "#remindCard>svg{flex:none;width:44px;height:44px;padding:9px;border-radius:12px;background:#fbf1d9;color:#7a5410}#remindCard h2{font-size:18px;font-weight:600;color:#12304a}#remindCard p{margin-top:3px;color:#526270;font-size:15px}#remindCard ol{margin:8px 0 0;padding-left:20px;font-size:15px}#remindCard li{margin:5px 0}" +
      ".rm-btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.rm-btns button{min-height:44px;padding:0 20px;border-radius:12px;border:1px solid #d5dde4;background:#fff;color:#12304a;font-weight:600}.rm-btns .rm-go,.ga-sheet .rm-go{border:0;color:#fff;background:linear-gradient(180deg,#3f7fae,#1f5f8b)}.rm-go:disabled{opacity:.6}" +
      ".rm-say{color:#7a5410!important;font-weight:500}.rm-sheet p{margin:8px 0}.rm-sheet .rm-tip{padding:10px 12px;border-radius:12px;background:#fbf1d9;color:#5d4210;font-size:14.5px;text-align:left}.rm-sheet>button{margin-top:10px}#remindNote{font-size:14px;color:#526270}";
    document.head.appendChild(css);
    var card = document.createElement("section"); card.id = "remindCard"; card.hidden = true; row.after(card);
    var item = document.createElement("button"); item.type = "button"; item.id = "remindMenu"; item.hidden = true; item.onclick = function () { said = ""; sheet(); };
    var off = menu.querySelector(".btn-logout"); menu.insertBefore(item, off);
    var note = document.createElement("span"); note.id = "remindNote"; note.hidden = true; note.textContent = "Log out also stops punch reminders on this phone."; off.after(note);
    window.openDashboard = function (user) { open(user); enter(user); };
    GlobeSecure.logout = function () { leave(out); };
  });
})();
