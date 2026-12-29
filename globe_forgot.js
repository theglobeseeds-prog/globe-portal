/* GLOBE portal: "Forgot password?" on the sign-in page. Used by index.html only.
   Staff: a request to Admin and Principal. Admin, Principal, Accounts: a code by email.
   The server gives every ID the same answer, so nothing here says whether an ID is right. */
var GlobeForgot = (function () {
  var KEY = "forgotTicket";            // this browser's ticket for the email code; without it the code is of no use
  var office = false, busy = false;

  function $(id) { return document.getElementById(id); }
  function safe(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function kept() { try { var t = JSON.parse(sessionStorage.getItem(KEY) || "null"); return t && t.until > Date.now() ? t : null; } catch (e) { return null; } }
  function keep(t) { try { if (t) sessionStorage.setItem(KEY, JSON.stringify(t)); else sessionStorage.removeItem(KEY); } catch (e) {} }
  function send(body) {
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }

  function draw(title, html) {
    $("forgotCard").innerHTML = '<div class="modal-head"><h2 id="forgotTitle">' + title + '</h2><button type="button" class="modal-close" aria-label="Close" onclick="GlobeForgot.close()">✖</button></div>' + html;
    $("forgotModal").style.display = "flex";
  }
  var ERR = '<div id="fgErr" class="err-box" role="alert"></div>';
  function fail(t) { var e = $("fgErr"); if (!e) return; e.innerText = t; e.style.display = t ? "block" : "none"; }

  // One press at a time. A closed window is left alone when the answer comes.
  function doing(word, body, done) {
    if (busy) return;
    var btn = $("fgGo"), old = btn.innerText; busy = true; btn.disabled = true; btn.innerText = word; fail("");
    send(body).then(function (d) {
      if (!d || !d.ok) throw new Error((d && d.error) || "Server error. Please try again.");
      done(d);
    }).catch(function (e) { fail(e instanceof TypeError ? "No internet. Please try again." : e.message); })
      .finally(function () { busy = false; btn.disabled = false; btn.innerText = old; });
  }

  function ask() {
    var id = $("fgId") ? $("fgId").value : ($("aUser").value || $("sEmpId").value || "");
    draw("Forgot password?", '<div class="mode-tabs"><button type="button" class="mode-btn' + (office ? "" : " active") + '" aria-pressed="' + !office + '" onclick="GlobeForgot.who(false)">Staff</button><button type="button" class="mode-btn' + (office ? " active" : "") + '" aria-pressed="' + office + '" onclick="GlobeForgot.who(true)">Admin, Principal, Accounts</button></div>' +
      "<p>" + (office ? "A code goes to the email saved for this ID in the school’s records." : "Your request goes to Admin and Principal. They give you a temporary password.") + "</p>" +
      '<div class="field"><label for="fgId">User ID / Employee ID</label><input type="text" id="fgId" class="inp uc" autocomplete="username" placeholder="GLB-EMP-001" value="' + safe(id) + '"></div>' + ERR +
      '<button type="submit" class="btn-login" id="fgGo">' + (office ? "Send code to my email" : "Send request") + "</button>");
    $("forgotCard").onsubmit = function (e) {
      e.preventDefault();
      var uid = $("fgId").value.trim().toUpperCase(); if (!uid) return fail("Enter your User ID.");
      var mine = office;
      doing("Sending...", { action: "forgotStart", userId: uid, devicePass: devicePass(uid) }, function (d) {
        if (mine) keep({ id: uid, t: d.ticket, until: Date.now() + 900000 });
        if ($("forgotModal").style.display === "none") return;
        if (mine) code(uid); else sent(uid);
      });
    };
  }

  function sent(uid) {
    draw("Request sent", "<p>For the ID <b>" + safe(uid) + "</b>. Your old password has not changed.</p>" +
      "<ol class=\"steps\"><li>Go to Admin or Principal, or phone them. They must be sure it is you.</li><li>They give you a temporary password.</li><li>Sign in with it, then choose your own password.</li></ol>" +
      "<p>If Admin does not see your request, check the ID and send it again.</p>" +
      '<button type="submit" class="btn-login" id="fgGo">OK</button>');
    $("forgotCard").onsubmit = function (e) { e.preventDefault(); close(); };
  }

  function code(uid) {
    draw("Enter the code", "<p>If the ID <b>" + safe(uid) + "</b> is right and its email is saved, the code is in that email now. Look in Spam too. It works for 15 minutes.</p>" +
      '<div class="field"><label for="fgCode">Code from the email</label><input type="text" id="fgCode" class="inp" maxlength="12" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX"></div>' +
      '<div class="field"><label for="fgNew">New password</label><input type="password" id="fgNew" class="inp" autocomplete="new-password" placeholder="8 or more letters and numbers"></div>' +
      '<div class="field"><label for="fgAgain">New password again</label><input type="password" id="fgAgain" class="inp" autocomplete="new-password"></div>' + ERR +
      '<button type="submit" class="btn-login" id="fgGo">Save new password</button><div class="pin-link-wrap"><button type="button" class="pin-link" onclick="GlobeForgot.again()">Send a new code</button></div>' +
      "<p>No email? The password can still be reset in the school’s Google Sheet, menu Globe Security.</p>");
    $("forgotCard").onsubmit = function (e) {
      e.preventDefault();
      var t = kept(), c = $("fgCode").value.replace(/[^A-Za-z0-9]/g, ""), p = $("fgNew").value.trim();
      if (!t) return fail("This code is too old. Press Send a new code.");
      if (c.length !== 8) return fail("Enter the 8 letters and numbers of the code.");
      if (!p) return fail("Enter a new password.");
      if (p !== $("fgAgain").value.trim()) return fail("The two new passwords are not the same.");
      doing("Saving...", { action: "forgotFinish", ticket: t.t, code: c, newPassword: p }, function () {
        keep(null); GlobeFingerprint.passwordChanged();
        setLoginMode("ADMIN"); $("aUser").value = uid; $("aPass").value = "";
        draw("New password saved", '<div class="ok-box" role="status" style="display:block">Sign in with your new password now. Fingerprint login must be set up again on every device.</div><button type="submit" class="btn-login" id="fgGo">Go to sign in</button>');
        $("forgotCard").onsubmit = function (e) { e.preventDefault(); close(); $("aPass").focus(); };
      });
    };
  }

  function close() { $("forgotModal").style.display = "none"; $("forgotCard").innerHTML = ""; }      // typed passwords do not stay in the page

  return {
    // After going to the mail app and back the page may be new: the code can still be typed.
    open: function () { if (busy) return; var t = kept(); if (t) { office = true; code(t.id); } else ask(); },
    who: function (o) { if (busy) return; office = o; ask(); },
    again: function () { if (busy) return; var t = kept(); keep(null); office = true; ask(); if (t) $("fgId").value = t.id; },
    close: close
  };
})();
