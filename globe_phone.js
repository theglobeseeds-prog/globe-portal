/* GLOBE portal: registered phone, fingerprint at punch, and consent for the selfie comparison (employee side).
   Used by globe_staff_self_attendance.html. The phone key is made here and cannot be read out of the browser. */
(function () {
  var state = null, myId = "", key = null, ready = null, busy = false, forceNew = false, message = "";

  function $(id) { return document.getElementById(id); }
  function toUrl(buf) {
    var s = "";
    new Uint8Array(buf).forEach(function (x) { s += String.fromCharCode(x); });
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function fromUrl(t) { return Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), function (c) { return c.charCodeAt(0); }); }
  function bytes(t) { return new TextEncoder().encode(t); }
  function send(body) {
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (d) { if (!d || !d.ok) throw new Error((d && d.error) || "Server error"); return d; });
  }

  /* ---------- the phone's key, kept in IndexedDB as a key object that cannot be exported ---------- */
  function store(mode, fn) {
    return new Promise(function (ok, no) {
      var open = indexedDB.open("globe-phone", 1);
      open.onupgradeneeded = function () { open.result.createObjectStore("keys"); };
      open.onerror = function () { no(new Error("This browser cannot remember the phone. Do not use private mode.")); };
      open.onsuccess = function () {
        var tx = open.result.transaction("keys", mode), req = fn(tx.objectStore("keys"));
        tx.oncomplete = function () { open.result.close(); ok(req.result); };
        tx.onerror = function () { no(tx.error); };
      };
    });
  }
  function loadKey(make) {
    if (key) return Promise.resolve(key);
    return store("readonly", function (s) { return s.get("phone"); }).then(function (pair) {
      if (pair || !make) return pair;
      return crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]).then(function (made) {
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
        return store("readwrite", function (s) { return s.put(made, "phone"); }).then(function () { return made; });
      });
    }).then(function (pair) {
      if (!pair) return null;
      return crypto.subtle.exportKey("spki", pair.publicKey).then(function (spki) {
        return crypto.subtle.digest("SHA-256", spki).then(function (h) {
          key = { pair: pair, spki: toUrl(spki), id: Array.from(new Uint8Array(h)).map(function (x) { return ("0" + x.toString(16)).slice(-2); }).join("").slice(0, 32) };
          return key;
        });
      });
    });
  }
  function signText(text) { return crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key.pair.privateKey, bytes(text)).then(toUrl); }

  /* ---------- question from the server, fetched early so the fingerprint window opens at once on tap ---------- */
  function prepare() {
    if (!state || (!state.needed && !state.from)) return null;
    ready = { at: Date.now(), reply: send({ action: "punchChallenge" }) };
    ready.reply.catch(function () { ready = null; });
    return ready.reply;
  }
  function question() {
    var r = ready && Date.now() - ready.at < 240000 ? ready.reply : prepare();
    ready = null;
    return r;
  }
  function askFinger(q, credId) {
    return navigator.credentials.get({ publicKey: {
      challenge: bytes(q.challenge), rpId: q.rpId, userVerification: "required", timeout: 60000,
      allowCredentials: [{ type: "public-key", id: fromUrl(credId), transports: ["internal"] }]
    } });
  }
  function why(err) {
    if (err && (err.name === "NotAllowedError" || err.name === "AbortError")) return "Fingerprint was cancelled or took too long. Please try again.";
    return (err && err.message) || "It did not work. Please try again.";
  }

  function mine() { return !!(state && state.active && state.active.id === myId); }

  // Proof for one punch: signed by this phone and, where linked, by the fingerprint.
  function sign(type) {
    if (!state || !state.needed || state.help) return Promise.resolve({});
    return question().then(function (q) {
      var finger = state.active.credId ? askFinger(q, state.active.credId) : Promise.resolve(null);
      return finger.then(function (c) {
        return signText(q.challenge + "|" + type).then(function (sig) {
          var out = { challenge: q.challenge, phoneSig: sig };
          if (c) {
            out.credId = toUrl(c.rawId); out.clientData = toUrl(c.response.clientDataJSON);
            out.authData = toUrl(c.response.authenticatorData); out.signature = toUrl(c.response.signature);
          }
          return out;
        });
      });
    }).catch(function (err) { prepare(); throw new Error(why(err)); });
  }

  /* ---------- registering ---------- */
  function hasUnlock() {
    var P = window.PublicKeyCredential;
    if (!P || !P.isUserVerifyingPlatformAuthenticatorAvailable) return Promise.resolve(false);
    return P.isUserVerifyingPlatformAuthenticatorAvailable();
  }
  function device() {
    var u = navigator.userAgent, m = u.match(/Android [^;]*; ([^;)]+)/);
    return /iPhone|iPad/.test(u) ? "iPhone / iPad" : m ? "Android " + m[1] : /Windows/.test(u) ? "Windows computer" : /Mac/.test(u) ? "Mac" : "Other";
  }
  // The fingerprint of this phone: the login one if it was set up here, else a new one (needs a fresh password login).
  function findFinger() {
    var here = "";
    try { here = localStorage.getItem("fingerprintUser") || ""; } catch (e) {}
    if (here === curEmp.empId && !forceNew) {
      return send({ action: "punchChallenge" }).then(function (q) {
        return navigator.credentials.get({ publicKey: { challenge: bytes(q.challenge), rpId: q.rpId, userVerification: "required", timeout: 60000 } });
      }).then(function (c) { return toUrl(c.rawId); }, function (err) { forceNew = true; throw err; });
    }
    return send({ action: "passkeySetupOptions" }).then(function (o) {
      return navigator.credentials.create({ publicKey: {
        challenge: bytes(o.challenge), rp: { id: o.rpId, name: "The Globe School" },
        user: { id: bytes(o.userHandle), name: o.userId, displayName: o.name },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", requireResidentKey: true, userVerification: "required" },
        attestation: "none", timeout: 60000
      } });
    }).then(function (c) {
      var r = c.response, id = toUrl(c.rawId);
      return send({
        action: "passkeySave", credId: id, clientData: toUrl(r.clientDataJSON), authData: toUrl(r.getAuthenticatorData()),
        publicKey: toUrl(r.getPublicKey()), alg: r.getPublicKeyAlgorithm(), device: device()
      }).then(function () { forceNew = false; try { localStorage.setItem("fingerprintUser", curEmp.empId); } catch (e) {} return id; });
    });
  }
  function register() {
    if (busy) return;
    busy = true; message = ""; draw();
    hasUnlock().then(function (yes) { return yes ? findFinger() : ""; }).then(function (credId) {
      return loadKey(true).then(function () { return send({ action: "punchChallenge" }); }).then(function (q) {
        return signText(q.challenge + "|REGISTER").then(function (sig) {
          return send({ action: "registerPhone", phoneKey: key.spki, phoneSig: sig, challenge: q.challenge, credId: credId, device: device() });
        });
      });
    }).then(function (d) { busy = false; show(d.phone); }, function (err) { busy = false; message = why(err); draw(); });
  }

  function consent(answer) {
    send({ action: "punchConsent", answer: answer }).then(function (d) { state.consent = d.consent; draw(); }, function (err) { message = err.message; draw(); });
  }

  /* ---------- screen ---------- */
  var ICON = {
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>',
    face: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M9 10v.5M15 10v.5M9 15c1.800 1.300 4.200 1.300 6 0"/>'
  };
  function card(icon, tone, title, text, extra) {
    return '<section class="pg-card"><div class="pg-row"><svg class="pg-ico ' + tone + '" viewBox="0 0 24 24" aria-hidden="true">' + ICON[icon] + '</svg><div><h2>' + title + '</h2><p>' + text + '</p></div></div>' + (extra || "") + '</section>';
  }
  function phoneCard(tone, title, text, btn) {
    return card("phone", tone, title, text,
      (message ? '<div class="pg-err" id="phoneMsg"></div>' : "") +
      (btn ? '<button type="button" class="btn btn-blue btn-full" onclick="GlobePhone.register()"' + (busy ? " disabled" : "") + '>' + (busy ? "Please wait..." : btn) + '</button>' : ""));
  }
  function draw() {
    var el = $("phoneBox");
    if (!el || !state) return;
    if (!state.from) { el.innerHTML = ""; return; }
    var h = "", line = "";
    if (state.help) h = phoneCard("green", "Any phone allowed today", "Admin allowed you to punch from any phone today.");
    else if (mine() && state.active.unlockOk && !message) line = "This is your registered phone. ";   // every day: one line, so the selfie comes soon
    else if (mine() && state.active.unlockOk) h = phoneCard("green", "Registered phone", "Only this phone can punch for you.");
    else if (mine()) h = phoneCard("gold", "Set your fingerprint again", "Your password was changed, so the fingerprint on this phone must be set once more.", "Set fingerprint");
    else if (state.pending && state.pending.id === myId) h = phoneCard("gold", "Waiting for Admin approval", "Your request was sent. You can punch from this phone after Admin approves it.");
    else if (state.active) h = phoneCard("red", "This is not your registered phone", "Punch from your registered phone. If you changed your phone, ask Admin to approve this one.", "Request change to this phone");
    else h = phoneCard("", "Register your phone", "Do this once, on your own phone. After Admin approves it, only this phone can punch for you.", "Register this phone");
    if (!state.consent) {
      h += card("face", "", "Selfie check", "May the school compare your punch selfie with your staff photo, so that nobody else can punch for you? It is done on the Admin’s computer, and no photo goes to any other company. If you say No, you can still punch.",
        '<div class="pg-two"><button type="button" class="btn btn-white btn-full" onclick="GlobePhone.consent(\'NO\')">No</button><button type="button" class="btn btn-blue btn-full" onclick="GlobePhone.consent(\'YES\')">I agree</button></div>');
    } else {
      h += '<div class="pg-small">' + line + 'Selfie check: ' + (state.consent === "YES" ? "you agreed." : "you said No.") +
        ' <button type="button" class="pg-link" onclick="GlobePhone.consent(\'' + (state.consent === "YES" ? "NO" : "YES") + '\')">' + (state.consent === "YES" ? "Stop it" : "Agree now") + '</button></div>';
    }
    if (line && !state.consent) h += '<div class="pg-small">' + line + '</div>';
    el.innerHTML = h;
    if (message) $("phoneMsg").innerText = message;
    updatePunchButtons();
  }
  function show(phone) {
    if (!phone) return;
    state = phone;
    loadKey(false).then(function (k) { myId = k ? k.id : ""; }, function (err) { message = err.message; }).then(function () { draw(); if (!ready) prepare(); });
  }

  window.GlobePhone = {
    show: show, prepare: prepare, sign: sign, register: register, consent: consent,
    // Before the server has answered, the buttons stay as they were; the server checks again in any case.
    ready: function () { return !state || !state.needed || state.help || (mine() && state.active.unlockOk); }
  };
})();
