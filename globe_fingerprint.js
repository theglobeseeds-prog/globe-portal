/* GLOBE portal: fingerprint login (passkeys). The fingerprint stays in the phone; the server gets only a signed answer.
   Used by index.html after globe_secure.js. */
(function () {
  var KEY = "fingerprintUser", LATER = "fingerprintLater"; // not named "globe...", so they stay after logout
  var supported = false, ready = null, busy = false;

  function $(id) { return document.getElementById(id); }
  function get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function put(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }

  function toUrl(buf) {
    var s = "";
    new Uint8Array(buf).forEach(function (x) { s += String.fromCharCode(x); });
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function bytes(text) { return new TextEncoder().encode(text); }

  function send(body) {
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }

  // The question from the server is fetched early, so the fingerprint window opens at once on tap.
  function prepare(action) {
    ready = { action: action, at: Date.now(), reply: send({ action: action }) };
    ready.reply.catch(function () { ready = null; });
    return ready.reply;
  }
  function options(action) {
    var r = ready && ready.action === action && Date.now() - ready.at < 240000 ? ready.reply : prepare(action);
    ready = null;
    return r.then(function (d) { if (!d || !d.ok) throw new Error((d && d.error) || "Server error"); return d; });
  }

  function why(err) {
    if (err && (err.name === "NotAllowedError" || err.name === "AbortError")) return "Fingerprint was cancelled or took too long. Please try again.";
    if (err && err.name === "InvalidStateError") return "Fingerprint login is already set on this device.";
    if (err && err.name === "NotSupportedError") return "This device cannot be used for fingerprint login.";
    return (err && err.message) || "Fingerprint did not work. Please try again.";
  }

  function login() {
    if (busy) return;
    busy = true; showErr("");
    var btn = $("fpLoginBtn"), text = $("fpLoginText");
    btn.disabled = true; text.innerText = "Waiting for fingerprint...";
    options("passkeyChallenge").then(function (o) {
      return navigator.credentials.get({ publicKey: {
        challenge: bytes(o.challenge), rpId: o.rpId, userVerification: "required", timeout: 60000
      } });
    }).then(function (c) {
      text.innerText = "Signing in...";
      return send({
        action: "passkeyLogin", device: window.deviceKind ? deviceKind() : "", credId: toUrl(c.rawId), clientData: toUrl(c.response.clientDataJSON),
        authData: toUrl(c.response.authenticatorData), signature: toUrl(c.response.signature)
      });
    }).then(function (res) {
      if (res && res.code === "PASSKEY_OLD") { put(KEY, ""); put(LATER, ""); refresh(); }
      if (!res || !res.ok) throw new Error((res && res.error) || "Fingerprint login did not work.");
      put(KEY, res.user.userId);
      finishLogin(res, res.user.userId);
    }).catch(function (err) { showErr(why(err)); prepareIfOn(); })
      .finally(function () { busy = false; btn.disabled = false; text.innerText = "Sign in with fingerprint"; });
  }

  function device() {
    var u = navigator.userAgent;
    return /iPhone|iPad/.test(u) ? "iPhone / iPad" : /Android/.test(u) ? "Android phone" : /Windows/.test(u) ? "Windows computer" : /Mac/.test(u) ? "Mac" : "Other";
  }

  function setup() {
    if (busy) return;
    busy = true;
    var btn = $("fpSetupBtn"), msg = $("fpMsg"), who = currentUser && currentUser.id;
    btn.disabled = true; btn.innerText = "Waiting for fingerprint..."; msg.className = "fp-msg"; msg.innerText = "";
    options("passkeySetupOptions").then(function (o) {
      return navigator.credentials.create({ publicKey: {
        challenge: bytes(o.challenge), rp: { id: o.rpId, name: "The Globe School" },
        user: { id: bytes(o.userHandle), name: o.userId, displayName: o.name },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", requireResidentKey: true, userVerification: "required" },
        attestation: "none", timeout: 60000
      } });
    }).then(function (c) {
      btn.innerText = "Saving...";
      var r = c.response;
      return send({
        action: "passkeySave", credId: toUrl(c.rawId), clientData: toUrl(r.clientDataJSON), authData: toUrl(r.getAuthenticatorData()),
        publicKey: toUrl(r.getPublicKey()), alg: r.getPublicKeyAlgorithm(), device: device()
      });
    }).then(function (res) {
      if (!res || !res.ok) throw new Error((res && res.error) || "Not saved");
      put(KEY, who); put(LATER, "");
      msg.className = "fp-msg good"; msg.innerText = "Done. Next time, sign in with your fingerprint.";
      btn.style.display = "none"; $("fpLaterBtn").innerText = "Close";
      refresh();
    }).catch(function (err) { msg.innerText = why(err); if (currentUser) prepare("passkeySetupOptions"); })
      .finally(function () { busy = false; btn.disabled = false; btn.innerText = "Turn on fingerprint"; });
  }

  function open() {
    if ($("userMenu")) $("userMenu").open = false;
    $("fpMsg").className = "fp-msg"; $("fpMsg").innerText = "";
    $("fpSetupBtn").style.display = ""; $("fpLaterBtn").innerText = "Not now";
    $("fpModal").style.display = "flex";
    prepare("passkeySetupOptions").then(function (d) { if (d && !d.ok) $("fpMsg").innerText = d.error; }, function () {});
  }
  function close() {
    $("fpModal").style.display = "none";
    if (currentUser && get(KEY) !== currentUser.id) put(LATER, currentUser.id);
  }

  function menu() {
    if (!currentUser) return;
    if (get(KEY) !== currentUser.id) return open();
    if (!confirm("Turn off fingerprint login on all your devices?")) return;
    send({ action: "passkeyRemove" }).then(function (r) {
      if (r && r.ok) { put(KEY, ""); put(LATER, currentUser ? currentUser.id : ""); refresh(); alert("Fingerprint login is off."); }
      else alert((r && r.error) || "Not changed");
    }, function () { alert("Network error. Not changed."); });
  }

  function prepareIfOn() { if (supported && get(KEY) && !currentUser) prepare("passkeyChallenge"); }

  function refresh() {
    $("fpLoginBox").style.display = supported && get(KEY) ? "" : "none";
    var m = $("fpMenuBtn");
    m.style.display = supported ? "" : "none";
    m.innerText = currentUser && get(KEY) === currentUser.id ? "Turn off fingerprint login" : "Set up fingerprint login";
  }

  window.GlobeFingerprint = {
    login: login, setup: setup, menu: menu, close: close, refresh: refresh,
    // After a password login: offered once per person on a device.
    offer: function () {
      refresh();
      if (supported && currentUser && get(KEY) !== currentUser.id && get(LATER) !== currentUser.id) open();
    },
    // The server switches off fingerprints made with the old password.
    passwordChanged: function () { put(KEY, ""); put(LATER, ""); refresh(); },
    loggedOut: function () { $("fpModal").style.display = "none"; refresh(); prepareIfOn(); }
  };

  document.addEventListener("DOMContentLoaded", function () {
    var P = window.PublicKeyCredential;
    if (!P || !P.isUserVerifyingPlatformAuthenticatorAvailable || !window.AuthenticatorAttestationResponse || !AuthenticatorAttestationResponse.prototype.getPublicKey) return;
    P.isUserVerifyingPlatformAuthenticatorAvailable().then(function (yes) { supported = !!yes; refresh(); prepareIfOn(); }, function () {});
  });
})();
