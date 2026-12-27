/* Shared by the hostel and the school buses pages: server calls, windows, forms, printed reports and Excel. */
var SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx0ita_SccSbDP8W9B6DfAzNG6vuKZBUxCsh4YcYWfKXuXR3NTDecMpvuFnAxXbv1Hc/exec";
var $ = function (id) { return document.getElementById(id); };
function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
function api(body) {
  return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) })
    .then(function (r) { return r.json(); })
    .then(function (d) { if (!d || !d.ok) { var e = new Error((d && d.error) || "No answer from the server"); e.data = d || {}; throw e; } return d; });
}
var toastTimer;
function toast(t) { var b = $("toast"); b.textContent = t; b.style.display = "block"; clearTimeout(toastTimer); toastTimer = setTimeout(function () { b.style.display = "none"; }, 3500); }
function goHome() { try { if (window.parent !== window && window.parent.closeModule) return window.parent.closeModule(); } catch (e) {} location.href = "index.html"; }

var loader, tick;
function busy(on, msg) {
  if (!window.GlobeGloss) return;
  loader = loader || new GlobeGloss.Loader($("loading"));
  clearInterval(tick);
  if (!on) { loader.set(100); loader.hide(); return; }
  var p = 0; loader.show(msg); loader.set(0);
  tick = setInterval(function () { p += (90 - p) * .035; loader.set(p); }, 50);
}

