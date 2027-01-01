/* GLOBE portal: a new version comes by itself, also into an app that is never closed. Used by index.html only, after globe_keep.js.
   There is no version number to change at a publish: the files that are running are compared with the files of the site.
   1. A small question (HEAD, no file) tells whether anything was published. GitHub gives every file the time of the last publish.
   2. Only then the running files are looked at. It counts when all come from the same publish and that is more than 10 minutes old
      (GitHub's copies live 10 minutes), or when two looks with a minute between them find the same.
   A look that fails, finds files of two publishes, or gets a copy older than what is running, changes nothing. Then: a page that stayed behind is let go; Home is loaded
   again when nobody is in the middle of something, once for the same version and at most three times in an hour; else a line with a button, on Home too.
   sessionStorage "appNew": which version was loaded and when. No name in it. */
(function () {
  if (!("caches" in window) || !window.crypto || !crypto.subtle || !window.GlobeKeep) return;
  var EVERY = 900000, GAP = 60000, LOST = 5000, FIRST = 60000, AGAIN = 65000, OLD = 600000, SAME = 120000, GIVE_UP = 1800000, ONCE = 3600000, IDLE = 20000;
  var home = null, kept = new WeakMap(), last = {}, known = "", at = 0, looking = false, wait = 0, mixed = 0, next = "", again = 0, ticking = 0, lost = 0, strip = null, newest = 0;      // newest: when the running files were published
  var sent = 0, asked = 0, used = Date.now(), front = 0, typed = [];

  /* ---------- the files that are running ---------- */
  function filesOf(d) {
    var l = [d.location.pathname];
    d.querySelectorAll('script[src],link[rel="stylesheet"]').forEach(function (n) { var u = new URL(n.src || n.href, d.baseURI); if (u.origin === location.origin && l.indexOf(u.pathname) === -1) l.push(u.pathname); });
    return l;
  }
  function sum(res) { return res.arrayBuffer().then(function (b) { return crypto.subtle.digest("SHA-256", b); }).then(function (h) { return Array.from(new Uint8Array(h)).slice(0, 12).map(function (x) { return (x + 256).toString(16).slice(1); }).join(""); }); }
  // What was just loaded: sw.js keeps the copy. Without it the browser's own copy.
  function loaded(path) {
    var own = navigator.serviceWorker && navigator.serviceWorker.controller ? caches.match(location.origin + path) : Promise.resolve(null);
    return own.then(function (r) { return r || fetch(path, { cache: "force-cache" }); }).then(function (r) { if (!r.ok) return ""; newest = Math.max(newest, Date.parse(r.headers.get("last-modified")) || 0); return sum(r); }).catch(function () { return ""; });
  }
  function remember(d) {
    var l = filesOf(d); return Promise.all(l.map(loaded)).then(function (h) { var o = {}; l.forEach(function (p, i) { if (h[i]) o[p] = h[i]; }); return o; });
  }

  /* ---------- looking ---------- */
  function look() {
    if (looking || !home || document.hidden) return;
    looking = true; at = Date.now(); clearTimeout(again);
    fetch(location.pathname, { method: "HEAD", cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("no answer");
      var tag = r.headers.get("etag") || r.headers.get("last-modified") || String(at);
      if (tag !== known || wait) return compare(tag);
    }).then(function () { lost = 0; }, function () {                                          // a phone that wakes up has no internet for some seconds: soon again, then slower
      last = {}; if (wait) return later();
      lost = Math.min(lost ? lost * 3 : LOST, EVERY); again = setTimeout(look, lost);
    }).then(function () { looking = false; });
  }
  function later() { wait = Math.min(wait ? wait * 2 : AGAIN, EVERY); clearTimeout(again); again = setTimeout(look, wait); }
  function compare(tag) {
    var frames = [].slice.call(document.querySelectorAll("#moduleViewer iframe")).filter(function (f) { return kept.get(f); }), all = Object.keys(home);
    frames.forEach(function (f) { Object.keys(kept.get(f)).forEach(function (p) { if (all.indexOf(p) === -1) all.push(p); }); });
    var low = Infinity, high = 0, now = 0, gone = false, time = {};
    return Promise.all(all.map(function (p) {
      return fetch(p, { cache: "no-cache" }).then(function (r) {
        if (r.status === 404 && p !== location.pathname) { gone = true; return "gone"; }      // taken away by the publish, or not there yet
        if (!r.ok || r.redirected) throw new Error("no answer");
        var t = Date.parse(r.headers.get("last-modified")), d = Date.parse(r.headers.get("date"));
        time[p] = t;
        if (t) { low = Math.min(low, t); high = Math.max(high, t); } else low = 0;
        if (d) now = Math.max(now, d);
        return sum(r);
      });
    })).then(function (h) {
      var site = {}, before = last; all.forEach(function (p, i) { site[p] = h[i]; });
      // GitHub gave an old copy: that is not news. The files of one publish are a few seconds apart, so not counted within SAME.
      var older = function (was) { return Object.keys(was).some(function (p) { return was[p] !== site[p] && time[p] < newest - SAME; }); };
      if (older(home) || frames.some(function (f) { return older(kept.get(f)); })) { last = {}; return later(); }
      last = site;
      var whole = high - low <= SAME; mixed = whole ? 0 : mixed || Date.now();
      var sure = whole && !gone && now - high > OLD, half = !whole && Date.now() - mixed < GIVE_UP;
      var differs = function (was) { return Object.keys(was).filter(function (p) { return was[p] !== site[p]; }); };
      var ready = function (was) { return sure || !half && Object.keys(was).every(function (p) { return before[p] === site[p]; }); };
      var d = differs(home), open = half;
      if (!d.length) next = "";                                          // "appNew" stays: it holds the count of this hour
      else if (ready(home)) next = d.map(function (p) { return p + site[p]; }).join();
      else { next = ""; open = true; }
      frames.forEach(function (f) { var was = kept.get(f); if (!differs(was).length) return; if (ready(was)) GlobeKeep.old(f); else open = true; });
      if (open) later(); else { wait = 0; known = tag; }
      tick();
    });
  }

  /* ---------- when it may be loaded ---------- */
  function inside() { return document.getElementById("moduleViewer").style.display === "block"; }
  function seen(n) { return n.isConnected && n.getClientRects().length > 0; }
  function busy() {
    if (document.hidden || inside() || sent || asked || window.pendingUser || GlobeKeep.unsaved()) return true;
    if (used > front && Date.now() - used < IDLE) return true;                                  // someone is using it; just come back and nothing touched yet is fine
    var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.value) return true;
    return words() || document.getElementById("userMenu").open || [].some.call(document.querySelectorAll("dialog[open],.modal-overlay,.gw-over,button:disabled"), seen);
  }
  function note() { try { var o = JSON.parse(sessionStorage.getItem("appNew")); if (o && Date.now() - o.at < ONCE) return o; } catch (e) {} return { n: 0 }; }
  function done() { return note().v === next; }                               // the same version once in an hour, also with the button
  function tried() { return done() || note().n >= 3; }                       // by itself never more than three times in an hour
  function load() { try { sessionStorage.setItem("appNew", JSON.stringify({ v: next, at: Date.now(), n: note().n + 1 })); if (!sessionStorage.getItem("appNew")) return; } catch (e) { return; } location.reload(); }      // without the note it could go on for ever
  function tick() {
    clearTimeout(ticking);
    var page = inside() && GlobeKeep.isOld();
    if (next && !tried() && !busy()) return load();
    if (inside() && (next && !done() || page)) say("There is a new version of this page."); else say(!inside() && next && !done() ? "There is a new version." : "");
    if (next && !done() || GlobeKeep.isOld(true)) ticking = setTimeout(tick, 3000);
  }
  // The line: over an open page, or at the top of Home, where it stays while Home is scrolled. Empty text takes it away.
  function say(text) {
    var home = !inside(); GlobeKeep.line(home ? "" : text, "Update", press); if (!home) text = "";
    if (!strip) {
      if (!text) return;
      strip = document.createElement("div"); strip.className = "gk-bar"; strip.setAttribute("role", "status"); strip.style.cssText = "position:sticky;top:0;z-index:50";
      var b = document.createElement("button"); b.type = "button"; b.textContent = "Update"; b.onclick = press; strip.append(document.createElement("span"), b);
      document.getElementById("dashScreen").prepend(strip);
    }
    if (strip.firstChild.textContent !== text) strip.firstChild.textContent = text;
    strip.hidden = !text;
  }
  function words() { typed = typed.filter(function (n) { return seen(n) && n.value; }); return typed.length > 0; }      // typed in Home and still there
  function press() {
    if (sent || GlobeKeep.sending()) return say(inside() ? "Saving now. Press again in a moment." : "Please wait. Press again in a moment.");
    if ((GlobeKeep.unsaved() || words()) && !confirm("What you typed is not saved. It will be cleared. Update now?")) return;
    if (next && !done()) load(); else { GlobeKeep.renew(); tick(); }
  }

  /* ---------- what is going on in Home ---------- */
  var net = window.fetch;
  window.fetch = function (u) {
    var p = net.apply(this, arguments); if (!/script\.google\.com/.test(String(u && u.url || u))) return p;
    sent++; var over = function () { sent--; }; p.then(over, over); return p;
  };
  ["get", "create"].forEach(function (k) {                                                    // the fingerprint window
    var c = navigator.credentials, f = c && c[k]; if (!f) return;
    try { c[k] = function () { asked++; var p = f.apply(c, arguments), over = function () { asked--; }; p.then(over, over); return p; }; } catch (e) {}
  });
  ["pointerdown", "touchstart", "keydown", "wheel", "input"].forEach(function (n) {
    document.addEventListener(n, function (e) { used = Date.now(); if (n === "input" && typed.indexOf(e.target) === -1) typed.push(e.target); }, { capture: true, passive: true });
  });
  document.addEventListener("load", function (e) {                                            // a page inside Home
    var f = e.target; if (f.tagName !== "IFRAME") return;
    kept.delete(f); setTimeout(function () { try { if (f.isConnected && f.contentDocument) remember(f.contentDocument).then(function (o) { kept.set(f, o); }); } catch (x) {} }, 1000);
  }, true);
  document.addEventListener("visibilitychange", function () { if (document.hidden) return; front = Date.now(); if (Date.now() - at > (lost ? LOST : wait ? AGAIN : GAP)) look(); tick(); });
  window.addEventListener("load", function () {
    setTimeout(function () { remember(document).then(function (o) { home = o; }); }, 1000);
    setTimeout(look, FIRST); setInterval(function () { if (Date.now() - at >= EVERY - 1000) look(); }, 60000);
  });
})();
