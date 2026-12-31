/* GLOBE portal: "Forgot password?" on the sign-in page. Used by index.html only.
   Staff: this phone shows a number; when Admin or Principal has approved it, the new password is chosen here.
   The request stays on this phone: closing the window or the app loses nothing.
   Admin, Principal, Accounts: a code by email.
   The server gives every ID the same answer, so nothing here says whether an ID is right. */
var GlobeForgot = (function () {
  var KEY = "forgotTicket";            // this browser's ticket for the email code; without it the code is of no use
  var MINE = "forgotRequest";          // the staff request of this phone: { id, t: ticket, n: number, until }
  var office = false, busy = false, timer = 0, seen = "", since = 0, shown = "";

  function $(id) { return document.getElementById(id); }
  function safe(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function kept() { try { var t = JSON.parse(sessionStorage.getItem(KEY) || "null"); return t && t.until > Date.now() ? t : null; } catch (e) { return null; } }
  function keep(t) { try { if (t) sessionStorage.setItem(KEY, JSON.stringify(t)); else sessionStorage.removeItem(KEY); } catch (e) {} }
  function mine() { try { var m = JSON.parse(localStorage.getItem(MINE) || "null"); return m && m.t && m.until > Date.now() ? m : null; } catch (e) { return null; } }
  function keepMine(m) { try { if (m) localStorage.setItem(MINE, JSON.stringify(m)); else localStorage.removeItem(MINE); } catch (e) {} }
  function send(body) {
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }

  // Also for the sign-in and "Set or change password and PIN" in index.html.
  // "1", "17", "001", "GLB-EMP-17", "EMP 1", "GLB EMP 001" and "GLB–EMP–001": the full ID, GLB-EMP-001 or GLB-EMP-017. Anything else stays as it was typed.
  function fullId(v) {
    var s = String(v || "").trim().toUpperCase(), m = /^(?:GLB)?(?:EMP)?0*(\d{1,4})$/.exec(s.replace(/[\s._\/\u2010-\u2015\u2212-]+/g, ""));
    return m ? "GLB-EMP-" + ("00" + m[1]).slice(-Math.max(3, m[1].length)) : s;
  }
  // An ID field with "GLB-EMP-" already standing before it, so that only the number is typed. The field itself never holds that part:
  // a full ID (pasted, saved here, or filled by the browser) or another kind of ID makes it go away, so it is never there twice.
  function idBox(el) {
    var row = el.previousElementSibling, box = document.createElement("div"), pre = document.createElement("span"), other = document.createElement("button"), any = false;
    var own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    box.className = "id-box"; pre.className = "id-pre"; pre.innerText = "GLB-EMP-"; pre.id = el.id + "Pre"; el.setAttribute("aria-describedby", pre.id);
    other.type = "button"; other.className = "mini-switch"; other.id = el.id + "Other";
    el.parentNode.insertBefore(box, el); box.appendChild(el); box.appendChild(pre); row.appendChild(other);
    function look() {
      var v = own.get.call(el), on = !any && !/[^\s\d._\/\u2010-\u2015\u2212-]/.test(v);
      box.classList.toggle("short", on); el.inputMode = on ? "numeric" : "text"; el.placeholder = on ? "001" : "Your ID";
      other.innerText = any ? "Use GLB-EMP-" : "Other ID"; other.style.display = on || any ? "inline" : "none";
    }
    pre.onclick = function () { el.focus(); };
    other.onclick = function () { any = !any; el.value = ""; el.focus(); };      // the phone then shows letters, or numbers again
    el.addEventListener("input", look); el.addEventListener("change", look);
    Object.defineProperty(el, "value", { configurable: true, get: function () { return own.get.call(el); }, set: function (v) { own.set.call(el, v); look(); } });
    look();
  }
  var BUSY = "Many people are using the portal now. Wait a minute and press the button again.";

  function draw(title, html) {
    clearTimeout(timer); seen = "";
    $("forgotCard").innerHTML = '<div class="modal-head"><h2 id="forgotTitle">' + title + '</h2><button type="button" class="modal-close" aria-label="Close" onclick="GlobeForgot.close()">✖</button></div>' + html;
    $("forgotModal").style.display = "flex";
  }
  var ERR = '<div id="fgErr" class="err-box" role="alert"></div>';
  function fail(t) { var e = $("fgErr"); if (!e) return; e.innerText = t; e.style.display = t ? "block" : "none"; }

  // One press at a time. A closed window is left alone when the answer comes.
  function doing(word, body, done, refused) {
    if (busy) return;
    var btn = $("fgGo"), old = btn.innerText; busy = true; btn.disabled = true; btn.innerText = word; fail("");
    send(body).then(function (d) {
      if (d && !d.ok && refused && refused(d)) return;
      if (!d || !d.ok) throw new Error((d && d.error) || "Server error. Please try again.");
      done(d);
    }).catch(function (e) { fail(e instanceof TypeError ? "No internet. Please try again." : e instanceof SyntaxError ? BUSY : e.message); })
      .finally(function () { busy = false; btn.disabled = false; btn.innerText = old; });
  }

  function ask() {
    var id = $("fgId") ? $("fgId").value : ($("aUser").value || $("sEmpId").value || "");
    draw("Forgot password?", '<div class="mode-tabs"><button type="button" class="mode-btn' + (office ? "" : " active") + '" aria-pressed="' + !office + '" onclick="GlobeForgot.who(false)">Staff</button><button type="button" class="mode-btn' + (office ? " active" : "") + '" aria-pressed="' + office + '" onclick="GlobeForgot.who(true)">Admin, Principal, Accounts</button></div>' +
      "<p>" + (office ? "A code goes to the email saved for this ID in the school’s records." : "This phone will show a number. Tell it to Admin or Principal. When they approve, choose your new password here.</p><p><b>Use your own phone, not a shared computer.</b> The request stays here for 24 hours.") + "</p>" +
      '<div class="field"><div class="field-row"><label for="fgId">User ID / Employee ID</label></div><input type="text" id="fgId" class="inp uc" autocomplete="username" value="' + safe(id) + '"></div>' + ERR +
      '<button type="submit" class="btn-login" id="fgGo">' + (office ? "Send code to my email" : "Send request") + "</button>");
    idBox($("fgId"));
    $("forgotCard").onsubmit = function (e) {
      e.preventDefault();
      var uid = fullId($("fgId").value); if (!uid) return fail("Enter your User ID.");
      if (/^\+?\d{10,13}$/.test(uid.replace(/[\s-]/g, ""))) return fail("This is a mobile number. Enter your Employee ID, for example GLB-EMP-001. The office can tell you your ID.");
      $("fgId").value = uid;
      var toMail = office, old = mine();
      doing("Sending...", { action: "forgotStart", userId: uid, devicePass: devicePass(uid), oldTicket: old && !toMail ? old.t : "" }, function (d) {
        if (toMail) keep({ id: uid, t: d.ticket, until: Date.now() + 900000 });
        else keepMine({ id: uid, t: d.ticket, n: d.number, until: Date.now() + 86400000 });
        if ($("forgotModal").style.display === "none") return;
        if (toMail) code(uid); else waiting(mine());
      });
    };
  }

  /* ---------- the request of this phone ---------- */
  function waiting(m) {
    draw("Your number", "<p>Password request for the ID <b>" + safe(m.id) + "</b></p>" + '<b class="fg-num">' + safe(m.n) + "</b>" +
      '<p class="fg-state" id="fgState" role="status">Waiting for Admin or Principal</p>' +
      "<ol class=\"steps\"><li>Phone or meet Admin or Principal and tell them this number.</li><li>If they see no request from you, the ID above may be wrong. Ask them for your right ID and send again.</li><li>When they approve, this page asks for your new password.</li></ol>" +
      "<p>You can close this page. Open the app again on this same phone, and the number is here for 24 hours. On a shared computer, cancel the request and use your own phone.</p>" +
      '<button type="submit" class="btn-login" id="fgGo">Check now</button><div class="pin-link-wrap"><button type="button" class="pin-link" onclick="GlobeForgot.fresh()">They see no request, or say the number is wrong</button></div><div class="pin-link-wrap"><button type="button" class="pin-link" onclick="GlobeForgot.cancel()">Cancel this request</button></div>');
    seen = "WAITING"; since = Date.now(); shown = m.t;
    $("forgotCard").onsubmit = function (e) { e.preventDefault(); check(true); };
    check();
  }

  // Asks the server how the request stands, again and again while the window is open.
  function check(pressed) {
    var m = mine(); clearTimeout(timer);
    if (seen !== "WAITING") return;
    if (!m) return close();                    // finished in another tab, or too old
    if (m.t !== shown) return waiting(m);      // asked again in another tab: its number is the right one
    var say = function (t) { if ($("fgState")) $("fgState").innerText = t; };
    if (pressed) say("Checking...");
    send({ action: "forgotCheck", ticket: m.t }).then(function (d) {
      var now = mine(); if (seen !== "WAITING" || !now || now.t !== m.t) return;
      if (!d || !d.ok) throw new Error("no answer");
      if (d.state === "WAITING") { say("Waiting for Admin or Principal"); return again(); }
      show(m, d.state);
    }).catch(function () { if (seen === "WAITING") { say("No internet. Trying again."); again(); } });
    function again() { clearTimeout(timer); timer = setTimeout(function () { if (document.hidden) again(); else check(); }, Date.now() - since < 300000 ? 8000 : 30000); }
  }

  function show(m, state) {
    if (state === "WAITING") return waiting(m);
    if (state === "READY") return choose(m);
    keepMine(null);
    var given = state === "GIVEN", done = state === "DONE";
    draw(given ? "Temporary password given" : done ? "Password already changed" : "Request is over", "<p>" + (given ? "Admin or Principal made a temporary password for you. Ask them for it and sign in with it." : done ? "Sign in with your new password." : "It was not approved, or the time is over. Your old password has not changed. Send a new request, or meet Admin or Principal.") + "</p>" +
      '<button type="submit" class="btn-login" id="fgGo">' + (given || done ? "Go to sign in" : "Send a new request") + "</button>");
    $("forgotCard").onsubmit = function (e) { e.preventDefault(); if (given || done) return toSignIn(m.id); office = false; ask(); $("fgId").value = m.id; };
  }

  var PASS = '<div class="field"><label for="fgNew">New password</label><input type="password" id="fgNew" class="inp" autocomplete="new-password" placeholder="8 or more letters and numbers"></div>' +
    '<div class="field"><label for="fgAgain">New password again</label><input type="password" id="fgAgain" class="inp" autocomplete="new-password"></div>';
  function newPass() {
    var p = $("fgNew").value.trim();
    if (!p) fail("Enter a new password."); else if (p !== $("fgAgain").value.trim()) fail("The two new passwords are not the same."); else return p;
    return "";
  }

  function choose(m) {
    draw("Approved. Choose your password", "<p>For the ID <b>" + safe(m.id) + "</b>. Only you see it. Finish within 2 hours of the approval.</p>" + PASS + ERR + '<button type="submit" class="btn-login" id="fgGo">Save new password</button>');
    $("forgotCard").onsubmit = function (e) {
      e.preventDefault();
      var p = newPass(); if (!p) return;
      doing("Saving...", { action: "forgotFinish", ticket: m.t, newPassword: p }, function () { keepMine(null); saved(m.id); }, function (d) { if (d.code === "REQUEST_OVER") { look(m); return true; } });
    };
  }
  // The answer to the saving may have been lost on the way: ask the server what is true.
  function look(m) { send({ action: "forgotCheck", ticket: m.t }).then(function (d) { if (d && d.ok) show(m, d.state); }).catch(function () {}); }

  function toSignIn(uid) { setLoginMode("ADMIN"); $("aUser").value = uid; $("aPass").value = ""; close(); $("aPass").focus(); }
  function saved(uid) {
    GlobeFingerprint.passwordChanged();
    draw("New password saved", '<div class="ok-box" role="status" style="display:block">Sign in with your new password now. Fingerprint login must be set up again on every device.</div><button type="submit" class="btn-login" id="fgGo">Go to sign in</button>');
    $("forgotCard").onsubmit = function (e) { e.preventDefault(); toSignIn(uid); };
  }

  function code(uid) {
    draw("Enter the code", "<p>If the ID <b>" + safe(uid) + "</b> is right and its email is saved, the code is in that email now. Look in Spam too. It works for 15 minutes.</p>" +
      '<div class="field"><label for="fgCode">Code from the email</label><input type="text" id="fgCode" class="inp" maxlength="12" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX"></div>' +
      PASS + ERR +
      '<button type="submit" class="btn-login" id="fgGo">Save new password</button><div class="pin-link-wrap"><button type="button" class="pin-link" onclick="GlobeForgot.again()">Send a new code</button></div>' +
      "<p>No email? The password can still be reset in the school’s Google Sheet, menu Globe Security.</p>");
    $("forgotCard").onsubmit = function (e) {
      e.preventDefault();
      var t = kept(), c = $("fgCode").value.replace(/[^A-Za-z0-9]/g, ""), p;
      if (!t) return fail("This code is too old. Press Send a new code.");
      if (c.length !== 8) return fail("Enter the 8 letters and numbers of the code.");
      p = newPass(); if (!p) return;
      doing("Saving...", { action: "forgotFinish", ticket: t.t, code: c, newPassword: p }, function () {
        keep(null); saved(uid);
      });
    };
  }

  function close() { clearTimeout(timer); seen = ""; $("forgotModal").style.display = "none"; $("forgotCard").innerHTML = ""; }      // typed passwords do not stay in the page

  // Opens at the request that this phone already has.
  function resume() {
    var m = mine(); if (!m) { keepMine(null); return false; }
    if (fullId(m.id) !== m.id) {        // asked before this correction with a short ID: that request never reached Admin
      keepMine(null); office = false; ask(); $("fgId").value = fullId(m.id); fail("Your ID was not complete, so Admin did not get your request. This is the full ID. Press Send request again.");
      return true;
    }
    waiting(m); return true;
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
  window.addEventListener("load", function () {
    if (window.self === window.top && !currentUser && $("forgotModal").style.display !== "flex") resume();
  });

  return {
    // After going to the mail app and back the page may be new: the code can still be typed.
    open: function () { if (busy) return; var t = kept(); if (t) { office = true; code(t.id); } else if (!resume()) { office = false; ask(); } },
    who: function (o) { if (busy) return; office = o; ask(); },
    again: function () { if (busy) return; var t = kept(); keep(null); office = true; ask(); if (t) $("fgId").value = t.id; },
    fresh: function () { if (busy) return; var m = mine(); office = false; ask(); if (m) $("fgId").value = m.id; $("fgErr").innerText = "Check the ID and send it again. You get a new number. Admin or Principal can also give you a temporary password."; $("fgErr").style.display = "block"; },
    cancel: function () { if (busy) return; var m = mine(); keepMine(null); if (m) send({ action: "forgotCancel", ticket: m.t }).catch(function () {}); close(); },
    // They remembered the password: the request is not needed any more.
    signedIn: function (id) { var m = mine(); if (m && m.id === id) { keepMine(null); send({ action: "forgotCancel", ticket: m.t }).catch(function () {}); } if ($("forgotModal").style.display === "flex") close(); },
    resume: resume,
    fullId: fullId,
    idBox: idBox,
    close: close
  };
})();
