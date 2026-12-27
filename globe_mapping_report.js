/* Subject mapping report: which teacher has which class, section and subject, and who has none.
   A4 pages with the school heading, as one PDF file, and the same lists in Excel. Used by globe_subject_mapping.html.
   Only names, Emp ID, designation, subject and classes go into it: never mobile, salary or ID numbers. */
(function () {
  "use strict";
  var NAVY = "#12304a", MID = "#1f5f8b", GREY = "#526270", RED = "#b3372f", INK = "#142636", W = 1000, H = 1414, END = H - 56;
  var LETTERS = ["ORCHID", "TULIP"], INTER = ["MPC", "BIPC", "MEC", "CEC"];
  // The classes and their sections, the same as STU_CLASSES_ in Students.gs. The page gives older Ruby 1 and Ruby 2 rows as RUBY.
  var CLASSES = { "NURSERY": [], "LKG": [], "UKG": [], "I": LETTERS, "II": LETTERS, "III": LETTERS, "IV": LETTERS, "V": LETTERS,
    "VI": ["CO", "PEARLS", "RUBY"], "VII": ["CO", "PEARLS", "RUBY"], "VIII": ["CO", "PEARLS", "RUBY"], "IX": ["CO", "PEARLS", "RUBY"], "X": ["PEARLS", "RUBY"],
    "INTER 1ST YEAR": INTER, "INTER 2ND YEAR": INTER };
  var ORDER = Object.keys(CLASSES);
  function up(v) { return String(v == null ? "" : v).replace(/^'/, "").replace(/\s+/g, " ").trim().toUpperCase(); }
  function nice(t) { return up(t).toLowerCase().replace(/(^|[^a-z'])([a-z])/g, function (x, a, b) { return a + b.toUpperCase(); }).replace(/\b(Lkg|Ukg|Pet|Evs|Gk|It)\b/g, function (x) { return x.toUpperCase(); }); }
  function plain(v) { return String(v == null ? "" : v).replace(/^'/, "").replace(/\s+/g, " ").trim(); }
  function teaches(s) { return /TEACHING/.test(up(s.Category)) && !/NON/.test(up(s.Category)) || /TEACHER|LECTURER/.test(up(s.Designation)); }

  // One mapping: the words for its class, and what does not fit.
  function place(m, year) {
    var c = up(m.ClassName), s = up(m.Section), secs = CLASSES[c], inter = /^INTER/.test(c), wrong = "";
    if (!secs) wrong = "class not known";
    else if (secs.length && secs.indexOf(s) < 0) wrong = "no such section";
    else if (!(inter ? /COLLEGE/ : /SCHOOL/).test(up(m.Wing))) wrong = "wrong wing";
    else if (up(m.AcademicYear) !== year) wrong = "year " + (plain(m.AcademicYear) || "missing");
    var name = inter ? nice(c.replace(" YEAR", "")).replace(/1St/, "1st").replace(/2Nd/, "2nd") : /^(NURSERY)$/.test(c) ? "Nursery" : c;
    var sec = secs && !secs.length ? "" : inter || s === "CO" ? s.replace("BIPC", "BiPC") : nice(s);
    return { text: (name + " " + sec).trim(), wrong: wrong, at: (ORDER.indexOf(c) < 0 ? 99 : ORDER.indexOf(c)) * 100 + (secs ? secs.indexOf(s) + 1 : 0) };
  }
  function subject(t) { t = up(t); return /^ALL SUBJECTS/.test(t) ? "All subjects (class teacher)" : /^ALL CORE/.test(t) ? "All except languages" : nice(t); }

  // { mapped: [{ id, name, post, left, groups: [{ subject, places }] }], free: teachers with no mapping, others: other staff with no mapping }
  function build(staff, maps, year) {
    var by = {}, people = {}, wrong = 0;
    staff.forEach(function (s) { people[up(s.EmpID)] = s; });
    maps.forEach(function (m) {
      var id = up(m.EmpID); if (!id) return; var s = people[id];
      var t = by[id] || (by[id] = { id: id, name: up(s ? s.FullName : m.TeacherName) || id, post: s ? nice(s.Designation) : "", left: !s, groups: {} });
      var k = up(m.Subject), g = t.groups[k] || (t.groups[k] = { subject: subject(k), places: {} }), p = place(m, year); if (p.wrong && !g.places[p.text + p.wrong]) wrong++; g.places[p.text + p.wrong] = p;
    });
    var name = function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : 1; };
    var mapped = Object.keys(by).map(function (id) {
      var t = by[id]; t.groups = Object.keys(t.groups).sort().map(function (k) { var g = t.groups[k]; g.places = Object.keys(g.places).map(function (q) { return g.places[q]; }).sort(function (a, b) { return a.at - b.at; }); return g; }); return t;
    }).sort(name);
    var none = staff.filter(function (s) { return up(s.EmpID) && !by[up(s.EmpID)]; }).map(function (s) {
      return { id: up(s.EmpID), name: up(s.FullName) || up(s.EmpID), post: nice(s.Designation) || "-", form: [plain(s.SubjectDept), plain(s.HandlingClasses)].filter(function (x) { return x && x !== "-" && !/^N\/?A$/i.test(x); }).join(", "), teacher: teaches(s) };
    }).sort(name);
    return { mapped: mapped, free: none.filter(function (s) { return s.teacher; }), others: none.filter(function (s) { return !s.teacher; }), wrong: wrong, left: mapped.filter(function (t) { return t.left; }).length, year: year };
  }

  function draw(R, logo) {
    var pages = [], p, y, bar = null;
    function page() { p = new GlobeGloss.Paper(W, H); p.head(logo, "Subject mapping report", "Session " + R.year, ""); pages.push(p); y = 164; if (bar) head(); }
    function head() { p.gloss(24, y, W - 48, 40, 12, NAVY, true); bar.forEach(function (c) { p.text(c[0], c[1], y + 26, 16, { w: 600, fill: "#fff" }); }); y += 48; }
    function wide(t, size, w) { p.c.font = w + " " + size + "px Outfit, 'Segoe UI', sans-serif"; return p.c.measureText(t).width; }
    function wrap(bits, max) { // bits: [{ t, red }] to lines of bits, never cutting a class name in two
      var lines = [[]], x = 0;
      bits.forEach(function (b) { var w = wide(b.t + " ", 17, 500); if (x && x + w > max) { lines.push([]); x = 0; } lines[lines.length - 1].push({ t: b.t, red: b.red, x: x }); x += w; });
      return lines;
    }
    function title(t, n, cols, small) {
      bar = null; if (y + 190 > END) page(); y += 8; p.text(t, 30, y + 22, 23, { w: 600, fill: NAVY }); p.text(String(n), W - 30, y + 22, 23, { w: 600, fill: MID, align: "right" }); y += 34;
      if (small) { p.text(small, 30, y + 14, 15, { fill: GREY }); y += 24; }
      bar = cols; head();
    }
    function box(h) { if (y + h > END) page(); p.card(24, y, W - 48, h, 10); var at = y; y += h + 7; return at; }
    function who(at, n, s, sub, red) { p.text(n, 42, at + 27, 16, { fill: GREY }); p.text(s.name, 84, at + 26, 17, { w: 600, fill: NAVY, max: 280 }); p.text(sub, 84, at + 46, 14, { fill: red ? RED : GREY, max: 280 }); }

    page();
    [["Teachers mapped", R.mapped.length, MID], ["Teachers not mapped", R.free.length, R.free.length ? RED : MID], ["Other staff, no class", R.others.length, "#6b8299"]].forEach(function (k, i) {
      var w = (W - 48 - 24) / 3, x = 24 + i * (w + 12); p.card(x, y, w, 74, 14); p.text(k[0], x + 18, y + 44, 17, { fill: GREY }); p.text(String(k[1]), x + w - 18, y + 49, 32, { w: 600, fill: k[2], align: "right" });
    });
    y += 90; p.text("Please check the class, section and subject of each teacher, and send us the corrections.", 30, y + 14, 17, { w: 500, fill: INK }); y += 26;
    if (R.wrong || R.left) { p.text("Red words do not match the school's classes or staff list. Please correct those first.", 30, y + 14, 16, { fill: RED }); y += 26; }

    title("Teachers and their classes", R.mapped.length, [["No.", 40], ["Teacher", 84], ["Subject", 384], ["Classes and sections", 610]]);
    R.mapped.forEach(function (t, i) {
      var rows = []; t.groups.forEach(function (g) {
        wrap(g.places.map(function (q, k) { return { t: q.text + (q.wrong ? " (" + q.wrong + ")" : "") + (k < g.places.length - 1 ? "," : ""), red: !!q.wrong }; }), 350).forEach(function (l, k) { rows.push({ s: k ? "" : g.subject, l: l }); });
      });
      for (var from = 0; from < rows.length; from += 36) {
        var part = rows.slice(from, from + 36), at = box(Math.max(60, part.length * 24 + 16));
        who(at, i + 1, t, t.id + (t.left ? ", not in the present staff list" : t.post ? ", " + t.post : "") + (from ? " (continued)" : ""), t.left);
        part.forEach(function (r, k) { var ty = at + 27 + k * 24; if (r.s) p.text(r.s, 384, ty, 17, { w: 600, fill: MID, max: 215 }); r.l.forEach(function (b) { p.text(b.t, 610 + b.x, ty, 17, { fill: b.red ? RED : INK, max: 352 }); }); });
      }
    });
    if (!R.mapped.length) { p.text("No teacher is mapped yet.", 384, box(60) + 36, 17, { fill: GREY }); }

    title("Teachers not mapped yet", R.free.length, [["No.", 40], ["Teacher", 84], ["Designation", 384], ["Subject and classes in the staff form", 610]], "These teachers have no class in the portal now. Please write their class, section and subject.");
    R.free.forEach(function (s, i) { var at = box(60); who(at, i + 1, s, s.id); p.text(s.post, 384, at + 35, 16, { max: 215 }); p.text(s.form || "Not given", 610, at + 35, 16, { fill: s.form ? INK : GREY, max: 350 }); });
    if (!R.free.length) p.text("Every teacher is mapped.", 384, box(60) + 36, 17, { fill: GREY });

    if (R.others.length) {
      title("Other staff with no class", R.others.length, [["No.", 40], ["Name", 84], ["Designation", 384]], "They do not need a class. Tell us only if one of them teaches.");
      R.others.forEach(function (s, i) { var at = box(38); p.text(i + 1, 42, at + 25, 15, { fill: GREY }); p.text(s.name, 84, at + 25, 16, { w: 600, fill: NAVY, max: 285 }); p.text(s.post, 384, at + 25, 16, { max: 350 }); p.text(s.id, W - 44, at + 25, 14, { fill: GREY, align: "right" }); });
    }
    pages.forEach(function (q, i) { q.foot("Page " + (i + 1) + " of " + pages.length); });
    return pages;
  }

  // One PDF file from the pages: each page is one picture on an A4 sheet.
  function pdf(pages) {
    var parts = [], size = 0, at = [], enc = new TextEncoder();
    var put = function (x) { x = typeof x === "string" ? enc.encode(x) : x; parts.push(x); size += x.length; };
    var obj = function (n, t, bytes) { at[n] = size; put(n + " 0 obj\n" + t); if (bytes) { put("\nstream\n"); put(bytes); put("\nendstream"); } put("\nendobj\n"); };
    put("%PDF-1.4\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>"); obj(2, "<< /Type /Pages /Count " + pages.length + " /Kids [" + pages.map(function (x, i) { return 3 + i * 3 + " 0 R"; }).join(" ") + "] >>");
    pages.forEach(function (p, i) {
      var n = 3 + i * 3, raw = atob(p.cv.toDataURL("image/jpeg", .9).split(",")[1]), b = new Uint8Array(raw.length); for (var k = 0; k < raw.length; k++) b[k] = raw.charCodeAt(k);
      var draw = "q 595 0 0 842 0 0 cm /P Do Q";
      obj(n, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P " + (n + 1) + " 0 R >> >> /Contents " + (n + 2) + " 0 R >>");
      obj(n + 1, "<< /Type /XObject /Subtype /Image /Width " + p.cv.width + " /Height " + p.cv.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + b.length + " >>", b);
      obj(n + 2, "<< /Length " + draw.length + " >>", enc.encode(draw));
    });
    var start = size, count = at.length;
    put("xref\n0 " + count + "\n0000000000 65535 f \n" + at.slice(1).map(function (o) { return ("000000000" + o).slice(-10) + " 00000 n \n"; }).join("") + "trailer\n<< /Size " + count + " /Root 1 0 R >>\nstartxref\n" + start + "\n%%EOF");
    return new Blob(parts, { type: "application/pdf" });
  }

  function excel(R) {
    var wb = XLSX.utils.book_new(), add = function (name, rows) { XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name); };
    var one = [["No.", "Emp ID", "Teacher", "Designation", "Subject", "Classes and sections", "Correction"]], n = 0;
    R.mapped.forEach(function (t) { n++; t.groups.forEach(function (g) { one.push([n, t.id, t.name, t.left ? "Not in the present staff list" : t.post, g.subject, g.places.map(function (q) { return q.text + (q.wrong ? " (" + q.wrong + ")" : ""); }).join(", "), ""]); }); });
    add("Teachers and classes", one);
    add("Teachers not mapped", [["No.", "Emp ID", "Teacher", "Designation", "In the staff form", "Class, section, subject"]].concat(R.free.map(function (s, i) { return [i + 1, s.id, s.name, s.post, s.form, ""]; })));
    add("Other staff", [["No.", "Emp ID", "Name", "Designation"]].concat(R.others.map(function (s, i) { return [i + 1, s.id, s.name, s.post]; })));
    return wb;
  }

  window.MappingReport = { build: build, pages: function (R) { return GlobeGloss.ready().then(function (logo) { return draw(R, logo); }); }, pdf: pdf, excel: excel };
})();
