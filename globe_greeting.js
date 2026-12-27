/* The Globe: the founders' greeting. By the time of day on the sign-in page and on Home; on festival days also a card
   after sign-in. The words come with the login answer (Festivals.gs), so nothing is waited for. The photo is never changed:
   only the frame and the background around it move. Used by index.html and, for the preview, globe_festivals.html. */
var GlobeGreeting = (function () {
  var KEEP = "globeWishes", SEEN = "gw-seen", STAY = 9000, fresh = false, box = null, timer = 0, waiter = 0;

  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function today() { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); }
  function hour() { return Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" })) % 24; }
  function part() {
    var h = hour();
    return h < 12 ? { id: "sunrise", en: "Good morning", te: "శుభోదయం", say: "మీకు ఈ రోజు శుభప్రదంగా సాగాలి.", saying: "Have a wonderful day." }
      : h < 17 ? { id: "sun", en: "Good afternoon", te: "శుభ మధ్యాహ్నం", say: "మన పిల్లల కోసం మీరు చేస్తున్న కృషికి ధన్యవాదాలు.", saying: "Thank you for all you do for our children." }
      : { id: "evening", en: "Good evening", te: "శుభ సాయంత్రం", say: "ఈ రోజు మీ సేవకు ధన్యవాదాలు.", saying: "Thank you for your work today." };
  }
  // ANITHA RAO K -> Anitha Rao K
  function nice(name) { return String(name || "").trim().toLowerCase().replace(/(^|[\s.(])([^\s.(])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  function hello(name) { var n = nice(name); return part().en + (n ? ", " + n + " garu" : ""); }

  /* ---------- decorations: gold line drawings on navy, 400 x 150 ---------- */
  function many(n, f) { var o = ""; for (var i = 0; i < n; i++) o += f(i); return o; }
  function both(s) { return s + '<g transform="matrix(-1 0 0 1 400 0)">' + s + "</g>"; }
  function spark(x, y, r, c) { return '<path class="tw" style="--d:' + (x % 7) * 0.3 + 's" fill="' + (c || "#ffe6ad") + '" d="M' + x + " " + (y - r) + "q" + r * .15 + " " + r * .85 + " " + r + " " + r + "q" + -r * .85 + " " + r * .15 + " " + -r + " " + r + "q" + -r * .15 + " " + -r * .85 + " " + -r + " " + -r + "q" + r * .85 + " " + -r * .15 + " " + r + " " + -r + 'z"/>'; }
  function burst(x, y, r, c) { return '<g class="tw" style="--d:' + (x % 5) * 0.35 + 's" stroke="' + c + '" stroke-width="2" stroke-linecap="round">' + many(12, function (i) { var a = i * Math.PI / 6, q = i % 2 ? .75 : 1; return '<path d="M' + (x + Math.cos(a) * r * .35).toFixed(1) + " " + (y + Math.sin(a) * r * .35).toFixed(1) + "L" + (x + Math.cos(a) * r * q).toFixed(1) + " " + (y + Math.sin(a) * r * q).toFixed(1) + '"/>'; }) + "</g>"; }
  function lamp(x, y, s) { return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><circle r="20" cy="-14" fill="#ffd98a" opacity=".16"/><path class="fl" fill="#ffd98a" d="M0-32c8 10 7 18 0 22-7-4-8-12 0-22z"/><path fill="#fff6dc" d="M0-22c3 5 3 9 0 11-3-2-3-6 0-11z"/><path fill="#c98a35" d="M-24-8h48c-2 13-11 19-24 19S-22 5-24-8z"/><path fill="#f0c878" d="M-24-8h48l-1 4h-46z"/></g>'; }
  function kite(x, y, a, b, t) { return '<g class="sw" style="transform-origin:' + x + "px " + (y + 70) + 'px"><path d="M' + x + " " + y + "q-14 40 " + t + ' 120" fill="none" stroke="#ffffff70"/><g transform="translate(' + x + " " + y + ") rotate(" + (t > 0 ? -16 : 16) + ')"><path fill="' + a + '" d="M0-24L20 0 0 26-20 0z"/><path fill="' + b + '" d="M0-24L20 0H-20z"/><path stroke="#12304a" stroke-width="1" fill="none" d="M0-24V26M-20 0h40"/><path fill="' + a + '" d="M0 26l6 9H-6z"/></g></g>'; }
  function lotus(x, y, s) { return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')" stroke="#a9742a" stroke-width=".8">' + [[-62, "#d99a4e"], [62, "#d99a4e"], [-36, "#ecbf76"], [36, "#ecbf76"], [0, "#ffe6ad"]].map(function (p) { return '<path transform="rotate(' + p[0] + ')" fill="' + p[1] + '" d="M0 0c-13-14-11-32 0-44 11 12 13 30 0 44z"/>'; }).join("") + "</g>"; }
  function lantern(x, l) { return '<g class="sw" style="transform-origin:' + x + 'px 0"><path d="M' + x + " 0v" + l + '" stroke="#e3b45c"/><g transform="translate(' + x + " " + l + ')"><path fill="#e3b45c" d="M-7 6L0 0l7 6zM-9 34h18l-4 6H-5z"/><path fill="#ffe6ad" stroke="#e3b45c" stroke-width="2" d="M-8 7H8l5 13-5 13H-8l-5-13z"/><path stroke="#c98a35" d="M0 7v26"/></g></g>'; }
  function books(x) { return '<g transform="translate(' + x + ' 112)"><path fill="#fff" d="M0 4c-12-8-26-9-40-7v-30c14-2 28-1 40 7 12-8 26-9 40-7v30C26-5 12-4 0 4z"/><path stroke="#e3b45c" stroke-width="2.500" fill="none" d="M0-26V4M-32-24c8-1 16 0 24 4M-32-16c8-1 16 0 24 4M32-24c-8-1-16 0-24 4M32-16c-8-1-16 0-24 4"/><path fill="#c98a35" d="M-44-28v36c15-3 30-3 44 3 14-6 29-6 44-3v-36l-4 1v30C26 1 12 2 0 10-12 2-26 1-40 3v-30z"/></g>'; }
  function toran() {
    return many(15, function (i) {
      var x = 12 + i * 26.9, sag = Math.sin(((i % 5) + .5) / 5 * Math.PI) * 15;
      return '<g class="sw" style="transform-origin:' + x + "px " + sag + "px;--d:" + i % 4 * .3 + 's"><path fill="' + (i % 2 ? "#4f9a68" : "#3a8156") + '" d="M' + x + " " + (4 + sag) + "c-10 11-8 24 0 33 8-9 10-22 0-33z\"/><path stroke=\"#a8d5b0\" stroke-width=\".8\" d=\"M" + x + " " + (8 + sag) + 'v24"/></g><circle cx="' + (x + 13) + '" cy="' + (8 + sag) + '" r="6.500" fill="' + (i % 2 ? "#e98a2e" : "#ffc34d") + '"/>';
    }) + '<path d="M0 5h400" stroke="#e3b45c" stroke-width="4"/>';
  }
  var ART = {
    sunrise: function () { return '<g class="tw" stroke="#ffd98a" stroke-width="3" stroke-linecap="round">' + many(9, function (i) { var a = Math.PI + i * Math.PI / 8; return '<path d="M' + (330 + Math.cos(a) * 58).toFixed(1) + " " + (150 + Math.sin(a) * 58).toFixed(1) + "L" + (330 + Math.cos(a) * 78).toFixed(1) + " " + (150 + Math.sin(a) * 78).toFixed(1) + '"/>'; }) + '</g><circle cx="330" cy="150" r="46" fill="#f0c878"/>'; },
    sun: function () { return '<g class="tw" stroke="#ffd98a" stroke-width="3" stroke-linecap="round">' + many(14, function (i) { var a = i * Math.PI / 7; return '<path d="M' + (326 + Math.cos(a) * 48).toFixed(1) + " " + (74 + Math.sin(a) * 48).toFixed(1) + "L" + (326 + Math.cos(a) * 62).toFixed(1) + " " + (74 + Math.sin(a) * 62).toFixed(1) + '"/>'; }) + '</g><circle cx="326" cy="74" r="38" fill="#f0c878"/>'; },
    evening: function () { return '<path fill="#ffe6ad" d="M338 32a42 42 0 1 0 26 66 36 36 0 0 1-26-66z"/>' + spark(268, 42, 7) + spark(292, 108, 5) + spark(380, 42, 6); },
    newyear: function () { return burst(62, 58, 42, "#ffd98a") + burst(338, 52, 46, "#ffd98a") + burst(120, 32, 22, "#8fc3e4") + burst(276, 30, 20, "#f29a8a") + burst(28, 118, 18, "#f29a8a") + burst(376, 116, 20, "#8fc3e4") + spark(160, 24, 6) + spark(236, 20, 5); },
    fire: function () { return both('<path stroke="#a86b32" stroke-width="9" stroke-linecap="round" d="M30 144l72-18M30 126l72 18"/><path class="fl" fill="#e8792e" d="M66 28c26 32 40 50 34 74-5 18-18 26-34 26s-30-8-34-26c-4-20 8-30 14-46 6 8 8 14 9 22 10-14 15-28 11-50z"/><path class="fl" style="--d:.3s" fill="#ffc34d" d="M68 66c12 18 20 28 17 40-3 11-10 17-19 17s-17-6-19-17c-2-11 5-17 9-26 4 5 5 8 6 12 5-7 7-15 6-26z"/>' + spark(118, 46, 5) + spark(24, 40, 4)); },
    kite: function () { return kite(62, 50, "#e8792e", "#ffc34d", 24) + kite(334, 44, "#3f8fc4", "#fff", -30) + kite(128, 30, "#3a8156", "#ffe6ad", 10) + kite(268, 28, "#c8453c", "#ffc34d", -8) + spark(24, 104, 5) + spark(378, 116, 5); },
    flag: function () { return '<g class="sw" style="transform-origin:200px 60px"><path fill="#f28c28" d="M-10 20q52-22 105 0t105 0 105 0 105 0v18q-52 22-105 0t-105 0-105 0-105 0z"/><path fill="#fff" d="M-10 38q52-22 105 0t105 0 105 0 105 0v18q-52 22-105 0t-105 0-105 0-105 0z"/><path fill="#3a8a4f" d="M-10 56q52-22 105 0t105 0 105 0 105 0v18q-52 22-105 0t-105 0-105 0-105 0z"/></g>'; },
    lotus: function () { return lotus(64, 128, 1.35) + lotus(336, 128, 1.35) + lotus(124, 134, .75) + lotus(276, 134, .75) + spark(40, 34, 6) + spark(108, 48, 5) + spark(292, 44, 5) + spark(362, 32, 6); },
    moon: function () { return '<path fill="#ffe6ad" d="M92 24a42 42 0 1 0 22 70 36 36 0 0 1-22-70z"/>' + spark(116, 50, 9) + lantern(300, 34) + lantern(338, 62) + lantern(374, 26) + spark(24, 38, 5) + spark(262, 34, 5) + spark(30, 122, 5); },
    colours: function () { var c = ["#e2557b", "#f2a33a", "#4aa3d8", "#58b368", "#a06bd0", "#ffd98a"]; return many(34, function (i) { var x = (i * 71) % 400, y = 12 + (i * 47) % 130, r = 4 + (i * 5) % 13; return '<circle class="tw" style="--d:' + i % 6 * .3 + 's" cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c[i % 6] + '" opacity=".85"/>'; }); },
    star: function () { return both('<path fill="#2f7a50" d="M0 0h118c-10 12-24 10-34 18-12 8-22 6-34 18C38 48 30 62 14 72 8 76 4 78 0 80z"/><path fill="#3f9464" d="M0 0h84c-10 10-20 8-30 16C40 28 30 34 18 50 12 56 6 58 0 60z"/><circle cx="82" cy="24" r="7" fill="#c8453c"/><circle cx="46" cy="44" r="7" fill="#e3b45c"/><circle cx="16" cy="78" r="7" fill="#c8453c"/>' + spark(116, 62, 7) + spark(70, 104, 9) + spark(28, 126, 6)) + '<path class="tw" fill="#ffe6ad" d="M200 4l5 13 14 1-11 9 4 13-12-8-12 8 4-13-11-9 14-1z"/>'; },
    diya: function () { return lamp(60, 126, 1.35) + lamp(340, 126, 1.35) + lamp(122, 136, .8) + lamp(278, 136, .8) + burst(96, 36, 24, "#ffd98a") + burst(306, 34, 26, "#ffd98a") + spark(30, 46, 6) + spark(372, 58, 6) + spark(150, 26, 5) + spark(248, 24, 5); },
    book: function () { return books(66) + books(334) + spark(66, 38, 9) + spark(334, 38, 9) + spark(118, 60, 5) + spark(282, 60, 5) + spark(24, 58, 5) + spark(376, 58, 5); },
    toran: toran,
    quiet: function () { return '<path d="M40 112h72M288 112h72" stroke="#e3b45c" stroke-width="1.500"/>'; }
  };
  function art(id) { return '<svg class="gw-art" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">' + (ART[id] || ART.toran)() + "</svg>"; }
  function photo() { return '<div class="gw-face"><img src="founders.webp" alt="The founders of The Globe"><svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><circle cx="50" cy="50" r="48" pathLength="100"/></svg></div>'; }

  /* ---------- words ---------- */
  function title(w) {
    if (w.when === "before") return { te: w.nameTe, en: w.name };
    if (w.when === "after") return { te: w.nameTe, en: w.name };
    return { te: w.wishTe || w.nameTe, en: w.wish || w.name };
  }
  function words(w, tag) {
    var t = title(w);
    return (t.te ? "<" + tag + ' class="gw-te" lang="te">' + esc(t.te) + "</" + tag + ">" : "") + '<b class="gw-en">' + esc(t.en) + "</b>" +
      (w.textTe ? '<p class="gw-te" lang="te">' + esc(w.textTe) + "</p>" : "") + (w.text ? "<p>" + esc(w.text) + "</p>" : "");
  }

  /* ---------- the festival card: a tap anywhere, Esc or 9 seconds closes it ---------- */
  function close() {
    clearTimeout(timer); if (!box) return;
    var b = box, back = b.back; box = null; document.removeEventListener("keydown", key); b.classList.add("bye"); setTimeout(function () { b.remove(); }, 200);
    if (back && back.focus && document.contains(back)) back.focus({ preventScroll: true });
  }
  function key(e) { if (e.key === "Escape") close(); else if (e.key === "Tab") { e.preventDefault(); box.querySelector("button").focus(); } }
  function card(list, name, stay) {
    if (box) { box.remove(); box = null; document.removeEventListener("keydown", key); }
    clearTimeout(timer);
    var b = document.createElement("div"); b.className = "gw-over" + (list[0].art === "quiet" ? " calm" : ""); b.back = document.activeElement;
    b.innerHTML = '<div class="gw-card" role="dialog" aria-modal="true" aria-label="' + esc(title(list[0]).en) + '"><div class="gw-top">' + art(list[0].art) + "</div>" + photo() +
      '<div class="gw-body"><span class="gw-hi">' + esc(hello(name)) + "</span>" + words(list[0], "h2") + (list[1] ? '<div class="gw-two">' + words(list[1], "h3") + "</div>" : "") +
      '<span class="gw-by">Our founders<small>The Globe School &amp; Junior College</small></span><button type="button">Continue</button></div>' + (stay ? '<i class="gw-left"></i>' : "") + "</div>";
    b.onclick = close; document.body.appendChild(b); box = b; document.addEventListener("keydown", key);
    b.querySelector("button").focus({ preventScroll: true });
    if (stay) timer = setTimeout(close, STAY);
  }

  /* ---------- once a day for each person on a device ---------- */
  function seen(id, mark) {
    var s = {}; try { s = JSON.parse(localStorage.getItem(SEEN) || "{}"); } catch (e) {}
    if (s.day !== today()) s = { day: today(), who: [] };
    var had = s.who.indexOf(id) !== -1;
    if (mark && !had) { s.who.push(id); try { localStorage.setItem(SEEN, JSON.stringify(s)); } catch (e) {} }
    return had;
  }
  function wishes() { try { var w = JSON.parse(sessionStorage.getItem(KEEP) || "null"); return w && w.day === today() && w.list && w.list.length ? w.list : []; } catch (e) { return []; } }

  // With the login answer.
  function keep(res) { fresh = true; try { if (res && res.wishes) sessionStorage.setItem(KEEP, JSON.stringify(res.wishes)); else sessionStorage.removeItem(KEEP); } catch (e) {} }

  function home(user) {
    var band = document.getElementById("founderBand"); if (!band || !user) return;
    var list = wishes(), p = part(), w = list[0], t = w && title(w);
    band.hidden = false; band.className = w ? "fest" + (w.art === "quiet" ? " calm" : "") : "";
    band.innerHTML = art(w ? w.art : p.id) + photo() + '<div class="gw-say"><h2>' + esc(hello(user.name)) + "</h2>" +
      (w ? '<b class="gw-te" lang="te">' + esc(t.te || t.en) + '</b><p class="gw-te" lang="te">' + esc(w.textTe || w.text) + '</p><button type="button" class="gw-more">Read the full message</button>'
        : '<b class="gw-te" lang="te">' + p.te + '</b><p><span class="gw-te" lang="te">' + p.say + "</span> <span>" + p.saying + "</span></p>") + "</div>";
    var more = band.querySelector(".gw-more"); if (more) more.onclick = function () { card(list, user.name, false); };
    var old = document.getElementById("greeting"); if (old) old.hidden = true;
    if (!fresh) return; fresh = false;
    if (!w || seen(user.id)) return;
    // The fingerprint question comes first. Whoever has already gone to a page or pressed something is left alone.
    clearInterval(waiter); var from = Date.now(), moved = false, press = function () { if (!asking()) moved = true; };
    var asking = function () { return ["fpModal", "pinModal"].some(function (id) { var m = document.getElementById(id); return m && m.style.display === "flex"; }); };
    document.addEventListener("pointerdown", press, true);
    waiter = setInterval(function () {
      if (asking() && Date.now() - from < 120000) return;
      clearInterval(waiter); document.removeEventListener("pointerdown", press, true);
      if (moved || window.currentUser !== user || document.getElementById("moduleViewer").style.display === "block") return;
      seen(user.id, true); card(list, user.name, true);
    }, 150);
  }
  function out() { clearInterval(waiter); fresh = false; close(); var b = document.getElementById("founderBand"); if (b) { b.hidden = true; b.innerHTML = ""; } door(); }

  // Sign-in page: no name is known yet, so only the time of day.
  function door() {
    var b = document.querySelector(".founders b"), s = document.querySelector(".founders span"); if (!b || !s) return;
    b.textContent = part().en; s.textContent = "Our founders welcome you";
  }
  document.addEventListener("DOMContentLoaded", door);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) door(); });

  return { keep: keep, home: home, out: out, card: card, art: art };
})();
