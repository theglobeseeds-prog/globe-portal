/* GLOBE portal: sends the login token with every server call, and shows private photos.
   Loaded first in every page, so the pages' own fetch(SCRIPT_URL ...) code works unchanged. */
(function () {
  var API = /^https:\/\/script\.google\.com\/macros\/s\/[^\/]+\/exec/;
  var PHOTO = /^https:\/\/(?:drive\.google\.com\/thumbnail\?id=|lh3\.googleusercontent\.com\/d\/)([A-Za-z0-9_-]+)/;
  var BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  var realFetch = window.fetch.bind(window);
  var page = location.pathname.split("/").pop().toLowerCase();
  var isHome = page === "" || page === "index.html";
  var isPublic = isHome || page === "globe_staff_form.html";
  var photos = {};

  function getToken() { try { return sessionStorage.getItem("globeToken") || ""; } catch (e) { return ""; } }

  // Home keeps the opened pages and the server's answers in its own memory (globe_keep.js). null when there is no Home around this page.
  function keeper() { try { return window.top.GlobeKeep || null; } catch (e) { return null; } }

  // Lists of staff, attendance, payroll and time table are not written to the browser's storage any more: they stay in memory only.
  var LISTS = /^globe_\w*cache_v\d+$/, setItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (!LISTS.test(k)) setItem.call(this, k, v); };
  [sessionStorage, localStorage].forEach(function (st) { try { Object.keys(st).forEach(function (k) { if (LISTS.test(k)) st.removeItem(k); }); } catch (e) {} });

  // Staff data is cached by the pages under "globe..." names: remove it at logout. Unsent form drafts stay.
  function clearSession() {
    var K = keeper(); if (K) K.clear(window === window.top ? null : window);
    [sessionStorage, localStorage].forEach(function (st) {
      try {
        Object.keys(st).forEach(function (k) {
          if (/^globe/i.test(k) && !/draft/i.test(k) && k !== "globeLastUserId" && k !== "globeIdSettings") st.removeItem(k);
        });
      } catch (e) {}
    });
  }

  var going = false;
  function toLogin() {
    if (going) return; going = true;
    var K = keeper(), n = K ? K.unsaved() : 0;
    clearSession();
    if (n) alert("Your login has ended. What was not saved in the open pages is cleared. Please sign in again.");
    try { window.top.location.href = "index.html"; } catch (e) { window.location.href = "index.html"; }
  }

  // Shown once to the admin after a new staff login is created.
  function showTempPassword(empId, pass) {
    var box = document.createElement("div");
    box.setAttribute("style", "position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:16px;font-family:sans-serif;");
    var card = document.createElement("div");
    card.setAttribute("style", "background:#fff;border-radius:12px;padding:22px;max-width:360px;color:#142636;line-height:1.5;");
    var text = document.createElement("div");
    text.setAttribute("style", "white-space:pre-line;font-size:15px;");
    text.innerText = "New login created\n\nUser ID: " + empId + "\nTemporary password: " + pass + "\n\nNote it now. It is shown only once. The employee must set a new password at first login.";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.innerText = "I have noted it";
    btn.setAttribute("style", "margin-top:16px;padding:10px 16px;border:0;border-radius:8px;background:#1f5f8b;color:#fff;font-weight:700;cursor:pointer;");
    btn.onclick = function () { box.remove(); };
    card.appendChild(text); card.appendChild(btn); box.appendChild(card); document.body.appendChild(box);
  }

  // Reading goes through the kept answers; saving throws them away first.
  function call(body) {
    var K = keeper(), act = String(body.action || "");
    if (!K) return send(body);
    return /^get[A-Z]/.test(act) ? K.read(window, body, send) : K.write(window, body, send);
  }

  // When many requests go at once, Google sometimes sends one back to us as an opened link (GET). doGet then says "Please login from the
  // portal", although the login is fine. So that answer never ends a login. Reading is asked again; a save is not sent twice, it may be done.
  function lost(body, n) {
    var act = String(body.action || ""), read = /^get[A-Z]/.test(act) || act === "passkeyChallenge";
    if (read && n < 3) return new Promise(function (ok) { setTimeout(ok, 500 * (n + 1) + Math.random() * 500); }).then(function () { return send(body, n + 1); });
    return new Response(JSON.stringify({ ok: false, code: "NO_ANSWER", error: read || /login$/i.test(act) ? "The server did not answer. Please try again." : "The answer did not come. It may be saved already. Please look first, and do it again only if it is missing." }), { headers: { "Content-Type": "application/json" } });
  }

  function send(body, n) {
    body.token = getToken();
    return realFetch(call.url, {
      method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body)
    }).then(function (res) {
      return res.clone().json().then(function (d) {
        if (d && d.code === "LOGIN_REQUIRED" && d.error === "Please login from the portal.") return lost(body, n || 0);
        if (d && d.token) { try { sessionStorage.setItem("globeToken", d.token); } catch (e) {} }
        if (d && d.tempPassword) showTempPassword(d.empId, d.tempPassword);
        if (d && d.code === "LOGIN_REQUIRED" && body.action !== "login") toLogin();
        return res;
      }, function () { return res; });
    });
  }

  window.fetch = function (url, opt) {
    var u = String(url && url.url ? url.url : url);
    var m = u.match(API);
    if (!m) return realFetch(url, opt);
    call.url = m[0];
    var body = {};
    if (opt && opt.body) body = JSON.parse(opt.body);
    else new URL(u).searchParams.forEach(function (v, k) { if (k !== "t") body[k] = v; });
    return call(body);
  };

  /* ---------- private photos ---------- */
  function loadPhoto(id) {
    if (!photos[id]) {
      if (!call.url && window.SCRIPT_URL) call.url = window.SCRIPT_URL;
      photos[id] = call({ action: "getPhoto", id: id }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.ok) throw new Error("no photo");
        return "data:" + d.mime + ";base64," + d.data;
      });
    }
    return photos[id];
  }

  function fixImg(img) {
    var m = String(img.getAttribute("src") || "").match(PHOTO);
    if (!m || img.dataset.photoFailed) return;
    var orig = img.getAttribute("src");
    img.dataset.photoId = m[1];
    img.setAttribute("src", BLANK);
    loadPhoto(m[1]).then(function (data) {
      if (img.dataset.photoId === m[1]) img.setAttribute("src", data);
    }, function () {
      img.dataset.photoFailed = "1";     // let the page's own onerror show the initials
      img.setAttribute("src", orig);
    });
  }

  function scan(node) {
    if (node.nodeType !== 1) return;
    if (node.tagName === "IMG") fixImg(node);
    node.querySelectorAll("img").forEach(fixImg);
  }

  new MutationObserver(function (list) {
    list.forEach(function (x) {
      if (x.type === "attributes") fixImg(x.target);
      else x.addedNodes.forEach(scan);
    });
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });

  // "View" links to a selfie or photo open inside the page.
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[href]");
    var m = a && a.getAttribute("href").match(PHOTO);
    if (!m) return;
    ev.preventDefault();
    loadPhoto(m[1]).then(function (data) {
      var bg = document.createElement("div");
      bg.setAttribute("style", "position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.85);display:flex;align-items:center;justify-content:center;cursor:zoom-out;");
      var img = document.createElement("img");
      img.alt = "Photo";
      img.setAttribute("style", "max-width:94vw;max-height:94vh;border-radius:10px;");
      img.src = data;
      bg.onclick = function () { bg.remove(); };
      bg.appendChild(img);
      document.body.appendChild(bg);
    }, function () { alert("Photo not available"); });
  }, true);

  /* ---------- for the pages that stay open behind Home ---------- */
  ["input", "change", "click"].forEach(function (n) {
    document.addEventListener(n, function (e) {
      var K = e.isTrusted && keeper(); if (!K) return;
      var b = n === "click" && e.target.closest && e.target.closest("button");
      if (b && /^(refresh|try again)$/i.test(b.textContent.trim())) K.force(window);     // the person asks for new: really ask the server
      K.touch(window, e.target, n !== "click");
    }, true);
  });

  /* ---------- the file name of a print that is saved as PDF ----------
     Inside the portal the browser takes the title of the main window. So it gets the title of this page for the print,
     and its own title comes back after it. */
  if (window !== window.top) {
    var realPrint = window.print.bind(window), mainTitle = null;
    var titleBack = function () { if (mainTitle !== null) try { window.top.document.title = mainTitle; } catch (e) {} mainTitle = null; };
    window.addEventListener("afterprint", titleBack); window.addEventListener("pagehide", titleBack);
    window.print = function () {
      try {
        var main = window.top.document, name = document.title.replace(/^The Globe School & Junior College - | \| Globe$/g, "").replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").replace(/[. ]+$/, "").trim();
        if (mainTitle === null) mainTitle = main.title;
        if (name) main.title = name;
      } catch (e) {}
      realPrint();
    };
  }

  /* ---------- page guard ---------- */
  window.GlobeSecure = {
    clear: clearSession,
    logout: function () {
      var t = getToken();
      if (t) call({ action: "logout" }).catch(function () {});
      clearSession();
    }
  };
  // An old saved login without a token is not valid any more.
  if (!getToken()) {
    try { sessionStorage.removeItem("globeSession"); } catch (e) {}
    if (!isPublic) toLogin();
  }
})();
