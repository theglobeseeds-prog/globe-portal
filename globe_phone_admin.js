/* GLOBE portal: Admin tab "Phones and sign-ins" in the attendance page.
   The comparison of selfie and staff photo runs in this browser with files from the portal's own "face" folder.
   No photo is sent anywhere. It only flags; attendance is never changed from here. */
(function () {
  // Distance between two faces: 0 = same picture. Above this it is flagged. Tune it with real selfies before trusting it.
  var LIMIT = 0.55, FACE = "face/";
  var root = null, day = "", run = 0, checks = [], engine = null, signs = null, show = "ALL", find = "", all = false;

  function send(body) {
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (d) { if (!d || !d.ok) throw new Error((d && d.error) || "Server error"); return d; });
  }
  function fail(err) { showToast(err.message); }
  function el(id) { return document.getElementById(id); }

  function open(node) {
    root = node;
    if (!day) day = el("attDate").value;
    if (!root.innerHTML) {
      root.innerHTML =
        '<div class="at-card" id="siCard"><div class="at-h"><h2>Staff sign-ins</h2><p id="siTop" role="status">Opening…</p></div>' +
        '<div class="at-bar"><label class="at-f">Show<select id="siShow" class="sel"><option value="ALL">All</option><option value="YES">Signed in</option><option value="NEVER">Never signed in</option></select></label>' +
        '<label class="at-f">Name or ID<input type="search" id="siFind" class="inp" autocomplete="off"></label></div>' +
        '<div class="table-wrap"><table class="at-list"><thead><tr><th>Employee</th><th>Last sign-in</th><th>Phone for punch</th><th></th></tr></thead><tbody id="siList"></tbody></table></div><div class="at-bar" id="siMore" hidden><button type="button" class="btn btn-white" id="siAll"></button></div></div>' +
        '<div class="at-card"><div class="at-h"><h2>Phones</h2><p>Each employee can punch only from one approved phone. If a phone is lost, broken or forgotten, allow any phone for today.</p></div>' +
        '<div class="at-bar"><label class="at-f wide">Employee without a phone today<select id="phHelpEmp" class="sel" style="min-width:240px;"></select></label>' +
        '<button class="btn btn-white" onclick="GlobePhoneAdmin.help()">Allow any phone today</button></div>' +
        '<div class="table-wrap"><table class="at-list"><thead><tr><th>Employee</th><th>Phone</th><th>Fingerprint</th><th>Asked on</th><th>Status</th><th></th></tr></thead><tbody id="phList"></tbody></table></div></div>' +
        '<div class="at-card"><div class="at-h"><h2>Selfie check</h2><p>Compares each selfie with the staff photo on this computer. It only points out what to look at. Attendance does not change.</p></div>' +
        '<div class="at-bar"><label class="at-f">Date<input type="date" id="phDay" class="inp"></label><span id="phEngine" class="wide" role="status" style="font-size:15px;color:var(--muted);padding-bottom:10px;"></span></div>' +
        '<div class="table-wrap"><table class="at-list"><thead><tr><th>Employee</th><th>Punch</th><th>Staff photo</th><th>Selfie</th><th>Phone</th><th>Result</th><th>Your check</th></tr></thead><tbody id="phChecks"></tbody></table></div></div>';
      Promise.resolve().then(function () { root.prepend(el("siCard")); });      // above the reminders, which globe_remind_admin.js puts on top
      el("siShow").value = show; el("siFind").value = find;
      el("siShow").onchange = function () { show = this.value; drawSigns(); };
      el("siFind").oninput = function () { find = this.value; drawSigns(); };
      el("siAll").onclick = function () { all = !all; drawSigns(); };
      el("phDay").value = day;
      el("phDay").onchange = function () { day = this.value; loadChecks(); };
    }
    el("phHelpEmp").innerHTML = '<option value="">Select employee</option>' + staffList.map(function (s) { return '<option value="' + esc(s.EmpID) + '">' + esc(s.EmpID) + " - " + esc(s.FullName) + "</option>"; }).join("");
    loadSigns(); loadPhones(); loadChecks();
  }

  /* ---------- sign-ins ---------- */
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dayText(t) { return Number(t.slice(8, 10)) + " " + MON[Number(t.slice(5, 7)) - 1] + " " + t.slice(0, 4); }
  function timeText(t) { var h = Number(t.slice(11, 13)); return (h % 12 || 12) + t.slice(13, 16) + (h < 12 ? " AM" : " PM"); }
  function loadSigns() {
    return send({ action: "getSignIns" }).then(function (d) {
      // Never signed in first, then the latest sign-in first.
      d.staff.sort(function (a, b) { return !b.last - !a.last || (a.last === b.last ? (a.empId < b.empId ? -1 : 1) : a.last < b.last ? 1 : -1); });
      signs = d; drawSigns();
    }).catch(function (err) { if (!signs) el("siTop").innerText = "Sign-ins did not open. " + err.message; else fail(err); });
  }
  function drawSigns() {
    if (!signs) return;
    var yes = signs.staff.filter(function (s) { return s.last; }).length, q = find.trim().toUpperCase(), FEW = 10;
    el("siTop").innerHTML = "<b>" + yes + "</b> of " + signs.staff.length + " employees signed in. <b>" + (signs.staff.length - yes) + "</b> never signed in." + (signs.since ? " Counted since " + dayText(signs.since) + "." : "");
    var list = signs.staff.filter(function (s) { return (show === "ALL" || (show === "YES") === !!s.last) && (!q || (s.name + " " + s.empId).indexOf(q) !== -1); });
    el("siList").innerHTML = (all || q ? list : list.slice(0, FEW)).map(function (s) {
      return '<tr><td class="at-who full"><b>' + esc(s.name) + "</b><span>" + esc(s.empId) + '</span></td><td class="full" data-l="Last sign-in">' +
        (s.last ? dayText(s.last) + ", " + timeText(s.last) : '<b style="color:var(--danger);">Never signed in</b>') + (s.login ? "" : '<span class="at-sub">The login is not open</span>') +
        '</td><td class="full" data-l="Phone for punch">' + (s.phone === "ACTIVE" ? "Registered" : s.phone ? "Waiting for your approval" : "Not registered") + '</td><td class="full"><div class="at-acts"><button type="button" class="btn btn-sm btn-white" data-log="' + esc(s.empId) + '">See sign-ins</button></div></td></tr>';
    }).join("") || '<tr><td colspan="4" class="at-empty">' + (q ? "No employee matches." : show === "NEVER" ? "Everyone has signed in." : "Nobody here yet.") + "</td></tr>";
    el("siMore").hidden = !!q || list.length <= FEW;
    el("siMore").style.display = el("siMore").hidden ? "none" : "";
    el("siAll").innerText = all ? "Show fewer" : "Show all " + list.length;
  }

  /* ---------- phones ---------- */
  function loadPhones() {
    return send({ action: "getPhones" }).then(function (d) {
      var order = { PENDING: 0, HELP: 1, ACTIVE: 2 };
      var btn = function (p, what, text, cls) { return '<button class="btn btn-sm ' + cls + '" onclick="GlobePhoneAdmin.decide(\'' + esc(p.empId) + "','" + esc(p.id) + "','" + what + '\')">' + text + "</button> "; };
      el("phList").innerHTML = d.phones.sort(function (a, b) { return order[a.status] - order[b.status] || (a.empId < b.empId ? -1 : 1); }).map(function (p) {
        var help = p.status === "HELP";
        return '<tr><td class="at-who full"><b>' + esc(p.name) + "</b><span>" + esc(p.empId) + '</span></td><td class="full" data-l="Phone">' + esc(p.device) + '</td><td class="full" data-l="Fingerprint">' + (help ? "-" : p.unlock ? "Yes" : "Not on this phone") + '</td><td class="full" data-l="Asked on">' + esc(String(p.at).slice(0, 16)) + '</td><td class="full" data-l="Status">' +
          (help ? "Allowed today" : p.status === "ACTIVE" ? "Approved" : p.change ? "Wants to change phone" : "New phone") + '</td><td class="full"><div class="at-acts">' +
          (help ? '<button class="btn btn-sm btn-white" onclick="GlobePhoneAdmin.endHelp(\'' + esc(p.empId) + '\')">Stop</button>'
            : p.status === "ACTIVE" ? btn(p, "REMOVE", "Remove", "btn-white") : btn(p, "APPROVE", "Approve", "btn-green") + btn(p, "REJECT", "Reject", "btn-white")) + "</div></td></tr>";
      }).join("") || '<tr><td colspan="6" class="at-empty">No phones registered yet.</td></tr>';
    }).catch(fail);
  }
  function decide(empId, id, what) {
    var ask = { APPROVE: "Approve this phone for " + empId + "? Check with the person first. An older phone stops working for punches.", REJECT: "Reject this phone for " + empId + "?", REMOVE: "Remove the phone of " + empId + "? They must register again before the next punch." };
    if (!confirm(ask[what])) return;
    send({ action: "decidePhone", empId: empId, id: id, decision: what }).then(function () { loadPhones(); loadSigns(); }, function (err) { fail(err); loadPhones(); });
  }
  function help() {
    var id = el("phHelpEmp").value;
    if (!id) return showToast("Select employee");
    send({ action: "phoneHelp", empId: id, on: "YES" }).then(function () { showToast(id + " can punch from any phone today"); loadPhones(); }, fail);
  }
  function endHelp(id) { send({ action: "phoneHelp", empId: id, on: "NO" }).then(loadPhones, fail); }

  /* ---------- selfie check ---------- */
  function loadChecks() {
    var mine = ++run;
    return send({ action: "getPunchChecks", date: day }).then(function (d) {
      if (mine !== run) return;
      checks = d.checks; drawChecks();
      return compareAll(mine);
    }).catch(fail);
  }
  function result(c) {
    if (c.faceResult === "DIFFERENT") return '<b style="color:var(--danger);">Does not match. Please look</b>';
    if (c.faceResult === "NO FACE") return '<b style="color:#92600a;">Face not clear. Please look</b>';
    if (c.faceResult === "MATCH") return '<span style="color:var(--success);">Looks the same</span>';
    if (c.consent !== "YES") return c.consent === "NO" ? "Said No to comparison" : "Not asked yet";
    return c.photo ? "Not compared" : "No staff photo";
  }
  function pic(u) { return u ? '<a href="' + esc(u) + '"><img src="' + esc(u) + '" alt=""></a>' : "-"; }
  function bad(c) { return !c.adminResult && (c.faceResult === "DIFFERENT" || c.faceResult === "NO FACE" || c.phone === "ADMIN HELP"); }
  function drawChecks() {
    checks.forEach(function (c, i) { c.i = i; });
    el("phChecks").innerHTML = checks.slice().sort(function (a, b) { return bad(b) - bad(a) || a.i - b.i; }).map(function (c) {
      return "<tr" + (bad(c) ? ' class="at-look"' : "") + '><td class="at-who"><b>' + esc(c.name) + "</b><span>" + esc(c.empId) + "</span></td><td>" + (c.punchType === "PUNCH OUT" ? "Out" : "In") + '<span class="at-sub">' + esc(c.time) + '</span></td><td class="at-pics" data-l="Staff photo">' + pic(c.photo) + '</td><td class="at-pics" data-l="Selfie">' + pic(c.selfie) + '</td><td class="full" data-l="Phone">' +
        (c.phone === "ADMIN HELP" ? "Any phone (Admin)" : c.phone ? "Registered" : "-") + (c.unlock === "YES" ? ", fingerprint OK" : "") + '</td><td class="full" data-l="Result">' + result(c) + '</td><td class="full"><div class="at-acts">' +
        (c.adminResult ? (c.adminResult === "OK" ? "Same person" : '<b style="color:var(--danger);">Not the same person</b>')
          : '<button class="btn btn-sm btn-white" onclick="GlobePhoneAdmin.mark(' + c.i + ",'OK')\">Same</button> " + '<button class="btn btn-sm btn-white" onclick="GlobePhoneAdmin.mark(' + c.i + ",'NOT OK')\">Not same</button>") + "</div></td></tr>";
    }).join("") || '<tr><td colspan="7" class="at-empty">No punches on this day.</td></tr>';
  }
  function save(c, extra) { return send(Object.assign({ action: "savePunchCheck", date: day, empId: c.empId, punchType: c.punchType }, extra)); }
  function mark(i, what) {
    var c = checks[i];
    save(c, { adminResult: what }).then(function () {
      c.adminResult = what; drawChecks();
      if (what === "NOT OK") showToast("Saved. If needed, change " + c.empId + " in Daily Attendance.");
    }, fail);
  }

  // Loaded only when there is something to compare.
  function loadEngine() {
    if (!engine) engine = new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = FACE + "face-api.js"; s.onload = ok; s.onerror = function () { no(new Error("no engine")); };
      document.head.appendChild(s);
    }).then(function () {
      var n = faceapi.nets;
      return Promise.all([n.tinyFaceDetector.loadFromUri(FACE), n.faceLandmark68Net.loadFromUri(FACE), n.faceRecognitionNet.loadFromUri(FACE)]);
    });
    return engine;
  }
  function faceOf(url) {
    var id = url.match(/id=([A-Za-z0-9_-]+)|\/d\/([A-Za-z0-9_-]+)/);
    return send({ action: "getPhoto", id: id[1] || id[2] }).then(function (d) {
      return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = "data:" + d.mime + ";base64," + d.data; });
    }).then(function (img) {
      return faceapi.detectSingleFace(img, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 })).withFaceLandmarks().withFaceDescriptor();
    }).then(function (f) { return f ? f.descriptor : null; });
  }
  function compareAll(mine) {
    var todo = checks.filter(function (c) { return c.consent === "YES" && !c.faceResult && c.photo && c.selfie; }), note = el("phEngine");
    note.innerText = "";
    if (!todo.length) return;
    note.innerText = "Comparing " + todo.length + " selfies on this computer...";
    return loadEngine().then(function () {
      return todo.reduce(function (before, c) {
        return before.then(function () {
          if (mine !== run) return;
          return Promise.all([faceOf(c.photo), faceOf(c.selfie)]).then(function (f) {
            var far = f[0] && f[1] ? faceapi.euclideanDistance(f[0], f[1]) : null;
            var res = far === null ? "NO FACE" : far > LIMIT ? "DIFFERENT" : "MATCH";
            if (mine !== run) return;
            return save(c, { faceResult: res, faceScore: far === null ? "" : Number(far.toFixed(3)) }).then(function () { c.faceResult = res; });
          }).catch(function (err) { console.warn(c.empId, err); });
        });
      }, Promise.resolve()).then(function () { if (mine === run) { note.innerText = ""; drawChecks(); } });
    }, function () { engine = null; note.innerText = "Automatic comparison is not installed. Please compare the photos by eye."; });
  }

  window.GlobePhoneAdmin = { open: open, decide: decide, help: help, endHelp: endHelp, mark: mark };
})();
