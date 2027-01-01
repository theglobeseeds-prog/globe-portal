/* GLOBE: "Student details" of the Certificates page. What the certificates need, class by class, filled before a certificate is asked for:
   one student in a window, or an Excel file of the class with a preview, and the page for the parents. For Admin, Principal and Accounts.
   The Excel file is read in this browser. An empty cell never removes a value. Uses globe_campus.js and globe_cert_sheet.js. */
var GlobeCertClass = (function () {
  var LANG = ["TELUGU", "ENGLISH", "HINDI", "SANSKRIT", "URDU"];
  // k: name on the server, l: words, core: kept in the students list, only Admin and only when empty there
  var F = [{ k: "fatherName", l: "Father’s name", core: 1 }, { k: "motherName", l: "Mother’s name", core: 1 }, { k: "dob", l: "Date of birth", core: 1, day: 1 }, { k: "admissionNo", l: "Admission number", core: 1 }, { k: "childId", l: "Child ID", core: 1, school: 1, h: "10 digits" },
    { k: "guardian", l: "Guardian", free: 1, h: "Only when there is one" }, { k: "nationality", l: "Nationality", o: ["INDIAN"] }, { k: "religion", l: "Religion" }, { k: "casteText", l: "Caste details", h: "SC, ST, BC or other, as in the caste certificate" }, { k: "motherTongue", l: "Mother tongue", o: LANG }, { k: "firstLanguage", l: "First language", o: LANG }, { k: "secondLanguage", l: "Second language", o: LANG },
    { k: "mole1", l: "Mole 1", h: "Where it is, like RIGHT HAND" }, { k: "mole2", l: "Mole 2", free: 1 }, { k: "firstClass", l: "First class joined here", h: "Like LKG or VI" }, { k: "firstYear", l: "Year joined here", h: "Like 2021-22" }, { k: "scholarship", l: "Scholarship", free: 1, h: "Only when there is one: its name" },
    { k: "presentBefore", l: "Days present before the portal", school: 1, old: 1 }, { k: "workBefore", l: "Working days before the portal", school: 1, old: 1 }];
  var ASK = /^(fatherName|motherName|dob|nationality|religion|casteText|motherTongue|secondLanguage|mole1)$/;      // what the parents' page asks
  var C = null, sum = [], q = "", only = false;
  function up(v) { return String(v == null ? "" : v).toUpperCase().replace(/\s+/g, " ").trim(); }
  function name(k) { return (F.filter(function (f) { return f.k === k; })[0] || {}).l || k; }
  function place(c, s) { return cls((c + " " + (s || "")).trim()); }
  function fields(s) { return F.filter(function (f) { return !(f.school && s.college) && !(f.old && !C.oldDays); }); }
  function locked(f, s) { return f.core && (!C.boss || (f.k === "childId" ? /\d/.test(s.values[f.k]) : s.values[f.k])); }
  function shown(f, v) { return f.day && v ? GlobeCert.num(v) : v; }
  function ask(body, words) { busy(true, words); return api(body).finally(function () { busy(false); }); }

  function open() {
    C = null;
    return ask({ action: "getCertClass" }, "Opening the classes").then(function (d) { sum = d.classes; classes(); }).catch(function (e) { $("view").innerHTML = emptyBox("The classes did not open", e.message, '<button type="button" class="btn btn-blue" onclick="GlobeCertClass.open()">Try again</button>'); });
  }
  function classes() {
    var order = "NURSERY LKG UKG I II III IV V VI VII VIII IX X".split(" ").concat(["JUNIOR INTER", "SENIOR INTER"]), all = sum.reduce(function (a, s) { return [a[0] + s[2], a[1] + s[3]]; }, [0, 0]);
    sum.sort(function (a, b) { return order.indexOf(a[0]) - order.indexOf(b[0]) || (a[1] < b[1] ? -1 : 1); });
    $("view").innerHTML = '<div class="panel card"><div class="stu"><div><h2>Which class?</h2><p>' + all[1] + " of " + plural(all[0], "student") + ' have every detail for a certificate.</p></div><button type="button" class="btn btn-white" id="ccBlank">Print an empty parents’ page</button></div><div class="kinds">' +
      sum.map(function (s, i) { return '<button type="button" data-c="' + i + '"><b>' + esc(place(s[0], s[1])) + '</b><small class="' + (s[3] === s[2] ? "c-ok" : "") + '">' + (s[3] === s[2] ? "All " + s[2] + " ready" : s[3] + " of " + s[2] + " ready") + "</small>" + (s[4] ? '<small class="c-soon">' + plural(s[4], "parent’s form", "parents’ forms") + " to check</small>" : "") + "</button>"; }).join("") + "</div></div>";
    $("ccBlank").onclick = function () { pages([null], "Details for certificates"); };
    $("view").onclick = function (e) { var b = e.target.closest("[data-c]"); if (b) load(sum[b.dataset.c][0], sum[b.dataset.c][1], function () { scrollTo(0, 0); }); };
  }
  function load(c, s, then) {
    return ask({ action: "getCertClass", className: c, section: s }, "Opening the class").then(function (d) { C = d; sum = d.classes.length ? d.classes : sum; C.students.sort(function (a, b) { return a.name.localeCompare(b.name); }); q = ""; list(); if (then) then(); }).catch(function (e) { toast(e.message); });
  }
  function list() {
    var ready = C.students.filter(function (s) { return !s.missing.length; }).length, asks = C.students.filter(GlobeCertParents.waits);
    C.students.sort(function (a, b) { return GlobeCertParents.waits(b) - GlobeCertParents.waits(a) || a.name.localeCompare(b.name); });      // what waits for the office is on top
    $("view").innerHTML = '<div class="panel card"><div class="stu"><div><h2>' + esc(place(C.className, C.section)) + "</h2><p>" + ready + " of " + plural(C.students.length, "student") + " ready" + (asks.length ? ". " + plural(asks.length, "parent’s form", "parents’ forms") + " to check" : "") + '</p></div><button type="button" class="btn btn-white" id="ccBack">Another class</button></div>' +
      (C.oldDays && !C.rollFrom && C.className.indexOf("INTER") < 0 ? '<div class="warnbox" style="margin-top:12px">Days present: Admin first enters in Settings from which day the attendance in the portal counts.</div>' : "") +
      '<div class="foot cc-do"><button type="button" class="btn btn-white" id="ccPages">Print parents’ pages</button><button type="button" class="btn btn-white" id="ccOut">Excel of this class</button><label class="btn btn-blue" for="ccFile" tabindex="0" role="button">Fill from Excel</label><input type="file" id="ccFile" accept=".xlsx,.xls" hidden></div>' +
      '<label class="cc-only"><input type="checkbox" id="ccOnly"' + (only ? " checked" : "") + '> <span>Show only students with something missing</span></label></div><div class="panel tbl cards" style="margin-top:14px"><table><thead><tr><th>Student</th><th>Missing</th><th></th></tr></thead><tbody id="ccRows"></tbody></table></div>';
    var rows = function () {
      var l = C.students.filter(function (s) { return !only || s.missing.length || GlobeCertParents.waits(s); });
      $("ccRows").innerHTML = l.map(function (s) { return "<tr><td><b>" + esc(nice(s.name)) + "</b><small>" + esc(s.values.admissionNo ? "Adm. no. " + s.values.admissionNo : s.id) + "</small></td><td>" + (s.missing.length ? '<span class="c-soon">' + s.missing.length + ":</span> " + esc(s.missing.map(name).join(", ")) : '<span class="c-ok">Ready</span>') + '</td><td><button type="button" class="btn btn-white" data-s="' + esc(s.id) + '">' + (s.missing.length ? "Fill" : "See") + "</button>" + (GlobeCertParents.waits(s) ? ' <button type="button" class="btn btn-blue cc-pf" data-pf="' + esc(s.id) + '">Check parent’s form</button>' : s.asked && s.asked.state === "AGAIN" ? ' <small>Sent back to the parent</small>' : "") + "</td></tr>"; }).join("") || '<tr><td colspan="3">Every student of this class is ready.</td></tr>';
    }; rows();
    $("view").onclick = function (e) { var b = e.target.closest("[data-s]"); if (b) one(b.dataset.s); var p = e.target.closest("[data-pf]"); if (p) parents(p.dataset.pf); };
    $("ccOnly").onchange = function () { only = this.checked; rows(); };
    $("ccBack").onclick = open;
    $("ccPages").onclick = function () {
      var l = C.students.filter(function (s) { return s.missing.some(function (k) { return ASK.test(k); }); });
      if (!l.length) return toast("Nothing to ask the parents of this class");
      askBox("Print parents’ pages?", plural(l.length, "page") + ", one for each student with something to ask. Name and class are already on them.", "Print", function () { setTimeout(function () { pages(l, "Parents pages " + place(C.className, C.section)); }, 300); return Promise.resolve(); });
    };
    $("ccOut").onclick = excel;
    $("ccFile").previousElementSibling.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("ccFile").click(); } };
    $("ccFile").onchange = function () { var f = this.files[0]; this.value = ""; if (f) read(f); };
  }

  /* ---------- what a parent wrote in the app (globe_cert_parents.js) ---------- */
  function parents(id) {
    var l = C.students.filter(GlobeCertParents.waits), s = l.filter(function (x) { return x.id === id; })[0], next = l.filter(function (x) { return x.id !== id; })[0]; if (!s) return;
    GlobeCertParents.open(s, place(C.className, C.section), C.boss, next, function (go) { load(C.className, C.section, function () { if (go && next) parents(next.id); }); });
  }

  /* ---------- the page for the parents ---------- */
  function pages(l, title) {
    var old = document.title, st = $("printStage");
    st.innerHTML = "<style>" + GlobeCertSheet.CSS + "</style>" + l.map(function (s) { return GlobeCertSheet.page(s ? { name: s.name, place: place(C.className, C.section) } : null); }).join(""); document.title = title;
    Promise.all([].map.call(st.querySelectorAll("img"), function (i) { return i.decode().catch(function () {}); })).then(function () { window.addEventListener("afterprint", function () { document.title = old; st.innerHTML = ""; }, { once: true }); window.print(); });
  }

  /* ---------- one student ---------- */
  function one(id) {
    var s = C.students.filter(function (x) { return x.id === id; })[0]; if (!s) return;
    var fs = fields(s), can = fs.filter(function (f) { return !locked(f, s); }), next = C.students.slice(C.students.indexOf(s) + 1).filter(function (x) { return x.missing.length; })[0], go = false;
    var known = fs.filter(function (f) { return locked(f, s); });
    var html = '<dl class="facts">' + known.map(function (f) { return "<div><dt>" + esc(f.l) + "</dt><dd>" + (s.values[f.k] ? esc(shown(f, s.values[f.k])) : '<span class="c-bad">Missing. Admin fills it</span>') + "</dd></div>"; }).join("") + '</dl><p class="note">To correct one of these: Students, Edit.</p>';
    formBox({ title: nice(s.name), small: place(C.className, C.section) + (s.missing.length ? ", " + s.missing.length + " missing" : ", ready"), values: s.values, html: known.length ? html : "",
      fields: can.map(function (f) { return { k: f.k, l: f.l + (s.missing.indexOf(f.k) >= 0 ? " (missing)" : ""), t: f.day ? "date" : f.old ? "number" : "text", h: f.h }; }),
      extra: next ? [{ text: "Save and next", cls: "btn-white", fn: function () { go = true; $("box").querySelector("form").requestSubmit(); } }] : [],
      save: function (v) {
        var x = {}; can.forEach(function (f) { if (v[f.k] && up(v[f.k]) !== up(s.values[f.k])) x[f.k] = v[f.k]; });
        if (!Object.keys(x).length) return Promise.resolve({ same: true });
        return save([{ id: s.id, seen: s.seen, values: x }]).catch(function (e) { go = false; var w = (e.data && e.data.errors || [])[0]; if (w) { e.data.field = w.k; e.message = w.error; } throw e; });
      },
      done: function (d) { var move = go && next; if (d.same) { if (move) one(next.id); return; } load(C.className, C.section, function () { toast("Saved"); if (move) one(next.id); }); },
      ready: function (form) {
        can.forEach(function (f) { if (!f.o) return; var i = $("f_" + f.k); i.setAttribute("list", "cl_" + f.k); i.insertAdjacentHTML("afterend", '<datalist id="cl_' + f.k + '">' + f.o.map(function (o) { return '<option value="' + o + '">'; }).join("") + "</datalist>"); });
        var first = can.filter(function (f) { return s.missing.indexOf(f.k) >= 0; })[0]; if (first) $("f_" + first.k).focus();
      } });
  }
  function save(rows) { return api({ action: "saveCertDetails", rows: rows }); }

  /* ---------- Excel ---------- */
  function excel() {
    if (!window.XLSX) return toast("Excel needs the internet. Open the page again.");
    var fs = fields(C.students[0] || {}), rows = [["Student ID", "Student"].concat(fs.map(function (f) { return f.l; }))].concat(C.students.map(function (s) { return [s.id, s.name].concat(fs.map(function (f) { return shown(f, s.values[f.k] || ""); })); }));
    var wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(rows); ws["!cols"] = [14, 28].concat(fs.map(function () { return 20; })).map(function (w) { return { wch: w }; });
    XLSX.utils.book_append_sheet(wb, ws, "Details"); XLSX.writeFile(wb, "Globe_Certificate_Details_" + (C.className + "_" + C.section).replace(/[^A-Z0-9]+/g, "_").replace(/_$/, "") + ".xlsx");
  }
  function dayIn(v) {
    if (v instanceof Date) { var t = new Date(v.getTime() + 432e5); return t.getFullYear() + "-" + two(t.getMonth() + 1) + "-" + two(t.getDate()); }      // half a day: Excel's midnight can be some seconds early
    var m = /^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{4})$/.exec(String(v).trim()); return m ? m[3] + "-" + two(m[2]) + "-" + two(m[1]) : String(v).trim();
  }
  function read(file) {
    if (!window.XLSX) return toast("Excel needs the internet. Open the page again.");
    file.arrayBuffer().then(function (b) {
      var wb = XLSX.read(b, { type: "array", cellDates: true, cellFormula: false, cellHTML: false }), grid = null, top = -1;
      wb.SheetNames.some(function (n) { var g = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }); return g.some(function (r, i) { if (!r.some(function (x) { return up(x) === "STUDENT ID"; })) return false; grid = g; top = i; return true; }); });
      if (!grid) throw new Error("This is not the Excel file of this page. Press “Excel of this class”, fill that file and choose it.");
      var h = grid[top].map(function (x) { return up(x).replace(/'/g, "’"); }), at = h.indexOf("STUDENT ID"), nm = h.indexOf("STUDENT"), use = F.map(function (f) { return { f: f, c: h.indexOf(up(f.l)) }; }).filter(function (x) { return x.c >= 0; }), rows = [], notes = [], seen = {}, other = 0;
      if (nm < 0) throw new Error("The column “Student” with the names is not in this file. Take a new “Excel of this class” and fill that one.");
      grid.slice(top + 1).forEach(function (r) {
        var id = up(r[at]); if (!id) return; var s = C.students.filter(function (x) { return x.id === id; })[0];
        if (!s) { if (/^GLB-/.test(id)) other++; return; }
        // One column sorted alone in Excel puts a child's details beside another ID.
        if (up(r[nm]) !== up(s.name)) return notes.push("Not read: " + id + " is " + nice(s.name) + ", but the file has " + (up(r[nm]) ? nice(up(r[nm])) : "no name") + " beside it.");
        if (seen[id]) return notes.push(nice(s.name) + " is there twice. Only the first row is used."); seen[id] = 1;
        var may = fields(s), x = {}, show = [];
        use.forEach(function (u) {
          var f = u.f, v = r[u.c]; if (v === "" || v == null || may.indexOf(f) < 0) return; v = f.day ? dayIn(v) : up(v instanceof Date ? "" : v); if (!v || up(v) === up(s.values[f.k])) return;
          if (locked(f, s)) return notes.push(nice(s.name) + ", " + f.l + ": the file says " + shown(f, v) + (s.values[f.k] ? ", the students list says " + shown(f, s.values[f.k]) + ". Not changed; correct it in Students, Edit." : ". Only Admin can fill it."));
          x[f.k] = v; show.push([f, s.values[f.k], v]);
        });
        if (show.length) rows.push({ s: s, values: x, show: show });
      });
      if (other) notes.push(plural(other, "row") + " of students who are not in " + place(C.className, C.section) + (other === 1 ? " was" : " were") + " not read.");
      preview(rows, notes, file.name);
    }).catch(function (e) { openBox("The file was not read", "", '<p style="padding-top:4px">' + esc(e.message || "The file could not be opened.") + "</p>", '<span class="gap"></span><button type="button" class="btn btn-gold" onclick="closeBox()">Close</button>'); });
  }
  function preview(rows, notes, file) {
    var n = rows.reduce(function (a, r) { return a + r.show.length; }, 0);
    openBox(n ? "Save these details?" : "Nothing new in this file", file, '<div class="say">' + (n ? "<p><b>" + plural(n, "detail") + "</b> of <b>" + plural(rows.length, "student") + "</b>. Nothing is saved until you press Save.</p>" : "") + '<div class="formerr" id="ccErr" role="alert" hidden></div>' +
      (notes.length ? '<div class="warnbox"><b>' + plural(notes.length, "note") + "</b><br>" + notes.map(esc).join("<br>") + "</div>" : "") +
      (n ? '<ul class="cc-pre">' + rows.map(function (r) { return "<li data-r=\"" + esc(r.s.id) + '"><b>' + esc(nice(r.s.name)) + "</b>" + r.show.map(function (x) { return "<span>" + esc(x[0].l) + ": " + (x[1] ? "<s>" + esc(shown(x[0], x[1])) + "</s> " : "") + esc(shown(x[0], x[2])) + "</span>"; }).join("") + "</li>"; }).join("") + "</ul>" : "") + "</div>",
      '<span class="gap"></span><button type="button" class="btn btn-white" onclick="closeBox()">Close</button>' + (n ? '<button type="button" class="btn btn-gold" id="ccSave">Save</button>' : ""));
    if (n) $("ccSave").onclick = function () {
      var b = this; b.disabled = true; b.textContent = "Saving…";
      save(rows.map(function (r) { return { id: r.s.id, seen: r.s.seen, values: r.values }; })).then(function () { closeBox(); return load(C.className, C.section, function () { toast("Saved: " + plural(rows.length, "student")); }); }).catch(function (e) {
        b.disabled = false; b.textContent = "Save"; var w = $("ccErr"), l = e.data && e.data.errors || []; w.hidden = false; w.innerHTML = "<b>" + (l.length ? "Nothing was saved. " + esc(e.message) : "The saving may have stopped in the middle. Open the class again and choose the same file.") + "</b>" + (l.length ? "" : "<br>" + esc(e.message)) + l.map(function (x) { return "<br>" + esc(nice(x.name) + (x.k ? ", " + name(x.k) : "") + " " + x.error); }).join(""); w.scrollIntoView({ block: "nearest" });
      });
    };
  }
  document.head.insertAdjacentHTML("beforeend", "<style>.cc-do{justify-content:flex-start}.cc-do label{display:inline-flex;align-items:center;justify-content:center;cursor:pointer}.cc-only{display:flex;gap:10px;align-items:center;margin-top:14px;cursor:pointer}.cc-only input{width:19px;height:19px}#ccRows td:first-child{min-width:150px}.cc-pre{list-style:none;margin:0;padding:0}.cc-pre li{padding:10px 0;border-top:1px solid #e4eaef}.cc-pre b{display:block;font-weight:600;color:#12304a}.cc-pre span{display:inline-block;margin:3px 14px 0 0;font-size:14px}.cc-pre s{color:#6b7884}@media print{#printStage .pf{break-inside:avoid}}</style>");
  return { open: open, load: load, one: one, name: name, reading: function () { return C; } };
})();
