/* Employees who left (RESIGNED, TERMINATED): in which months and on which days they are still shown and paid.
   Used by Staff attendance, Payroll and Staff directory. Last working day: column LastWorkingDay of Staff_Master.
   Without that day nothing is guessed: the person is shown in months with work in the attendance, and Admin is asked for the day. */
(function () {
  var MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  function up(s) { return String(s == null ? "" : s).trim().toUpperCase(); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function left(s) { return /^(RESIGNED|TERMINATED)$/.test(up(s.Status)); }
  function last(s) { var d = String(s.LastWorkingDay || "").replace(/^'/, "").slice(0, 10); return left(s) && /^\d{4}-\d\d-\d\d$/.test(d) ? d : ""; }
  function words(d, year) { return Number(d.slice(8)) + " " + MON[Number(d.slice(5, 7)) - 1] + (year ? " " + d.slice(0, 4) : ""); }
  function on(s, day) { return !left(s) || !!last(s) && day <= last(s); }
  function inMonth(s, ym, worked) { return !left(s) || (last(s) ? ym <= last(s).slice(0, 7) : !!worked); }
  function worked(code) { return /^(P|IN|HD|HALF|HALF DAY|CL|L|S|EL|PL)$/.test(up(code)); }
  function note(s, year) { return !left(s) ? "" : last(s) ? "Left " + words(last(s), year) : "Left, last day not given"; }
  function mark(s) { return left(s) ? '<em class="gl-mark' + (last(s) ? "" : " gl-ask") + '">' + note(s) + "</em>" : ""; }      // no text from the Sheet in it

  function save(empId, day) {
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify({ action: "updateStaff", empId: empId, lastWorkingDay: day }) })
      .then(function (r) { return r.json(); }).then(function (res) { if (!res || !res.ok) throw new Error(res && res.error || "Not saved"); forget(); return said(res); });
  }
  // An older server answers ok without keeping the day.
  function said(res) {
    if (!res.lastWorkingDay) return "The last working day was not saved. Try again later.";
    return "Last working day saved: " + words(res.lastWorkingDay, true) + "." + (res.workedAfter ? " Attendance shows work after it, on " + words(res.workedAfter) + ". Those days are not paid, so check the date." : "");
  }
  function forget() { ["globe_payroll_cache_v1", "globe_attendance_cache_v2"].forEach(function (k) { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch (e) {} }); }

  // One line for each person without a last working day, above the list. Only for Admin.
  function ask(box, list, done) {
    var key = list.map(function (s) { return s.EmpID; }).join(); if (box.dataset.k === key) return; box.dataset.k = key;      // a date being typed stays
    box.textContent = ""; box.hidden = !list.length;
    list.forEach(function (s) {
      var row = el("div", "gl-row"), lab = el("label", "", s.FullName + " (" + s.EmpID + ") has left. Last working day"), d = el("input", "inp"), b = el("button", "btn btn-blue", "Save day");
      d.type = "date"; b.type = "button"; lab.appendChild(d); row.appendChild(lab); row.appendChild(b); box.appendChild(row);
      b.onclick = function () {
        if (!d.value) return showToast("Select the last working day");
        b.disabled = true; save(s.EmpID, d.value).then(function (t) { showToast(t); done(); }, function (e) { showToast(e.message); }).then(function () { b.disabled = false; });
      };
    });
  }

  var css = el("style"); css.textContent = ".gl-mark{display:inline-block;margin-top:2px;padding:1px 8px;border-radius:9px;background:#eef2f6;color:#44566a;font:500 12.5px/1.5 inherit;font-family:inherit;font-style:normal;white-space:nowrap}.gl-ask{background:#fdf0dc;color:#7f5207}" +
    ".gl-box{margin:0 0 12px;padding:10px 14px;border:1px solid #ecd3a3;border-radius:10px;background:#fffaf0;font-size:14.5px}.gl-box[hidden]{display:none}.gl-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:4px 0}.gl-row label{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.gl-row .inp{width:auto}" +
    "#calTable td.gl-off{padding:0!important;text-align:center;font-size:13px;font-weight:600}#calTable td.gl-after,.mini-day.gl-after{background:#eef1f4!important}";
  document.head.appendChild(css);
  window.GlobeLeft = { left: left, last: last, on: on, inMonth: inMonth, worked: worked, note: note, mark: mark, ask: ask, said: said, forget: forget };
})();
