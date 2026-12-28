/* The Globe: reads the school's own mark files (one file for each exam, one sheet for each section) in Admin's browser.
   The files have names only, no Student ID. A student is taken only when the name is the same in the same class;
   every other name is listed, and Admin chooses the student or leaves it out. Nothing is saved before "Save".
   Used by showFill() of globe_exams.html. Needs globe_campus.js, globe_fees_school.css and SheetJS. */
var SchoolMarks = (function () {
  var ROMAN = " I II III IV V VI VII VIII IX X".split(" ");
  // The school writes A, B and IIT or CO; the portal has the names of the sections (the school's own list, December 2026).
  var SMALL = { A: "ORCHID", B: "TULIP" }, BIG = { A: "PEARLS", B: "RUBY", CO: "CO", IIT: "CO" };
  var ONE = { ask: "name is not the same in the portal", refused: "row the portal did not accept", bad: "row with a wrong mark", differ: "mark is already in the portal and is different", totals: "total or percentage in the file is not right", ranks: "rank in the file differs from the marks", noTotal: "row where the file does not follow one rule for the total", section: "student is in another section in the portal", blank: "row with empty marks", left: "student is marked LEFT", missing: "portal student is not in these files", teachers: "class teacher differs from the portal", notes: "other note from the files" };
  var MONTH = /\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)(?:UARY|RUARY|CH|IL|E|Y|UST|T|TEMBER|OBER|EMBER)?\b/;
  var box, S, mark, done, page, files, sheets, rows, notes, kids, answer, teachers, replace, run = 0, started = 0, told;

  function up(v) { return String(v == null ? "" : v).trim().replace(/\s+/g, " ").toUpperCase(); }
  function bare(n) { return up(n).replace(/\([^)]*\)?/g, " "); }                     // "(H)" behind a name is a remark
  function letters(n) { return bare(n).replace(/[^A-Z]/g, ""); }
  function words(n) { return (bare(n).match(/[A-Z]+/g) || []).sort().join(""); }      // the same words in another order
  function round(n, d) { var p = Math.pow(10, d); return Math.round(n * p) / p; }
  function num(n) { return round(n, 1).toLocaleString("en-IN"); }
  function ratio(a, b) {
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
    return 1 - p[b.length] / Math.max(a.length, b.length, 1);
  }
  // How alike two names are, 0 to 1. A shorter form of the same name ("RAVI KUMAR", "KOTA RAVI KUMAR") counts by its words.
  function near(a, b) {
    var x = bare(a).match(/[A-Z]{3,}/g) || [], y = bare(b).match(/[A-Z]{3,}/g) || [], s = x.length < y.length ? x : y, l = s === x ? y : x;
    var fit = s.length ? s.reduce(function (n, w) { return n + Math.max.apply(null, l.map(function (v) { return ratio(w, v); })); }, 0) / s.length : 0;
    return Math.max(ratio(letters(a), letters(b)), s.length > 1 ? fit * .95 : fit * .7);
  }

  /* ---------- reading ---------- */
  function examIn(text) {      // "01 Formative Assignment -02 Sept 2026", "SA 1 MARKS"
    var m = /\b(FA|SA|FORMATIVE|SUMM?ATIVE)\b\D*0*([1-4])(?!\d)/.exec(up(text).replace(/_/g, " ")); if (!m) return "";
    var e = S.exams.filter(function (x) { return x.wing === "SCHOOL" && up(x.name).replace(/[^A-Z0-9]/g, "") === m[1].charAt(0) + "A" + m[2]; })[0]; return e ? e.id : "";
  }
  function examName(id) { return (S.exams.filter(function (e) { return e.id === id; })[0] || {}).name || ""; }
  function classIn(sheet) {
    var m = /^(NURSERY|NUR|LKG|UKG|10|[1-9])(?![0-9])[^A-Z0-9]*([A-Z]*)/.exec(up(sheet)); if (!m) return null;
    var n = Number(m[1]) || 0, sec = !n ? "" : (n < 6 ? SMALL : BIG)[m[2]] || m[2];
    return { cls: n ? ROMAN[n] : m[1] === "NUR" ? "NURSERY" : m[1], sec: sec };
  }
  function readSheet(file, name, grid) {
    var top = -1, h = [], i;
    for (i = 0; i < Math.min(20, grid.length) && top < 0; i++) { h = grid[i].map(up); if (h.some(function (x) { return /^(NAME OF THE STUD|STUDENT NAME|STUDENT'S NAME)/.test(x); })) top = i; }
    if (top < 0) return;
    var at = function (re) { for (var k = 0; k < h.length; k++) if (re.test(h[k])) return k; return -1; }, c = classIn(name);
    var nm = at(/^(NAME OF THE STUD|STUDENT NAME|STUDENT'S NAME)/), tot = at(/^TOTAL/), pct = at(/^(%|PER)/), rk = at(/^RANK/);
    var names = grid.slice(top + 1).filter(function (g) { return up(g[nm]); }).length;
    if (!names) return;                                             // an empty form
    if (!c || tot < 0) { notes.push(file.name + ', sheet "' + name + '" was not read: ' + (!c ? "its name does not tell the class." : "it has no Total heading.")); return; }
    var cols = []; for (i = nm + 1; i < tot; i++) if (h[i] && !/^(GENDER|SEX|ROLL|ADM|S\.? ?NO|CLASS|SECTION)/.test(h[i])) cols.push({ at: i, name: h[i] });
    var s = { file: file, name: name, cls: c.cls, sec: c.sec, cols: cols, rows: [], teacher: "", hasRank: rk >= 0, left: 0, blank: 0 }, over = grid.slice(0, top);
    for (i = nm + 1; i < tot; i++) if (!h[i] && grid.slice(top + 1).some(function (g) { return typeof g[i] === "number"; })) notes.push(file.name + ', "' + name + '": a column with numbers has no heading. It was not read.');
    over.forEach(function (g) {
      g.forEach(function (v, k) {
        var t = up(v), m = /CLASS TEACHER[^:]*:?\s*(.*)$/.exec(t); if (!m) return;
        s.teacher = m[1] || up(g.slice(k + 1).filter(function (x) { return up(x); })[0]);
      });
    });
    var head = over.map(function (g) { return g.map(up).join(" "); }).join(" "); s.exam = examIn(head); s.month = (MONTH.exec(head.replace(/CLASS TEACHER.*/, "")) || [])[1];
    for (i = top + 1; i < grid.length; i++) {
      var g = grid[i], student = up(g[nm]); if (/^RANK/.test(up(g[0]))) break;      // the list of the first three, under the marks
      if (!student) continue;
      var r = { sheet: s, row: i + 1, name: student, marks: {}, sum: 0, bad: [], blank: [], ab: [], total: g[tot], pct: pct < 0 ? "" : g[pct], rank: rk < 0 ? "" : up(g[rk]) };
      var cells = cols.map(function (x) { return up(g[x.at]); }), text = cells.join("");
      if (/^LEFT/.test(text) || cells.indexOf("LEFT") !== -1 || g.slice(tot).some(function (x) { return /\bLEFT\b/.test(up(x)); })) { r.left = true; s.left++; }
      else if (!text.replace(/-/g, "")) { r.none = true; s.blank++; }
      else cols.forEach(function (x, k) {
        var v = cells[k];
        if (v === "" || /^-+$/.test(v)) r.blank.push(nice(x.name));
        else if (/^(A|AB|ABS|ABSENT)$/.test(v)) { r.marks[x.name] = "AB"; r.ab.push(nice(x.name)); }
        else if (/^\d+(\.\d+)?$/.test(v) && Number(v) * 2 % 1 === 0) { r.marks[x.name] = String(Number(v)); r.sum += Number(v); }
        else r.bad.push(nice(x.name) + ': "' + v + '" is not a mark');
      });
      s.rows.push(r);
    }
    cols.forEach(function (x) { x.empty = !s.rows.some(function (r) { return r.marks[x.name] !== undefined; }); });
    var none = cols.filter(function (x) { return x.empty; }).map(function (x) { return nice(x.name); });      // a heading with no marks under it is not a missing mark
    s.rows.forEach(function (r) { r.blank = r.blank.filter(function (n) { return none.indexOf(n) === -1; }); });
    s.live = s.rows.filter(function (r) { return !r.left && !r.none; });
    findMax(s); sheets.push(s);
  }
  // The file does not write the maximum. It is worked out from total and percentage: 193 is 80.42 %, so all subjects together are 240.
  // Physics and Biology are half marks each when both are there.
  function findMax(s) {
    var seen = {}, cols = s.cols.filter(function (x) { return !x.empty; }), n = cols.length, half = function (x) { return /^(PHY|BIO|P\.?S|N\.?S)/.test(x.name); }, two = cols.filter(half).length === 2;
    s.live.forEach(function (r) { var p = Number(r.pct), t = Number(r.total); if (!(p > 0 && t > 0) || typeof r.total === "string") return; if (p <= 1) p *= 100; var m = Math.round(t * 100 / p); seen[m] = (seen[m] || 0) + 1; });
    var all = Number(Object.keys(seen).sort(function (a, b) { return seen[b] - seen[a]; })[0]) || 0, one = all / (two ? n - 1 : n);
    s.all = all; if (!all || one % 1 || (two && one % 2)) { s.all = 0; return; }
    cols.forEach(function (x) { x.max = two && half(x) ? one / 2 : one; });
    s.live.forEach(function (r) { cols.forEach(function (x) { var v = r.marks[x.name]; if (v !== undefined && v !== "AB" && Number(v) > x.max) r.bad.push(nice(x.name) + ": " + v + " is more than " + x.max); }); });
  }
  // Compares each sheet with itself: total, percentage, rank, and the empty totals of VI to X.
  function passes(r) {
    var big = ROMAN.indexOf(r.sheet.cls) > 5;
    return !r.ab.length && !r.blank.length && r.sheet.cols.every(function (x) { return x.empty || !x.max || Number(r.marks[x.name]) * 100 / x.max >= (big && /^HIN/.test(x.name) ? S.pass.LANG2 : S.pass.SCHOOL); });
  }
  function compare() {
    sheets.forEach(function (s) {
      var sums = [], ok = s.live.filter(function (r) { return !r.bad.length && passes(r); });
      ok.forEach(function (r) { if (sums.indexOf(r.sum) < 0) sums.push(r.sum); }); sums.sort(function (a, b) { return b - a; });
      s.live.forEach(function (r) {
        r.diff = []; r.rankDiff = ""; r.noTotal = ""; var num1 = typeof r.total === "number", p = Number(r.pct); if (p > 0 && p <= 1) p *= 100;
        if (num1 && Math.abs(r.total - r.sum) > .01) r.diff.push("Total in the file " + num(r.total) + ", the marks add up to " + num(r.sum));
        if (num1 && s.all && p > 0 && Math.abs(p - r.sum * 100 / s.all) > .6) r.diff.push("Percentage in the file " + round(p, 1) + "%, from the marks it is " + round(r.sum * 100 / s.all, 1) + "%");
        var pass = ok.indexOf(r) !== -1, mine = pass ? String(1 + sums.indexOf(r.sum)) : "", his = r.rank.replace(/^-+$/, "");
        if (s.hasRank && his !== mine && !r.bad.length) r.rankDiff = "File: " + (his || "no rank") + ". By the marks: " + (mine || "no rank");
        if (!num1 && pass) r.noTotal = "No total in the file, but every subject is passed";
        else if (!s.hasRank && num1 && !pass && !r.bad.length) r.noTotal = "The total is in the file, but a subject is below the pass mark or not written";
      });
    });
  }

  /* ---------- finding the student ---------- */
  function kid(id) { return kids.filter(function (k) { return k.id === id; })[0]; }
  function place(k) { return cls(k.cls + " " + k.sec.split(" ")[0]); }
  function where(r) { return examName(r.sheet.file.exam) + ", " + r.sheet.name + ", row " + r.row; }
  // One answer serves a name in every exam. Two students of one name in a sheet are asked for each row.
  function keyOf(r) { var n = letters(r.name), twin = r.sheet.live.some(function (x) { return x !== r && letters(x.name) === n; }); return [r.sheet.cls, r.sheet.sec, n].concat(twin ? [r.sheet.file.exam, r.row] : []).join("|"); }
  function sameSec(r, k) { return !r.sheet.sec || !k.sec || k.sec.split(" ")[0] === r.sheet.sec; }
  function find() {
    rows = []; var once = {};
    sheets.forEach(function (s) {
      s.used = false; if (!s.file.exam) return; var k = [s.file.exam, s.cls, s.sec || s.name].join("|");
      if (once[k]) { s.twice = true; return; } once[k] = s.used = true; s.twice = false; rows = rows.concat(s.live);
    });
    var hits = {};
    rows.forEach(function (r) {
      var key = keyOf(r), mine = kids.filter(function (k) { return k.cls === r.sheet.cls; }), hit = []; r.id = ""; r.many = false; r.key = key;
      [letters, words].some(function (f) { var n = f(r.name); hit = mine.filter(function (k) { return f(k.name) === n; }); return hit.length; });
      if (hit.length > 1) { var sec = hit.filter(function (k) { return sameSec(r, k); }); if (sec.length === 1) hit = sec; }
      if (hit.length === 1) r.id = hit[0].id; else r.many = hit.length > 1;
      r.auto = !!r.id; if (answer[key] !== undefined) { r.id = answer[key]; }
      if (r.id) { var t = r.sheet.file.exam + "|" + r.id; (hits[t] = hits[t] || []).push(r); }
    });
    Object.keys(hits).forEach(function (t) { if (hits[t].length > 1) hits[t].forEach(function (r) { r.id = ""; r.auto = false; r.many = true; }); });
  }
  // One question for each name, though it is in many exams. A student already found for one of these exams is not offered.
  function questions() {
    var by = {}, taken = {};
    rows.forEach(function (r) { if (r.id) taken[r.sheet.file.exam + "|" + r.id] = r.key; if (!r.auto) (by[r.key] = by[r.key] || []).push(r); });
    return Object.keys(by).map(function (key) {
      var list = by[key], pool = kids.filter(function (k) { return k.cls === list[0].sheet.cls && !list.some(function (r) { var t = taken[r.sheet.file.exam + "|" + k.id]; return t && t !== key; }); }), best = null, top = .6;
      pool.forEach(function (k) { var p = near(list[0].name, k.name) + (sameSec(list[0], k) ? .02 : 0); if (p > top) { top = p; best = k; } });
      return { key: key, rows: list, pool: pool, guess: best, open: answer[key] === undefined && !!best, id: list[0].id };
    }).sort(function (a, b) { return b.open - a.open; });
  }
  function ready() { return rows.filter(function (r) { return r.id && !r.bad.length; }); }
  function fit() {
    var by = {};
    sheets.forEach(function (s) {
      if (!s.used || !s.live.length) return; var k = s.cls + "|" + s.file.exam, f = by[k] = by[k] || { cls: s.cls, examId: s.file.exam, subjects: [] };
      s.cols.forEach(function (x) {
        var was = f.subjects.filter(function (y) { return y.key === x.name; })[0]; if (!was) f.subjects.push(was = { key: x.name, name: nice(x.name), max: "", empty: true });
        if (!x.empty) { was.empty = false; if (!was.max && x.max) was.max = x.max; }
      });
    });
    return Object.keys(by).map(function (k) { return { cls: by[k].cls, examId: by[k].examId, subjects: by[k].subjects.map(function (x) { return { name: x.name, max: x.max, empty: x.empty }; }) }; });
  }

  // "VI to X", "I Orchid, VI CO": classes in words. all: every section the school has for this exam.
  function classText(list, all) {
    var out = [], run = [], order = Object.keys(S.subjects).filter(function (k) { return k.indexOf("|") === -1; }), key = function (c) { return c.cls + "|" + c.sec; }, in1 = {}; list.forEach(function (c) { in1[key(c)] = 1; });
    var end = function () { if (run.length > 2) out.push(cls(run[0]) + " to " + cls(run[run.length - 1])); else run.forEach(function (c) { out.push(cls(c)); }); run = []; };
    order.forEach(function (c) {
      var secs = all.filter(function (x) { return x.cls === c; }), mine = secs.filter(function (x) { return in1[key(x)]; }); if (!secs.length) return;
      if (mine.length === secs.length) run.push(c); else { end(); mine.forEach(function (x) { out.push(x.name); }); }
    });
    end(); return out.join(", ");
  }
  // What this choice of files means, in one or two plain lines. Used at the top and beside the button.
  function sayAll(dry) {
    var ids = []; files.forEach(function (f) { if (f.exam && ids.indexOf(f.exam) === -1) ids.push(f.exam); });
    var parts = ids.map(function (id) {
      var all = page.classes(id), used = sheets.filter(function (s) { return s.used && s.live.length && s.file.exam === id; });
      var here = all.filter(function (c) { return used.some(function (s) { return s.cls === c.cls && (!s.sec || !c.sec || s.sec === c.sec.split(" ")[0]); }); });
      return { exam: examName(id), what: examName(id) + ", " + (classText(here, all) || "no class"), rest: classText(all.filter(function (c) { return !c.has && here.indexOf(c) === -1; }), all) };
    });
    var n = dry ? dry.fresh + (replace ? dry.diff.length : 0) : 0, what = parts.map(function (p) { return p.what; }).join("; "), more = [];
    var head = !dry ? what : n ? what + ": " + num(n) + " new " + (n === 1 ? "mark" : "marks") + " to save" : dry.diff.length ? what + ": nothing new to save" : what + ": these marks are already saved";
    if (dry) {
      if (n && dry.same) more.push(num(dry.same) + " marks of this file are already saved.");
      if (dry.diff.length) more.push(num(dry.diff.length) + (dry.diff.length === 1 ? " mark is" : " marks are") + " different in the portal. See the list below.");
      var out = rows.filter(function (r) { return !r.id; }).length; if (out) more.push(plural(out, "row") + " of the file " + (out === 1 ? "is" : "are") + " not matched to a student, so " + (out === 1 ? "it is" : "they are") + " not saved.");
      if (!n) parts.forEach(function (p) { if (p.rest) more.push(cap(p.rest) + " still " + (/,| to /.test(p.rest) ? "have" : "has") + " no " + p.exam + " marks. Choose their file."); });
    }
    return { n: n, head: head, more: more };
  }
  // The button of the exam at the top shows the answer too, when all the files are of one exam.
  function follow() { var e = files[0].exam; if (e && files.every(function (f) { return f.exam === e; })) { page.exam = e; page.show(e); } }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function away(r) { return r.id && !sameSec(r, kid(r.id)); }

  /* ---------- the page ---------- */
  function line(name, small, more) { return "<li><div><b>" + esc(nice(name)) + "</b><small>" + esc(small) + "</small></div>" + (more ? '<div class="sf-pick">' + more + "</div>" : "") + "</li>"; }
  function li(r, text) { return { html: line(r.name, where(r) + ". " + text), r: r, text: text }; }
  function lists(qs, dry) {
    var L = {}, of = function (list, f) { return list.filter(f); }, all = []; sheets.forEach(function (s) { if (s.used) all = all.concat(s.rows); });
    L.ask = qs.map(function (q) {
      var r = q.rows[0], opts = '<option value="">Leave out</option>' + q.pool.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (k) { return '<option value="' + k.id + '"' + (k.id === q.id ? " selected" : "") + ">" + esc(nice(k.name) + ", " + place(k)) + "</option>"; }).join("");
      var small = r.sheet.name + ", " + q.rows.map(function (x) { return examName(x.sheet.file.exam); }).join(", ") + (q.rows[1] ? "" : ", row " + r.row) + "." + (r.many ? " This name is there more than once." : ""), far = q.rows.filter(away)[0];
      var other = far ? "The file says " + cls(r.sheet.cls + " " + r.sheet.sec) + ", the portal " + place(kid(far.id)) + ". Check that it is the same student." : "";
      return { r: r, text: (q.id ? "Saved as " + kid(q.id).name : "Name not found in the portal") + (other ? ". " + other : ""), html: line(r.name, small, (other ? '<span class="sf-far">' + esc(other) + "</span>" : "") + (!q.id && q.guess && answer[q.key] === undefined ? '<button type="button" class="btn btn-white btn-sm" data-same="' + esc(q.key) + '">Same as ' + esc(nice(q.guess.name) + ", " + place(q.guess)) + "</button>" : "") + '<select class="sel" data-pick="' + esc(q.key) + '" aria-label="Student for ' + esc(r.name) + '">' + opts + "</select>") };
    });
    L.bad = of(rows, function (r) { return r.bad.length; }).map(function (r) { return li(r, r.bad.join(". ")); });
    L.refused = (dry && dry.errors || []).map(function (e) { var r = dry.sent[e.row] || rows[0]; return li(r, e.error); });
    L.differ = (dry && dry.diff || []).map(function (e) { return li(dry.sent[e.row], e.subject + ": portal " + e.was + ", file " + e.now); });
    L.totals = of(rows, function (r) { return r.diff.length; }).map(function (r) { return li(r, r.diff.join(". ")); });
    L.ranks = of(rows, function (r) { return r.rankDiff; }).map(function (r) { return li(r, r.rankDiff); });
    L.noTotal = of(rows, function (r) { return r.noTotal; }).map(function (r) { return li(r, r.noTotal); });
    L.section = of(rows, function (r) { return r.id && !sameSec(r, kid(r.id)); }).map(function (r) { return li(r, "In the portal: " + place(kid(r.id))); });
    L.left = of(all, function (r) { return r.left; }).map(function (r) { return li(r, "Marked LEFT, not saved"); });
    L.blank = of(all, function (r) { return r.none || r.blank.length; }).map(function (r) { return li(r, r.none ? "No marks at all, not saved" : "Empty: " + r.blank.join(", ")); });
    var have = {}, here = {}; rows.forEach(function (r) { here[r.sheet.cls + "|" + r.sheet.sec] = 1; }); all.forEach(function (r) { if (r.id) have[r.id] = 1; });
    var none = {}; all.forEach(function (r) { if (r.none || r.left) none[r.sheet.cls + "|" + letters(r.name)] = 1; });
    L.missing = kids.filter(function (k) { return (here[k.cls + "|"] || here[k.cls + "|" + k.sec.split(" ")[0]]) && !have[k.id] && !none[k.cls + "|" + letters(k.name)]; }).map(function (k) { return { html: line(k.name, place(k)), r: { name: k.name, sheet: null }, text: "In the portal, no marks in these files" }; });
    L.teachers = teacherNotes().map(plain);
    var other = notes.slice(); sheets.forEach(function (s) {
      var f = s.file, m = (MONTH.exec(up(f.name)) || [])[1];
      if (s.twice) other.push(f.name + ', "' + s.name + '": this class is already read from another file for ' + examName(f.exam) + ". Not read again.");
      if (!s.used) return;
      if (!s.live.length) other.push(examName(f.exam) + ', "' + s.name + '": only names, no marks. Nothing is saved from it.');
      else if (!s.all) other.push(examName(f.exam) + ', "' + s.name + '": the maximum marks could not be worked out, so those in Settings are used.');
      if (s.exam && s.exam !== f.exam) other.push(f.name + ', "' + s.name + '": the heading inside says ' + examName(s.exam) + ", you chose " + examName(f.exam) + ".");
      if (m && s.month && m !== s.month) other.push(examName(f.exam) + ', "' + s.name + '": the heading inside still says ' + nice(s.month) + ", the file is " + nice(m) + ".");
    });
    L.notes = other.map(plain); return L;
  }
  function plain(t) { return { html: "<li><div>" + esc(t) + "</div></li>", r: { name: "", sheet: null }, text: t }; }
  function teacherNotes() {
    var out = {};
    sheets.forEach(function (s) {
      if (!s.used || !s.teacher || !teachers) return;
      var t = teachers.filter(function (x) { return x.className === s.cls && x.section.split(" ")[0] === s.sec; })[0], now = t && t.now ? t.now.name : "";
      var a = (s.teacher.match(/[A-Z]{3,}/g) || []).sort(function (x, y) { return y.length - x.length; })[0] || letters(s.teacher);
      if (now && (up(now).match(/[A-Z]+/g) || []).some(function (w) { return ratio(a, w) >= .75; })) return;
      out[cls(s.cls + " " + s.sec) + ": the file says " + nice(s.teacher) + ", the portal " + (now ? "has " + nice(now) : "has no name") + "."] = 1;
    });
    return Object.keys(out);
  }
  function draw() {
    var mine = ++run, open = {}; box.querySelectorAll("details[data-g]").forEach(function (d) { open[d.dataset.g] = d.open; });
    find(); compare(); paint(null, open);
    var sent = ready(), wait = files.some(function (f) { return !f.exam; }); mark(sent.length > 0); if (!sent.length || wait) return;
    var body = function (dry) { return { action: "importExamMarks", dryRun: dry, replace: replace, rev: S.rev || 0, fit: fit(), rows: sent.map(function (r) { return { cls: r.sheet.cls, examId: r.sheet.file.exam, id: r.id, marks: r.marks }; }) }; };
    api(body(true)).then(function (d) {
      if (mine !== run) return; d.sent = sent; var now = {}; box.querySelectorAll("details[data-g]").forEach(function (x) { now[x.dataset.g] = x.open; });
      paint(d, now); var b = $("smSave"), n = d.fresh + (replace ? d.diff.length : 0);
      if (d.errors.length) { b.textContent = "Not ready"; return; }
      b.textContent = n ? "Save " + num(n) + " marks" : "Choose another file"; b.disabled = false; if (!n) { mark(false); b.onclick = function () { $("pickFiles").click(); }; return; }
      b.onclick = function () {
        var q = questions().filter(function (x) { return x.open; }).length;
        if (q && !told) { told = true; $("smSay").textContent = plural(q, "name needs", "names need") + " your answer at the top. Press Save again to save without " + (q === 1 ? "it." : "them."); box.querySelector(".sf-stop").scrollIntoView({ block: "center" }); toast($("smSay").textContent); return; }
        b.disabled = true; b.textContent = "Saving…"; box.querySelectorAll("select,input,[data-same]").forEach(function (x) { x.disabled = true; }); busy(true, "Saving the marks"); run++;
        api(body(false)).then(function (r) { busy(false); mark(false); toast(num(r.saved) + " marks saved"); done(files[0].exam); })
          .catch(function (e) { busy(false); draw(); toast(e.message); });
      };
    }).catch(function (e) { if (mine !== run) return; $("smSave").textContent = "Not checked"; box.querySelector(".savebar span").textContent = "The marks could not be checked. Nothing is saved."; $("smSay").textContent = e.message; });
  }
  function paint(dry, was) {
    var qs = questions(), L = lists(qs, dry), go = ready(), need = qs.filter(function (q) { return q.open; }).length, wait = files.filter(function (f) { return !f.exam; }).length, say = sayAll(dry);
    var group = function (id, title, hint, first) { var a = L[id]; return a.length ? '<details class="sf-box" data-g="' + id + '"' + ((was[id] === undefined ? first : was[id]) ? " open" : "") + "><summary><b>" + a.length + "</b> " + esc(a.length > 1 ? title : ONE[id] || title) + "</summary>" + (hint ? '<p class="hint">' + esc(hint) + "</p>" : "") + "<ul>" + a.map(function (x) { return x.html; }).join("") + "</ul></details>" : ""; };
    var add = function (list, f) { return list.reduce(function (n, r) { return n + f(r); }, 0); }, told1 = function (r) { return typeof r.total === "number" ? r.total : 0; }, read = function (r) { return typeof r.total === "number" ? r.sum : 0; };
    var line1 = function (heads, list) { return "<tr>" + heads.map(function (h) { return "<td>" + esc(h) + "</td>"; }).join("") + "<td>" + [list.length, list.filter(function (r) { return r.id && !r.bad.length; }).length, num(add(list, told1)), num(add(list, read))].join("</td><td>") + "</td></tr>"; };
    var perExam = S.exams.filter(function (e) { return files.some(function (f) { return f.exam === e.id; }); }).map(function (e) { return line1([e.name], rows.filter(function (r) { return r.sheet.file.exam === e.id; })); }).join("");
    var order = Object.keys(S.subjects), used = sheets.filter(function (s) { return s.used; }).sort(function (a, b) { return order.indexOf(a.cls) - order.indexOf(b.cls) || (a.sec < b.sec ? -1 : a.sec > b.sec ? 1 : 0); });
    var maxText = function (s) { var by = {}; s.cols.forEach(function (x) { if (x.max) (by[x.max] = by[x.max] || []).push(nice(x.name)); }); return Object.keys(by).sort(function (a, b) { return b - a; }).map(function (m, i) { return i ? by[m].join(", ") + " " + m : m; }).join("; "); };
    box.innerHTML = '<div class="sf-wrap"><table class="sf-t"><thead><tr><th>File</th><th>Exam</th></tr></thead><tbody>' + files.map(function (f, i) { return '<tr><td style="white-space:normal">' + esc(f.name) + '</td><td><select class="sel" data-file="' + i + '" aria-label="Exam of ' + esc(f.name) + '">' + options([["", "Choose the exam"]].concat(S.exams.filter(function (e) { return e.wing === "SCHOOL" && e.kind === "MAIN"; }).map(function (e) { return [e.id, e.name]; })), f.exam) + "</select></td></tr>"; }).join("") + "</tbody></table></div>" +
      files.map(function (f, i) {
        return f.exam ? "" : '<div class="sf-stop"><b>Which exam is this file?</b> You chose ' + esc(examName(page.exam)) + ", but " + esc(f.why) + '.<div class="sf-two">' + [page.exam].concat(f.other).map(function (id) { return '<button type="button" class="btn btn-white btn-sm" data-ex="' + i + "|" + id + '">It is ' + esc(examName(id)) + "</button>"; }).join("") + "</div></div>";
      }).join("") + (wait > 1 ? '<p style="margin:0 0 12px"><button type="button" class="btn btn-blue" id="smAll">Use the exam written on each file</button></p>' : "") +
      (wait === files.length ? "" : '<p class="sf-head" id="smHead">' + esc(say.head) + "</p>" + (say.more.length ? '<p class="sf-more1">' + esc(say.more.join(" ")) + "</p>" : "")) +
      (need ? '<div class="sf-stop"><b>' + plural(need, "name needs", "names need") + ' your answer.</b> The spelling is not the same in the portal. Press “Same as” if it is the same student. One answer is used for all the exams.</div>' : "") +
      group("ask", "names are not the same in the portal", "Choose the student, or leave it out. A name left out is not saved.", true) +
      (rows.length ? '<div class="sf-wrap" style="margin-top:12px"><table class="sf-t"><thead><tr><th>Exam</th><th>Students</th><th>Ready</th><th>Totals in the file</th><th>Our totals</th></tr></thead><tbody>' + perExam + "</tbody></table></div>" : "") +
      (used.length ? '<details class="sf-box" data-g="sheets"' + (was.sheets ? " open" : "") + "><summary><b>" + used.length + "</b> " + (used.length > 1 ? "sheets, and the class each one goes to" : "sheet, and the class it goes to") + '</summary><div class="sf-wrap" style="border-width:1px 0 0;border-radius:0"><table class="sf-t sm-t"><thead><tr><th>Class in the portal</th><th>Sheet</th><th>Exam</th><th>Marks out of</th><th>Students</th><th>Ready</th><th>Totals in the file</th><th>Our totals</th></tr></thead><tbody>' + used.map(function (s) { return line1([cls(s.cls + " " + s.sec), s.name, examName(s.file.exam), maxText(s) || "–"], s.live); }).join("") + "</tbody></table></div></details>" : "") +
      group("refused", "rows the portal did not accept", "Nothing can be saved until these are corrected or left out.", true) +
      group("bad", "rows with a wrong mark", "These students are not saved for that exam. Correct the mark in the file and choose it again.", true) +
      group("differ", "marks are already in the portal and are different", replace ? "The marks of the file will be used." : "The marks of the portal stay.", true) +
      (L.differ.length || replace ? '<label class="f tick" style="margin:10px 4px"><input type="checkbox" id="smRep"' + (replace ? " checked" : "") + "><span>Use the marks of the file for these</span></label>" : "") +
      (dry && dry.changes.length ? '<details class="sf-box" data-g="changes" open><summary><b>' + dry.changes.length + "</b> changes in Settings to fit the files</summary><ul>" + dry.changes.map(function (c) { return "<li><div>" + esc(c) + "</div></li>"; }).join("") + "</ul></details>" : "") +
      group("totals", "totals or percentages in the file are not right", "The marks are saved. The portal works out the total and percentage from the marks.") +
      group("ranks", "ranks in the file differ from the marks", "The portal gives a rank only to students who pass every subject. Equal totals share a rank.") +
      group("noTotal", "rows where the file does not follow one rule for the total", "In most rows the file leaves the total empty when a subject is not passed. These rows are different. The marks are saved as they are.") +
      group("section", "students are in another section in the portal", "The marks are saved. The section is not changed.") +
      group("blank", "rows with empty marks", "Only the marks that are there are saved.") + group("left", "students are marked LEFT", "") +
      group("missing", "portal students are not in these files", "Nothing is changed for them.") + group("teachers", "class teachers differ from the portal", "Nothing is changed. Correct them in Students if the file is right.") + group("notes", "other notes from the files", "") +
      '<p id="smSay" class="bad-txt" role="alert" style="margin-top:12px"></p><div class="savebar" style="margin-top:12px' + (wait === files.length ? ";display:none" : "") + '"><span>' + (wait ? "Choose the exam first" : !go.length ? "No marks to save" : !dry ? "Checking the marks…" : dry.errors.length ? "Correct the rows at the top first" : say.n ? esc(say.head) + ". Not saved yet." : dry.diff.length ? "Nothing new to save" : "Already saved") + '</span><button type="button" class="btn btn-white" id="smList">Excel of these lists</button><button type="button" class="btn btn-gold" id="smSave" disabled>' + (go.length && !wait ? "Checking…" : "Nothing to save") + "</button></div>";
    box.querySelectorAll("[data-file]").forEach(function (e) { e.onchange = function () { files[e.dataset.file].exam = e.value; follow(); draw(); }; });
    box.querySelectorAll("[data-ex]").forEach(function (e) { e.onclick = function () { var p = e.dataset.ex.split("|"); files[p[0]].exam = p[1]; follow(); draw(); }; });
    if ($("smAll")) $("smAll").onclick = function () { files.forEach(function (f) { if (!f.exam) f.exam = f.other[0]; }); follow(); draw(); };
    box.querySelectorAll("[data-pick]").forEach(function (e) { e.onchange = function () { answer[e.dataset.pick] = e.value; draw(); }; });
    box.querySelectorAll("[data-same]").forEach(function (e) { e.onclick = function () { answer[e.dataset.same] = qs.filter(function (q) { return q.key === e.dataset.same; })[0].guess.id; draw(); }; });
    if ($("smRep")) $("smRep").onchange = function () { replace = this.checked; draw(); };
    $("smList").onclick = function () {
      var name = { ask: "Name", refused: "Not accepted", bad: "Wrong mark", differ: "Different in the portal", totals: "Total or percentage", ranks: "Rank", noTotal: "Total rule", section: "Section", blank: "Empty marks", left: "LEFT", missing: "Not in the files", teachers: "Class teacher", notes: "Note" }, o = [["What", "Name", "Exam", "Sheet", "Row", "Check"]];
      Object.keys(L).forEach(function (k) { L[k].forEach(function (x) { var s = x.r.sheet; o.push([name[k], x.r.name, s ? examName(s.file.exam) : "", s ? s.name : "", s ? x.r.row : "", x.text]); }); });
      var w = XLSX.utils.book_new(), t = XLSX.utils.aoa_to_sheet(o); t["!cols"] = [22, 34, 9, 18, 6, 70].map(function (n) { return { wch: n }; }); XLSX.utils.book_append_sheet(w, t, "To check"); XLSX.writeFile(w, "Globe_Marks_To_Check.xlsx");
    };
  }
  // list: files. out: where to draw. settings: of getExams. dirty(true) while something is waiting to be saved. after: when it is saved.
  // on: { exam: the exam Admin chose, classes(exam): [{ cls, sec, name, has marks }] }
  function choose(list, out, settings, dirty, after, on) {
    page = on; var id = ++started;
    box = out; S = settings; mark = dirty; done = after; if (!window.XLSX) { box.innerHTML = '<p class="sf-head bad-txt">Reading Excel needs the internet. Try again.</p>'; return Promise.resolve(); }
    files = []; sheets = []; notes = []; rows = []; answer = {}; replace = told = false; teachers = null; run++; box.innerHTML = '<p class="sf-head">Reading the files…</p>';
    return Promise.all([api({ action: "importExamMarks", list: true, rows: [], fit: [] }), api({ action: "getClassTeachers" }).catch(function () { return {}; })].concat(list.map(function (f) {
      return f.arrayBuffer().then(function (b) { return [f.name, XLSX.read(b, { type: "array" })]; }).catch(function () { throw new Error(f.name + " could not be opened."); });
    }))).then(function (got) {
      if (id !== started) return;
      kids = got[0].students.map(function (k) { return { id: k.id, name: k.name, cls: k.cls, sec: up(k.sec) }; }); teachers = got[1].classes || null; S.rev = got[0].rev;
      got.slice(2).forEach(function (x) {
        var f = { name: x[0], exam: examIn(x[0]) }, from = sheets.length; files.push(f);
        x[1].SheetNames.forEach(function (n) { if (x[1].Sheets[n]["!ref"]) readSheet(f, n, XLSX.utils.sheet_to_json(x[1].Sheets[n], { header: 1, defval: "", blankrows: true, range: 0 })); });
        // The exam is the one Admin chose. When the file says another, it is asked, never followed silently.
        var said = f.exam, ex = sheets.slice(from).map(function (s) { return s.exam; }), inside = ex.length && ex[0] && ex.every(function (e) { return e === ex[0]; }) ? ex[0] : "";
        f.other = [said, inside].filter(function (e, i, a) { return e && e !== page.exam && a.indexOf(e) === i; });
        f.why = said && said !== page.exam ? "the file name “" + f.name + "” says " + examName(said) + (inside && inside !== said ? " and the sheets inside say " + examName(inside) : "") : "the sheets inside “" + f.name + "” say " + examName(inside);
        f.exam = f.other.length ? "" : page.exam;
      });
      if (!sheets.length) throw new Error("No sheet with marks was found. " + notes.join(" ")); draw();
    }).catch(function (e) { if (id !== started) return; mark(false); box.innerHTML = '<p class="sf-head bad-txt">' + esc(e.message) + "</p>"; });
  }
  return { choose: choose, stop: function () { run++; started++; }, get: function () { return { rows: rows, sheets: sheets, files: files, lists: lists(questions(), null), questions: questions() }; } };
})();
