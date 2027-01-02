/* GLOBE: check-in and check-out with one selfie. Used by globe_checkin.html, and by globe_try.html to try the camera and the matching.
   GLOBE_TRY: nothing is sent and nothing is saved; the page does not even have the address of the server.
   The server decides everything again: registered phone, fingerprint, campus, time. What this page says about the face is only a note:
   a punch without "MATCH" waits for approval, and Admin's own comparison of the saved selfies stays as it was. */
var TRY = !!window.GLOBE_TRY, SCRIPT_URL = TRY ? "" : "https://script.google.com/macros/s/AKfycbx0ita_SccSbDP8W9B6DfAzNG6vuKZBUxCsh4YcYWfKXuXR3NTDecMpvuFnAxXbv1Hc/exec", curEmp = null;
(function () {
  var $ = function (id) { return document.getElementById(id); }, esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var want = new URLSearchParams(location.search).get("do"), P = null, login = null, type = "", stream = null, front = true, tries = 0, own = null, photo = "", working = false, shot = null, proofTries = 0, asked = false, left = false;
  var MAX = 3, WAIT = 45000;

  function view(id) { document.querySelectorAll(".ck-view").forEach(function (v) { v.classList.toggle("on", v.id === id); }); $("finger").classList.remove("on"); }
  function full(cls, html) { stop(); $("say").className = "ck-view ck-full " + cls; $("say").innerHTML = html; view("say"); working = false; }
  function button(id, words, cls, fn) { var b = $(id); b.onclick = fn; }
  function home() {
    left = true; stop();
    if (TRY) { left = false; return tryStart(); }
    try { if (window.parent !== window && window.parent.closeModule) return window.parent.closeModule(); } catch (e) {} location.href = "index.html";
  }
  function open(file, id) { left = true; stop(); try { window.parent.openModule(file, id); } catch (e) { location.href = file; } }
  function send(body) {
    if (TRY) return Promise.reject(new Error("Try page"));
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  function soon(p, ms, words) { return Promise.race([p, new Promise(function (ok, no) { setTimeout(function () { no(new Error(words)); }, ms); })]); }
  function time(t) { var m = /^0?(\d{1,2}:\d\d)(?::\d\d)?\s*([AP]M)/i.exec(t || ""); return m ? m[1] + " " + m[2].toUpperCase() : ""; }
  function oops(words, again) {
    full("", '<h1>Please try again</h1><p role="alert">' + esc(words) + '</p><button type="button" class="gd-go gd-blue" id="b1">Try again</button><button type="button" class="gd-link" id="b2">Cancel</button>');
    $("b1").onclick = again; $("b2").onclick = home;
  }

  /* ---------- who, and is the phone ready ---------- */
  function start() {
    var s = null; try { s = JSON.parse(sessionStorage.getItem("globeSession") || "null"); } catch (e) {}
    if (!s || !s.id) { location.href = "index.html"; return; }
    curEmp = { empId: s.id, fullName: s.name };
    var known = false; try { known = localStorage.getItem("globeCheckinReady") === s.id; } catch (e) {}
    if (known) camera(); else full("", '<div class="ck-spin"></div><p>Opening</p>');      // the phone did this before: the camera opens at once
    ask();
  }
  function ask() {
    login = send({ action: "empLogin", empId: curEmp.empId, sessionCheck: true }).then(function (d) {
      if (!d || !d.ok) throw new Error((d && d.error) || "No answer from the server");
      P = d; curEmp = d.employee; photo = d.employee.photoUrl || "";
      var n = d.next; window.GLOBE_FACE_ON = n.face;
      type = n.do === "DONE" ? "" : n.do === "OUT" || (want === "OUT" && n.ask) ? "OUT" : "IN";
      $("camSay").textContent = "";
      if (!type) { full("good", '<div class="ck-tick">✓</div><h1>Done for today</h1><p class="big">Checked out, ' + time(n.out) + '</p><button type="button" class="gd-go gd-blue" id="b1">OK</button>'); $("b1").onclick = home; return d; }
      if (n.ask && !want) {      // past the middle of the duty without a check-in: the person says which one it is
        full("", "<h1>No check-in today</h1><p>Are you going home, or did you come only now?</p>" + '<button type="button" class="gd-go gd-out" id="b1">Going home: Check-out</button><button type="button" class="gd-go gd-in" id="b2">Came now: Check-in</button><button type="button" class="gd-link" id="b3">Cancel</button>');
        var pick = function (k) { return function () { want = type = k; asked = false; gate(); }; }; $("b1").onclick = pick("OUT"); $("b2").onclick = pick("IN"); $("b3").onclick = home; type = "";
      }
      if (n.face && photo && consent() !== "NO") owner();
      GlobePhone.show(d.phone); setTimeout(gate, 50);
      return d;
    });
    login.catch(function (e) { if (!left && !working) oops(e.message, function () { start(); }); });
    return login;
  }
  function consent() { var s = GlobePhone.state(); return s ? s.consent : P && P.phone ? P.phone.consent : ""; }
  // Called by globe_phone.js after every change. The first time: finger, selfie answer, Admin's OK. After that only the camera.
  function gate() {
    if (!P || !type || left) return;
    var ok = GlobePhone.ready() && (!P.next.face || !!consent());
    if (!ok) { stop(); view("setup"); return; }
    try { localStorage.setItem("globeCheckinReady", curEmp.empId); } catch (e) {}
    if (!stream && !asked) camera();
  }
  window.updatePunchButtons = gate;

  /* ---------- camera ---------- */
  function camera() {
    asked = true; working = false; shot = null; $("cam").classList.remove("took"); $("camSay").textContent = ""; view("cam"); $("cam").classList.toggle("front", front); $("shot").disabled = true;
    place();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return noCam({ name: "NoCamera" });
    stop();
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: front ? "user" : "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }).then(function (s) {
      if (left || !$("cam").classList.contains("on")) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; var v = $("video"); v.srcObject = s; v.onloadeddata = function () { $("shot").disabled = false; }; v.play().catch(function () {});
    }, noCam);
  }
  function noCam(e) {
    oops(/NotAllowed|Security/.test(e.name) ? "The camera is not allowed for this app. Open the phone’s Settings, find the app or Chrome, and allow Camera." : /NotReadable|InUse/.test(e.name) ? "Another app is using the camera. Close it." : "No camera was found on this device.", camera);
  }
  function stop() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } }
  // 3:4 from the middle, without stretching the face.
  function take() {
    var v = $("video"), w = v.videoWidth, h = v.videoHeight, c = document.createElement("canvas"), x = c.getContext("2d"), cw = Math.min(w, h * 3 / 4), ch = cw * 4 / 3;
    if (!w) return null; c.width = 480; c.height = 640;
    if (front) { x.translate(480, 0); x.scale(-1, 1); }
    x.drawImage(v, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, 480, 640);
    return c;
  }
  function stamped(c) {
    var o = document.createElement("canvas"), x = o.getContext("2d"); o.width = 480; o.height = 640; x.drawImage(c, 0, 0);
    x.fillStyle = "rgba(18,48,74,.88)"; x.fillRect(0, 556, 480, 84); x.fillStyle = "#e3b45c"; x.font = "bold 16px sans-serif"; x.fillText((curEmp.empId || "") + " - " + String(curEmp.fullName || "").slice(0, 30), 14, 588);
    x.fillStyle = "#fff"; x.font = "bold 14px sans-serif"; x.fillText(new Date().toLocaleString("en-IN") + " | Check-" + type.toLowerCase() + " | " + Math.round(spot.far) + " m", 14, 616);
    return o.toDataURL("image/jpeg", 0.8).split(",")[1];
  }

  /* ---------- place ---------- */
  var spot = null, finding = null;
  function far(a, b, c, d) { var r = Math.PI / 180, s = Math.sin((c - a) * r / 2), t = Math.sin((d - b) * r / 2); return 12742000 * Math.asin(Math.sqrt(s * s + Math.cos(a * r) * Math.cos(c * r) * t * t)); }
  function place(again) {
    if (TRY) return Promise.resolve();
    if (finding && !again) return finding;
    finding = new Promise(function (ok, no) {
      if (!navigator.geolocation) return no(new Error("This device has no location."));
      navigator.geolocation.getCurrentPosition(function (p) { ok(p.coords); }, function (e) { no(new Error(e.code === 1 ? "The location is not allowed for this app. Open the phone’s Settings and allow Location." : "Your place was not found. Switch on Location, go near a window or outside.")); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    });
    finding.catch(function () {});
    return finding;
  }
  function onCampus() {
    return place().then(function (c) {
      var g = P.config, acc = Math.round(c.accuracy || 0); spot = { lat: c.latitude, lng: c.longitude, acc: acc, far: far(c.latitude, c.longitude, Number(g.lat), Number(g.lng)) };
      if (acc > 150) throw new Error("The location signal is weak. Go near a window or outside.");
      if (Math.round(spot.far) > Number(g.radius || 50)) throw new Error("You are outside the campus, " + Math.round(spot.far) + " m from the centre. The limit is " + (g.radius || 50) + " m.");
    }).catch(function (e) { finding = null; throw e; });
  }

  /* ---------- face ---------- */
  function owner() {      // the staff photo, read once while the person gets ready
    if (own) return own;
    own = (TRY ? Promise.resolve(photo) : photoOf(photo)).then(function (src) { photo = src; return GlobeFace.picture(src); }).then(GlobeFace.face);
    own.catch(function () { own = null; }); return own;
  }
  function photoOf(u) {
    var m = /(?:thumbnail\?id=|\/d\/)([A-Za-z0-9_-]+)/.exec(u); if (!m) return Promise.reject(new Error("No photo"));
    return send({ action: "getPhoto", id: m[1] }).then(function (d) { if (!d || !d.ok) throw new Error("No photo"); return "data:" + d.mime + ";base64," + d.data; });
  }
  function compare(c) {
    if (!TRY && !P.next.face) return Promise.resolve({ say: "" });
    if (!TRY && !photo) return Promise.resolve({ say: "NO PHOTO" });
    if (!TRY && consent() !== "YES") return Promise.resolve({ say: "NO CONSENT" });
    var go = function () { return owner().then(function (a) { if (!a) return { say: "NO PHOTO" }; return GlobeFace.face(c).then(function (b) { if (!b) return { say: "NO FACE" }; var n = GlobeFace.distance(a, b); return { say: n <= GlobeFace.LIMIT ? "MATCH" : "DIFFERENT", n: n }; }); }); };
    return soon(go().catch(go), WAIT, "slow").catch(function () { return { say: "NOT COMPARED" }; });
  }

  /* ---------- one selfie ---------- */
  function press() {
    if (working) return; var c = take(); if (!c) return;
    working = true; shot = c; $("still").src = c.toDataURL("image/jpeg", .9); $("cam").classList.add("took"); $("shot").disabled = $("flip").disabled = true; stop(); $("camSay").textContent = "Checking";
    var t0 = performance.now(), end = function () { $("flip").disabled = false; };
    (TRY ? Promise.resolve() : login.then(onCampus)).then(function () { if (!TRY && !GlobePhone.ready()) return gate(); return compare(c).then(function (f) {
      end(); f.sec = (performance.now() - t0) / 1000; if (left) return;
      if (TRY) return tried(f);
      if (f.say === "DIFFERENT" || f.say === "NO FACE") { tries++; if (tries < MAX) return again(f); }
      prove(f);
    }); }).catch(function (e) { end(); if (!left) oops(e.message, function () { if (P) camera(); else start(); }); });
  }
  function again(f, more) {
    full("bad", '<div class="ck-two"><figure><img alt="Profile photo" src="' + esc(photo) + '"><figcaption>Profile photo</figcaption></figure><figure><img alt="Selfie now" src="' + $("still").src + '"><figcaption>Selfie now</figcaption></figure></div><h1>' + (f.say === "NO FACE" ? "No face was seen" : "Not matched") + "</h1><p>Please try again. Try " + tries + " of " + MAX + "</p>" + (more || "") +
      '<ul><li>Stand in the light</li><li>Take off the mask and sunglasses</li><li>Look straight, only you in the photo</li></ul><button type="button" class="gd-go gd-in" id="b1">Take again</button><button type="button" class="gd-link" id="b2">Cancel</button>');
    $("b1").onclick = camera; $("b2").onclick = home;
  }

  /* ---------- finger, then save ---------- */
  function prove(f, tap) {
    working = true; var s = GlobePhone.state() || {}, asks = s.needed && !s.help && s.active && s.active.credId;
    $("camSay").textContent = "";
    $("finger").innerHTML = (f.say === "MATCH" ? '<p class="okl">Selfie matched</p>' : "") + (asks ? '<svg viewBox="0 0 24 24" width="62" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5 8.500A8 8 0 0 1 19 8M4 13a8 8 0 0 1 16-1c0 2-.2 3.600-.7 5.200M7.500 18.500c.6-1.700.9-3.500.9-5.700a3.600 3.600 0 0 1 7.200 0c0 2.900-.5 5.400-1.500 7.700M12 12.800c0 3-.5 5.600-1.500 7.900"/></svg><h2>Put your finger</h2>' : '<h2>Saving</h2>') + '<div id="fx"></div>';
    $("finger").classList.add("on");
    GlobePhone.sign("PUNCH " + type).then(function (proof) { $("finger").querySelector("h2").textContent = "Saving"; return save(f, proof); }, function (e) {
      working = false; $("fx").innerHTML = '<p role="alert">' + (proofTries++ ? esc(e.message) : "Press the button and put your finger.") + '</p><button type="button" class="gd-go gd-blue" id="b1">Use fingerprint</button><button type="button" class="gd-link" id="b2">Cancel</button>';
      $("b1").onclick = function () { prove(f, true); }; $("b2").onclick = home;
    });
  }
  function save(f, proof) {
    var body = Object.assign({}, proof, { action: "selfPunch", empId: curEmp.empId, punchType: "PUNCH " + type, lat: spot.lat, lng: spot.lng, accuracyMeters: spot.acc, distanceMeters: Math.round(spot.far), selfieBase64: stamped(shot), face: f.say, faceScore: f.n === undefined ? "" : f.n });
    return send(body).then(function (d) {
      if (d && d.ok) return done(d);
      if (d && d.code === "NO_ANSWER") return look(d.error);
      if (d && d.phone) GlobePhone.show(d.phone);
      oops((d && d.error) || "It was not saved", function () { asked = false; ask().then(gate).catch(function () {}); });
    }, function () { return look("No internet. It may be saved already."); });
  }
  // No answer came: the day is asked again before anybody presses twice.
  function look(words) {
    return send({ action: "empLogin", empId: curEmp.empId, sessionCheck: true }).then(function (d) {
      var mark = d && d.ok && (d.todayLogs || []).filter(function (l) { return String(l.PunchType).toUpperCase() === "PUNCH " + type; })[0];
      if (mark) return done({ punchTime: String(mark.PunchTime).replace(/^'/, ""), held: d.next.held.indexOf("PUNCH " + type) !== -1, day: d.next.day });
      throw new Error(words);
    }).catch(function () { oops(words, function () { asked = false; ask().then(gate).catch(function () {}); }); });
  }
  function done(d) {
    var w = type === "IN" ? "Checked in" : "Checked out", at = '<p class="big">' + time(d.punchTime) + (d.held ? " saved" : "") + "</p>", day = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
    if (d.held) {
      full("hold", '<div class="ck-tick">!</div><h1>Sent to Admin</h1>' + at + "<p>" + (tries >= MAX ? "The selfie did not match 3 times. " : "The selfie could not be compared. ") + "Admin or the Principal will look at it. It counts after they approve.</p>" + '<button type="button" class="gd-go gd-blue" id="b1">OK</button>');
      $("b1").onclick = home; return;
    }
    if (d.noIn) {
      full("hold", '<div class="ck-tick">!</div><h1>' + w + "</h1>" + at + '<p>There is no check-in for this day. Send a regularization, otherwise the day is a leave.</p><button type="button" class="gd-go gd-in" id="b1">Send regularization</button><button type="button" class="gd-link" id="b2">Later</button>');
      $("b1").onclick = function () { open("globe_my_attendance.html?open=reg&day=" + d.day, "staff_attendance"); }; $("b2").onclick = home; return;
    }
    full("good", '<div class="ck-tick">✓</div><h1>' + w + "</h1>" + at + "<p>" + day + "</p>"); $("say").onclick = home;
    setTimeout(function () { if (!left) home(); }, 2500);
  }

  /* ---------- the try page ---------- */
  var results = [];
  function tryStart() {
    tries = 0;
    var list = results.map(function (r, i) { return "<li>Selfie " + (i + 1) + ": <b>" + ({ MATCH: "Matched", DIFFERENT: "Not matched", "NO FACE": "No face seen" }[r.say] || "Could not compare") + "</b>" + (r.n === undefined ? "" : ", number " + r.n.toFixed(2)) + ", " + r.sec.toFixed(1) + " seconds</li>"; }).join("");
    full("", '<h1>Try the selfie check</h1><p>This is only a trial. Nothing is saved and nothing is sent. The photos stay in this phone.</p>' + (own && photo ? '<div class="ck-two"><figure><img alt="Profile photo" src="' + photo + '"><figcaption>Profile photo</figcaption></figure></div><button type="button" class="gd-go gd-in" id="b1">Check-in (trial)</button>' : "") +
      '<label class="gd-go ' + (own ? "gd-white" : "gd-blue") + '" style="display:grid;place-items:center;cursor:pointer">' + (own ? "Choose another profile photo" : "Choose a profile photo") + '<input type="file" id="pick" accept="image/*" style="position:absolute;opacity:0;width:1px;height:1px"></label><p class="ck-num" id="trySay" role="status">' + (own ? "Up to " + GlobeFace.LIMIT + " is a match. Try also with another person, in low light, and with a mask." : "Use your passport size photo, like the one in the staff list.") + "</p>" + (list ? "<ul>" + list + "</ul>" : ""));
    if ($("b1")) $("b1").onclick = camera;
    $("pick").onchange = function () {
      var file = this.files[0]; if (!file) return; $("trySay").textContent = "Reading the photo. The first time takes a little longer.";
      if (photo) URL.revokeObjectURL(photo); photo = URL.createObjectURL(file); own = null; results = [];
      owner().then(function (a) { if (!a) { own = null; photo = ""; $("trySay").textContent = "No face was seen in this photo. Choose another one."; } else tryStart(); }, function () { photo = ""; $("trySay").textContent = "This photo did not open, or the internet is off. Try again."; });
    };
  }
  function tried(f) {
    results.push(f); var num = '<p class="ck-num">Number ' + (f.n === undefined ? "none" : f.n.toFixed(2)) + " (up to " + GlobeFace.LIMIT + " is a match), " + f.sec.toFixed(1) + " seconds</p>";
    if (f.say === "MATCH") { full("good", '<div class="ck-tick">✓</div><h1>Selfie matched</h1><p>In the real app the finger is asked now, and the check-in is saved.</p>' + num + '<button type="button" class="gd-go gd-blue" id="b1">OK</button>'); $("b1").onclick = tryStart; return; }
    tries++; if (tries < MAX) return again(f, num);
    full("hold", '<div class="ck-tick">!</div><h1>Sent to Admin</h1><p>In the real app the time is saved now, and Admin or the Principal looks at the selfie. In this trial nothing is sent.</p>' + num + '<button type="button" class="gd-go gd-blue" id="b1">OK</button>'); $("b1").onclick = tryStart;
  }

  $("no").onclick = home; $("setupBack").onclick = home; $("shot").onclick = press; $("flip").onclick = function () { front = !front; camera(); };
  window.addEventListener("pagehide", stop);
  document.addEventListener("visibilitychange", function () { if (document.hidden) { if (stream) { stop(); asked = false; } } else if (!left && !working && !stream && $("cam").classList.contains("on")) camera(); });
  if (TRY) tryStart(); else start();
})();
