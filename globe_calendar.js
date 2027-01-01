/* The Academic calendar tab of globe_holidays.html. Uses D, off, dm, weekday, range, count, holForm, saved of that page.
   The numbers are always calculated from the list; nothing is typed. For Admin they include the drafts. */
var GlobeCalendar = (function () {
  var year = "", wing = "SCHOOL", LONG = "January February March April May June July August September October November December".split(" ");
  var NAME = { SCHOOL: "School", COLLEGE: "Inter college" };

  function mine(h) { return h.year === year && (!h.wing || h.wing === wing); }
  function items() { return D.cal.items.filter(mine); }
  function top() { return items().filter(function (h) { return h.kind === "YEAR"; })[0]; }
  function counts(h) { return h.kind === "HOLIDAY" && !!h.from && (h.live || (h.state === "DRAFT" && !h.optional)); }
  function counted() { return D.cal.items.filter(counts); }                 // of every year: summer runs into the next one
  function yearOf(d) { var y = Number(d.slice(0, 4)) - (Number(d.slice(5, 7)) < 6 ? 1 : 0); return y + "-" + String(y + 1).slice(2); }
  function years() { var s = {}; s[yearOf(D.today)] = 1; D.cal.items.forEach(function (h) { if (h.year) s[h.year] = 1; }); return Object.keys(s).sort(); }
  function drafts() { return D.cal.items.filter(function (h) { return h.year === year && h.state === "DRAFT" && h.kind !== "ACTIVITY"; }); }
  function acts() { return D.cal.items.filter(function (h) { return h.year === year && h.kind === "ACTIVITY"; }); }
  function actDrafts() { return acts().filter(function (h) { return h.state === "DRAFT"; }); }
  var SMALL = { NURSERY: "Nursery", LKG: "LKG", UKG: "UKG" };
  function forWhom(h) { return h.cls.split(",").map(function (c) { return SMALL[c]; }).join(", "); }
  function send(b) { return api(b).then(function (d) { saved(d); return d; }); }
  // A question about old days: the first press tells, the second one does it.
  function twice(make) { var ok = false; return function (x) { return make(x, ok).catch(function (e) { if (e.data && e.data.code === "PAST") ok = true; throw e; }); }; }

  // [{ m, days, sun, hol, off, work }]: Sundays, then every other holiday, then both together.
  function months() {
    var t = top(), out = [], list = counted(); if (!t) return out;
    for (var d = t.from; d <= t.to; d = addDays(d, 1)) {
      var m = d.slice(0, 7), r = out[out.length - 1]; if (!r || r.m !== m) out.push(r = { m: m, days: 0, sun: 0, hol: 0, off: 0, work: 0 });
      r.days++; if (dow(d) === 0) r.sun++; else if (off(d, "STUDENTS", list, wing)) r.hol++; else r.work++;
      r.off = r.sun + r.hol;
    }
    return out;
  }
  function sum(l) { return l.reduce(function (a, r) { ["days", "sun", "hol", "off", "work"].forEach(function (k) { a[k] += r[k]; }); return a; }, { days: 0, sun: 0, hol: 0, off: 0, work: 0 }); }
  // The holidays with the second Saturdays between them.
  function list() {
    var t = top(), l = items().filter(function (h) { return h.kind === "HOLIDAY" && h.from; });
    if (t) for (var d = t.from; d <= t.to; d = addDays(d, 1)) { var n = Number(d.slice(8)); if (dow(d) === 6 && n > 7 && n < 15 && !l.some(function (h) { return counts(h) && h.from <= d && d <= h.to; })) l.push({ auto: true, from: d, to: d, title: "Second Saturday", who: "ALL", wing: "" }); }
    return l.sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; });
  }
  // Dasara typed in pieces, with only a Sunday between them, is one vacation on paper.
  function joined(l) {
    var out = [];
    l.forEach(function (h) {
      var p = out.filter(function (x) { return !x.auto && !h.auto && x.title === h.title && x.who === h.who && x.optional === h.optional; }).pop(), d = p && addDays(p.to, 1);
      if (p) { while (d < h.from && off(d, "STUDENTS", counted(), wing)) d = addDays(d, 1); if (d === h.from) { p.to = h.to; return; } }
      out.push(Object.assign({}, h));
    });
    return out.filter(function (h) { return !h.auto || !out.some(function (x) { return !x.auto && counts(x) && x.from <= h.from && h.to <= x.to; }); });
  }
  function exams() { return items().filter(function (h) { return h.kind === "EXAM"; }); }
  function inside(e) { var o = []; if (e.from) for (var d = e.from; d <= e.to; d = addDays(d, 1)) { var h = off(d, "STUDENTS", counted(), wing); if (h && dow(d)) o.push(dm(d) + " " + h.name); } return o; }
  function span(a, b) { return !a ? "" : a === b ? dm(a) : a.slice(0, 7) === b.slice(0, 7) ? Number(a.slice(8)) + " to " + dm(b) : dm(a) + " to " + dm(b); }

  /* ---------- the tab ---------- */
  function draw() {
    var ys = years(); if (ys.indexOf(year) === -1) year = ys.indexOf(yearOf(D.today)) !== -1 ? yearOf(D.today) : ys[0];
    var t = top(), dr = D.canEdit ? drafts() : [], no = dr.filter(function (h) { return !h.from; }), ms = months(), all = sum(ms), last = ys[ys.length - 1], can = D.canEdit;
    var lastTop = D.cal.items.some(function (h) { return h.kind === "YEAR" && h.year === last; }), next = lastTop ? (Number(last.slice(0, 4)) + 1) + "-" + String(Number(last.slice(0, 4)) + 2).slice(2) : "";
    var checked = D.cal.items.some(function (h) { return h.kind === "YEAR" && h.year === year && h.collegeOk; }), paperNow = can && D.cal.paper === year;
    $("calView").innerHTML = '<div class="panel c-tools"><select class="sel" id="cYear" aria-label="School year">' + options(ys.map(function (y) { return [y, y]; }), year) + '</select><div class="seg" role="group" aria-label="School or college">' + Object.keys(NAME).map(function (w) { return '<button type="button" data-wing="' + w + '" aria-pressed="' + (w === wing) + '">' + NAME[w] + "</button>"; }).join("") + '</div><span class="gap"></span>' +
      (can && next ? '<button type="button" class="btn btn-white" data-do="copy">Prepare ' + next + "</button>" : "") + (t ? '<button type="button" class="btn btn-white" data-do="print">Print</button>' : "") + (can && !paperNow ? '<button type="button" class="btn btn-gold" data-do="add">Add</button>' : "") + "</div>" +
      (paperNow ? note("The school's list for " + year + " is ready", "Holidays, exams and vacations from the school's paper. They come as a draft: nothing counts until you publish it.", "Bring the list", "paper") : "") +
      (no.length ? note(plural(no.length, "date") + " still to give", "Festivals and exams whose dates change every year.", "Fill the dates", "dates") : "") +
      (dr.length && t ? note("Draft: " + plural(dr.length, "line") + " not published", "Only Admin sees them. Attendance, staff and parents do not have them yet.", "Publish", "publish", "gold") : "") +
      (can && t && t.state === "DRAFT" && (D.cal.notPaper || []).length && year === yearOf(D.cal.notPaper[0].from) ? note("In the portal, but not in the school's paper", D.cal.notPaper.map(function (h) { return h.title + ", " + span(h.from, h.to); }).join("; ") + ". Nothing is changed: it stays a holiday.", "", "", "", "blue") : "") +
      (t && !checked ? note("College dates are not confirmed yet", "Until the college's own dates are entered, it follows the holidays that are for both.", can ? "College dates are checked" : "", "confirm", "", "blue") : "") +
      (can && !t && !paperNow ? note("The first and last working day of " + year + " are not given", "The working days are counted from them.", "Give the days", "year") : "") +
      '<div class="c-two"><div>' + (t ? '<section class="panel c-box">' + (can ? '<button type="button" class="btn btn-white c-ch" data-row="' + D.cal.items.indexOf(t) + '">Change</button>' : "") + "<h2>Working days</h2><p>" + day(t.from) + " to " + day(t.to) + (dr.length ? ", with the draft" : "") + '</p><table class="c-m"><thead><tr><th>Month</th><th>Days</th><th>Sun-<br>days</th><th>Holi-<br>days</th><th>Total<br>off</th><th>Working<br>days</th></tr></thead><tbody>' +
        ms.map(function (r) { return "<tr>" + cells(LONG[r.m.slice(5) - 1], r) + "</tr>"; }).join("") + "</tbody><tfoot><tr>" + cells("Total", all) + "</tr></tfoot></table></section>" : "") + box("Exams", exams(), "The school's dates. The government's dates are below them.") + (wing === "SCHOOL" ? activities() : "") + "</div><div>" + box("Holidays", list(), "Second Saturdays come by themselves.", true) + "</div></div>";
  }
  function cells(n, r) { return "<td>" + n + "</td>" + ["days", "sun", "hol", "off", "work"].map(function (k) { return "<td>" + r[k] + "</td>"; }).join(""); }
  function note(h, p, btn, act, cls, tone) { return '<div class="c-note ' + (tone || "") + '"><div><b>' + esc(h) + "</b>" + esc(p) + "</div>" + (btn ? '<button type="button" class="btn ' + (cls === "gold" ? "btn-gold" : "btn-blue") + '" data-do="' + act + '">' + esc(btn) + "</button>" : "") + "</div>"; }
  function box(name, l, about, byMonth) {
    var m = "";
    return '<section class="panel c-box c-l"><h2>' + name + "</h2><p>" + about + "</p>" + (l.length ? l.map(function (h) { var k = byMonth ? h.from.slice(0, 7) : "", head = k === m ? "" : "<h3>" + (k ? longMonth(k) : "No date yet") + "</h3>"; m = k; return head + row(h); }).join("") : '<p class="muted" style="padding:8px 0 12px">Nothing is entered.</p>') + "</section>";
  }
  // Nursery, LKG and UKG. Shown in the time table; counts nowhere.
  function activities() {
    var l = acts(), dr = D.canEdit ? actDrafts() : [], no = dr.filter(function (h) { return !h.from; }), bring = D.canEdit && D.cal.activities === year;
    if (!l.length && !D.canEdit) return "";
    var at = function (h) { return h.from || "9"; }; l.sort(function (a, b) { return at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0; });
    return '<div class="c-act">' + (bring ? note("The pre-primary activities of " + year + " are ready", "38 activities from the school's paper. They come as a draft.", "Bring the activities", "acts") : "") +
      (no.length ? note(plural(no.length, "activity date") + " still to give", "", "Fill the dates", "actdates") : "") +
      (dr.length > no.length ? note("Draft: " + (dr.length - no.length === 1 ? "1 activity" : dr.length - no.length + " activities") + " not published", "Staff do not see them yet.", "Publish activities", "actpub", "gold") : "") +
      box("Pre-primary activities", l, "Shown in the time table of Nursery, LKG and UKG. Never a holiday.", true) + (D.canEdit ? '<button type="button" class="btn btn-white" data-do="actadd">Add activity</button>' : "") + "</div>";
  }
  function row(h) {
    var tag = function (t, c) { return '<span class="pill ' + (c || "") + '">' + t + "</span>"; }, tags = [], days = h.from && h.to !== h.from ? count(h) + " days" : h.from ? weekday(h.from) : "", act = h.kind === "ACTIVITY", hit = h.kind === "EXAM" || act ? inside(h) : [];
    if (h.optional === "YES") tags.push(tag("Optional", "soon")); if (h.optional === "NO") tags.push(tag("Optional, not given")); if (h.optional === "GIVEN") tags.push(tag("Optional, given", "ok"));
    if (act) tags.push(tag(h.cls === "NURSERY,LKG,UKG" ? "All three" : forWhom(h))); if (h.wing && !act) tags.push(tag(NAME[h.wing] + " only")); if (h.who !== "ALL") tags.push(tag(WHO[h.who])); if (h.state === "DRAFT") tags.push(tag("Draft", "soon"));
    var small = h.kind === "EXAM" ? [h.gf ? "Government: " + span(h.gf, h.gt) : "", hit.length ? "Holiday inside: " + hit.join(", ") : ""].filter(Boolean).join(". ") : act ? [h.bring ? "Bring: " + h.bring : "", hit.length ? "A holiday: " + hit[0].replace(/^\d+ \S+ /, "") : ""].filter(Boolean).join(". ") : "";
    var html = '<span class="c-when">' + (h.from ? span(h.from, h.to) : "No date yet") + "<small>" + days + '</small></span><span class="c-what">' + esc(h.title) + (small ? "<small>" + esc(small) + "</small>" : "") + '</span><span class="tags">' + tags.join("") + "</span>";
    return D.canEdit && !h.auto ? '<button type="button" class="c-r' + (h.state === "DRAFT" ? " draft" : "") + '" data-row="' + D.cal.items.indexOf(h) + '">' + html + "</button>" : '<div class="c-r' + (h.auto ? " auto" : "") + '">' + html + "</div>";
  }

  function start() {
    $("calView").addEventListener("change", function (e) { if (e.target.id === "cYear") { year = e.target.value; draw(); } });
    $("calView").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.wing) { wing = b.dataset.wing; draw(); }
      if (b.dataset.row) edit(D.cal.items[b.dataset.row]);
      if (b.dataset.do) ({ acts: actsIn, actdates: function () { dates(true); }, actpub: actPublish, actadd: function () { actForm(); }, add: add, paper: paperIn, copy: copy, dates: function () { dates(); }, publish: publish, confirm: confirmed, year: function () { form("YEAR"); }, print: print })[b.dataset.do]();
    });
  }

  /* ---------- one line ---------- */
  function add() {
    openBox("Add to " + year, "", '<div class="c-pub"><p>What do you want to add?</p></div>', '<button type="button" class="btn btn-white" id="aExam">Exam</button><span class="gap"></span><button type="button" class="btn btn-gold" id="aHol">Holiday</button>');
    $("aExam").onclick = function () { form("EXAM"); };
    $("aHol").onclick = function () { form("HOLIDAY"); };
  }
  function edit(h) {
    if (h.live) return holForm(D.holidays.filter(function (x) { return x.row === h.row; })[0]);
    if (h.kind === "ACTIVITY") return actForm(h);
    form(h.kind, h);
  }
  function actForm(h) {
    var v = Object.assign({ title: "", from: "", bring: "", cls: Object.keys(SMALL).join(",") }, h || {}), had = v.cls.split(","); Object.keys(SMALL).forEach(function (c) { v[c] = had.indexOf(c) === -1 ? "" : "YES"; });
    var open = acts().some(function (x) { return x.state === "PUBLISHED"; });
    formBox({
      title: h ? "Change activity" : "Add activity", small: h && h.note && h.state === "DRAFT" ? h.note : "", values: v, saveText: h ? "Save changes" : open ? "Save" : "Save in the draft",
      fields: [{ k: "title", l: "Name", req: true, w: true }, { k: "from", l: "Date", t: "date" }, { k: "bring", l: "What to bring", h: "Can stay empty" }].concat(Object.keys(SMALL).map(function (c) { return { k: c, l: SMALL[c], t: "tick" }; })),
      extra: h ? [{ text: "Remove", fn: function () { askBox("Remove " + h.title + "?", (h.from ? range(h) + ". " : "") + "It is taken out of the calendar and the time table.", "Yes, remove it", function () { return send({ action: "saveCalendarItem", op: "remove", row: h.row, seen: h.key }); }); } }] : [],
      save: function (x) { return api({ action: "saveCalendarItem", op: "save", kind: "ACTIVITY", year: year, row: h ? h.row : "", seen: h ? h.key : "", title: x.title, date: x.from, from: x.from, bring: x.bring, cls: Object.keys(SMALL).filter(function (c) { return x[c]; }).join(",") }); },
      done: function (d) { saved(d); toast("Saved"); }
    });
  }
  function actsIn() {
    busy(true, "Bringing the activities");
    send({ action: "startCalendar", from: "ACTIVITIES" }).then(function (d) { toast(d.done.added + " activities in the draft"); }).catch(function (e) { toast(e.message); }).finally(function () { busy(false); });
  }
  function actPublish() {
    var seen = actDrafts().map(function (h) { return h.key; }), y = year;
    askBox("Publish the activities?", "Staff then see them here and in the time table of Nursery, LKG and UKG. Attendance, payroll and working days do not change.", "Yes, publish", function () { return send({ action: "publishCalendar", kind: "ACTIVITY", year: y, seen: seen }).then(function (d) { toast(d.done.published + " activities published"); return d; }); });
  }
  // In a published year a holiday that is not optional counts at once: that is the form of the Holidays tab.
  function form(kind, h) {
    var t = D.cal.items.filter(function (x) { return x.kind === "YEAR" && x.year === year; })[0], open = !!t && t.state === "PUBLISHED", v = Object.assign({ from: "", to: "", title: "", who: "ALL", wing: kind === "YEAR" ? "" : wing === "COLLEGE" || kind === "EXAM" ? wing : "", gf: "", gt: "" }, h || {});
    v.opt = v.optional ? "YES" : "";
    var y = Number(year.slice(0, 4)); if (kind === "YEAR" && !h) { v.from = y + "-06-12"; v.to = (y + 1) + "-04-23"; }
    var fields = kind === "YEAR" ? [{ k: "from", l: "First day", t: "date", req: true }, { k: "to", l: "Last working day", t: "date", req: true }]
      : [{ k: "title", l: "Name", req: true, w: true }, { k: "from", l: "First day", t: "date" }, { k: "to", l: "Last day", t: "date", h: "Empty = one day" }];
    if (kind === "EXAM") fields.push({ k: "gf", l: "Government first day", t: "date" }, { k: "gt", l: "Government last day", t: "date" });
    if (kind === "HOLIDAY") fields.push({ k: "who", l: "For whom", t: "select", o: Object.keys(WHO).map(function (k) { return [k, WHO[k]]; }) });
    fields.push({ k: "wing", l: "School or college", t: "select", o: [["", "Both"], ["SCHOOL", "School only"], ["COLLEGE", "Inter college only"]] });
    if (kind === "HOLIDAY") fields.push({ k: "opt", l: "Optional: the management decides", t: "tick", w: true });
    var extra = [];
    if (h && !(h.kind === "YEAR" && !h.wing)) extra.push({ text: "Remove", fn: function () { askBox("Remove " + h.title + "?", "It is taken out of the calendar of " + year + ".", "Yes, remove it", function () { return send({ action: "saveCalendarItem", op: "remove", row: h.row, seen: h.key }); }); } });
    if (h && !h.wing) extra.push({ text: h.optional === "YES" ? "Other college dates" : "College has other dates", fn: function () { other(h); } });
    if (h && h.optional && h.state === "PUBLISHED") {
      extra.push({ text: "Give it", cls: "btn-blue", fn: function () { var go = twice(function (x, ok) { return send({ action: "saveCalendarItem", op: "give", row: h.row, seen: h.key, date: h.from, pastOk: ok }); }); askBox("Give " + h.title + "?", range(h) + " becomes a holiday for " + WHO[h.who].toLowerCase() + ". Attendance and the parents' app follow it at once.", "Yes, give it", go); } });
      if (h.optional === "YES") extra.push({ text: "Not given", fn: function () { askBox(h.title + " is not given?", range(h) + " stays a working day.", "Yes, not given", function () { return send({ action: "saveCalendarItem", op: "notgive", row: h.row, seen: h.key }); }); } });
    }
    formBox({
      title: kind === "YEAR" ? "Working days of " + year : (h ? "Change " : "Add ") + (kind === "EXAM" ? "exam" : "holiday"), small: h && h.note && h.state === "DRAFT" && kind !== "YEAR" ? h.note : "", values: v, fields: fields, extra: extra, saveText: h ? (h.optional === "YES" ? "Save" : "Save changes") : open ? "Save" : "Save in the draft",
      save: function (x) {
        if (kind === "HOLIDAY" && open && !h && !x.opt) return api({ action: "saveHoliday", date: x.from, from: x.from, to: x.to || x.from, title: x.title, who: x.who, wing: x.wing });
        return api({ action: "saveCalendarItem", op: "save", kind: kind, year: year, row: h ? h.row : "", seen: h ? h.key : "", date: x.from, title: x.title, from: x.from, to: x.to || x.from, who: x.who, wing: x.wing, optional: x.opt, gf: x.gf, gt: x.gt || x.gf });
      },
      done: function (d) { saved(d); toast("Saved"); }
    });
  }
  function other(h) {
    formBox({
      title: (h.kind === "YEAR" ? "Working days" : h.title) + " for the college", small: "The school keeps " + (h.from ? range(h) : "its own line"), values: { from: h.from, to: h.to }, saveText: "Save for the college",
      fields: [{ k: "from", l: "First day", t: "date", h: h.state === "DRAFT" && h.kind !== "YEAR" ? "Can stay empty for now" : "" }, { k: "to", l: h.kind === "YEAR" ? "Last working day" : "Last day", t: "date" }],
      save: function (x) { return api({ action: "saveCalendarItem", op: "split", row: h.row, seen: h.key, from: x.from, to: x.to || x.from }); },
      done: function (d) { wing = "COLLEGE"; saved(d); toast("School and college now have their own dates"); }
    });
  }
  function confirmed() { askBox("Are the college dates checked?", "Look at Inter college first. The line \"not confirmed yet\" then goes away for everybody.", "Yes, they are checked", function () { return send({ action: "saveCalendarItem", op: "confirm", year: year }); }); }

  /* ---------- a new list ---------- */
  function paperIn() {
    busy(true, "Bringing the list");
    send({ action: "startCalendar", from: "PAPER" }).then(function (d) { toast(plural(d.done.added, "line") + " in the draft" + (d.done.there ? ". " + d.done.there + " were already in the portal" : "")); }).catch(function (e) { toast(e.message); }).finally(function () { busy(false); });
  }
  function copy() {
    var from = years().pop(), next = (Number(from.slice(0, 4)) + 1) + "-" + String(Number(from.slice(0, 4)) + 2).slice(2);
    askBox("Prepare " + next + "?", "The holidays and exams of " + from + " are copied as a draft. August 15, October 2, Christmas, January 26 and the other fixed days get their dates. For the others you are asked.", "Yes, prepare it", function () {
      return api({ action: "startCalendar", from: from }).then(function (d) { year = d.done.year; saved(d); });
    });
  }
  function dates(act) {
    var l = (act ? actDrafts() : drafts()).filter(function (h) { return !h.from; });
    formBox({
      title: "Dates for " + year, small: "Leave a date empty if it is not known yet", fields: [], saveText: "Save the dates",
      html: '<div class="c-dates">' + l.map(function (h) { return '<div class="c-d" data-dr="' + h.row + '"><div><b>' + esc(h.title) + "</b>" + (h.wing ? " " + NAME[h.wing] : "") + "<small>" + esc(h.note || (h.kind === "EXAM" ? "Exam" : "")) + '</small></div><input type="date" class="inp" aria-label="First day of ' + esc(h.title) + '"><input type="date" class="inp"' + (act ? " hidden" : "") + ' aria-label="Last day of ' + esc(h.title) + '"></div>'; }).join("") + "</div>",
      ready: function (f) { f.querySelectorAll(".c-d").forEach(function (r) { var i = r.querySelectorAll("input"); i[0].onchange = function () { r.classList.remove("bad"); if (!i[1].value || i[1].value < i[0].value) i[1].value = i[0].value; }; }); },
      save: function () {
        var put = []; $("box").querySelectorAll(".c-d").forEach(function (r, n) { r.classList.remove("bad"); var i = r.querySelectorAll("input"); if (i[0].value || i[1].value) put.push({ row: l[n].row, seen: l[n].key, from: i[0].value, to: i[1].value }); });
        return api({ action: "saveCalendarItem", op: "dates", list: put }).catch(function (e) { var r = e.data && e.data.row && $("box").querySelector('[data-dr="' + e.data.row + '"]'); if (r) { r.classList.add("bad"); setTimeout(function () { r.scrollIntoView({ block: "center" }); }, 0); } throw e; });
      },
      done: function (d) { saved(d); toast("The dates are saved in the draft"); }
    });
  }

  /* ---------- publish ---------- */
  function publish() {
    var seen = drafts().map(function (h) { return h.key; }), y = year;
    busy(true, "Checking the draft");
    api({ action: "publishCalendar", year: y, seen: seen, dry: true }).then(function (r) {
      busy(false);
      openBox("Publish " + y, "", '<div class="c-pub"><p><b>' + plural(r.ready, "line") + "</b> will be published. " + (r.holidays ? plural(r.holidays, "holiday") + " will count in attendance, and parents will see " + (r.holidays === 1 ? "it" : "them") + "." : "") + "</p>" +
        (r.past.length ? "<h3>These days are over</h3><p>Tick a day only if it really was a holiday. The others stay in the draft and nothing changes. If an old month is saved again in Attendance, the empty days of a ticked holiday become holidays, and that month’s payroll can change.</p>" + r.past.map(function (h) { return '<label><input type="checkbox" value="' + h.row + '"><span><b>' + esc(h.title) + "</b>, " + span(h.from, h.to) + "<small>" + (h.staff || h.classes ? [h.staff ? plural(h.staff, "staff mark") : "", h.classes ? plural(h.classes, "class list") : ""].filter(Boolean).join(" and ") + " would change" : "No attendance is saved on it") + "</small></span></label>"; }).join("") : "") +
        (r.stay.length ? "<h3>These stay in the draft</h3><ul>" + r.stay.map(function (h) { return "<li>" + esc(h.title + ": " + h.why) + "</li>"; }).join("") + "</ul>" : "") + '<div class="formerr" role="alert" hidden style="margin-top:12px"></div></div>',
        '<span class="gap"></span><button type="button" class="btn btn-white" onclick="closeBox()">Not now</button><button type="button" class="btn btn-gold" id="pubYes">Publish</button>');
      $("pubYes").onclick = function () {
        var b = this, past = Array.from($("box").querySelectorAll(".c-pub input:checked")).map(function (i) { return Number(i.value); }); b.disabled = true;
        send({ action: "publishCalendar", year: y, seen: seen, past: past }).then(function (d) { closeBox(); toast(plural(d.done.published, "line") + " published" + (d.done.left ? ", " + d.done.left + " still in the draft" : "")); }).catch(function (e) { b.disabled = false; var m = $("box").querySelector(".formerr"); m.textContent = e.message; m.hidden = false; });
      };
    }).catch(function (e) { busy(false); toast(e.message); });
  }

  /* ---------- the school's paper ---------- */
  function print() {
    var ms = months(), all = sum(ms), name = wing === "COLLEGE" ? "THE GLOBE JUNIOR COLLEGE" : "THE GLOBE SCHOOL", dr = D.canEdit && drafts().some(function (h) { return !h.wing || h.wing === wing; }), th = function (l) { return "<tr>" + l.map(function (x) { return "<th>" + x + "</th>"; }).join("") + "</tr>"; };
    var head = '<div class="cp-h"><img src="logo_full.webp" alt=""><div><h1>' + name + "</h1><p>Ayodhya Nagar, Port Colony, Madhurawada, Visakhapatnam-48.</p></div></div>", mark = dr ? '<p class="dr">DRAFT, not published yet</p>' : "", n = 0, m = "";
    var line = function (t, k, c) { return '<tr class="' + (c || "") + '"><td>' + t + "</td>" + ms.map(function (r) { return "<td>" + r[k] + "</td>"; }).join("") + "<td><b>" + all[k] + "</b></td></tr>"; };
    var ho = joined(list()), long_ = ho.filter(function (h) { return !h.auto && count(h) >= 5 && counts(h); });
    var full = function (h) { return !h.from ? "" : h.from === h.to ? dm(h.from) + " " + h.from.slice(0, 4) : dm(h.from) + " " + h.from.slice(0, 4) + " to " + dm(h.to) + " " + h.to.slice(0, 4); };
    var dots = function (d) { return d.split("-").reverse().join("."); };
    paper('<section class="sheet cp">' + head + "<h2>ACADEMIC YEAR PLAN – " + year + "</h2>" + mark + '<table class="mt">' + th(["Month"].concat(ms.map(function (r) { return MONTHS[r.m.slice(5) - 1]; }), "Total")) + line("Total days", "days") + line("Sundays", "sun") + line("Holidays", "hol") + line("Total off", "off") + line("Working days", "work", "b") + "</table><table>" + th(["S. No", "Examination", "Schedule Dates", "Govt. Dates", "Remarks"]) +
      exams().map(function (e) { return "<tr><td>" + ++n + '.</td><td class="l">' + esc(e.title) + '</td><td class="l">' + (e.from ? span(e.from, e.to) : "") + '</td><td class="l">' + span(e.gf, e.gt) + "</td><td></td></tr>"; }).join("") + long_.map(function (h) { return "<tr><td>" + ++n + '.</td><td class="l">' + esc(h.title) + '</td><td class="l" colspan="2">' + full(h) + " (" + count(h) + ")</td><td></td></tr>"; }).join("") + '</table></section><section class="sheet cp">' + head + "<h2>ACADEMIC YEAR – " + year + " List of Holidays</h2>" + mark + '<table class="hl">' + th(["S. No", "Date", "Day", "Holiday", "Remarks"]) +
      ho.map(function (h, i) { var k = h.from.slice(0, 7), g = k === m ? "" : '<tr class="mo"><td colspan="5">' + longMonth(k) + "</td></tr>"; m = k; return g + "<tr><td>" + (i + 1) + '.</td><td class="l">' + (h.from === h.to ? dots(h.from) : dots(h.from) + " to " + dots(h.to)) + '</td><td class="l">' + (h.from === h.to ? weekday(h.from) : weekday(h.from) + " to " + weekday(h.to)) + '</td><td class="l">' + esc(h.title) + "</td><td>" + [{ YES: "Opt.", NO: "Opt., not given", GIVEN: "Opt., given" }[h.optional], h.who !== "ALL" ? WHO[h.who] : ""].filter(Boolean).join(", ") + "</td></tr>"; }).join("") + '</table><p class="ft">Sundays are also holidays. Opt. = the management decides.</p></section>', "Globe " + NAME[wing] + " calendar " + year);
  }

  return { draw: function () { if (start) { start(); start = null; } draw(); }, months: months };
})();
