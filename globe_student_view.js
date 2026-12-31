/* GLOBE students: one student on one page, the search that opens it, and class teachers.
   Used by globe_students.html after its own script. What a login may see is decided by the server (StudentView.gs):
   a part that is not allowed comes as null and is not drawn. */
(function () {
  function rs(n) { return "₹" + Number(n || 0).toLocaleString("en-IN"); }
  function nice(t) { return /^(EVS|PET|GK)$/.test(t) ? t : String(t).toLowerCase().replace(/(^|[^a-z])([a-z])/g, function (x, a, b) { return a + b.toUpperCase(); }); }
  function month(m) { return "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[+m.slice(5) - 1] + " " + m.slice(0, 4); }
  function days(a) { return a.P + a.A + a.L + a.V; }
  function pct(a) { return days(a) ? Math.round((a.P + a.L) / days(a) * 1000) / 10 : null; }
  function byId(id) { return all.find(function (s) { return s.id === id; }); }
  var MODE = { CASH: "Cash", UPI: "UPI", BANK: "Bank", CHEQUE: "Cheque", CARD: "Card" }, BAD = '<p class="red">This part did not open. Close and open the student again.</p>', WAIT = "<p>Opening…</p>";

  /* ---------- find one student ---------- */
  var at = -1, hits = [];
  function search(q) {
    q = q.trim().toLowerCase(); if (!q) return [];
    var words = q.split(/\s+/), num = /^\d+$/.test(q) ? Number(q) : -1;
    return all.map(function (s) {
      var id = Number(s.id.slice(-4)), score = s.id.toLowerCase() === q ? 0 : q.length <= 4 && id === num ? 1 : s.admissionNo && s.admissionNo.toLowerCase() === q || s.motherMobile === q ? 1 :
        s.studentName.toLowerCase().indexOf(q) === 0 ? 2 : words.every(function (w) { return s.find.indexOf(w) !== -1; }) ? 3 : 9;
      return { s: s, score: score };
    }).filter(function (x) { return x.score < 9; }).sort(function (a, b) { return a.score - b.score; });
  }
  function drawHits() {
    var q = $("q").value, box = $("hits"); hits = search(q); at = -1;
    box.hidden = !q.trim(); $("q").setAttribute("aria-expanded", !box.hidden);
    if (hits.length && hits[0].score === 0) return pickHit(hits[0].s);      // the whole ID was typed
    box.innerHTML = hits.slice(0, 8).map(function (x, i) {
      var s = x.s; return '<button type="button" role="option" id="hit' + i + '" data-i="' + i + '" tabindex="-1">' + face(s) + "<span><b>" + esc(s.studentName) + "</b><small>" + esc(place(s)) + ", " + s.id + (s.admissionNo ? ", adm. no. " + esc(s.admissionNo) : "") + "</small></span></button>";
    }).join("") + (hits.length > 8 ? "<p>" + (hits.length - 8) + " more in the list below. Type more letters.</p>" : hits.length ? "" : "<p>No student matches</p>");
  }
  function mark(i) {
    var n = Math.min(8, hits.length); if (!n) return;
    at = (i + n) % n; $("hits").querySelectorAll("button").forEach(function (b, k) { b.setAttribute("aria-selected", k === at); if (k === at) b.scrollIntoView({ block: "nearest" }); });
    $("q").setAttribute("aria-activedescendant", "hit" + at);
  }
  function close() { $("hits").hidden = true; $("q").setAttribute("aria-expanded", "false"); $("q").removeAttribute("aria-activedescendant"); }
  function pickHit(s) { close(); $("q").value = ""; if (view.indexOf(s) === -1) clearAll(); else drawList(); openProfile(s.id); }
  $("q").addEventListener("input", drawHits);
  $("q").addEventListener("focus", function () { if (this.value.trim() && $("hits").hidden) drawHits(); });
  $("q").addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); mark(at + (e.key === "ArrowDown" ? 1 : at < 0 ? 0 : -1)); }
    else if (e.key === "Escape") close();
    else if (e.key === "Enter") {
      e.preventDefault();
      // Admission numbers repeat in the school: Enter opens a student only when it is clear who it is.
      var best = hits.filter(function (x) { return x.score === hits[0].score; });
      if (at >= 0) pickHit(hits[at].s); else if (best.length === 1 && (best[0].score < 2 || hits.length === 1)) pickHit(best[0].s); else if (hits.length) toast("Choose the student from the list");
    }
  });
  $("hits").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) pickHit(hits[+b.dataset.i].s); });
  document.addEventListener("pointerdown", function (e) { if (!e.target.closest(".finder")) close(); });

  /* ---------- the parts of the page ---------- */
  function box(title, cls, html, btn) { return '<section class="box ' + cls + '"><h3>' + title + (btn || "") + "</h3>" + html + "</section>"; }
  function part(m, k, fn) { return !m ? WAIT : m.failed || m[k] && m[k].error ? BAD : fn(m[k]); }
  function stayText(s, x) {
    var h = x && x.hostel, b = x && x.bus, live = s.stay === "RESIDENTIAL", out = [["Day scholar or hosteler", GlobeStay.name(s.stay)]];
    if (x && x.error) return out;
    if (h) out.push(["Hostel", (h.block === "GIRLS" ? "Girls" : h.block === "BOYS" ? "Boys" : "") + " hostel, room " + h.room + (h.bed ? ", bed " + h.bed : "")]);
    else if (live) out.push(["Hostel", "Room is not entered"]);
    // A hosteler needs no bus. If one is still there, only Admin sees it, to correct it.
    if (b && live && !canImport) return out;
    if (!b && !live) out.push(["Bus", "None"]);
    if (b) out.push(["Bus", (live ? "To correct, a hosteler has a bus: " : "") + [b.route, b.stop && "stop " + b.stop, b.busNo && "bus " + b.busNo].filter(Boolean).join(", ") + (b.trip === "MORNING" ? ", morning only" : b.trip === "EVENING" ? ", evening only" : "")]);
    return out;
  }
  function tiles(s, m) {
    var t = [], bad = m && m.failed, add = function (name, big, small, cls, btn) { t.push('<div class="tile"><span>' + name + "</span><b" + (cls ? ' class="' + cls + '"' : "") + ">" + big + "</b>" + (small ? "<small>" + small + "</small>" : "") + (btn || "") + "</div>"); };
    var c = m && m.classTeacher, f = m && m.fees, a = m && m.attendance;
    if (!m) add("Class teacher", "…"); else if (!bad) add("Class teacher", c && c.name ? esc(c.name) : "Not set", c && c.left ? "Not in the staff list now" : "", c && c.name ? "" : "none", canImport ? '<button type="button" class="btn btn-white btn-sm" id="vTeacher">' + (c && c.from === "SET" ? "Change" : "Set class teacher") + "</button>" : "");
    if (f && !f.error && !f.none) add("Fee balance", f.heads[0].fee ? rs(f.balance) : "Fee not entered", f.due ? '<span class="red">' + rs(f.due) + " is late since " + day(f.since) + "</span>" : f.heads[0].fee ? "Nothing is late" : "", f.due ? "red" : "");
    if (a && !a.error) add("Attendance", days(a.sum) ? pct(a.sum) + "%" : "Not marked yet", days(a.sum) ? "Absent " + a.sum.A + " of " + days(a.sum) + " days" : "");
    if (m && !bad && m.stay && !m.stay.error) { var x = stayText(s, m.stay); x.forEach(function (y) { add(y[0], esc(y[1]), "", /^(Not given|To correct)/.test(y[1]) ? "none" : ""); }); }
    return '<div class="tiles">' + t.join("") + "</div>";
  }
  function heads(f) {
    var rows = f.heads.map(function (h) {
      var sub = h.conc ? "Fee " + rs(h.fee) + ", concession " + rs(h.conc) : "";
      return "<tr><td>" + h.name + (sub ? "<small>" + sub + "</small>" : "") + '</td><td class="n">' + rs(h.net) + '</td><td class="n">' + rs(h.paid) + '</td><td class="n">' + rs(h.balance) + "</td></tr>";
    }).join(""), net = f.heads.reduce(function (t, h) { return t + h.net; }, 0);
    return '<table class="v-tbl"><thead><tr><th>Fee</th><th class="n">Net fee</th><th class="n">Paid</th><th class="n">Balance</th></tr></thead><tbody>' + rows + (f.heads.length > 1 ? '<tr class="sum"><td>Total</td><td class="n">' + rs(net) + '</td><td class="n">' + rs(f.paid) + '</td><td class="n">' + rs(f.balance) + "</td></tr>" : "") + "</tbody></table>";
  }
  function payments(f, most) {
    var list = f.receipts.slice(0, most || 999).map(function (r) {
      return "<tr><td>" + day(r.date) + "<small>" + esc(r.no) + "</small></td><td>" + r.items.map(function (i) { return esc(i[0]) + (r.items.length > 1 ? " " + rs(i[1]) : ""); }).join(", ") + "<small>" + (MODE[r.mode] || esc(r.mode)) + '</small></td><td class="n">' + rs(r.total) + "</td></tr>";
    });
    if (f.receipts.length > list.length) list.push("<tr><td colspan=\"3\">" + (f.receipts.length - list.length) + " older payments are in the Fees page</td></tr>");
    f.before.forEach(function (b) { list.push("<tr><td>No date<small>Before the portal</small></td><td>" + b[0] + '<small>From the school\'s Excel</small></td><td class="n">' + rs(b[1]) + "</td></tr>"); });
    return list.length ? '<table class="v-tbl"><thead><tr><th>Date</th><th>Paid for</th><th class="n">Amount</th></tr></thead><tbody>' + list.join("") + "</tbody></table>" : "<p>No payment yet</p>";
  }
  function items(f) {
    return "<h4>Books and uniform</h4>" + (f.items.length ? '<table class="v-tbl"><tbody>' + f.items.map(function (e) { return "<tr><td>" + e[0] + '</td><td class="n"><span class="paid">Paid ' + rs(e[1]) + "</span></td></tr>"; }).join("") + '</tbody></table><p class="note">Not part of the fee or the balance.</p>' : "<p>No payment is entered.</p>");
  }
  function itemsLine(f) { return "<p>" + (f.items.length ? f.items.map(function (e) { return e[0] + ": paid " + rs(e[1]); }).join(". ") + ". Not part of the fee or the balance." : "Books and uniform: no payment is entered.") + "</p>"; }
  function fees(f) {
    if (f.none) return "<p>This student is not in the fees list.</p>";
    return heads(f) + items(f) + "<h4>Payments</h4>" + payments(f);
  }
  function teacherRows(t) {
    return t.list.slice().sort(function (a, b) { return order(a.subject) - order(b.subject) || (a.subject < b.subject ? -1 : 1); }).map(function (x) {
      return "<tr><td>" + esc(nice(x.subject)) + "</td><td>" + (x.names.length ? esc(x.names.join(", ")) : '<span class="no-map">Not mapped</span>') + "</td></tr>";
    }).join("");
  }
  var ORDER = ["ALL SUBJECTS", "ALL CORE SUBJECTS", "TELUGU", "ENGLISH", "HINDI", "SANSKRIT", "MATHS", "SCIENCE", "EVS", "PHYSICS", "CHEMISTRY", "BIOLOGY", "BOTANY", "ZOOLOGY", "SOCIAL"];
  function order(s) { var i = ORDER.indexOf(s); return i < 0 ? 99 : i; }
  function teachers(t) {
    return (t.list.length ? '<table class="v-tbl"><thead><tr><th>Subject</th><th>Teacher</th></tr></thead><tbody>' + teacherRows(t) + "</tbody></table>" : '<p class="no-map">No teacher is mapped to this class yet</p>') +
      (t.timetable ? "" : '<p class="note">This class has no time table in the portal, so a subject without a teacher cannot be shown here.</p>');
  }
  function attendance(a) {
    if (!days(a.sum)) return "<p>Attendance is not marked yet for this student.</p>";
    return '<table class="v-tbl"><thead><tr><th>Month</th><th class="n">Days</th><th class="n">Present</th><th class="n">Absent</th><th class="n">Leave</th><th class="n">%</th></tr></thead><tbody>' + a.months.map(function (m) {
      return "<tr><td>" + month(m.month) + '</td><td class="n">' + days(m) + '</td><td class="n">' + (m.P + m.L) + '</td><td class="n">' + m.A + '</td><td class="n">' + m.V + '</td><td class="n">' + pct(m) + "</td></tr>";
    }).join("") + "</tbody></table>" + (a.absent.length ? '<p class="note">Last absent: ' + a.absent.slice(0, 5).map(day).join(", ") + "</p>" : "");
  }
  function marks(x) {
    if (!x.exams.length) return "<p>No marks are entered yet.</p>";
    var subs = [], total = x.exams.some(function (e) { return e.got !== null; });
    x.exams.forEach(function (e) { e.marks.forEach(function (m) { if (subs.indexOf(m.subject) === -1) subs.push(m.subject); }); });
    return '<div class="v-scroll"><table class="v-tbl"><thead><tr><th>Subject</th>' + x.exams.map(function (e) { return '<th class="n">' + esc(e.name) + "</th>"; }).join("") + "</tr></thead><tbody>" + subs.map(function (s) {
      return "<tr><td>" + esc(s) + "</td>" + x.exams.map(function (e) { var m = e.marks.find(function (y) { return y.subject === s; }); return '<td class="n">' + (!m ? "" : m.mark === "AB" ? "Absent" : esc(m.mark) + (m.max ? "/" + m.max : "")) + "</td>"; }).join("") + "</tr>";
    }).join("") + (total ? '<tr class="sum"><td>Total</td>' + x.exams.map(function (e) { return '<td class="n">' + (e.got === null ? "" : e.got + "/" + e.of) + "</td>"; }).join("") + "</tr>" : "") + "</tbody></table></div>";
  }

  // d: the student's own details (getStudent), m: the rest (getStudentMore), not there yet while it is opening.
  function paint(s, d, m) {
    var see = function (k) { return !m || m.failed || m[k] !== null; }, left = [], right = [];
    if (canImport || !mine) if (see("fees")) left.push(box("Fees", "o1", part(m, "fees", fees)));
    if (see("attendance") && (!m || !m.failed)) left.push(box("Attendance", "o3", part(m, "attendance", attendance)));
    if (see("marks") && (!m || !m.failed)) left.push(box("Marks", "o4", part(m, "marks", marks)));
    right.push(box("Teachers", "o2", part(m, "teachers", teachers)));
    profileParts(d).forEach(function (g, i) {
      var btn = g[0] === "Government numbers" && d.canShow ? '<button type="button" class="btn btn-white btn-sm" id="pShow">Show full numbers</button>' : "";
      right.push(box(g[0], i === 0 ? "o5" : i === 1 ? "o6" : "o7", facts(d.fields, g[1]), btn));
    });
    var todo = s.checks ? '<div class="box warn"><h3>To check</h3><ul>' + s.checks.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + '</ul><button type="button" class="btn btn-blue btn-sm" style="margin-top:12px" id="pFix">Correct these</button></div>' : "";
    right.push('<div class="o7"><button type="button" class="btn btn-white" id="pAll">Print all details</button></div>');
    $("pBody").innerHTML = tiles(s, m) + todo + '<div class="two"><div>' + left.join("") + "</div><div>" + right.join("") + "</div></div>";
    $("pAll").onclick = printProfile;
    if ($("vTeacher")) $("vTeacher").onclick = function () { openTeachers(s); };
  }

  /* ---------- one page on paper ---------- */
  function printOne() {
    var c = current; if (!c || !c.m) return toast("Please wait, the details are still opening");
    if (c.m.failed) return toast("The details did not open. Close and open the student again.");
    var s = byId(c.s.id), m = c.m, f = m.fees && !m.fees.error && !m.fees.none ? m.fees : null, ok = function (k) { return m[k] && !m[k].error; };
    var who = [["dob", "Date of birth"], ["gender", "Gender"], ["admissionNo", "Admission number"], ["joinYear", "Year of joining"], ["fatherName", "Father"], ["motherName", "Mother"], ["motherMobile", "Mobile"]].map(function (x) { return [x[1], shownValue(x[0], c.d.fields[x[0]] || "")]; });
    who.push(["Class teacher", m.classTeacher && m.classTeacher.name || ""]);
    stayText(s, m.stay).forEach(function (x) { who.push(x); });
    var pb = function (t, h) { return '<div class="pr-box"><h2>' + t + "</h2>" + h + "</div>"; }, flat = function (h) { return h.replace(/<small>/g, " <span>").replace(/<\/small>/g, "</span>").replace(/<p[^>]*>/g, '<p class="pr-note">'); };
    (GlobePhotos.has(s) ? GlobePhotos.full(s.id).catch(function () { return ""; }) : Promise.resolve("")).then(function (pic) {
      var study = ok("teachers") ? pb("Teachers", flat(teachers(m.teachers))) : "";
      paper('<section class="sheet one">' + head("Student report", yearName(), s.className) + '<div class="pr-name">' + (pic ? '<img src="' + pic + '" alt="">' : "") + "<div><b>" + esc(s.studentName) + "</b><br><span>" + s.id + "</span></div><b>" + esc(place(s)) + "</b></div>" +
        pb("Student", '<dl class="facts">' + who.map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + (esc(x[1]) || "Not given") + "</dd></div>"; }).join("") + "</dl>") +
        (f ? '<div class="pr-two"><div>' + pb("Fees", flat(heads(f) + (f.due ? "<p>" + rs(f.due) + " is late since " + day(f.since) + "</p>" : "") + itemsLine(f))) + pb("Payments", flat(payments(f, 10))) + "</div><div>" + study + "</div></div>" : study) +
        '<div class="pr-two even">' + (ok("attendance") ? pb("Attendance" + (days(m.attendance.sum) ? ", " + pct(m.attendance.sum) + "% this year" : ""), flat(attendance(m.attendance))) : "") + (ok("marks") ? pb("Marks", flat(marks(m.marks))) : "") + "</div>" +
        '<div class="pr-sign"><span>Class teacher</span><span>Principal</span></div><div class="pr-foot">' + printed() + "</div></section>", s.id + " " + s.studentName);
    });
  }

  /* ---------- class teachers (Admin) ---------- */
  function openTeachers(from) {
    var dlg = $("teachers"), data;
    dlg.innerHTML = '<div class="t-top"><div><h2 id="tTitle">Class teachers</h2><p>Teachers who are mapped to the class come first in each list.</p></div><button type="button" class="x" id="tClose" aria-label="Close">✖</button></div><div class="t-list" id="tList">Opening…</div><div class="t-foot"><span id="tInfo" role="status"></span><button type="button" class="btn btn-white" id="tPrint" disabled>Print / PDF</button><button type="button" class="btn btn-white" id="tExcel" disabled>Excel</button><button type="button" class="btn btn-gold" id="tSave" disabled>Save</button></div>';
    if (!dlg.open) dlg.showModal();
    var changed = function () { return Array.from(dlg.querySelectorAll("select")).filter(function (x) { return x.value !== x.dataset.was; }); };
    var leave = function () { return !changed().length || confirm("The changes are not saved. Leave without saving?"); };
    $("tClose").onclick = function () { if (leave()) dlg.close(); };
    dlg.oncancel = function (e) { if (!leave()) e.preventDefault(); };
    api({ action: "getClassTeachers" }).then(function (d) {
      data = d; if (!dlg.open) return;
      $("tList").innerHTML = d.classes.map(function (c, i) {
        var set = c.now && c.now.from === "SET" ? c.now.id : "", first = d.staff.filter(function (x) { return c.mapped.indexOf(x.id) !== -1; }), rest = d.staff.filter(function (x) { return c.mapped.indexOf(x.id) === -1; });
        var opt = function (l) { return l.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === set ? " selected" : "") + ">" + esc(x.name) + (x.work ? ", " + esc(x.work) : "") + "</option>"; }).join(""); };
        return '<div class="t-row"><label for="t' + i + '">' + esc(place(c)).replace(/ Co$/, " CO") + '</label><select class="sel" id="t' + i + '" data-i="' + i + '" data-was="' + esc(set) + '"><option value="">Not set</option>' + (c.now && c.now.left ? '<option value="' + esc(set) + '" selected>' + esc(c.now.name) + ", not in the staff list now</option>" : "") +
          (first.length ? '<optgroup label="Teaches this class">' + opt(first) + "</optgroup>" : "") + '<optgroup label="Other staff">' + opt(rest) + "</optgroup></select>" + (c.now && c.now.from === "MAPPING" ? "<small>Shown now from Subject mapping: " + esc(c.now.name) + " (all subjects)</small>" : "") + "</div>";
      }).join("");
      var info = function () { var n = changed().length, none = d.classes.filter(function (c, i) { return !$("t" + i).value && !(c.now && c.now.from === "MAPPING"); }).length; $("tInfo").textContent = none ? none + " classes without a class teacher" : "Every class has a class teacher"; $("tSave").disabled = !n; };
      $("tList").onchange = info; info();
      $("tPrint").disabled = $("tExcel").disabled = !d.classes.length;
      if (from) { var k = d.classes.findIndex(function (c) { return c.className === from.className && c.section === from.section; }); if (k >= 0) { $("t" + k).scrollIntoView({ block: "center" }); $("t" + k).focus(); } }
    }).catch(function (e) { if (dlg.open) $("tList").textContent = e.message; });
    // Only what is saved goes on paper or into the file.
    var out = function (fn) { return function () { if (changed().length) toast("Save the changes first"); else fn(data.classes); }; };
    $("tPrint").onclick = out(printTeachers); $("tExcel").onclick = out(excelTeachers);
    $("tSave").onclick = function () {
      var b = this, list = changed().map(function (x) { var c = data.classes[+x.dataset.i]; return { className: c.className, section: c.section, empId: x.value }; });
      b.disabled = true; dlg.inert = true;
      api({ action: "saveClassTeachers", list: list }).then(function (r) { dlg.close(); toast(r.saved === 1 ? "Class teacher saved" : r.saved + " class teachers saved"); if ($("profile").open && !editing) openProfile(openId); })
        .catch(function (e) { b.disabled = false; toast(e.message); }).finally(function () { dlg.inert = false; });
    };
  }

  // [class, section, teacher, employee ID, is there a teacher]
  function teacherList(classes) {
    return classes.map(function (c) {
      var n = c.now && c.now.name ? c.now : null;
      return [clsName(c.className), c.section ? secName(c.className, c.section) : "", n ? n.name + (n.left ? " (not in the staff list now)" : "") : "Not set", n ? n.id : "", !!n];
    });
  }
  function printTeachers(classes) {
    var rows = teacherList(classes), none = rows.filter(function (r) { return !r[4]; }).length;
    paper('<section class="sheet">' + head("Class teachers", yearName(), "") + '<div class="pr-count"><span>Classes and sections: <b>' + rows.length + "</b></span>" + (none ? "<span>Without a class teacher: <b>" + none + "</b></span>" : "") + '<span class="pr-by">' + printed() + "</span></div>" +
      '<table class="pr-tbl pr-ct"><thead><tr><th>S.No</th><th>Class</th><th>Section</th><th>Class teacher</th><th>Employee ID</th></tr></thead><tbody>' + rows.map(function (r, i) {
        return "<tr" + (r[4] ? "" : ' class="none"') + "><td>" + (i + 1) + "</td><td>" + esc(r[0]) + "</td><td>" + esc(r[1]) + "</td><td>" + esc(r[2]) + "</td><td>" + esc(r[3]) + "</td></tr>";
      }).join("") + "</tbody></table></section>", "Class teachers " + yearName());
  }
  function excelTeachers(classes) {
    if (!window.XLSX) return toast("Excel needs the internet. Try again.");
    var ws = XLSX.utils.aoa_to_sheet([[GlobeGloss.school("BOTH")], ["Class teachers " + yearName()], [], ["S.No", "Class", "Section", "Class teacher", "Employee ID"]].concat(teacherList(classes).map(function (r, i) { return [i + 1].concat(r.slice(0, 4)); }))), wb = XLSX.utils.book_new();
    ws["!cols"] = [6, 16, 12, 38, 16].map(function (w) { return { wch: w }; });
    XLSX.utils.book_append_sheet(wb, ws, "Class teachers"); XLSX.writeFile(wb, "Globe_Class_Teachers_" + yearName() + ".xlsx");
    toast("Class teachers saved in the Excel file");
  }

  window.GlobeView = { paint: paint, print: printOne, openTeachers: openTeachers };
})();
