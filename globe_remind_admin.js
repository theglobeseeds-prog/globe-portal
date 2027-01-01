/* GLOBE portal: Admin's settings of the punch reminders. First card of the tab "Phones" in the attendance page. */
(function () {
  var box = null, D = null, T = {}, X = [], on = false, late = null;      // late: { minutes, from }, null = older server

  function send(body) {
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (d) { if (!d || !d.ok) throw new Error((d && d.error) || "Server error"); return d; });
  }
  function copy(v) { return { d: (v && v.d || ["", ""]).slice(), s: v && v.s ? v.s.slice() : null }; }
  function who(id) { return D.staff.filter(function (s) { return s.id === id; })[0]; }
  function label(k) { return D.groups.filter(function (g) { return g[0] === k; })[0][1]; }

  function load() {
    return send({ action: "getReminderSettings" }).then(function (d) {
      D = d; on = d.on; late = d.late ? { minutes: d.late.minutes, from: d.late.from } : null; T = {}; d.groups.forEach(function (g) { T[g[0]] = copy(d.times[g[0]]); });
      X = Object.keys(d.people).map(function (id) { return Object.assign({ id: id }, copy(d.people[id])); });
      draw("");
    }).catch(function (e) { box.innerHTML = '<div class="at-h"><h2>Punch reminders</h2><p>' + esc(e.message) + "</p></div>"; });
  }
  function time(at, i, sat, v, name) { return '<input type="time" class="inp" data-at="' + at + '" data-i="' + i + '" data-sat="' + (sat ? 1 : "") + '" value="' + v + '" aria-label="' + esc(name) + '">'; }
  function cells(at, v, name) {
    return '<td data-l="Check-in">' + time(at, 0, 0, v.d[0], name + " check-in") + '</td><td data-l="Check-out">' + time(at, 1, 0, v.d[1], name + " check-out") + '</td><td class="full rm-sat" data-l="Saturday">' +
      '<label class="at-check"><input type="checkbox" data-other="' + at + '"' + (v.s ? " checked" : "") + "> Different</label>" + (v.s ? '<span class="rm-st">' + time(at, 0, 1, v.s[0], name + " Saturday check-in") + time(at, 1, 1, v.s[1], name + " Saturday check-out") + "</span>" : "") + "</td>";
  }
  function plan(at) { return at.charAt(0) === "#" ? X[Number(at.slice(1))] : T[at]; }

  function draw(note) {
    var missing = D.staff.filter(function (s) { return !s.phone; });
    box.innerHTML = '<style>.rm-sat{white-space:nowrap}.rm-sat .inp{margin-left:8px}.rm-adm .inp[type=time]{min-width:126px;width:126px}.rm-sw{display:flex;gap:10px;align-items:center;font-weight:600;font-size:16px;color:var(--navy)}.rm-sw input{width:22px;height:22px}.rm-adm details{padding:0 18px 18px}.rm-adm summary{cursor:pointer;color:var(--blue);font-weight:500;padding:8px 0}.rm-adm summary+p{font-size:15px;line-height:1.7}@media(max-width:700px){.rm-st{display:flex;gap:12px;margin-top:8px}.rm-sat .inp{margin:0}}</style>' +
      '<div class="rm-adm"><div class="at-h"><h2>Staff timings and punch reminders</h2><p>These times count the lates in Payroll, also when “Send reminders” is off. “Reminder for Check-In” and “Reminder for Check-Out” come to the employee’s phone about ' + D.before + " minutes before the time. Not on Sundays, holidays or approved leave, and not after the punch is done. Empty time: no reminder, and an empty check-in counts no lates.</p></div>" +
      (D.ready ? "" : '<div class="at-bar"><b style="color:var(--danger)">The server part is not started yet. You can fill the times now.</b></div>') +
      '<div class="at-bar"><label class="rm-sw"><input type="checkbox" id="rmOn"' + (on ? " checked" : "") + (D.ready ? "" : " disabled") + "> Send reminders</label></div>" +
      '<div class="table-wrap"><table class="at-list"><thead><tr><th>Staff</th><th>Check-in</th><th>Check-out</th><th>Saturday</th></tr></thead><tbody>' +
      D.groups.map(function (g) {
        var all = D.staff.filter(function (s) { return s.group === g[0]; });
        return '<tr><td class="at-who full"><b>' + g[1] + "</b><span>" + all.length + " staff, " + all.filter(function (s) { return s.phone; }).length + " phones on</span></td>" + cells(g[0], T[g[0]], g[1]) + "</tr>";
      }).join("") + "</tbody></table></div>" +
      (late ? '<div class="at-h"><h2>Lates</h2><p>A punch in after these minutes is one late. 8:30 and 10 minutes: 8:40 is in time, 8:41 is late. Changed times count from the day you choose here, the days before keep the old times. To correct a wrong time, choose the first day it was wrong.</p></div>' +
        '<div class="at-bar"><label class="at-f">Late after (minutes)<input type="number" min="0" max="120" step="1" class="inp" id="rmLate" value="' + esc(late.minutes) + '"></label><label class="at-f">Count from<input type="date" class="inp" id="rmFrom" min="' + D.late.first + '" max="' + D.late.last + '" value="' + esc(late.from) + '"></label></div>' : "") +
      '<div class="at-h"><h2>Own time for one employee</h2><p>For someone who comes at another time than the group. Leave both times empty for no reminder.</p></div>' +
      '<div class="at-bar"><label class="at-f wide">Employee<select id="rmEmp" class="sel" style="min-width:240px"><option value="">Select employee</option>' +
      D.staff.filter(function (s) { return !X.some(function (x) { return x.id === s.id; }); }).map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.id) + " - " + esc(s.name) + " (" + label(s.group) + ")</option>"; }).join("") + '</select></label><button type="button" class="btn btn-white" id="rmAdd">Add</button></div>' +
      (X.length ? '<div class="table-wrap"><table class="at-list"><thead><tr><th>Employee</th><th>Check-in</th><th>Check-out</th><th>Saturday</th><th></th></tr></thead><tbody>' + X.map(function (x, i) {
        var s = who(x.id); return '<tr><td class="at-who full"><b>' + esc(s ? s.name : "Not active now") + "</b><span>" + esc(x.id) + "</span></td>" + cells("#" + i, x, x.id) + '<td class="full"><button type="button" class="btn btn-sm btn-white" data-del="' + i + '">Remove</button></td></tr>';
      }).join("") + "</tbody></table></div>" : "") +
      '<div class="at-bar"><button type="button" class="btn btn-gold" id="rmSave">Save timings</button><span id="rmNote" role="status" style="font-size:15px;color:var(--muted);padding-bottom:10px">' + esc(note || " ") + "</span></div>" +
      "<details><summary>" + (D.staff.length - missing.length) + " of " + D.staff.length + " employees turned it on. See who did not</summary><p>" + (missing.map(function (s) { return esc(s.name); }).join(", ") || "Everybody did.") + "</p></details></div>";
    box.querySelectorAll("input[type=time]").forEach(function (n) { n.onchange = function () { var p = plan(n.dataset.at); (n.dataset.sat ? p.s : p.d)[Number(n.dataset.i)] = n.value; mark(); }; });
    box.querySelectorAll("[data-other]").forEach(function (n) { n.onchange = function () { var p = plan(n.dataset.other); p.s = n.checked ? p.d.slice() : null; draw("Not saved yet"); }; });
    box.querySelectorAll("[data-del]").forEach(function (n) { n.onclick = function () { X.splice(Number(n.dataset.del), 1); draw("Not saved yet"); }; });
    document.getElementById("rmOn").onchange = function () { on = this.checked; mark(); };
    if (late) {
      document.getElementById("rmLate").onchange = function () { late.minutes = this.value; mark(); };
      document.getElementById("rmFrom").onchange = function () { late.from = this.value; mark(); };
    }
    document.getElementById("rmAdd").onclick = function () {
      var id = document.getElementById("rmEmp").value; if (!id) return showToast("Select employee");
      X.push(Object.assign({ id: id }, copy(T[who(id).group]))); draw("Not saved yet");
    };
    document.getElementById("rmSave").onclick = save;
  }
  function mark() { document.getElementById("rmNote").textContent = "Not saved yet"; }
  function save() {
    // A half typed time reads as empty: it must not be saved as "no reminder".
    if ([].some.call(box.querySelectorAll("input[type=time]"), function (n) { return n.validity.badInput; })) return showToast("One time is not complete");
    var b = document.getElementById("rmSave"); b.disabled = true;
    send(Object.assign({ action: "saveReminderSettings", on: on, times: T, people: X }, late ? { lateMinutes: late.minutes === "" ? "" : Number(late.minutes), lateFrom: late.from } : {})).then(function () { showToast("Timings saved"); return load(); }, function (e) { b.disabled = false; showToast(e.message); document.getElementById("rmNote").textContent = e.message; });
  }

  var open = GlobePhoneAdmin.open;
  GlobePhoneAdmin.open = function (node) {
    open(node);
    if (!box) { box = document.createElement("div"); box.className = "at-card"; box.innerHTML = '<div class="at-h"><h2>Punch reminders</h2><p>Loading</p></div>'; node.prepend(box); }
    load();
  };
})();
