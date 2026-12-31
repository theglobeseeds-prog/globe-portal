/* Time table: Admin changes the time table for good. Uses SCRIPT_URL, esc_, cell_, showToast, clearCache and fetchFreshTT_ of globe_timetable.html.
   What Admin changes is a draft of many periods in many classes. The server checks the whole draft, and only then it is saved.
   The draft stays in this browser until it is saved or thrown away. The server decides everything again. */
var TTEdit = (function () {
  var me = {}; try { me = JSON.parse(sessionStorage.getItem("globeSession")) || {}; } catch (e) {}
  var KEY = "globe_tt_draft_v1_" + String(me.id || ""), DAY = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], NONE = "-";
  var D = null, draft = {}, steps = [], at = "", sel = "", two = "", days = [], cells = {}, keys = {}, note = "", mode = "SUBJECTS", pending = null, E = null, N = null, small = window.matchMedia("(max-width: 1000px)");
  var $ = function (id) { return document.getElementById(id); }, esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" aria-label="becomes"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';

  function api(body) {
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) }).then(function (r) { return r.json(); })
      .then(function (d) { if (!d || !d.ok) { var e = new Error((d && d.error) || "No answer from the server"); e.data = d || {}; throw e; } return d; });
  }
  function count() { return Object.keys(draft).length; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function keep() { try { if (count()) localStorage.setItem(KEY, JSON.stringify(draft)); else localStorage.removeItem(KEY); } catch (e) {} label(); }
  function label() { var b = $("ttEditBtn"); if (b) b.textContent = count() ? "Edit (" + count() + " not saved)" : "Edit"; }
  function name(s) { return !s || s === NONE ? "No subject" : cell_({ Subject: s }).name; }
  function nice(s) { return cell_({ Subject: s || "" }).name; }
  function time(slot) { return String(slot).replace("-", " to "); }
  function own(key) { return keys[key] ? keys[key].list.map(function (s) { return s.name; }) : []; }
  function who(key, name) { var s = keys[key] && keys[key].list.filter(function (x) { return x.name === name; })[0]; return s ? s.who : ""; }
  function room() { return D.classes.filter(function (c) { return c.wing + "|" + c.name === at; })[0]; }

  /* ---------- what a period has, with the draft on top ---------- */
  function now(id, d) {
    var c = cells[id], x = (d || draft)[id];
    if (!x) return { subject: c.subject, teacher: c.teacher };
    return x.src ? { subject: cells[x.src].subject, teacher: cells[x.src].teacher } : { subject: x.subject, teacher: x.subject === NONE ? "" : who(c.room.key, x.subject) || "" };
  }
  function set(d, id, x) { // back to what the sheet has = not a change
    var c = cells[id], y = x.src ? cells[x.src] : null;
    if (y ? x.src === id : x.subject === c.subject) delete d[id];
    else { d[id] = y ? { seen: c.seen, src: x.src, srcSeen: y.seen } : { seen: c.seen, subject: x.subject }; var n = now(id, d); if (y && n.subject === c.subject && n.teacher === c.teacher) delete d[id]; }
  }
  function from(d, id) { var x = d[id]; return !x ? { src: id } : x.src ? { src: x.src } : { subject: x.subject }; }
  function swap(d, a, b) { var x = from(d, a), y = from(d, b); set(d, a, y); set(d, b, x); }
  function same(id, day) { var c = cells[id]; return c.room.cells.filter(function (x) { return x.day === day && x.slot === c.slot && !x.fixed; })[0]; }
  function apply(d) { // what is open below the table, done to d
    days.forEach(function (day) {
      var a = same(sel, day), b = two && same(two, day);
      if (two && cells[two].day !== cells[sel].day) { a = cells[sel]; b = cells[two]; }
      if (two) { if (a && b) swap(d, a.id, b.id); } else if (a) set(d, a.id, { subject: $("teSubject").value });
    });
    return d;
  }

  /* ---------- a teacher in two classes ---------- */
  function meet(a, b) { return a[0] < b[1] && b[0] < a[1]; }
  function taken(d) {
    var by = {}, add = function (t, day, x) { if (t) { var k = t.toUpperCase() + "|" + day; (by[k] = by[k] || []).push(x); } };
    Object.keys(cells).forEach(function (id) { var c = cells[id]; if (c.span && !(c.fixed && !c.twice)) { var n = now(id, d); if (n.subject && n.subject !== NONE) add(n.teacher, c.day, { id: id, cls: c.room.name, slot: c.slot, span: c.span }); } });
    D.study.forEach(function (s) { add(s.teacher, s.day, { id: "", cls: s.cls, slot: s.slot, span: s.span }); });
    return by;
  }
  function others(by, id, d) {
    var c = cells[id], n = now(id, d); if (!n.teacher || !c.span) return [];
    return (by[n.teacher.toUpperCase() + "|" + c.day] || []).filter(function (x) { return x.id !== id && x.cls !== c.room.name && meet(x.span, c.span); });
  }

  /* ---------- the page ---------- */
  function draw() {
    
    var none = at.indexOf("NEW|") === 0, sub = mode === "SUBJECTS";
    document.querySelectorAll("#teTabs button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.mode === mode); });
    $("teLists").hidden = !sub; $("teMain").hidden = sub || none; $("teNew").hidden = sub || !none; $("teClassBox").hidden = sub;
    ["teCheck", "teBack", "teDrop"].forEach(function (i) { $(i).hidden = sub; }); $("teNote").hidden = !note; $("teNote").textContent = note;
    if (sub) { $("teDo").hidden = true; $("teSay").textContent = "The subjects of each class. The time table offers only these."; return lists(); }
    if (none) { var k = keys[at.slice(4)]; $("teSay").textContent = k.label + " has no time table yet."; $("teDo").hidden = true; $("teCheck").disabled = !count(); $("teNew").querySelector("h2").textContent = "Time table for " + k.label; return; }
    var r = room(), by = taken(draft), slots = [], n = count(), list = Object.keys(draft).map(function (id) { return cells[id].room.name; }).filter(function (x, i, l) { return l.indexOf(x) === i; });
    r.cells.forEach(function (c) { if (!slots.some(function (s) { return s.slot === c.slot; })) slots.push({ slot: c.slot, at: slotToMinutes_(c.slot) }); });
    slots.sort(function (a, b) { return a.at - b.at; });
    var no = 0; slots.forEach(function (s) {
      var l = r.cells.filter(function (c) { return c.slot === s.slot; });
      s.gap = l.every(function (c) { return c.fixed && !c.twice; }) && l.length ? nice(l[0].subject) : ""; if (!s.gap) s.no = ++no;
    });
    var one = function (day, s) {
      var c = r.cells.filter(function (x) { return x.day === day && x.slot === s.slot; })[0]; if (!c) return "";
      var v = now(c.id), q = cell_({ Subject: v.subject }), hit = others(by, c.id), empty = !v.subject || v.subject === NONE;
      return '<button type="button" class="te-c' + (draft[c.id] ? " new" : "") + (hit.length ? " hit" : "") + (c.id === sel || c.id === two ? " on" : "") + '" data-id="' + esc(c.id) + '" style="--c:' + (empty ? "#c3d0da" : q.color) + '"' + (c.fixed ? " disabled" : "") +
        ' aria-label="' + esc(day + ", " + time(s.slot) + ", " + name(v.subject) + (v.teacher ? ", " + v.teacher : "") + (hit.length ? ", also in " + hit[0].cls : "") + (draft[c.id] ? ", changed" : "")) + '"><i>' + (empty ? "" : esc(q.code)) + "</i><b>" + (empty ? "\u2013" : esc(q.name)) + "</b><span>" + esc(hit.length ? "Also in " + hit[0].cls : empty ? "" : v.teacher || "No teacher") + "</span></button>";
    };
    var html = small.matches
      ? "<thead><tr><th></th>" + DAY.map(function (d) { return "<th>" + d.slice(0, 3) + "</th>"; }).join("") + "</tr></thead><tbody>" + slots.map(function (s) {
        return s.gap ? '<tr><td class="gap" colspan="7">' + esc(s.gap) + "</td></tr>" : "<tr><th><b>" + s.no + "</b>" + esc(s.slot).replace("-", "<br>") + "</th>" + DAY.map(function (d) { return "<td>" + one(d, s) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody>"
      : "<thead><tr><th>Day</th>" + slots.map(function (s) { return s.gap ? '<th class="nw">' + esc(s.slot).replace("-", "<br>") + "</th>" : "<th><b>Period " + s.no + "</b>" + esc(s.slot).replace("-", " - ") + "</th>"; }).join("") + "</tr></thead><tbody>" + DAY.map(function (d, i) {
        return "<tr><th>" + d + "</th>" + slots.map(function (s) { return s.gap ? i ? "" : '<td class="nw" rowspan="6"><div>' + esc(s.gap) + "</div></td>" : "<td>" + one(d, s) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody>";
    $("teTable").innerHTML = html;
    $("teSay").textContent = n ? plural(n, "period") + " changed in " + list.join(", ") + ". Not saved yet." : "Nothing is changed. Touch a period.";
    $("teCheck").disabled = !n; $("teBack").disabled = !steps.length; $("teDrop").hidden = !n;
    panel();
  }
  function dayButtons(text, off) {
    return '<fieldset class="te-days"><legend>' + text + "</legend><div>" + DAY.map(function (d) {
      var ok = same(sel, d) && (!two || same(two, d)), first = d === cells[sel].day;
      return '<button type="button" data-day="' + d + '" aria-pressed="' + (days.indexOf(d) !== -1) + '"' + (!ok || first || off ? " disabled" : "") + ">" + d.slice(0, 3) + "</button>";
    }).join("") + "</div></fieldset>";
  }
  function where(id) { var c = cells[id]; return c.day + ", " + time(c.slot); }
  function panel() {
    var box = $("teDo"); box.hidden = !sel; if (!sel) return;
    var a = now(sel), b = two && now(two), r = room(), val = $("teSubject") && $("teSubject").value;
    if (two) {
      var oneDay = cells[sel].day === cells[two].day;
      box.innerHTML = "<h3>Exchange " + esc(name(a.subject)) + " and " + esc(name(b.subject)) + "?<small>" + esc(where(sel)) + "<br>" + esc(where(two)) + "</small></h3>" +
        (oneDay ? dayButtons("On these days") : "") + '<div id="teHint"></div><div class="te-line"><button type="button" class="btn btn-gold" data-do="put">Exchange</button><button type="button" class="btn btn-white" data-do="close">Cancel</button></div>';
    } else {
      var mine = own(r.key), opt = function (s) { return '<option value="' + esc(s) + '"' + (s === (val || a.subject) ? " selected" : "") + ">" + esc(name(s)) + (who(r.key, s) ? " (" + esc(who(r.key, s)) + ")" : "") + "</option>"; };
      box.innerHTML = "<h3>" + esc(where(sel)) + "<small>Now " + esc(name(a.subject)) + (a.teacher ? ", " + esc(a.teacher) : "") + '</small></h3><p class="te-tip">To exchange, touch the other period in the table. Or choose another subject here.</p><div class="te-line"><label>Subject<select class="sel" id="teSubject"><option value="-"' + ((val || a.subject) === NONE ? " selected" : "") + ">No subject</option>" + mine.map(opt).join("") + "</select></label>" +
        dayButtons("On these days, at the same time") + '</div><div id="teHint"></div><div class="te-line"><button type="button" class="btn btn-gold" data-do="put">Change subject</button><button type="button" class="btn btn-white" data-do="close">Close</button></div>';
      $("teSubject").onchange = hint;
    }
    hint();
  }
  // What the step below the table would bring, before it is done.
  function hint() {
    var d = apply(JSON.parse(JSON.stringify(draft))), by = taken(d), was = taken(draft), out = [], touched = [];
    days.forEach(function (day) { [sel, two].forEach(function (id) { var c = id && (two && cells[two].day !== cells[sel].day ? cells[id] : same(id, day)); if (c && touched.indexOf(c.id) === -1) touched.push(c.id); }); });
    touched.forEach(function (id) { var before = others(was, id, draft).map(function (x) { return x.cls + x.slot; }), t = now(id, d).teacher, stay = t === now(id).teacher; others(by, id, d).forEach(function (x) { if (!stay || before.indexOf(x.cls + x.slot) === -1) out.push(t + " also has " + x.cls + " on " + cells[id].day + ", " + time(x.slot) + "."); }); });
    var pick = !two && $("teSubject").value, alone = pick && pick !== NONE && !who(room().key, pick) ? '<p class="te-tip">No teacher is mapped for ' + esc(name(pick)) + " in this class. Add the teacher in Subject mapping.</p>" : "";
    $("teHint").innerHTML = (out.length ? '<p class="te-warn">' + out.slice(0, 4).map(esc).join("<br>") + (out.length > 4 ? "<br>and " + (out.length - 4) + " more" : "") + "</p>" : "") + alone;
    if (!two) $("teDo").querySelector("[data-do=put]").disabled = JSON.stringify(d) === JSON.stringify(draft);
  }
  function step(fn) { steps.push(JSON.stringify(draft)); if (steps.length > 60) steps.shift(); fn(); keep(); sel = two = ""; note = ""; draw(); }

  /* ---------- check and save ---------- */
  function send() { return Object.keys(draft).map(function (id) { var x = draft[id]; return x.src ? { id: id, seen: x.seen, src: x.src, srcSeen: x.srcSeen } : { id: id, seen: x.seen, subject: x.subject }; }); }
  function groups(list) { var g = {}; list.forEach(function (x) { (g[x.cls] = g[x.cls] || []).push(x); }); return Object.keys(g).map(function (k) { return [k, g[k].sort(function (a, b) { return DAY.indexOf(a.day) - DAY.indexOf(b.day) || slotToMinutes_(a.slot) - slotToMinutes_(b.slot); })]; }); }
  function lines(list) {
    return "<ul>" + list.map(function (x) { return "<li><time><b>" + esc(x.day || "Subjects") + "</b><small>" + esc(x.day ? time(x.slot) : "") + "</small></time><del>" + esc(name(x.from)) + (x.fromWho ? "<small>" + esc(x.fromWho) + "</small>" : "") + "</del>" + ARROW + "<b>" + esc(name(x.to)) + (x.to !== NONE && x.toWho !== undefined ? "<small>" + esc(x.toWho || "No teacher mapped") + "</small>" : "") + "</b></li>"; }).join("") + "</ul>";
  }
  // How many periods a week each subject of the class wins or loses.
  function sums(list) {
    var n = {}; list.forEach(function (x) { [[x.from, -1], [x.to, 1]].forEach(function (y) { if (y[0] && y[0] !== NONE) n[name(y[0])] = (n[name(y[0])] || 0) + y[1]; }); });
    return Object.keys(n).filter(function (k) { return n[k]; }).sort().map(function (k) { return k + " " + (n[k] > 0 ? "+" : "\u2212") + Math.abs(n[k]); }).join(", ");
  }
  function open(html) { var b = $("teBox"); b.innerHTML = html; if (!b.open) b.showModal(); b.scrollTop = 0; }
  function close() { if ($("teBox").open) $("teBox").close(); }
  function wait(btn, text) { btn.disabled = true; btn.dataset.was = btn.textContent; btn.textContent = text; return function () { btn.disabled = false; btn.textContent = btn.dataset.was; }; }
  function place(k) { var c = D.classes.filter(function (x) { return x.key === k; })[0]; return c ? c.name : k.replace("|", " "); }
  function date(v) { return v.slice(8, 10) + "/" + v.slice(5, 7) + "/" + v.slice(0, 4); }

  function news(list) {
    return groups(list.map(function (x) { return { cls: x.label, day: "", slot: "", x: x }; })).map(function (g) {
      return "<section><h3>" + esc(g[0]) + '</h3><ul class="two">' + g[1].map(function (y) {
        var x = y.x, lost = x.fromWho && x.fromWho !== x.toWho;
        return "<li><del>" + (x.from ? esc(name(x.from)) + "<small>" + plural(x.n, "period") + " a week</small>" : "New") + "</del>" + ARROW + "<b>" + (x.to ? esc(name(x.to)) : "Taken out") + "<small>" + esc(x.to ? x.toWho || "No teacher mapped" : x.n ? "These periods become empty" : "") + "</small></b>" +
          (lost ? '<p class="te-warn">' + esc(x.fromWho) + " is mapped to " + esc(name(x.from)) + " here" + (x.toWho ? ", and " + esc(x.toWho) + " to " + esc(name(x.to)) : "") + ". Please check Subject mapping after this.</p>" : "") + "</li>";
      }).join("") + "</ul></section>";
    }).join("");
  }
  function review(d) {
    var bad = d.clashes.length, k = groups(d.list).length, what = pending.kind, head = "Nothing is saved yet.";
    if (what === "periods") head = plural(d.list.length, "period") + " in " + k + (k === 1 ? " class. " : " classes. ") + head;
    if (what === "new") head = d.name + ": " + plural(d.periods, "period") + " a day, " + plural(d.dayCount, "day") + " a week. " + head;
    open("<header><h2>" + (what === "new" ? "Save this new time table?" : "Save these changes?") + "</h2><p>" + esc(head) + '</p></header><div class="te-in">' +
      (bad ? '<div class="bad"><h3>' + (bad === 1 ? "1 clash" : bad + " clashes") + "</h3>" + d.clashes.map(function (c) { return "<p><b>" + esc(c.who) + "</b>, " + esc(c.day) + ": " + c.list.map(function (x) { return esc(x.cls) + " at " + esc(time(x.slot)); }).join(" and ") + "</p>"; }).join("") + '<label><input type="checkbox" id="teOk">Save anyway. I will correct these later.</label></div>' : "") +
      news(d.news) + (d.exams.length ? '<p class="te-say">Exams still have ' + d.exams.map(function (x) { return esc(x.names.map(name).join(", ")) + " in " + esc(x.label); }).join("; ") + ". Exams and saved marks are not changed here.</p>" : "") +
      (what === "periods" ? groups(d.list).map(function (g) { var t = sums(g[1]); return "<section><h3>" + esc(g[0]) + "</h3>" + lines(g[1]) + (t ? '<p class="te-tip" style="margin-top:6px">Periods a week: ' + esc(t) + "</p>" : "") + "</section>"; }).join("") : "") +
      (what === "new" ? '<p class="te-tip">' + (d.list.some(function (x) { return x.to !== NONE && x.to !== "BREAK" && x.to !== "LUNCH" && x.to !== "ASSEMBLY"; }) ? "The subjects are copied. The teachers come from Subject mapping." : "The periods are empty. After saving, touch each period and choose its subject.") + "</p>" : "") +
      (d.days.length ? '<p class="te-say">One-day changes are already saved in Coordination for ' + d.days.map(function (x) { return esc(place(x.key)) + " on " + date(x.date); }).join(", ") + ". On those days they still count. Please look at them again.</p>" : "") +
      (d.lab ? '<p class="te-tip">The computer lab table follows: ' + plural(d.lab, "line") + ".</p>" : "") + d.labNotes.map(function (t) { return '<p class="te-say">' + esc(t) + "</p>"; }).join("") +
      (d.stay ? '<p class="te-tip">' + (d.stay === 1 ? "1 older clash in the time table stays." : d.stay + " older clashes in the time table stay.") + "</p>" : "") +
      '</div><footer><button type="button" class="btn btn-white" data-do="' + (what === "periods" ? "shut" : "again") + '">Go on editing</button><button type="button" class="btn btn-gold" data-do="save" data-n="' + bad + '"' + (bad ? " disabled" : "") + ">Save</button></footer>");
    if (bad) $("teOk").onchange = function () { $("teBox").querySelector("[data-do=save]").disabled = !this.checked; };
  }
  function check(btn, kind, action, body) {
    var done = wait(btn, "Checking"); pending = { kind: kind, action: action, body: body };
    api(Object.assign({ action: "check" + action, dryRun: true }, body)).then(function (d) { done(); review(d); }, function (x) { done(); failed(x); });
  }
  function failed(e) {
    if (e.data && e.data.code === "CHANGED") { close(); return load(e.message); }
    if (e.data && e.data.code === "CLASH") { review(e.data); return showToast(e.message); }
    showToast(e.message === "Failed to fetch" ? "No connection. Nothing was saved." : e.message);
  }
  function saved(d) {
    var text = pending.kind === "periods" ? "Saved: " + plural(d.saved, "period") + "." : pending.kind === "new" ? "The time table is saved." : "The subjects are saved.";
    if (pending.kind === "periods") { draft = {}; steps = []; keep(); }
    if (pending.kind === "new") { var k = pending.body.key; at = (d.classes.filter(function (c) { return c.key === k; }).map(function (c) { return c.wing + "|" + c.name; })[0]) || at; }
    take(d); close(); showToast(text); clearCache(); fetchFreshTT_(false);
  }

  /* ---------- the subjects of each class ---------- */
  function lists() {
    $("teLists").innerHTML = "<table><thead><tr><th>Class</th><th>Subjects, with the periods a week</th><th></th></tr></thead><tbody>" + D.keys.map(function (k) {
      return "<tr><th>" + esc(k.label) + (k.has ? "" : "<small>No time table</small>") + "</th><td>" + k.list.map(function (s) { return '<span style="--c:' + cell_({ Subject: s.name }).color + '">' + esc(name(s.name)) + (k.has ? " <b>" + s.n + "</b>" : "") + "</span>"; }).join("") +
        (k.exams.length ? "<p>Only in exams: " + esc(k.exams.map(name).join(", ")) + "</p>" : "") + '</td><td><button type="button" class="btn btn-white" data-do="subjects" data-k="' + esc(k.key) + '" aria-label="Change the subjects of ' + esc(k.label) + '">Change</button></td></tr>';
    }).join("") + "</tbody></table>";
  }
  function every() { var o = {}; D.keys.forEach(function (k) { k.list.forEach(function (s) { o[name(s.name)] = 1; }); k.exams.forEach(function (n) { o[name(n)] = 1; }); }); return Object.keys(o).sort(); }
  function editList() {
    var k = keys[E.key], also = D.keys.filter(function (x) { return x.key !== k.key; });
    open("<header><h2>Subjects of " + esc(k.label) + '</h2><p>Correct a name, take a subject out, or add one.</p></header><div class="te-in"><datalist id="teNames">' + every().map(function (n) { return '<option value="' + esc(n) + '">'; }).join("") + '</datalist><div class="te-list">' +
      E.rows.map(function (x, i) { return '<div class="' + (x.out ? "out" : "") + '"><input class="inp" data-i="' + i + '" value="' + esc(x.now) + '" list="teNames" maxlength="30" autocomplete="off" aria-label="Subject"' + (x.out ? " disabled" : "") + "><small>" + (x.was ? (k.has ? plural(x.n, "period") + " a week" : "") + (x.who ? (k.has ? ", " : "") + esc(x.who) : "") : "New") + '</small><button type="button" class="btn btn-white" data-do="out" data-i="' + i + '">' + (x.out ? "Keep" : "Take out") + "</button></div>"; }).join("") +
      '</div><div class="te-line"><button type="button" class="btn btn-white" data-do="addsub">Add a subject</button><label>Add the subjects of another class<select class="sel" id="teFrom"><option value="">Choose the class</option>' + also.map(function (x) { return '<option value="' + esc(x.key) + '">' + esc(x.label) + "</option>"; }).join("") + '</select></label></div><fieldset class="te-days wide"><legend>Make the same changes in these classes too</legend><div>' +
      also.map(function (x) { return '<button type="button" data-also="' + esc(x.key) + '" aria-pressed="' + (E.also.indexOf(x.key) !== -1) + '">' + esc(x.label) + "</button>"; }).join("") + '</div></fieldset></div><footer><button type="button" class="btn btn-white" data-do="shut">Close</button><button type="button" class="btn btn-gold" data-do="checksub">Check and save</button></footer>');
    $("teFrom").onchange = function () { var have = E.rows.map(function (x) { return x.now.toUpperCase(); }); (keys[this.value] ? keys[this.value].list : []).forEach(function (s) { if (have.indexOf(name(s.name).toUpperCase()) === -1) E.rows.push({ was: "", now: name(s.name) }); }); editList(); };
  }
  function listBody() {
    var b = { classes: [E.key].concat(E.also).map(function (k) { return { key: k, seen: keys[k].seen }; }), add: [], rename: [], drop: [] };
    E.rows.forEach(function (x) { var n = x.now.trim(); if (!x.was) { if (n && !x.out) b.add.push(n); } else if (x.out || !n) b.drop.push(x.was); else if (n !== name(x.was) && n !== x.was) b.rename.push({ from: x.was, to: n }); });
    return b;
  }

  /* ---------- a class that has no time table ---------- */
  function hhmm(m) { return ("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + m % 60).slice(-2); }
  function linesOf(like) {
    var c = D.classes.filter(function (x) { return x.wing + "|" + x.name === like; })[0], seen = {}; if (!c) return [];
    return c.cells.filter(function (x) { return x.span && !seen[x.slot] && (seen[x.slot] = true); }).sort(function (a, b) { return a.span[0] - b.span[0]; })
      .map(function (x) { var u = String(x.subject).toUpperCase(); return { from: hhmm(x.span[0]), to: hhmm(x.span[1]), kind: /^(LUNCH|ASSEMBLY)$/.test(u) ? u : x.type === "BREAK" || u === "BREAK" ? "BREAK" : "CLASS", src: x.slot }; });
  }
  function editNew() {
    var k = keys[N.key], no = 0;
    open("<header><h2>New time table, " + esc(k.label) + '</h2><p>First the times of the day. The subjects can be copied, or chosen after saving.</p></header><div class="te-in"><div class="te-line"><label>Take the times of<select class="sel" id="teLike">' +
      D.classes.map(function (c) { var v = c.wing + "|" + c.name; return '<option value="' + esc(v) + '"' + (v === N.like ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + '</select></label></div><label class="te-tick"><input type="checkbox" id="teFill"' + (N.fill ? " checked" : "") + '>Copy the subjects of this class too</label><fieldset class="te-days"><legend>Days</legend><div>' +
      DAY.map(function (d) { return '<button type="button" data-nday="' + d + '" aria-pressed="' + (N.days.indexOf(d) !== -1) + '">' + d.slice(0, 3) + "</button>"; }).join("") + '</div></fieldset><div class="te-times">' +
      N.slots.map(function (s, i) { return "<div><b>" + (s.kind === "CLASS" ? ++no : "") + '</b><select class="sel" data-t="kind" data-i="' + i + '" aria-label="Kind">' + [["CLASS", "Period"], ["BREAK", "Break"], ["LUNCH", "Lunch"], ["ASSEMBLY", "Assembly"]].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === s.kind ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '</select><input class="inp" type="time" data-t="from" data-i="' + i + '" value="' + s.from + '" aria-label="Starts"><input class="inp" type="time" data-t="to" data-i="' + i + '" value="' + s.to + '" aria-label="Ends"><button type="button" class="btn btn-white" data-do="delslot" data-i="' + i + '" aria-label="Remove this line">Remove</button></div>'; }).join("") +
      '</div><div><button type="button" class="btn btn-white" data-do="addslot">Add a line</button></div></div><footer><button type="button" class="btn btn-white" data-do="shut">Close</button><button type="button" class="btn btn-gold" data-do="checknew">Check and save</button></footer>');
    $("teLike").onchange = function () { N.like = this.value; N.slots = linesOf(N.like); editNew(); }; $("teFill").onchange = function () { N.fill = this.checked; };
  }
  function redo(fn) { var b = $("teBox").querySelector(".te-in"), y = b ? b.scrollTop : 0; fn(); $("teBox").querySelector(".te-in").scrollTop = y; }

  function history() {
    open('<header><h2>Earlier saves</h2><p>The last save can be taken back. After that, the one before it.</p></header><div class="te-in">' + (D.saves.length ? D.saves.map(function (s) {
      return "<details" + (s.last ? " open" : "") + "><summary>" + date(s.at) + ", " + esc(s.at.slice(11, 16)) + "<small>" + esc(s.by) + ", " + plural(s.rows.length, "line") + (s.undone ? ", taken back" : "") + "</small></summary>" + groups(s.rows).map(function (g) { var made = g[1].filter(function (x) { return x.fresh; }).length; return '<h3 style="padding:0 15px">' + esc(g[0]) + "</h3>" + (made ? '<p class="te-tip" style="padding:0 15px 12px">New: ' + plural(made, "line") + "</p>" : "") + lines(g[1].filter(function (x) { return !x.fresh; })); }).join("") + (s.last ? '<button type="button" class="btn btn-white" data-do="undo" data-s="' + esc(s.id) + '">Take this save back</button>' : "") + "</details>";
    }).join("") : '<p class="te-tip">Nothing was saved here yet.</p>') + '</div><footer><button type="button" class="btn btn-white" data-do="shut">Close</button></footer>');
  }

  /* ---------- start ---------- */
  function take(d) {
    D = d; cells = {}; keys = {}; sel = two = "";
    D.keys.forEach(function (k) { keys[k.key] = k; });
    D.classes.forEach(function (c) { c.cells.forEach(function (x) { x.room = c; cells[x.id] = x; }); });
    // A class that somebody else changed meanwhile: its unsaved changes no longer fit.
    var lost = {}, cls = function (id) { return id.split("|").slice(0, 2).join("|"); };
    Object.keys(draft).forEach(function (id) { var x = draft[id], c = cells[id], s = x.src && cells[x.src]; if (!c || c.fixed || c.seen !== x.seen || (x.src && (!s || s.seen !== x.srcSeen)) || (!x.src && x.subject !== NONE && own(c.room.key).indexOf(x.subject) === -1)) lost[cls(id)] = c ? c.room.name : id.split("|")[1]; });
    Object.keys(draft).forEach(function (id) { if (lost[cls(id)]) delete draft[id]; });
    var names = Object.keys(lost).map(function (k) { return lost[k]; });
    if (names.length) { steps = []; note = "The time table of " + names.join(", ") + " was changed meanwhile. Your unsaved changes in " + (names.length === 1 ? "this class" : "these classes") + " were taken out. Please make them again."; }
    keep();
    var w = "", pick = $("teClass"); if (!room() && !(at.indexOf("NEW|") === 0 && keys[at.slice(4)] && !keys[at.slice(4)].has)) at = D.classes.length ? D.classes[0].wing + "|" + D.classes[0].name : "";
    pick.innerHTML = D.classes.slice().sort(function (a, b) { var o = Object.keys(WING_NAMES); return o.indexOf(a.wing) - o.indexOf(b.wing) || classNo_(a.name) - classNo_(b.name) || a.name.localeCompare(b.name); }).map(function (c) { var g = c.wing !== w ? (w ? "</optgroup>" : "") + '<optgroup label="' + esc(WING_NAMES[c.wing] || c.wing) + '">' : ""; w = c.wing; return g + '<option value="' + esc(c.wing + "|" + c.name) + '"' + (c.wing + "|" + c.name === at ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + '</optgroup><optgroup label="No time table yet">' + D.keys.filter(function (k) { return !k.has; }).map(function (k) { return '<option value="NEW|' + esc(k.key) + '"' + ("NEW|" + k.key === at ? " selected" : "") + ">" + esc(k.label) + "</option>"; }).join("") + "</optgroup>";
    if (D.classes.length) draw();
  }
  function load(text) {
    if (text) note = text; $("teSay").textContent = "Opening the time table"; $("teCheck").disabled = true;
    return api({ action: "getTimeTableEdit" }).then(take).catch(function (e) { $("teSay").textContent = "The time table did not open. " + e.message; });
  }
  function start() {
    var cls = $("fClass").value, wing = (entries.filter(function (e) { return e.ClassSection === cls; })[0] || {}).Wing; if (wing) at = wing + "|" + cls;
    document.body.classList.add("editing"); note = ""; mode = count() ? "TABLE" : "SUBJECTS"; scrollTo(0, 0); load();
  }
  function leave() { document.body.classList.remove("editing"); sel = two = ""; close(); }

  document.addEventListener("DOMContentLoaded", function () {
    if (String(me.role).toUpperCase() !== "ADMIN") return;       // the server lets only Admin in, whatever the page shows
    try { draft = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { draft = {}; }
    var box = document.createElement("div"); box.id = "ttEdit";
    box.innerHTML = '<div id="teTabs" role="group" aria-label="Steps"><button type="button" data-mode="SUBJECTS" aria-pressed="true"><b>1</b>Subjects</button><button type="button" data-mode="TABLE" aria-pressed="false"><b>2</b>Time table</button></div><div class="te-bar"><label id="teClassBox">Class<select class="sel" id="teClass"></select></label><p id="teSay" role="status"></p><button type="button" class="btn btn-white" data-do="back" id="teBack" disabled>Undo last step</button><button type="button" class="btn btn-white" data-do="drop" id="teDrop" hidden>Throw away</button><button type="button" class="btn btn-white" data-do="history">Earlier saves</button><button type="button" class="btn btn-white" data-do="leave">Close</button><button type="button" class="btn btn-gold" data-do="check" id="teCheck" disabled>Check and save</button></div><p class="te-say" id="teNote" hidden></p>' +
      '<div id="teLists" hidden></div><div id="teNew" hidden><h2></h2><p>Take the period times of another class, or give other times. Then choose the subjects.</p><button type="button" class="btn btn-gold" data-do="new">Make the time table</button></div><div id="teMain" hidden><div class="te-grid"><table id="teTable"></table></div><p class="te-key"><span>Changed, not saved</span><span>The teacher has two classes then</span></p></div><div class="te-do" id="teDo" hidden></div>';
    document.querySelector(".workspace").appendChild(box);
    var dlg = document.createElement("dialog"); dlg.id = "teBox"; dlg.className = "te-box"; document.body.appendChild(dlg);
    document.body.classList.add("can-edit"); label(); $("ttEditBtn").onclick = start;
    $("teClass").onchange = function () { at = this.value; sel = two = ""; draw(); };
    small.addEventListener("change", function () { if (D && document.body.classList.contains("editing")) draw(); });
    dlg.addEventListener("input", function (e) { var t = e.target, i = t.dataset.i; if (i === undefined) return; if (t.dataset.t) { N.slots[i][t.dataset.t] = t.value; if (t.dataset.t === "kind") redo(editNew); } else E.rows[i].now = t.value; });
    document.addEventListener("click", function (e) {
      var c = e.target.closest(".te-c"), g = e.target.closest("[data-day]"), b = e.target.closest("[data-do]"), act = b && b.dataset.do;
      var tab = e.target.closest("[data-mode]"), also = e.target.closest("[data-also]"), nd = e.target.closest("[data-nday]"), flip = function (l, v, el) { var i = l.indexOf(v); if (i === -1) l.push(v); else l.splice(i, 1); el.setAttribute("aria-pressed", i === -1); };
      if (tab) { if (D) { mode = tab.dataset.mode; sel = two = ""; draw(); } }
      else if (also) flip(E.also, also.dataset.also, also); else if (nd) flip(N.days, nd.dataset.nday, nd);
      else if (act === "subjects") {
        if (count()) return showToast("First save or throw away the changed periods in Time table.");
        E = { key: b.dataset.k, also: [], rows: keys[b.dataset.k].list.map(function (s) { return { was: s.name, now: name(s.name), n: s.n, who: s.who }; }) }; editList();
      }
      else if (act === "out") redo(function () { var x = E.rows[b.dataset.i]; if (x.was) x.out = !x.out; else E.rows.splice(b.dataset.i, 1); editList(); });
      else if (act === "addsub") { redo(function () { E.rows.push({ was: "", now: "" }); editList(); }); var l = $("teBox").querySelectorAll(".te-list input"); l[l.length - 1].focus(); }
      else if (act === "checksub") check(b, "lists", "ClassSubjects", listBody());
      else if (act === "again") { if (pending.kind === "new") editNew(); else editList(); }
      else if (act === "new") {
        if (count()) return showToast("First save or throw away the changed periods.");
        var key = at.slice(4), cl = key.split("|")[0], near = D.classes.filter(function (x) { return x.key.split("|")[0] === cl; })[0] || (/INTER/.test(cl) ? D.classes.filter(function (x) { return /INTER/.test(x.key); })[0] : 0) || D.classes.filter(function (x) { return x.wing === "PRIMARY"; })[0] || D.classes[0];
        N = { key: key, like: near.wing + "|" + near.name, fill: near.key.split("|")[0] === cl && !/INTER/.test(cl), days: DAY.slice() }; N.slots = linesOf(N.like); editNew();
      }
      else if (act === "addslot") redo(function () { var z = N.slots[N.slots.length - 1]; N.slots.push({ kind: "CLASS", from: z ? z.to : "09:00", to: "", src: "" }); editNew(); });
      else if (act === "delslot") redo(function () { N.slots.splice(b.dataset.i, 1); editNew(); });
      else if (act === "checknew") check(b, "new", "NewTimeTable", { key: N.key, like: N.like, fill: N.fill, days: N.days, slots: N.slots });
      else if (c) {
        var id = c.dataset.id;
        if (id === sel || id === two) sel = two = ""; else if (sel && !two) two = id; else { sel = id; two = ""; }
        days = sel ? [cells[sel].day] : []; draw(); var f = Array.from(document.querySelectorAll(".te-c")).filter(function (x) { return x.dataset.id === id; })[0]; if (f) f.focus({ preventScroll: true });
        if (sel) { var low = f.getBoundingClientRect().bottom - $("teDo").getBoundingClientRect().top + 8; if (low > 0) scrollBy(0, low); }
      } else if (g) { var d = g.dataset.day, i = days.indexOf(d); if (i === -1) days.push(d); else days.splice(i, 1); g.setAttribute("aria-pressed", i === -1); hint(); }
      else if (act === "put") step(function () { apply(draft); });
      else if (act === "close") { sel = two = ""; draw(); }
      else if (act === "back") { draft = JSON.parse(steps.pop()); keep(); sel = two = ""; draw(); }
      else if (act === "drop") { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = "Throw away"; step(function () { draft = {}; }); } else { b.dataset.sure = 1; b.textContent = "Throw away all?"; setTimeout(function () { delete b.dataset.sure; b.textContent = "Throw away"; }, 4000); } }
      else if (act === "leave") leave(); else if (act === "shut") close(); else if (act === "history") { if (D) history(); }
      else if (act === "check") check(b, "periods", "TimeTableEdit", { changes: send() });
      else if (act === "save") { var over = wait(b, "Saving"); api(Object.assign({ action: "save" + pending.action, clashes: Number(b.dataset.n) }, pending.body)).then(saved, function (x) { over(); failed(x); }); }
      else if (act === "undo") {
        if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Yes, take it back"; b.className = "btn btn-gold"; return; }
        var end = wait(b, "Taking back"); api({ action: "undoTimeTableEdit", saveId: b.dataset.s }).then(function (d) { take(d); close(); showToast("The save was taken back."); clearCache(); fetchFreshTT_(false); }, function (x) { end(); showToast(x.message); });
      }
    });
  });
  return { open: function () { return document.body.classList.contains("editing"); } };
})();
