/* The Globe: fills day scholar, hosteler and RTE free seat from the school's own hostel and free student list (Excel).
   Opened by "Fill from Excel" in the Day scholar or hosteler window (globe_stay.js loads this file then). Only for Admin.
   The file is read in Admin's browser. Only these columns are used: name, class, mobile, admission number, the fee amounts and the remark.
   Aadhaar, caste, address and the other ID numbers are never taken out of the file.
   The file has short names and no section. A student is taken by itself only when it is sure; every other name waits for Admin's answer.
   Nothing is saved before a Save button is pressed, and no fee amount is ever changed here. */
var GlobeStayExcel = (function () {
  var G = GlobeStay, esc = G.esc, rs = G.rs, place = G.place, plural = G.plural, H = "RESIDENTIAL", D = "DAY SCHOLAR";
  var OTHER = 'The first names have another mobile in the portal. Look at them. Press "Not this student" if it is another child.';
  var ROMAN = " I II III IV V VI VII VIII IX X".split(" ");

  function up(v) { return String(v == null ? "" : v).trim().replace(/\s+/g, " ").toUpperCase(); }
  function letters(n) { return up(n).replace(/[^A-Z]/g, ""); }
  function words(n) { return up(n).match(/[A-Z]+/g) || []; }
  function mobile(v) { var d = String(v == null ? "" : v).replace(/\D/g, "").slice(-10); return /^[6-9]\d{9}$/.test(d) ? d : ""; }
  // An empty cell is 0. Anything that is not a whole number of rupees is null.
  function money(v) { var s = up(v).replace(/[₹,\s]/g, ""); return s === "" ? 0 : /^\d+(\.0+)?$/.test(s) && Number(s) <= 1e7 ? Number(s) : null; }
  function classOf(v) { var s = up(v).replace(/^CLASS\s*/, "").replace(/(\d)(ST|ND|RD|TH)$/, "$1"); return /^(10|[1-9])$/.test(s) ? ROMAN[s] : ROMAN.indexOf(s) > 0 ? s : ""; }

  /* ---------- reading the file ---------- */
  // A list of children who left, or of another year. Never read as the hostel list of now.
  function oldList(t) { var y = t.match(/20\d\d/g) || []; return /\b(LEFT|OLD|VACAT\w*|DISCONT\w*|RELIEV\w*|PREVIOUS|LAST|PAST)\b/.test(t) || (y.length > 0 && y.indexOf("2026") < 0); }
  function read(book) {
    var out = { hostel: [], rte: [], notes: [], sheets: [], boys: false, girls: false, unread: [] };
    book.SheetNames.forEach(function (name) {
      var ws = book.Sheets[name]; if (!ws || !ws["!ref"]) return;
      var ref = XLSX.utils.decode_range(ws["!ref"]), cell = function (r, c) { var x = c < 0 ? null : ws[XLSX.utils.encode_cell({ r: r, c: c })]; return x && x.v !== undefined && x.t !== "e" ? x.v : ""; };
      var last = Math.min(ref.e.c, 60), top = -1, h = [], r, c;
      for (r = 0; r <= Math.min(ref.e.r, 12) && top < 0; r++) { h = []; for (c = 0; c <= last; c++) h.push(up(cell(r, c))); if (h.indexOf("STUDENT NAME") >= 0) top = r; }
      var title = up(name) + " " + up(cell(0, 0)), old = oldList(title), kids = /BOY|GIRL/.test(title);
      // hard: the boys or girls list itself. The other hostel sheets stop the Day scholar save only until Admin answers.
      var unread = function (why, hard) { out.unread.push({ name: name.trim(), hard: hard, ok: false }); out.notes.push('Sheet "' + name + '" was not read: ' + why); };
      if (top < 0) { if (/HOSTEL/.test(title)) unread("the heading STUDENT NAME is missing.", kids && !old); else if (/\bRTE\b|FREE EDUCATION/.test(title)) out.notes.push('Sheet "' + name + '" was not read: the heading STUDENT NAME is missing.'); return; }
      var at = function (names, from) { for (var i = from || 0; i < h.length; i++) if (names.indexOf(h[i]) >= 0) return i; return -1; };
      var k = { name: at(["STUDENT NAME"]), cls: at(["CLASS", "STUDING CLASS", "STUDYING CLASS"]), mob: at(["MOBILE NUMBER", "PHONE NUMBER", "MOBILE NO"]), hos: at(["HOSTEL AMOUNT"]) }, list = [];
      var isRte = k.hos < 0 && /\bRTE\b|FREE EDUCATION/.test(title), isHostel = !isRte && !old && (k.hos >= 0 || (kids && /HOSTEL/.test(title)));
      if (!isRte && !isHostel) { if (k.hos >= 0 || /HOSTEL/.test(title)) unread(old ? "it is a list of children who left, or of another year." : "it is not the boys or girls list.", false); return; }
      if (k.cls < 0) { if (isHostel) unread("the heading CLASS is missing in row " + (top + 1) + ".", true); else out.notes.push('Sheet "' + name + '" was not read: the heading CLASS is missing in row ' + (top + 1) + "."); return; }
      k.no = at(["S.NO", "S NO", "S.NO.", "S. NO", "SL NO", "SL.NO"]);
      if (isHostel) {
        k.net = at(["NET AMOUNT"]); k.hosPaid = at(["PAID"], k.hos); k.hosLeft = at(["BALANCE"], k.hosPaid); k.sch = at(["SCHOOL NET AMOUNT"]); k.schPaid = at(["PAID"], k.sch); k.schLeft = at(["BALANCE"], k.schPaid);
        // Hosteler needs only the name and the class. Without a fee heading only the fee check is left out.
        var lost = [["net", "NET AMOUNT"], ["hos", "HOSTEL AMOUNT"], ["hosPaid", "PAID, after HOSTEL AMOUNT"], ["hosLeft", "BALANCE, after HOSTEL AMOUNT"], ["sch", "SCHOOL NET AMOUNT"], ["schPaid", "PAID, after SCHOOL NET AMOUNT"], ["schLeft", "BALANCE, after SCHOOL NET AMOUNT"]].filter(function (x) { return k[x[0]] < 0 || (/^hos./.test(x[0]) && k.hos < 0) || (/^sch./.test(x[0]) && k.sch < 0) || (/^hos./.test(x[0]) && k.sch >= 0 && k[x[0]] > k.sch); }).map(function (x) { return x[1]; });
        if (lost.length) out.notes.push('Sheet "' + name + '": the names are read, but its fees are not in Fee check. In row ' + (top + 1) + " this heading is missing or changed: " + lost.join("; ") + ".");
        if (k.mob < 0) out.notes.push('Sheet "' + name + '": the heading MOBILE NUMBER is missing, so more names have to be asked.');
      } else { k.adm = at(["ADMISSION NUMBER"]); k.paid = at(["FEE PAID"]); k.now = h.findIndex(function (x) { return /^PRESENT STUDENT/.test(x); }); }
      // The total row has no name, no class and no number. The names under it are not in the list any more; so are names after three empty
      // rows, when the total was deleted. If its amounts are not the sum of the rows above and the S.NO goes on counting, it was only a gap and the list goes on.
      var below = "", gap = "", empty = 0, most = 0, sums = [], total = false;
      for (r = top + 1; r <= ref.e.r; r++) {
        var raw = up(cell(r, k.name)), no = Number(up(cell(r, k.no))) || 0;
        if (!raw) {
          if (!isHostel) continue;
          var big = false, sum = false; for (c = 0; c <= last; c++) { var v = money(cell(r, c)); if (v > 999) { big = true; if (v === sums[c]) sum = true; } }
          if (classOf(cell(r, k.cls)) || (no && big)) { if (!below) { out.notes.push(name + ", row " + (r + 1) + ": there is a student without a name."); out.unclear = true; } empty = 0; continue; }
          if (big && !below) { if (!sum) out.notes.push(name + ", row " + (r + 1) + ": there are amounts without a name, and they are not the total of the rows above."); if (list.length) { total = total || sum; gap = (sum ? "under the total, row " : "under the amounts without a name, row ") + (r + 1); } }
          else if (++empty > 2 && list.length && !gap) gap = "under empty rows, from row " + (r + 2 - empty);
          continue;
        }
        empty = 0;
        if (gap && !below) { if (!total && no > most && most) gap = ""; else below = gap; }
        if (!below) { most = Math.max(most, no); for (c = 0; c <= last; c++) sums[c] = (sums[c] || 0) + (money(cell(r, c)) || 0); }
        var o = { sheet: name, row: r + 1, raw: raw, name: raw.replace(/\([^)]*\)?/g, " ").replace(/\s+/g, " ").trim(), co: /\(\s*CO\s*\)/.test(raw), cls: classOf(cell(r, k.cls)), mob: mobile(cell(r, k.mob)), hold: [], id: "", none: false, yes: false, inHostel: false };
        if (!o.cls) { out.notes.push(name + ", row " + o.row + ": " + raw + ". Not read, the class is not clear."); if (isHostel) out.unclear = true; continue; }
        if (isHostel) {
          o.below = below; o.bad = []; o.noFee = lost.length > 0;
          if (!o.noFee) ["net", "hos", "hosPaid", "hosLeft", "sch", "schPaid", "schLeft"].forEach(function (x) { o[x] = money(cell(r, k[x])); if (o[x] === null) { o.bad.push("an amount is not a number"); o[x] = 0; } });
          if (!below && !o.noFee) {
            if (o.net !== o.hos + o.sch) o.bad.push("net amount is not hostel and school together");
            if (o.hosLeft !== o.hos - o.hosPaid || o.schLeft !== o.sch - o.schPaid) o.bad.push("a balance is not the fee minus paid");
          }
        } else {
          o.adm = up(cell(r, k.adm)); o.filePaid = money(cell(r, k.paid)) || 0;
          var mark = ""; for (c = (k.paid < 0 ? k.cls : k.paid) + 1; c <= last; c++) if (!h[c] && /^(LEFT|CLEARED|TC|DISCONTINUED)\b/.test(up(cell(r, c)))) mark = up(cell(r, c)).slice(0, 20);
          o.left = /^(LEFT|TC|DISC)/.test(mark); o.clear = mark === "CLEARED";
          if (k.now >= 0 && /^NO/.test(up(cell(r, k.now)))) o.hold.push("the file says not studying");
          if (o.filePaid && !o.clear) o.hold.push("the file says fee paid " + rs(o.filePaid));
        }
        list.push(o);
      }
      if (isHostel) { if (/BOY/.test(title)) out.boys = true; if (/GIRL/.test(title)) out.girls = true; out.hostel = out.hostel.concat(list); } else out.rte = out.rte.concat(list);
      out.sheets.push(name.trim() + " " + list.length);
    });
    return out;
  }

  /* ---------- finding the student ---------- */
  function ratio(a, b) {
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
    return 1 - p[b.length] / Math.max(a.length, b.length, 1);
  }
  function word(a, b) { if (a === b) return 1; if (a.length < 3 || b.length < 3) return a.indexOf(b) === 0 || b.indexOf(a) === 0 ? .96 : 0; var r = a.length > 3 && b.length > 3 ? ratio(a, b) : 0; return r >= .75 ? r * .9 : 0; }
  // Does every word of the short name have its own word in the long one? An initial stands for a word. 1 same, .96 with initials, less = spelled differently, 0 no.
  function into(x, y) {
    var used = {}, low = 1, real = false;
    x.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (w) {
      var best = 0, i = -1; y.forEach(function (v, j) { var s = used[j] ? 0 : word(w, v); if (s > best) { best = s; i = j; } });
      if (i >= 0) { used[i] = true; if (w.length > 2 && y[i].length > 2) real = true; } low = Math.min(low, best);
    });
    return real ? low : 0;
  }
  // The same, when the words are joined or split in another way: "RAM CHARAN" and "RAMCHARAN".
  function joined(x, y) {
    var long = x.filter(function (w) { return w.length > 2; }).join(""), all = y.join(""), i = long.length > 4 ? all.indexOf(long) : -1, ends = [0]; if (i < 0) return 0;
    y.forEach(function (w) { ends.push(ends[ends.length - 1] + w.length); }); if (ends.indexOf(i) < 0 || ends.indexOf(i + long.length) < 0) return 0;      // whole words only: SAI KUMAR is not SAIKUMARI
    var rest = all.slice(0, i) + " " + all.slice(i + long.length);
    return x.every(function (w) { return w.length > 2 || rest.split(" ").some(function (v) { return v.indexOf(w) === 0; }); }) ? .96 : 0;
  }
  function fit(a, b) { var x = words(a), y = words(b); return Math.max(into(x, y), into(y, x), joined(x, y), joined(y, x)); }
  // Sure enough to be taken without a question, together with the same mobile or admission number: no word is spelled differently
  // and at least two whole words are the same. One common word, or an initial, could be a twin, a brother or a sister.
  function full(n) { return words(n).filter(function (w) { return w.length > 2; }); }
  function sure(a, b) {
    var x = words(a), y = words(b), left = full(b), n = full(a).filter(function (w) { var i = left.indexOf(w); if (i >= 0) left.splice(i, 1); return i >= 0; }).length;
    return fit(a, b) >= .95 && (n > 1 || (full(a).length > 1 && joined(x, y) > 0) || (full(b).length > 1 && joined(y, x) > 0));
  }
  function same(a, b) { return letters(a) === letters(b) || words(a).sort().join("") === words(b).sort().join(""); }

  function find(rows, all) {
    var taken = {};
    rows.forEach(function (r) {
      var here = all.filter(function (s) { return s.className === r.cls; }), hit = here.filter(function (s) { return same(r.name, s.name); }), mob = function (s) { return !!r.mob && s.mob === r.mob; };
      r.id = ""; r.why = ""; r.differs = false;
      if (hit.length > 1) { r.many = true; hit = hit.filter(mob); }
      // The same name with another mobile, or without one, is taken only if it has two whole words, and nobody else in the class has this mobile.
      var other = here.some(mob);
      if (hit.length === 1 && (mob(hit[0]) || (full(r.name).length > 1 && !other))) { r.id = hit[0].id; r.differs = !mob(hit[0]) && !!r.mob && !!hit[0].mob; r.why = mob(hit[0]) ? "same name and mobile" : r.differs ? "same name, but another mobile" : "same name, no mobile to compare"; }
      if (!r.id) {
        var near = here.map(function (s) { return { s: s, f: fit(r.name, s.name) }; }).filter(function (x) { return sure(r.name, x.s.name) && (mob(x.s) || (r.adm && r.adm === up(x.s.admissionNo))); }).sort(function (a, b) { return b.f - a.f; });
        if (near.length && (near.length === 1 || near[0].f > near[1].f)) { r.id = near[0].s.id; r.differs = !mob(near[0].s) && !!r.mob && !!near[0].s.mob; r.why = mob(near[0].s) ? "same mobile, the name fits" : "same admission number, the name fits" + (r.differs ? ", but another mobile" : ""); }
      }
      if (r.id) (taken[r.id] = taken[r.id] || []).push(r);
    });
    Object.keys(taken).forEach(function (id) { if (taken[id].length > 1) taken[id].forEach(function (r) { r.id = ""; r.many = true; }); });
    rows.forEach(function (r) { r.ask = !r.id; });
    suggest(rows, all);
  }
  function suggest(rows, all) {
    var used = {}; rows.forEach(function (r) { if (r.id) used[r.id] = true; });
    rows.forEach(function (r) {
      r.guess = ""; r.hint = ""; if (!r.ask) return; var top = 0;
      all.forEach(function (s) {
        if (used[s.id]) return; var f = fit(r.name, s.name), m = !!r.mob && s.mob === r.mob, here = s.className === r.cls, n = f >= .95 ? f : f ? f * .9 : 0;
        if (!here && !(f >= .95 && (m || same(r.name, s.name)))) return;
        if (!n) n = m ? .62 : ratio(letters(r.name), letters(s.name)); else if (m) n += .5; if (!here) n -= .3;
        if (n > top) { top = n; r.guess = s.id; r.hint = (f >= .95 ? "The name fits" : f ? "The name is spelled differently" : m ? "The mobile is the same, the name is not" : "The name looks alike") + (here ? "" : ", another class") + (m && f ? ", same mobile" : r.mob && s.mob && !m ? ", another mobile" : "") + "."; }
      });
      if (top < .6) r.guess = r.hint = "";
    });
  }

  /* ---------- the window ---------- */
  function open(o) {
    var box = document.getElementById("stayXl"), data = null, all = [], by = {}, tab = "HOSTEL", sureDay = false, skip = {}, opened = {}, approved = "", say = "", $ = function (id) { return document.getElementById(id); };
    if (!box) { box = document.createElement("dialog"); box.id = "stayXl"; box.setAttribute("aria-labelledby", "sxTitle"); document.body.appendChild(box); }
    box.innerHTML = '<div class="st-top"><div><h2 id="sxTitle">Fill from the school\'s list</h2><p>Hostel and free student list (Excel). You see everything first. Nothing is saved until you press Save.</p></div><button type="button" class="x" id="sxClose" aria-label="Close">✖</button></div>' +
      '<div class="sx-file"><label class="btn btn-white" for="sxFile">Choose the Excel file</label><input type="file" id="sxFile" accept=".xlsx,.xls"><span id="sxName">The file stays on this computer.</span></div><div class="st-tabs" id="sxTabs" role="group" aria-label="Parts of the file"></div><div class="st-list" id="sxBody"></div><div class="st-foot" id="sxFoot" hidden></div>';
    box.showModal();
    $("sxClose").onclick = function () { box.close(); };
    box.onclose = function () { data = null; all = []; by = {}; box.innerHTML = ""; if (o.closed) o.closed(); };      // nothing of the file stays in the page
    $("sxFile").onchange = function () {
      var f = this.files[0]; if (!f) return; data = null; $("sxTabs").innerHTML = ""; $("sxFoot").hidden = true; $("sxFoot").innerHTML = ""; $("sxName").textContent = f.name; message("Reading…");
      if (!window.XLSX) return message("Excel needs the internet. Open the page again.");
      var d; f.arrayBuffer().then(function (b) { d = read(XLSX.read(b, { type: "array", cellFormula: false, cellHTML: false, cellText: false })); if (!d.hostel.length && !d.rte.length) throw new Error("No hostel or free student sheet was found in this file. " + d.notes.join(" ")); return people(); })
        .then(function () { if (!box.open) return; data = d; find(d.hostel, all); find(d.rte, all); sureDay = false; skip = {}; opened = {}; say = ""; tab = d.hostel.length ? "HOSTEL" : "RTE"; draw(); })
        .catch(function (e) { if (box.open) message(e.message || "The file could not be opened."); });
      this.value = "";
    };
    function message(t) { $("sxBody").innerHTML = '<p class="st-none">' + esc(t) + "</p>"; }

    // The portal's own students, school only: the Inter list has its own Day scholar and Residential.
    function people() {
      return Promise.all([o.api({ action: "getStays" }), o.api({ action: "getFees" })]).then(function (x) {
        var st = {}; x[0].students.forEach(function (s) { st[s.id] = s; }); by = {};
        all = x[1].students.filter(function (s) { return s.wing === "SCHOOL" && st[s.id]; }).map(function (s) {
          var t = st[s.id], p = { id: s.id, name: s.name, className: s.className, section: s.section, admissionNo: s.admissionNo, mob: mobile(s.mobile), type: t.type, todo: t.todo, heads: s.heads, category: s.acc.category || "", cats: x[1].categories }; by[p.id] = p; return p;
        });
      });
    }
    function live(rows) { return rows.filter(function (r) { return r.id; }); }
    // The names that need an answer. A boy under the total, or a child who left, is asked only when somebody in the portal looks like him.
    function open_(rows) { return rows.filter(function (r) { return !r.id && !r.none && (r.guess || !(r.below || r.left)); }); }
    // Why a found student is not saved without a tick of its own (hold), or cannot be saved here at all (stop).
    function hostelHold(r) { var s = by[r.id], a = []; if (s && s.type === D) a.push("the portal says Day scholar now"); return a; }
    function rteStop(r) { var s = by[r.id]; return !s ? "" : s.category && s.category !== "RTE" ? "Has another fee category: " + (s.cats[s.category] || s.category) : s.heads.tuition[2] > 0 ? "Tuition " + rs(s.heads.tuition[2]) + " is already paid in the portal, so it cannot be made fully free" : ""; }
    function toHostel() { return live(data.hostel).filter(function (r) { return by[r.id].type !== H && (r.below ? r.inHostel : r.yes || !hostelHold(r).length); }); }
    function toRte() { return live(data.rte).filter(function (r) { return !r.left && !r.clear && by[r.id].category !== "RTE" && !rteStop(r) && (r.yes || !r.hold.length); }); }
    // Under the total = not in the hostel list any more (the school, 28 December 2026). Admin ticks each of them.
    function under() { return live(data.hostel).filter(function (r) { return r.below && !r.inHostel && by[r.id].todo === "NONE"; }); }
    function others() { var used = {}; data.hostel.concat(data.rte.filter(function (r) { return r.left; })).forEach(function (r) { if (r.id) used[r.id] = true; else if (r.left && r.guess && !r.none) used[r.guess] = true; }); return all.filter(function (s) { return s.todo === "NONE" && !used[s.id]; }); }
    function dayStop() {
      var n = open_(data.hostel).length, l = open_(data.rte).filter(function (r) { return r.left; }).length;
      var hard = data.unread.filter(function (u) { return u.hard; })[0], soft = data.unread.some(function (u) { return !u.hard && !u.ok; });
      return data.unclear ? "A row of the hostel sheets has no name or no clear class. See the notes in Hostel, correct the file and choose it again." : hard ? 'The hostel sheet "' + hard.name + '" was not read. See the notes in Hostel, correct the file and choose it again.' : !data.boys || !data.girls ? "The file needs both hostel sheets, boys and girls. Without one of them a hosteler would become a day scholar." :
        soft ? "Look at the hostel sheets that were not read, and tick them below." : n ? "First answer " + (n === 1 ? "the 1 name" : "the " + n + " names") + " in Hostel. One of these students could be a hosteler." :
        l ? "First answer " + (l === 1 ? "the 1 name" : "the " + l + " names") + " marked LEFT in RTE free seats. A child who left must not become a Day scholar." : "";
    }

    function where(r) { return "Class " + r.cls + (r.co ? ", CO" : "") + ". " + r.sheet.trim() + ", row " + r.row + "."; }
    function one(t) { return t.replace(/^(name|student)s are/, "$1 is").replace(/^names need/, "name needs").replace(/^(name|student|note)s/, "$1").replace(/^of these hostelers have/, "of these hostelers has").replace(/^rows of the file do/, "row of the file does"); }
    function group(key, title, list, hint, first) {
      if (!list.length) return ""; var on = opened[key] === undefined ? first : opened[key];
      return '<details class="sx-box" data-g="' + key + '"' + (on ? " open" : "") + "><summary><b>" + list.length + "</b> " + esc(list.length === 1 ? one(title) : title) + "</summary>" + (hint ? "<p>" + esc(hint) + "</p>" : "") + "<ul>" + list.join("") + "</ul></details>";
    }
    function row(name, small, right) { return "<li><div><b>" + esc(name) + "</b>" + [].concat(small).filter(Boolean).map(function (t) { return "<small>" + esc(t) + "</small>"; }).join("") + "</div>" + (right ? '<div class="sx-do">' + right + "</div>" : "") + "</li>"; }
    function asking(rows, kind, list) {
      var used = {}; rows.forEach(function (r) { if (r.id) used[r.id] = true; });
      return (list || open_(rows)).map(function (r) {
        var i = kind + rows.indexOf(r), g = by[r.guess], pool = all.filter(function (s) { return !used[s.id] && (s.className === r.cls || s === g); });
        return row(r.raw, [where(r), r.below ? "Reason: " + r.below + "." : "", r.left ? "Marked LEFT in the file." : "", r.many ? "This name is there more than once." : "", g ? r.hint : "No student with this name was found in the class."],
          (g ? '<button type="button" class="btn btn-gold btn-sm" data-same="' + i + '">Same as ' + esc(g.name + ", " + place(g)) + "</button>" : "") +
          '<select class="sel" data-pick="' + i + '" aria-label="Student for ' + esc(r.raw) + '"><option value="">Choose the student</option><option value="-">Not in the portal</option>' + pool.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.name + ", " + place(s)) + "</option>"; }).join("") + "</select>");
      });
    }
    function differs(list) { return list.some(function (r) { return r.differs; }); }
    function found(rows, list, kind, tick, hos) {
      return list.slice().sort(function (a, b) { return !!b.differs - !!a.differs; }).map(function (r) {
        var s = by[r.id], i = kind + rows.indexOf(r), t = tick ? tick(r) : "";
        return row(s.name + ", " + place(s), ["In the file: " + r.raw + ", class " + r.cls + ". " + (r.why ? r.why.charAt(0).toUpperCase() + r.why.slice(1) : "Chosen by you") + ".", r.co && s.section !== "CO" ? "The file says CO, the portal says " + place(s) + "." : "", t ? "Reason: " + t + "." : ""],
          (t ? '<label class="sx-tick"><input type="checkbox" data-' + (hos ? "hos" : "yes") + '="' + i + '"' + ((hos ? r.inHostel : r.yes) ? " checked" : "") + "> " + (kind === "R" ? "Free seat" : r.below && !hos ? "Day scholar" : "Hosteler") + "</label>" : "") + '<button type="button" class="btn btn-white btn-sm" data-not="' + i + '">Not this student</button>');
      });
    }
    function gone(rows, kind) { return rows.filter(function (r) { return r.none; }).map(function (r) { return row(r.raw, where(r), '<button type="button" class="btn btn-white btn-sm" data-not="' + kind + rows.indexOf(r) + '">Choose again</button>'); }); }

    // Said on top, so that a sheet that was not read is seen at once.
    function sheetsMissing() { var m = [data.boys ? "" : "boys", data.girls ? "" : "girls"].filter(Boolean); return data.hostel.length && m.length ? '<p class="sx-stop" style="margin-top:14px">The hostel sheet of the ' + m.join(" and ") + " was not read. Choose the school's file as it was, without changing it.</p>" : ""; }
    function hostel() {
      var R = data.hostel.filter(function (r) { return !r.below; }), low = data.hostel.filter(function (r) { return r.below && !r.none && (r.id || !r.guess); }), L = live(R), hold = L.filter(function (r) { return by[r.id].type !== H && hostelHold(r).length; }), done = L.filter(function (r) { return by[r.id].type === H; }), clear = L.filter(function (r) { return hold.indexOf(r) < 0 && done.indexOf(r) < 0; }), n = toHostel().length;
      var easy = hold.filter(function (r) { return !r.differs; });      // only the portal says Day scholar; the name itself is sure or was chosen
      var bus = L.filter(function (r) { var b = by[r.id].heads.bus; return (r.yes || !hostelHold(r).length || by[r.id].type === H) && (b[0] || b[2]); });
      foot(n ? "Save " + n + " as Hosteler" : "", n ? "" : done.length && !hold.length ? (open_(data.hostel).length ? "The students found are saved as Hosteler. Answer the names above." : "Already saved: all " + plural(done.length) + " found here are Hosteler. Nothing more to press here.") : hold.length ? "Tick the students who stay in the hostel. The Save button then comes here." : "Nothing to save.", function () { return stays(toHostel().map(function (r) { return r.id; }), H); });
      return '<p class="sx-sum"><b>' + L.length + " of " + R.length + "</b> names were found in the portal. The section comes from the portal.</p>" +
        group("ha", "names need your answer", asking(data.hostel, "H"), 'Press "Same as" only if it is the same student.', true) +
        (easy.length > 1 ? '<p class="sx-all"><button type="button" class="btn btn-white btn-sm" id="sxAll">' + (easy.every(function (r) { return r.yes; }) ? "Take away these " : "Tick these ") + easy.length + " as Hosteler</button>" + (easy.length < hold.length ? " The names with another mobile need their own tick." : "") + "</p>" : "") +
        group("hh", "students: does this student stay in the hostel?", found(data.hostel, hold, "H", function (r) { return hostelHold(r).join(", "); }), "Not saved without your tick.", true) +
        group("hu", "names are not in the count of the hostel sheet", asking(data.hostel, "H", low.filter(function (r) { return !r.id; })).concat(found(data.hostel, low.filter(function (r) { return r.id && by[r.id].type !== H; }), "H", function (r) { return r.below; }, true), low.filter(function (r) { return r.id && by[r.id].type === H; }).map(function (r) { return row(by[r.id].name + ", " + place(by[r.id]), ["In the file: " + r.raw + ", class " + r.cls + ". Reason: " + r.below + ".", "The portal says Hosteler now. Change it in the first window if that is wrong."]); })), "Not saved as Hosteler without your tick.", true) +
        group("hf", "students to save as Hosteler", found(data.hostel, clear, "H"), differs(clear) ? OTHER : "", differs(clear)) + group("hd", "students are Hosteler already", found(data.hostel, done, "H"), "", false) +
        group("hb", "of these hostelers have bus money in the portal", bus.map(function (r) { var s = by[r.id], b = s.heads.bus; return row(s.name + ", " + place(s), "Bus fee " + rs(b[0]) + ", paid " + rs(b[2]) + "."); }), 'It is not changed. Afterwards look in "To correct".', false) + group("hn", "names are not in the portal", gone(data.hostel, "H"), "Add them on the Students page first.", false);
    }
    function days() {
      var L = others(), stop = dayStop(), cl = {}; L.forEach(function (s) { (cl[s.className] = cl[s.className] || []).push(s); });
      var U = under(), go = L.filter(function (s) { return !skip[s.className]; }).concat(U.filter(function (r) { return r.yes; }).map(function (r) { return by[r.id]; })), clash = all.filter(function (s) { return s.todo === "CLASH"; }).length;
      foot(go.length && !stop ? "Save " + go.length + " as Day scholar" : "", stop || (go.length ? "" : "Nothing to save."), function () { return stays(go.map(function (s) { return s.id; }), D); }, !sureDay);
      if (!L.length && !U.length) return '<p class="st-none">Day scholar or hosteler is given for every school student who is not in the hostel sheets.</p>';
      return '<p class="sx-sum"><b>' + plural(L.length) + "</b> of the school " + (L.length === 1 ? "is" : "are") + ' "Not given" and not in the hostel sheets.</p>' + (stop ? '<p class="sx-stop">' + esc(stop) + "</p>" : "") +
        data.unread.map(function (u, i) { return u.hard ? "" : '<label class="sx-sure"><input type="checkbox" data-unread="' + i + '"' + (u.ok ? " checked" : "") + "> <span>Sheet " + esc('"' + u.name + '"') + " was not read. I looked: no child in it stays in the hostel now.</span></label>"; }).join("") +
        '<label class="sx-sure"><input type="checkbox" id="sxSure"' + (sureDay ? " checked" : "") + (stop ? " disabled" : "") + "> <span>Yes, students who are not in the hostel sheets are Day scholars.</span></label>" +
        group("du", "students who are not in the count of the hostel sheet", found(data.hostel, U, "H", function (r) { return r.below; }), "Tick the ones who are Day scholars now. The others stay as they are.", true) + Object.keys(cl).map(function (c) { return '<div class="sx-cls"><label><input type="checkbox" data-cls="' + c + '"' + (skip[c] ? "" : " checked") + "> <b>" + esc(place({ className: c, section: "" })) + "</b> " + plural(cl[c].length) + "</label>" + group("c" + c, "names", cl[c].map(function (s) { return row(s.name, place(s)); }), "", false) + "</div>"; }).join("") +
        (clash ? '<p class="sx-sum">' + plural(clash) + " where two places do not agree " + (clash === 1 ? "is" : "are") + ' left out. Look in "To correct".</p>' : "");
    }
    function rte() {
      var R = data.rte, gone_ = R.filter(function (r) { return r.left && (r.id || !r.guess) && !r.none; }), paid = live(R).filter(function (r) { return r.clear; }), L = live(R).filter(function (r) { return !r.left && !r.clear; }), done = L.filter(function (r) { return by[r.id].category === "RTE"; }), stop = L.filter(function (r) { return done.indexOf(r) < 0 && rteStop(r); }), hold = L.filter(function (r) { return done.indexOf(r) < 0 && stop.indexOf(r) < 0 && r.hold.length; });
      var clear = L.filter(function (r) { return done.indexOf(r) < 0 && stop.indexOf(r) < 0 && hold.indexOf(r) < 0; }), go = toRte(), free = go.reduce(function (n, r) { var t = by[r.id].heads.tuition; return n + Math.max(0, t[0] - Math.min(t[0], t[1])); }, 0);
      foot(go.length ? "Save " + go.length + " as RTE free seat" : "", go.length ? "" : "Nothing to save.", function () { return seats(go); });
      return '<p class="sx-sum"><b>' + live(R).length + " of " + R.length + '</b> names were found in the portal. "RTE free seat" makes the whole tuition fee free. Bus, books and uniform are not changed.</p>' +
        (go.length ? '<p class="sx-sum">Tuition that becomes free now: <b>' + rs(free) + '</b></p><label class="sx-ap">Who approved these free seats? <input class="inp" id="sxBy" maxlength="80" autocomplete="off" value="' + esc(approved) + '"></label>' : "") +
        group("ra", "names need your answer", asking(R, "R"), 'Press "Same as" only if it is the same student.', true) + group("rs", "students cannot be made free here", stop.map(function (r) { var s = by[r.id]; return row(s.name + ", " + place(s), rteStop(r) + "."); }), "Open the student on the Fees page.", true) +
        group("rl", gone_.length === 1 ? "child left the school" : "children left the school", gone_.map(function (r) { var s = by[r.id]; return row(r.raw, [where(r), s ? "Still in the portal: " + s.name + ", " + place(s) + "." : "Not in the portal."]); }), "Not saved. Nothing is removed from the portal here.", true) +
        group("rc", "paid the full fee, so not a free seat", paid.map(function (r) { var s = by[r.id], t = s.heads.tuition, n = Math.max(0, t[0] - t[1]); return row(s.name + ", " + place(s), ["File: fee paid " + rs(r.filePaid) + ", CLEARED.", "Portal: tuition fee " + rs(n) + ", paid " + rs(t[2]) + ", balance " + rs(Math.max(0, n - t[2])) + "."]); }), "No fee and no receipt is changed here.", true) +
        group("rh", "students: is the seat really free?", found(R, hold, "R", function (r) { return r.hold.join(", "); }), "Not saved without your tick.", true) + group("rf", "students to save as RTE free seat", found(R, clear, "R"), differs(clear) ? OTHER : "", differs(clear)) + group("rd", "students are RTE free seat already", found(R, done, "R"), "", false) + group("rn", "names are not in the portal", gone(R, "R"), "", false);
    }
    // The file beside the portal. Only shown.
    function diffs() {
      return live(data.hostel).filter(function (r) { return !r.below && !r.noFee; }).map(function (r) {
        var h = by[r.id].heads, net = function (x) { return Math.max(0, x[0] - x[1]); };
        return { r: r, s: by[r.id], a: [["School fee", r.sch, net(h.tuition)], ["School fee paid", r.schPaid, h.tuition[2]], ["Hostel fee", r.hos, net(h.hostel)], ["Hostel fee paid", r.hosPaid, h.hostel[2]]] };
      });
    }
    function fees() {
      var L = diffs(), bad = L.filter(function (x) { return x.a.some(function (y) { return y[1] !== y[2]; }); }), odd = data.hostel.filter(function (r) { return r.bad.length; }), skip_ = live(data.hostel).filter(function (r) { return !r.below && r.noFee; }).length;
      foot(L.length ? "Excel of this list" : "", "No fee is changed here.", function () { excel(L); return null; });
      if (!L.length) return '<p class="st-none">' + (skip_ ? "The fee headings of the hostel sheet are changed. See the notes in Hostel." : "No student of the hostel sheets is found yet.") + "</p>";
      return '<p class="sx-sum"><b>' + bad.length + " of " + L.length + "</b> hostel students have another amount in the portal. School fee is the fee after concession." + (skip_ ? " " + plural(skip_) + " left out, the fee headings of their sheet are changed." : "") + "</p>" +
        '<div class="sx-wrap"><table class="sx-t"><thead><tr><th>All ' + L.length + " together</th><th>File</th><th>Portal</th><th>Different for</th></tr></thead><tbody>" + [0, 1, 2, 3].map(function (i) {
          var f = 0, p = 0, n = 0; L.forEach(function (x) { f += x.a[i][1]; p += x.a[i][2]; if (x.a[i][1] !== x.a[i][2]) n++; }); return "<tr><td>" + L[0].a[i][0] + "</td><td>" + rs(f) + "</td><td>" + rs(p) + "</td><td>" + (n ? plural(n) : "Same") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
        group("fd", "students with a difference", bad.map(function (x) { return row(x.s.name + ", " + place(x.s), x.a.filter(function (y) { return y[1] !== y[2]; }).map(function (y) { return y[0] + ": file " + rs(y[1]) + ", portal " + rs(y[2]); })); }), "", true) +
        group("fo", "rows of the file do not add up", odd.map(function (r) { return row(r.raw, [where(r), r.bad.join(", ") + "."]); }), "", false);
    }
    function excel(L) {
      var wb = XLSX.utils.book_new(), ws = XLSX.utils.json_to_sheet(L.map(function (x) { var o = { "Student": x.s.name, "Class": place(x.s), "Name in the file": x.r.raw }, d = 0; x.a.forEach(function (y) { o[y[0] + ", file"] = y[1]; o[y[0] + ", portal"] = y[2]; if (y[1] !== y[2]) d++; }); o["Check"] = d ? "Different" : "Same"; return o; }));
      ws["!cols"] = [28, 16, 28, 16, 16, 20, 20, 16, 16, 20, 20, 12].map(function (w) { return { wch: w }; }); XLSX.utils.book_append_sheet(wb, ws, "Hostel fees"); XLSX.writeFile(wb, "Globe_Hostel_Fee_Check.xlsx");
    }

    function foot(label, text, go, off) {
      var f = $("sxFoot"); f.hidden = false; f.innerHTML = '<span id="sxSay" role="status">' + esc(say || text) + "</span>" + (label ? '<button type="button" class="btn btn-gold" id="sxGo"' + (off ? " disabled" : "") + ">" + esc(label) + "</button>" : ""); say = "";
      if (label) $("sxGo").onclick = function () {
        var p = go(); if (!p) return; box.inert = true; $("sxSay").textContent = "Saving…";
        p.then(function (t) { if (o.changed) o.changed(); return people().then(function () { keep(data.hostel); keep(data.rte); say = t; draw(); }); }).catch(function (e) { $("sxSay").textContent = e.message; }).finally(function () { box.inert = false; });
      };
    }
    function keep(rows) { rows.forEach(function (r) { if (r.id && !by[r.id]) { r.id = ""; r.ask = true; } }); }      // a student who is not in the list any more
    function stays(ids, type) {
      if (type === D && !confirm("Mark " + plural(ids.length) + " as Day scholar?")) return null;
      return o.api({ action: "saveStays", list: ids.map(function (i) { return { id: i, type: type }; }) }).then(function (r) { sureDay = false; return plural(r.saved) + " saved as " + G.name(type) + "."; });
    }
    function seats(go) {
      if (approved.trim().length < 3) { $("sxSay").textContent = "Write who approved these free seats."; $("sxBy").focus(); return null; }
      var body = function (dry) { return { action: "importFeeAccounts", dryRun: dry, rows: go.map(function (r, i) { return { row: i + 1, studentId: r.id, category: "RTE", freeHeads: "tuition", approvedBy: approved.trim() }; }) }; };
      return o.api(body(true)).then(function (d) {
        if (d.errorCount) throw new Error("Nothing was saved. " + d.errors.slice(0, 5).map(function (e) { return by[go[e.row - 1].id].name + ": " + e.error; }).join(". "));
        return o.api(body(false));
      }).then(function (d) { return plural(d.changed) + " saved as RTE free seat."; });
    }

    function draw() {
      suggest(data.hostel, all); suggest(data.rte, all);
      var y = $("sxBody").scrollTop, T = [["HOSTEL", "Hostel", data.hostel.length, hostel], ["DAY", "Day scholars", data.hostel.length ? others().length : 0, days], ["RTE", "RTE free seats", data.rte.length, rte], ["FEES", "Fee check", data.hostel.length ? "" : 0, fees]].filter(function (t) { return t[2] !== 0 || t[0] === tab; });
      $("sxTabs").innerHTML = T.map(function (t) { return '<button type="button" data-t="' + t[0] + '" aria-pressed="' + (t[0] === tab) + '">' + t[1] + (t[2] === "" ? "" : " <b>" + t[2] + "</b>") + "</button>"; }).join("");
      $("sxName").textContent = "Read: " + data.sheets.join(", ");
      $("sxBody").innerHTML = (tab === "HOSTEL" || !data.hostel.length ? sheetsMissing() + group("no", "notes from the file", data.notes.map(function (n) { return "<li><div>" + esc(n) + "</div></li>"; }), "", true) : "") + T.find(function (t) { return t[0] === tab; })[3](); $("sxBody").scrollTop = y;
      box.querySelectorAll("details[data-g]").forEach(function (d) { d.ontoggle = function () { opened[d.dataset.g] = d.open; }; });
    }
    function rowOf(k) { return (k.charAt(0) === "H" ? data.hostel : data.rte)[Number(k.slice(1))]; }
    $("sxTabs").onclick = function (e) { var b = e.target.closest("[data-t]"); if (b) { tab = b.dataset.t; draw(); $("sxBody").scrollTop = 0; } };
    $("sxBody").onclick = function (e) {
      if (e.target.closest("#sxAll")) {
        var L = live(data.hostel).filter(function (x) { return !x.below && !x.differs && by[x.id].type !== H && hostelHold(x).length; }), on = !L.every(function (x) { return x.yes; });
        L.forEach(function (x) { x.yes = on; }); draw(); return;
      }
      var b = e.target.closest("[data-same],[data-not]"), r; if (!b) return; r = rowOf(b.dataset.same || b.dataset.not); r.none = r.yes = r.inHostel = r.differs = false; r.why = "";
      if (b.dataset.same) r.id = r.guess; else { r.id = ""; r.ask = true; } draw();
    };
    $("sxBody").oninput = function (e) { if (e.target.id === "sxBy") approved = e.target.value; };
    $("sxBody").onchange = function (e) {
      var i = e.target, r;
      if (i.dataset.pick) { r = rowOf(i.dataset.pick); r.none = i.value === "-"; r.id = r.none ? "" : i.value; r.why = ""; r.yes = r.inHostel = r.differs = false; draw(); }
      else if (i.dataset.yes) { rowOf(i.dataset.yes).yes = i.checked; draw(); }
      else if (i.dataset.hos) { r = rowOf(i.dataset.hos); r.inHostel = i.checked; r.yes = false; draw(); }
      else if (i.dataset.unread) { data.unread[i.dataset.unread].ok = i.checked; draw(); }
      else if (i.dataset.cls) { if (i.checked) delete skip[i.dataset.cls]; else skip[i.dataset.cls] = true; draw(); }
      else if (i.id === "sxSure") { sureDay = i.checked; draw(); }
    };
    return { get: function () { return { data: data, all: all, toHostel: toHostel, toRte: toRte, others: others, under: under }; } };
  }

  document.head.insertAdjacentHTML("beforeend", "<style>" +
    "#stayXl{width:min(860px,calc(100vw - 20px));height:min(860px,calc(100dvh - 24px));max-width:none;max-height:none;margin:auto;padding:0;border:0;border-radius:20px;background:#fff;color:#142636;font-size:15px;overflow:hidden}#stayXl[open]{display:flex;flex-direction:column}#stayXl [hidden]{display:none!important}#stayXl::backdrop{background:#0c2133b8}#stayXl input[type=checkbox]{flex:none;width:20px;height:20px;accent-color:#1f5f8b}" +
    ".sx-file{display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:14px 22px 0;color:#526270;font-size:14px}.sx-file input{position:absolute;width:1px;height:1px;opacity:0}.sx-file label{cursor:pointer}.sx-file:focus-within label{outline:3px solid #7fb0d3}#stayXl .st-tabs{padding-bottom:12px;border-bottom:1px solid #d5dde4}#stayXl .st-tabs:empty{padding:14px 0 0}" +
    ".sx-sum{margin:14px 0}.sx-sum b{color:#12304a;font-weight:600}.sx-box{margin:0 0 12px;border:1px solid #d5dde4;border-radius:14px;background:#f7f9fb}.sx-box summary{padding:11px 16px;cursor:pointer;color:#12304a}.sx-box summary b{font-weight:600}.sx-box>p{padding:0 16px 8px;color:#526270;font-size:14px}.sx-box ul{list-style:none;margin:0;padding:0 16px;background:#fff;border-radius:0 0 14px 14px}" +
    ".sx-box li{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:10px 0;border-top:1px solid #e4eaef}.sx-box li>div:first-child{min-width:0}.sx-box li b{display:block;font-weight:600;color:#12304a}.sx-box li small{display:block;font-size:13.5px;color:#526270}.sx-do{flex:0 1 300px;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:8px}.sx-do .btn{white-space:normal;text-align:left}.sx-do .sel{width:100%;max-width:260px}.sx-tick{display:flex;align-items:center;gap:8px;cursor:pointer}" +
    ".sx-all{margin:-2px 0 14px;color:#526270;font-size:14px}.sx-stop{margin:0 0 12px;padding:11px 16px;border-radius:12px;color:#7f5207;background:#fdf6e6;border:1px solid #ecd9ac}.sx-sure{display:flex;align-items:center;gap:12px;margin:0 0 14px;padding:13px 16px;border-radius:14px;background:#eef4f9;color:#12304a;cursor:pointer}.sx-cls{margin-bottom:12px}.sx-cls>label{display:flex;align-items:center;gap:10px;padding:4px 2px 8px;cursor:pointer}.sx-cls b{font-weight:600;color:#12304a}.sx-cls .sx-box{margin:0}.sx-ap{display:block;margin:0 0 14px;color:#12304a}.sx-ap .inp{display:block;width:100%;max-width:420px;margin-top:6px}" +
    ".sx-wrap{overflow-x:auto;margin-bottom:14px}.sx-t{width:100%;border-collapse:collapse}.sx-t th,.sx-t td{padding:9px 12px;border-bottom:1px solid #e4eaef;text-align:right;white-space:nowrap}.sx-t th{color:#12304a;background:#eef4f9;font-weight:600}.sx-t th:first-child,.sx-t td:first-child{text-align:left}" +
    "@media(max-width:560px){.sx-file{padding-left:14px;padding-right:14px}.sx-box li{flex-direction:column;align-items:stretch;gap:8px}.sx-do{flex:none;justify-content:flex-start}.sx-do .sel{max-width:none}.sx-t th,.sx-t td{padding:8px 7px;font-size:13.5px;white-space:normal}}" +
    "</style>");
  return { open: open, read: read, find: find, fit: fit };
})();