/* ---------- words and dates ---------- */
var MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
function two(n) { return ("0" + n).slice(-2); }
function day(v) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(v || ""); return m ? m[3] + " " + MONTHS[m[2] - 1] + " " + m[1] : ""; }
function shortDay(v) { return day(v).replace(/ \d{4}$/, ""); }
function clock(v) { var m = /(\d\d):(\d\d)$/.exec(v || ""); return m ? (m[1] % 12 || 12) + ":" + m[2] + (m[1] < 12 ? " am" : " pm") : ""; }
function when(v) { return v ? shortDay(v) + ", " + clock(v) : ""; }
function monthName(v) { return MONTHS[v.slice(5) - 1] + " " + v.slice(0, 4); }
function daysBetween(a, b) { return Math.round((Date.parse(b.slice(0, 10) + "T00:00:00Z") - Date.parse(a.slice(0, 10) + "T00:00:00Z")) / 86400000); }
function addDays(d, n) { return new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10); }
function nice(v) { return String(v || "").toLowerCase().replace(/(^|[\s\/.(-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
function cls(v) { return nice(v).replace(/\b(Lkg|Ukg|Co|Mpc|Mec|Cec|Iit-Jee|Iit|Jee|Neet\/Aiims|Viii|Vii|Vi|Iv|Ix|Iii|Ii|I|V|X)\b/g, function (m) { return m.toUpperCase(); }).replace(/\bBipc\b/g, "BiPC").replace(/\bJunior Inter\b/g, "Inter 1st year").replace(/\bSenior Inter\b/g, "Inter 2nd year"); }
function plural(n, one, many) { return n + " " + (n === 1 ? one : many || one + "s"); }
function isMobile(v) { return /^[6-9]\d{9}$/.test(v); }
function tel(v) { return isMobile(v) ? '<a class="num" href="tel:+91' + v + '">' + v + "</a>" : '<span class="muted">No mobile</span>'; }
function byName(a, b) { return String(a.studentName).localeCompare(b.studentName); }
function natural(a, b) { return String(a).localeCompare(String(b), "en", { numeric: true }); }
function byBus(a, b) { var n = function (x) { return String(x.busNo).replace(/^bus\s*(?=\d)/i, ""); }; return natural(n(a), n(b)); }   // "6" and "BUS 6" are the same place in the list
function emptyBox(title, text, btn) { return '<div class="panel empty"><img src="logo_full.webp" alt=""><h2>' + esc(title) + "</h2><p>" + esc(text) + "</p>" + (btn || "") + "</div>"; }
function options(list, now) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(now) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join(""); }

/* ---------- tabs ---------- */
function tabs(list, show) {
  var bar = $("tabs");
  bar.innerHTML = list.map(function (t) { return '<button type="button" class="tab-btn" role="tab" data-tab="' + t[0] + '">' + t[1] + "</button>"; }).join("");
  bar.onclick = function (e) { var b = e.target.closest("[data-tab]"); if (b) open(b.dataset.tab); };
  function open(id) {
    bar.querySelectorAll("[data-tab]").forEach(function (b) { var on = b.dataset.tab === id; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); if (on) b.scrollIntoView({ block: "nearest", inline: "nearest" }); });
    show(id);
  }
  return open;
}

/* ---------- windows and forms ---------- */
function closeBox() { if ($("box").open) $("box").close(); }
function openBox(title, small, body, foot) {
  $("box").innerHTML = '<div class="in">' + boxTop(title, small) + '<div class="b-body">' + body + "</div>" + (foot ? '<div class="b-foot">' + foot + "</div>" : "") + "</div>";
  if (!$("box").open) $("box").showModal();
}
function boxTop(title, small) { return '<div class="b-top"><div><h2 id="boxTitle">' + esc(title) + "</h2>" + (small ? "<p>" + esc(small) + "</p>" : "") + '</div><button type="button" class="x" onclick="closeBox()" aria-label="Close">✖</button></div>'; }

// fields: { k, l, t: text|tel|number|date|time|datetime-local|select|textarea|tick|head, o: [[value, words]], req, h: hint, w: full width }
function formBox(f) {
  var v = f.values || {}, box = $("box");
  box.innerHTML = '<form novalidate>' + boxTop(f.title, f.small) + '<div class="b-body"><div class="grid">' + f.fields.map(function (x) {
    if (x.t === "head") return "<h3>" + esc(x.l) + "</h3>";
    var id = "f_" + x.k, now = v[x.k] == null ? "" : v[x.k], at = ' id="' + id + '" name="' + x.k + '"' + (x.req ? ' aria-required="true"' : "");
    if (x.t === "datetime-local") now = String(now).replace(" ", "T");
    var input = x.t === "select" ? '<select class="sel"' + at + ">" + options(x.o, now) + "</select>"
      : x.t === "textarea" ? '<textarea class="ta" rows="2"' + at + ">" + esc(now) + "</textarea>"
      : x.t === "tick" ? '<input type="checkbox"' + at + (now === "YES" ? " checked" : "") + ">"
      : '<input class="inp" type="' + (x.t || "text") + '"' + (x.t === "number" ? ' step="any" inputmode="decimal"' : "") + at + ' value="' + esc(now) + '" autocomplete="off">';
    return '<label class="f' + (x.w ? " w" : "") + (x.t === "tick" ? " tick" : "") + '" data-f="' + x.k + '">' + (x.t === "tick" ? input : "") + "<span>" + esc(x.l) + (x.req ? " <em>*</em>" : "") + "</span>" + (x.t === "tick" ? "" : input) + (x.h ? "<small>" + esc(x.h) + "</small>" : "") + "</label>";
  }).join("") + (f.html ? '<div class="f w" data-f="stops">' + f.html + "</div>" : "") + '<div class="f w"><div class="formerr" role="alert" hidden></div></div></div></div><div class="b-foot">' +
    (f.extra || []).map(function (b, i) { return '<button type="button" class="btn ' + (b.cls || "btn-white") + '" data-x="' + i + '">' + esc(b.text) + "</button>"; }).join("") +
    '<span class="gap"></span><button type="button" class="btn btn-white" onclick="closeBox()">Close</button><button type="submit" class="btn btn-gold" id="boxSave">' + esc(f.saveText || "Save") + "</button></div></form>";
  var form = box.querySelector("form"), save = $("boxSave");
  var read = function () {
    var out = {};
    f.fields.forEach(function (x) { if (x.t === "head") return; var e = $("f_" + x.k); out[x.k] = x.t === "tick" ? (e.checked ? "YES" : "") : e.value.trim().replace(x.t === "datetime-local" ? "T" : "\u0000", " "); });
    return out;
  };
  var wrong = function (k, text) {
    var at = k && box.querySelector('[data-f="' + k + '"]'), all = box.querySelector(".formerr");
    box.querySelectorAll(".f.bad").forEach(function (e) { e.classList.remove("bad"); }); box.querySelectorAll("small.err").forEach(function (e) { e.remove(); }); all.hidden = true;
    if (!text) return;
    if (at) { at.classList.add("bad"); at.insertAdjacentHTML("beforeend", '<small class="err" role="alert">' + esc(/^(is|needs|cannot|must|choose) /.test(text) ? at.querySelector("span").firstChild.textContent.trim() + " " + text : text) + "</small>"); at.scrollIntoView({ block: "center" }); var i = at.querySelector("input,select,textarea"); if (i) i.focus(); }
    else { all.textContent = text; all.hidden = false; all.scrollIntoView({ block: "nearest" }); }
  };
  form.onsubmit = function (e) {
    e.preventDefault(); wrong();
    var x = read(), miss = f.fields.filter(function (q) { return q.req && !x[q.k]; })[0];
    if (miss) return wrong(miss.k, "is required");
    save.disabled = true; var words = save.textContent; save.textContent = "Saving…";
    f.save(x).then(function (d) { closeBox(); if (f.done) f.done(d); }).catch(function (er) { save.disabled = false; save.textContent = words; wrong(er.data && er.data.field, er.message); });
  };
  box.querySelectorAll("[data-x]").forEach(function (b) { b.onclick = function () { f.extra[b.dataset.x].fn(read()); }; });
  if (!box.open) box.showModal();
  if (f.ready) f.ready(form, wrong);
}
function askBox(title, text, yes, fn) {
  openBox(title, "", '<p style="padding-top:4px">' + esc(text) + '</p><div class="formerr" role="alert" hidden style="margin-top:12px"></div>', '<span class="gap"></span><button type="button" class="btn btn-white" onclick="closeBox()">No</button><button type="button" class="btn btn-gold" id="askYes">' + esc(yes) + "</button>");
  $("askYes").onclick = function () { var b = this; b.disabled = true; fn().then(closeBox).catch(function (e) { b.disabled = false; var m = $("box").querySelector(".formerr"); m.textContent = e.message; m.hidden = false; }); };
}
// Choose a student from a list. byHand: also offers typing the details of a student who is in no list.
function pickBox(title, people, choose, byHand) {
  openBox(title, plural(people.length, "student") + " to choose from", '<input class="inp" type="search" id="pickQ" style="width:100%" placeholder="Type a name, class or mobile" aria-label="Search" autocomplete="off"><ul class="pick" id="pickList"></ul>',
    byHand ? '<button type="button" class="btn btn-white" id="pickHand">Not in the list, type the details</button>' : "");
  var hit = [];
  var draw = function () {
    var w = $("pickQ").value.toLowerCase().split(/\s+/).filter(Boolean);
    hit = people.filter(function (p) { var t = (p.studentName + " " + p.className + " " + p.parentName + " " + p.parentMobile + " " + (p.more || "")).toLowerCase(); return w.every(function (x) { return t.indexOf(x) !== -1; }); });
    $("pickList").innerHTML = hit.slice(0, 40).map(function (p, i) { return '<li><button type="button" data-i="' + i + '"><span><b>' + esc(nice(p.studentName)) + "</b><small>" + esc([p.more, p.parentName && "Parent: " + nice(p.parentName)].filter(Boolean).join(", ")) + '</small></span><span class="pill">' + esc(cls(p.className)) + "</span></button></li>"; }).join("") ||
      '<li class="empty">No student matches.</li>';
    if (hit.length > 40) $("pickList").insertAdjacentHTML("beforeend", '<li class="muted" style="padding:12px">Type more letters to see the other ' + (hit.length - 40) + ".</li>");
  };
  $("pickQ").oninput = draw; draw(); $("pickQ").focus();
  $("pickList").onclick = function (e) { var b = e.target.closest("[data-i]"); if (b) choose(hit[b.dataset.i]); };
  if (byHand) $("pickHand").onclick = function () { choose(null); };
}

/* ---------- reports: one model for the screen, the paper and Excel ----------
   { title, sub, land, tight, facts: [[words, value]], groupHead, groups: [{ name, facts, heads, rows }], sign: [] }. A cell is text, or { t: text, c: class }. */
function cellText(c) { return c && typeof c === "object" ? c.t : c == null ? "" : c; }
function reportHead(m) { return '<div class="pr-head"><img src="logo_full.webp" alt=""><div><h1>' + esc(GlobeGloss.school(m.wing || "")) + "</h1><small>" + esc(GlobeGloss.address) + "</small></div><div>" + esc(m.title) + "<span>" + esc(m.sub || "") + "</span></div></div>"; }
function factLine(list) { return list && list.length ? '<div class="pr-count">' + list.map(function (f) { return "<span>" + esc(f[0]) + ": <b>" + esc(f[1]) + "</b></span>"; }).join("") + "</div>" : ""; }
function reportTable(g, c) {
  return '<table class="' + c + '"><thead><tr>' + g.heads.map(function (h) { h = typeof h === "object" ? h : { t: h }; return '<th class="' + (h.c || "") + '">' + esc(h.t) + "</th>"; }).join("") + "</tr></thead><tbody>" + g.rows.map(function (r) {
    return "<tr>" + r.map(function (x, i) { var h = g.heads[i]; return '<td class="' + [h && h.c, x && x.c, /^(\d\d [A-Z][a-z]{2} \d{4}|[A-Z]{2} \d[\dA-Z ]*|\d+:\d\d [ap]m)$/.test(cellText(x)) ? "nw" : ""].filter(Boolean).join(" ") + '">' + esc(cellText(x)) + "</td>"; }).join("") + "</tr>";
  }).join("") + "</tbody></table>";
}
function reportView(m) {
  var any = m.groups.some(function (g) { return g.rows.length; });
  return '<div class="panel sheet-v">' + reportHead(m) + factLine(m.facts) + (any ? m.groups.map(function (g) { return (g.name ? '<h3 class="pr-group">' + esc(g.name) + "</h3>" : "") + factLine(g.facts) + '<div class="tbl">' + reportTable(g, "") + "</div>"; }).join("") : '<div class="empty"><h2>Nothing to show</h2><p>' + esc(m.none || "There is no entry for this choice.") + "</p></div>") + "</div>";
}
function printed() { return "Printed on " + day(new Date(Date.now() + 19800000).toISOString()) + ". For school use only."; }
function reportPrint(m) {
  var apart = m.pages && m.groups.length > 1, sign = m.sign ? '<div class="pr-sign">' + m.sign.map(function (s) { return "<span>" + esc(s) + "</span>"; }).join("") + "</div>" : "", end = sign + '<div class="pr-foot">' + printed() + "</div></section>";
  var part = function (g) { return (g.name ? '<h3 class="pr-group">' + esc(g.name) + "</h3>" : "") + factLine(g.facts) + reportTable(g, "pr-tbl" + (m.tight ? " tight" : "")); };
  paper(apart ? m.groups.map(function (g) { return '<section class="sheet">' + reportHead(m) + part(g) + end; }).join("") : '<section class="sheet">' + reportHead(m) + factLine(m.facts) + m.groups.map(part).join("") + end, m.title + " " + (m.sub || ""), m.land);
}
function paper(html, name, land) {
  var old = document.title, stage = $("printStage"); stage.innerHTML = "<style>@page{size:A4 " + (land ? "landscape" : "portrait") + "}</style>" + html; document.title = name;
  Promise.all(Array.from(stage.querySelectorAll("img")).map(function (i) { return i.decode().catch(function () {}); })).then(function () {
    window.addEventListener("afterprint", function () { document.title = old; stage.innerHTML = ""; }, { once: true });
    window.print();
  });
}
function reportExcel(m) {
  if (!window.XLSX) return toast("Excel needs the internet. Try again.");
  var head = m.groups[0].heads.map(cellText), named = !!m.groupHead;
  var rows = [named ? [m.groupHead].concat(head) : head];
  m.groups.forEach(function (g) { g.rows.forEach(function (r) { r = r.map(cellText); rows.push(named ? [g.name].concat(r) : r); }); });
  var name = (m.title + (m.sub ? " " + m.sub : "")).replace(/[\\\/?*\[\]:]/g, " ").replace(/\s+/g, " "), wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), (name.length > 31 ? m.title : name).replace(/[\\\/?*\[\]:]/g, " ").slice(0, 31));   // the sheet name is also the heading inside the file
  XLSX.writeFile(wb, "Globe " + name + ".xlsx");
  toast(plural(rows.length - 1, "row") + " in the Excel file");
}

// The Reports tab: a list of reports, their choices, the report itself.
// list: { id: { name, about, need: ["month", ...], make: function (choices) -> model or a promise } }
function reportsTab(box, list, inputs, state) {
  var run = 0, model = null;
  box.innerHTML = '<div class="rep"><div class="panel rep-list" id="repList" role="group" aria-label="Reports">' + Object.keys(list).map(function (k) { return '<button type="button" data-r="' + k + '"><b>' + esc(list[k].name) + "</b><span>" + esc(list[k].about) + "</span></button>"; }).join("") +
    '</div><div class="rep-out"><div class="panel tools" id="repTools"></div><div id="repOut" aria-live="polite"></div></div></div>';
  state.id = list[state.id] ? state.id : Object.keys(list)[0];
  function draw() {
    var r = list[state.id];
    $("repList").querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.r === state.id); });
    $("repTools").innerHTML = (r.need || []).map(function (k) { return "<label>" + esc(inputs[k].l) + (inputs[k].o ? '<select class="sel" data-in="' + k + '">' + options(inputs[k].o, state[k]) + "</select>" : '<input class="inp" type="' + inputs[k].t + '" data-in="' + k + '" value="' + esc(state[k]) + '" max="' + esc(inputs[k].max || "") + '">') + "</label>"; }).join("") +
      '<span class="gap" style="flex:1"></span><button type="button" class="btn btn-blue" id="repPrint" disabled>Print</button><button type="button" class="btn btn-gold" id="repExcel" disabled>Excel</button>';
    $("repTools").querySelectorAll("[data-in]").forEach(function (i) { i.onchange = function () { if (!i.value) { i.value = state[i.dataset.in]; return; } state[i.dataset.in] = i.value; fill(); }; });
    $("repPrint").onclick = function () { reportPrint(model); }; $("repExcel").onclick = function () { reportExcel(model); };
    fill();
  }
  function fill() {
    var me = ++run; $("repPrint").disabled = $("repExcel").disabled = true;
    var wait = setTimeout(function () { if (me === run && $("repOut")) $("repOut").innerHTML = '<div class="panel empty">Opening the report…</div>'; }, 150);
    Promise.resolve().then(function () { return list[state.id].make(state); }).then(function (m) {
      clearTimeout(wait); if (me !== run || !$("repOut")) return;
      model = m; $("repOut").innerHTML = reportView(m);
      $("repPrint").disabled = $("repExcel").disabled = !m.groups.some(function (g) { return g.rows.length; });
    }).catch(function (e) { clearTimeout(wait); if (me === run && $("repOut")) $("repOut").innerHTML = emptyBox("The report did not open", e.message); });
  }
  $("repList").onclick = function (e) { var b = e.target.closest("[data-r]"); if (b) { state.id = b.dataset.r; draw(); } };
  draw();
}
