/* The Globe: term-wise fee report, the dates of money paid before the portal, corrections, and the bill books from Excel.
   Used by globe_fees.html, which gives D, all, view, cls, place, clsName, HEADS, left, net, live, forWhat, load, openStudent.
   Payments fill Term 1 first, then the next term. Nothing here changes a total: the totals come from the server as before. */
var FeeTerms = (function () {
  var M = Money, esc = M.esc, rs = M.rs, num = M.num, pays = null, run = 0, KEYS = ["tuition", "bus", "hostel"], NAME = { tuition: "School fee", bus: "Bus", hostel: "Hostel", old: "Last year" };
  var small = window.matchMedia("(max-width:900px)");
  small.addEventListener("change", function () { if (window.D && D && tab === "terms") drawList(); });

  function reset() { pays = null; run++; }
  function byStudent(list) { var m = {}; list.forEach(function (p) { (m[p.id] = m[p.id] || []).push(p); }); return m; }
  function get() {
    var mine = ++run;
    return M.api({ action: "getFeeDates" }).then(function (d) { if (mine === run) pays = byStudent(d.pays); return mine === run; });
  }

  /* ---------- the sums ---------- */
  // One kind of fee of one student. x: [fee, concession, paid]. list: payments with a date.
  // Money without a date was paid before the portal, so it fills the terms first.
  function split(x, k, list) {
    var to = net(x), pc = 0, before = 0, got = (list || []).filter(function (p) { return Number(p[k]); }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var terms = D.settings.terms.map(function (t) { pc += t.percent; var upto = Math.round(to * Math.min(pc, 100) / 100), o = { name: t.name, by: t.due, to: upto - before, paid: 0, last: "", dates: [] }; before = upto; return o; });
    var nodate = Math.max(0, x[2] - M.sum(got, k));
    [{ date: "", amount: nodate }].concat(got.map(function (p) { return { date: p.date, amount: Number(p[k]) }; })).forEach(function (p) {
      var a = p.amount; terms.forEach(function (t) { var n = Math.min(a, t.to - t.paid); if (n <= 0) return; t.paid += n; a -= n; if (p.date) { t.last = p.date; t.dates.push([p.date, n]); } else t.nodate = n; });
    });
    terms.forEach(function (t) { t.bal = t.to - t.paid; t.late = t.bal > 0 && t.by < D.today; });
    return { k: k, name: NAME[k], fee: x[0], conc: Math.min(x[0], x[1]), net: to, paid: x[2], bal: Math.max(0, to - x[2]), terms: terms, nodate: nodate };
  }
  function lines(s, list) {
    var l = KEYS.filter(function (k) { return s.heads[k][0] || s.heads[k][2]; }).map(function (k) { var o = split(s.heads[k], k, list); o.due = s.dueBy[k] || 0; return o; }), y = s.heads.old;
    if (y[0]) l.push({ k: "old", name: NAME.old, fee: y[0], conc: 0, net: y[0], paid: y[2], bal: left(s, "old"), due: s.dueBy.old || 0, terms: null, nodate: 0 });
    return l;
  }
  // All kinds of fee of many lines together.
  function add(ls) {
    var o = { name: "Total", terms: D.settings.terms.map(function (t) { return { name: t.name, by: t.due, to: 0, paid: 0, bal: 0, last: "" }; }) };
    ["fee", "conc", "net", "paid", "bal", "due"].forEach(function (k) { o[k] = M.sum(ls, k); });
    ls.forEach(function (l) { (l.terms || []).forEach(function (t, i) { var z = o.terms[i]; z.to += t.to; z.paid += t.paid; z.bal += t.bal; if (t.last > z.last) z.last = t.last; if (t.nodate) z.nodate = 1; if (t.late) z.late = true; }); });
    return o;
  }
  // Paid for the whole year. School and hostel fee still show their 3 terms; only the bus, often paid at joining, is one line (one).
  function full(l) { return !!l.terms && l.net > 0 && !l.bal; }
  function one(l) { return l.k === "bus" && full(l); }
  function lastOf(l) { return l.terms.reduce(function (d, t) { return t.last > d ? t.last : d; }, ""); }
  function label(l) { return l.name + (!l.sum && full(l) ? '<span class="tm-ok">Fully paid</span>' : ""); }
  function when(t) { return t.last ? M.day(t.last) : t.paid ? "No date" : ""; }
  function termHead(t, i) { return t.name + ", " + D.settings.terms[i].percent + "%, by " + M.day(t.by || t.due).slice(0, 6); }

  /* ---------- on the screen ---------- */
  function draw() {
    if (!pays) {
      $("out").innerHTML = '<div class="list"><div class="none">Opening the payments…</div></div>';
      get().then(function (ok) { if (ok && tab === "terms") drawList(); }).catch(function (e) { if (tab === "terms") $("out").innerHTML = '<div class="list">' + M.empty("The payments did not open", e.message, '<button type="button" class="btn btn-blue" onclick="drawList()">Try again</button>') + "</div>"; });
      return;
    }
    var rows = view.map(function (s) { return { s: s, l: lines(s, pays[s.id]) }; }), tot = add([].concat.apply([], rows.map(function (r) { return r.l; }))), no = M.sum([].concat.apply([], rows.map(function (r) { return r.l; })), "nodate");
    $("out").innerHTML = '<p class="tm-say">Payments fill Term 1 first, then the next term.' + (no ? " " + rs(no) + " was paid before the portal and has no date yet." : "") + "</p>" + (small.matches ? cards(rows, tot) : table(rows, tot));
  }
  function cells(l) {
    return '<td class="r n">' + num(l.fee) + '</td><td class="r n">' + num(l.conc) + '</td><td class="r n b">' + num(l.net) + "</td>" +
      (l.terms ? l.terms.map(function (t) { return '<td class="r n t1c">' + num(t.to) + '</td><td class="r n">' + num(t.paid) + (t.paid ? '<span class="dt' + (t.last ? "" : " nd") + '">' + when(t) + "</span>" : "") + '</td><td class="r n' + (t.late ? " over" : "") + '">' + num(t.bal) + "</td>"; }).join("") : '<td class="t1c" colspan="' + D.settings.terms.length * 3 + '"></td>') +
      '<td class="r n b t1c">' + num(l.paid) + '</td><td class="r n b">' + num(l.bal) + '</td><td class="r n' + (l.due ? " over" : "") + '">' + num(l.due) + "</td>";
  }
  function table(rows, tot) {
    var T = D.settings.terms, h2 = T.map(function () { return '<th class="r t1c">To pay</th><th class="r">Paid<br>last date</th><th class="r">Balance</th>'; }).join("");
    return '<div class="list wide tm"><table><thead><tr><th rowspan="2">Student</th><th rowspan="2">For</th><th class="r" rowspan="2">Total fee</th><th class="r" rowspan="2">Conces&shy;sion</th><th class="r" rowspan="2">Net fee</th>' + T.map(function (t, i) { return '<th colspan="3" class="t1c">' + esc(termHead(t, i)) + "</th>"; }).join("") + '<th class="r t1c" rowspan="2">Total paid</th><th class="r" rowspan="2">Total balance</th><th class="r" rowspan="2">Due now</th><th class="r" rowspan="2">Books, uniform paid</th></tr><tr>' + h2 + "</tr></thead>" +
      '<tbody class="tm-tot"><tr><td>Total</td><td>' + view.length + (view.length === 1 ? " student" : " students") + "</td>" + cells(Object.assign({}, tot, { terms: tot.terms.map(function (t) { return Object.assign({}, t, { last: "", late: false, nodate: 0 }); }) })).replace(/<span class="dt.*?<\/span>/g, "") + '<td class="r n">' + num(M.sum(view, "kits")) + "</td></tr></tbody>" +
      rows.map(function (r) {
        var s = r.s, l = r.l, all1 = l.length > 1 ? l.concat(Object.assign(add(l), { sum: true })) : l, n = Math.max(1, all1.length);
        var who = '<td rowspan="' + n + '" class="tm-who"><button type="button" class="who"><span><b>' + esc(s.name) + "</b><small>" + esc(place(s)) + (s.stay === "RESIDENTIAL" ? ", hosteler" : "") + "</small>" + (mark(s) ? '<span class="mark">' + esc(mark(s)) + "</span>" : "") + "</span></button></td>", kit = '<td class="r n" rowspan="' + n + '">' + num(s.kits) + "</td>";
        return "<tbody>" + (l.length ? all1.map(function (x, i) { return '<tr data-id="' + s.id + '"' + (x.sum ? ' class="tm-sum"' : "") + ">" + (i ? "" : who) + "<td>" + label(x) + "</td>" + cells(x) + (i ? "" : kit) + "</tr>"; }).join("") : '<tr data-id="' + s.id + '">' + who + '<td colspan="' + (7 + T.length * 3) + '">No fee is entered yet</td>' + kit + "</tr>") + "</tbody>";
      }).join("") + "</table></div>";
  }
  function little(l) {      // the terms of one kind of fee, small enough for a phone
    if (!l.terms) return '<h4>Last year\'s balance</h4><p class="tm-line">Amount ' + rs(l.fee) + ", paid " + rs(l.paid) + ", balance " + rs(l.bal) + "</p>";
    if (one(l)) return "<h4>" + l.name + '<span class="pill ok">Fully paid</span></h4><p class="tm-line">' + rs(l.paid) + (lastOf(l) ? ", last paid on " + M.day(lastOf(l)) : ", date not entered") + (l.conc ? ". Fee " + rs(l.fee) + " less " + rs(l.conc) : "") + "</p>";
    return "<h4>" + l.name + (full(l) ? '<span class="pill ok">Fully paid</span>' : "") + "<small>" + rs(l.fee) + (l.conc ? " less " + rs(l.conc) + " = " + rs(l.net) : "") + '</small></h4><table class="acc tm-l"><thead><tr><th></th><th>To pay</th><th>Paid</th><th>Balance</th></tr></thead><tbody>' + l.terms.map(function (t) {
      return "<tr><td>" + esc(t.name) + '<span class="sub2">by ' + M.day(t.by).slice(0, 6) + "</span></td><td>" + num(t.to) + "</td><td>" + num(t.paid) + (t.paid ? '<span class="sub2">' + when(t) + "</span>" : "") + '</td><td class="' + (t.late ? "over" : "") + '">' + num(t.bal) + "</td></tr>";
    }).join("") + "</tbody></table>";
  }
  function cards(rows, tot) {
    var line = function (a, b, c) { return "<span>" + a + "<b" + (c ? ' class="over"' : "") + ">" + rs(b) + "</b></span>"; };
    return '<div class="tm-card tm-all"><div class="tm-h"><b>Total</b><span>' + view.length + " students</span></div>" + '<table class="acc tm-l"><thead><tr><th></th><th>To pay</th><th>Paid</th><th>Balance</th></tr></thead><tbody>' + tot.terms.map(function (t) { return "<tr><td>" + esc(t.name) + "</td><td>" + num(t.to) + "</td><td>" + num(t.paid) + "</td><td>" + num(t.bal) + "</td></tr>"; }).join("") + '</tbody></table><div class="tm-f">' + line("Paid", tot.paid) + line("Balance", tot.bal) + line("Due now", tot.due, tot.due) + "</div></div>" +
      rows.map(function (r) { var s = r.s; return '<div class="tm-card" data-id="' + s.id + '"><div class="tm-h"><button type="button" class="who"><b>' + esc(s.name) + "</b></button><span>" + esc(place(s)) + "</span></div>" + (r.l.map(little).join("") || '<p class="tm-line">No fee is entered yet</p>') + '<div class="tm-f">' + line("Paid", s.paid) + line("Balance", s.balance) + line("Due now", s.due, s.due) + (s.kits ? line("Books, uniform", s.kits) : "") + "</div></div>"; }).join("");
  }

  /* ---------- paper and Excel ---------- */
  var A3 = "<style>@page{size:A3 landscape;margin:8mm}</style>";
  function ready(then) { if (pays) return then(); get().then(function (ok) { if (ok) then(); }).catch(function (e) { M.toast(e.message); }); }
  // name: the file name when it is saved as PDF. In the portal this page is inside the main window, and the browser takes
  // the title of the main window. That title comes back after the print.
  var mainTitle = null;
  function paper(html, name) {
    name = name.replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").replace(/[. ]+$/, "").trim();
    try {
      if (window.top !== window) {
        var main = window.top.document, back = function () { if (mainTitle !== null) main.title = mainTitle; mainTitle = null; };
        if (mainTitle === null) mainTitle = main.title;
        main.title = name; window.addEventListener("afterprint", back, { once: true }); window.addEventListener("pagehide", back, { once: true });
      }
    } catch (e) { }
    M.paper(html, name);
  }
  function print() {
    if (!view.length) return M.toast("Nothing to print");
    ready(function () {
      var T = D.settings.terms, groups = D.order.map(function (c) { return [c, view.filter(function (s) { return s.className === c; })]; }).filter(function (g) { return g[1].length; });
      var th = function (t, x) { return "<th" + (x || "") + ">" + t + "</th>"; }, r = ' class="r"', r2 = ' rowspan="2" class="r"';
      var td = function (l, foot) { var c = function (v) { return '<td class="r n">' + num(v) + "</td>"; }; return c(l.fee) + c(l.conc) + c(l.net) + (l.terms ? l.terms.map(function (t) { return c(t.to) + c(t.paid) + "<td>" + (foot ? "" : when(t)) + '</td><td class="r n' + (t.late && !foot ? " late" : "") + '">' + num(t.bal) + "</td>"; }).join("") : '<td colspan="' + T.length * 4 + '"></td>') + c(l.paid) + c(l.bal) + c(l.due); };
      paper(A3 + groups.map(function (g) {
        var i = 0, every = [], body = g[1].map(function (s) {
          var l = lines(s, pays[s.id]); every = every.concat(l); var a = l.length > 1 ? l.concat(Object.assign(add(l), { sum: 1 })) : l, n = Math.max(1, a.length), first = '<td class="r n" rowspan="' + n + '">' + ++i + '</td><td rowspan="' + n + '"><b>' + esc(s.name) + "</b><br>" + esc(place(s)) + (s.stay === "RESIDENTIAL" ? ", hosteler" : "") + (mark(s) ? "<br>" + esc(mark(s)) : "") + "</td>", kit = '<td class="r n" rowspan="' + n + '">' + num(s.kits) + "</td>";
          return "<tbody>" + (a.length ? a.map(function (x, k) { return "<tr" + (x.sum ? ' class="sm"' : "") + ">" + (k ? "" : first) + "<td>" + label(x) + "</td>" + td(x) + (k ? "" : kit) + "</tr>"; }).join("") : "<tr>" + first + '<td colspan="' + (7 + T.length * 4) + '">No fee is entered yet</td>' + kit + "</tr>") + "</tbody>";
        }).join(""), tot = add(every);
        return '<section class="sheet">' + M.head("Term-wise fees, " + clsName(g[0]), yearName()) + M.counts([["Students", g[1].length], ["Net fee", rs(tot.net)], ["Paid", rs(tot.paid)], ["Balance", rs(tot.bal)], ["Due now", rs(tot.due)], ["As on", M.day(D.today)]]) +
          '<table class="pr-t tm-p"><thead><tr>' + th("No.", r2) + th("Student", ' rowspan="2"') + th("For", ' rowspan="2"') + ["Total fee", "Concession", "Net fee"].map(function (x) { return th(x, r2); }).join("") + T.map(function (t, k) { return th(esc(termHead(t, k)), ' colspan="4"'); }).join("") + ["Total paid", "Total balance", "Due now", "Books, uniform paid"].map(function (x) { return th(x, r2); }).join("") + "</tr><tr>" + T.map(function () { return th("To pay", r) + th("Paid", r) + th("Last paid on") + th("Balance", r); }).join("") + "</tr></thead>" + body +
          '<tbody><tr class="t"><td></td><td>Total</td><td></td>' + td(tot, 1) + '<td class="r n">' + num(M.sum(g[1], "kits")) + '</td></tr></tbody></table><p>Payments fill Term 1 first, then the next term. "No date": paid before the portal, the date is not entered.</p><div class="pr-sign"><span>Accounts</span><span>Principal</span></div></section>';
      }).join(""), "Term-wise fees " + (cls ? clsName(cls) : "all classes") + " " + yearName());
    });
  }
  function excel() {
    if (!view.length) return M.toast("Nothing to put in Excel");
    ready(function () {
      var rows = view.map(function (s) { return [s, lines(s, pays[s.id])]; }), use = KEYS.concat("old").filter(function (k) { return rows.some(function (r) { return r[1].some(function (l) { return l.k === k; }); }); });
      M.excel({ "Term-wise fees": withTotal(rows.map(function (r) {
        var s = r[0], o = { "Student ID": s.id, "Student name": s.name, "Class": place(s), "Day scholar or hosteler": stayText(s) };
        use.forEach(function (k) {
          var l = r[1].find(function (x) { return x.k === k; }), n = NAME[k] + ", ", v = function (x) { return l ? x : 0; };
          o[n + "total"] = v(l && l.fee); if (k !== "old") { o[n + "concession"] = v(l && l.conc); o[n + "net"] = v(l && l.net); D.settings.terms.forEach(function (t, i) { var q = l && l.terms[i], m = n + t.name + " "; o[m + "to pay"] = q ? q.to : 0; o[m + "paid"] = q ? q.paid : 0; o[m + "last paid on"] = q ? when(q) : ""; o[m + "balance"] = q ? q.bal : 0; }); }
          o[n + "paid"] = v(l && l.paid); o[n + "balance"] = v(l && l.bal);
        });
        o["Books paid"] = s.items.books; o["Uniform paid"] = s.items.uniform; o["Books and uniform paid together"] = s.items.kit;
        o["Total paid"] = s.paid; o["Total balance"] = s.balance; o["Due now"] = s.due; return o;
      }), "Student name") }, "Globe_Term_Fees_" + (cls ? clsName(cls).replace(/ /g, "_") + "_" : "") + D.today);
    });
  }

  /* ---------- one student ---------- */
  function flat(list, old) {      // receipts and old bills together, the newest first
    return list.map(function (r) { return { r: r, date: r.date, no: r.no, text: forWhat(r), mode: r.mode, ref: r.refNo, amount: r.total, off: !live(r) }; })
      .concat(old.map(function (o) { return { o: o, date: o.date, no: o.billNo || "No bill no.", text: NAME[o.head] + ", old bill", mode: o.mode, ref: o.refNo, amount: o.amount, off: !live(o) }; })).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  }
  function dated(list, old) { return list.filter(live).concat(old.filter(live).map(function (o) { var p = { date: o.date }; p[o.head] = o.amount; return p; })); }
  function rests(s, old) { return KEYS.map(function (k) { return [k, (Number(s.acc[k + "Before"]) || 0) - M.sum(old.filter(function (o) { return live(o) && o.head === k; }), "amount")]; }).filter(function (x) { return x[1] > 0; }); }
  function student(s, d) {
    var old = d.old || [], f = flat(d.receipts, old), rest = rests(s, old), l = lines(s, dated(d.receipts, old));
    $("termBox").innerHTML = (l.length ? '<div class="tm-one">' + l.map(little).join("") + "</div>" : "") + rest.map(function (x) { return '<div class="tm-rest"><span><b>' + rs(x[1]) + "</b> " + NAME[x[0]].toLowerCase() + ' was paid before the portal. The date is not entered.</span><button type="button" class="btn btn-blue btn-sm" data-add="' + x[0] + '">Add date</button></div>'; }).join("");
    $("hist").innerHTML = (f.map(function (x, i) { return '<button type="button" class="ln' + (x.off ? " off" : "") + '" data-i="' + i + '"><b>' + M.day(x.date) + '</b><span class="n">' + rs(x.amount) + "</span><small>" + esc(x.no) + ", " + esc(x.text) + "</small><small>" + (x.off ? "Cancelled" : x.mode ? M.mode(x.mode) : "") + "</small></button>"; }).join("") || '<p class="hint">' + (rest.length ? "No payment has a date yet." : "No payments yet.") + "</p>");
    $("termBox").onclick = $("hist").onclick = function (e) {
      var a = e.target.closest("[data-add]"), b = e.target.closest("[data-i]");
      if (a) return addDate(s, a.dataset.add, rest.find(function (x) { return x[0] === a.dataset.add; })[1]);
      if (b) { var x = f[b.dataset.i]; if (x.r) showReceipt(x.r); else oldBill(s, x.o); }
    };
  }
  function again(id) { return load(true).then(function () { if ($("side").open && openId === id) openStudent(id); }); }
  function modes(on) { return M.seg("tmMode", (on === undefined ? [] : [["", "Not known"]]).concat(D.modes.map(function (m) { return [m, M.mode(m)]; })), on || ""); }
  function field(id, label, v, more) { return "<label>" + label + '<input class="inp" id="' + id + '" value="' + esc(v) + '" ' + (more || 'maxlength="60" autocomplete="off"') + "></label>"; }
  function dateField(v) { return field("tmDate", "Date of payment", v, 'type="date" min="' + D.year + '-01-01" max="' + D.today + '"'); }
  function money(id, label, v) { return field(id, label, v || "", 'inputmode="numeric" autocomplete="off"'); }
  function foot(btn) { return '<p class="bad-txt" id="tmSay" role="alert"></p><div class="pop-foot"><button type="button" class="btn btn-white" data-close>Go back</button><button type="button" class="btn btn-gold" id="tmGo">' + btn + "</button></div>"; }
  function oldFields(o) { return '<div class="f">' + dateField(o.date || "") + money("tmAmt", "Amount", o.amount) + field("tmBill", "Bill number", o.billNo || "", 'maxlength="30" autocomplete="off"') + field("tmRef", "Reference, optional", o.refNo || "") + '</div><p class="fl" style="margin:14px 0 6px">Paid by</p>' + modes(o.mode || ""); }
  function typed(d) { return { date: $("tmDate").value, amount: M.val($("tmAmt").value), billNo: $("tmBill").value, refNo: $("tmRef").value, mode: M.picked(d, "tmMode") }; }

  function addDate(s, head, rest) {
    var key = M.key(), d = M.open("ask", M.popTop("Add the date of a payment") + '<p style="margin-bottom:14px">' + esc(s.name) + ", " + NAME[head].toLowerCase() + ". " + rs(rest) + " has no date. If it was paid in parts, type one part now and the next part after it. The balance does not change.</p>" + oldFields({ amount: rest }) + foot("Save date"));
    $("tmGo").onclick = function () { M.save(this, $("tmSay"), function () { return M.api(Object.assign(typed(d), { action: "saveOldDate", requestKey: key, studentId: s.id, head: head })); }).then(function () { d.close(); M.toast("Date saved"); again(s.id); }, function () {}); };
  }
  function history(r) {
    if (!r.history) return ""; return '<div class="tm-hist"><h4>Corrections</h4>' + String(r.history).split("\n").map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("") + "</div>";
  }
  function oldBill(s, o) {
    var on = live(o), f = [["Student", s.name], ["For", NAME[o.head]], ["Date", M.day(o.date)], ["Amount", rs(o.amount)], ["Bill number", o.billNo || "Not entered"], ["Paid by", (o.mode ? M.mode(o.mode) : "Not known") + (o.refNo ? ", " + o.refNo : "")], ["Entered by", o.by + ", " + M.day(o.at)]].concat(on ? [] : [["Cancelled", o.cancelledBy + ", " + M.day(o.cancelledAt) + ". " + o.cancelReason]]);
    var d = M.open("recBox", M.popTop("Old bill, before the portal") + '<dl class="tm-dl">' + f.map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + "</dl>" + history(o) + '<div class="pop-foot">' + (on && D.can.settings ? '<button type="button" class="btn btn-white" id="obOff">Cancel payment</button><button type="button" class="btn btn-blue" id="obFix">Correct</button>' : '<button type="button" class="btn btn-white" data-close>Close</button>') + "</div>");
    if (!$("obFix")) return; var rev = String(o.history || "").length;
    $("obFix").onclick = function () {
      var a = M.open("ask", M.popTop("Correct old bill") + oldFields(o) + field("tmWhy", "Reason", "", 'maxlength="200"').replace("<label>", '<label class="fl" style="margin-top:14px">').replace('class="inp"', 'class="inp" style="display:block;width:100%;margin-top:5px"') + foot("Save correction"));
      $("tmGo").onclick = function () { M.save(this, $("tmSay"), function () { return M.api(Object.assign(typed(a), { action: "correctOldDate", id: o.id, rev: rev, reason: $("tmWhy").value })); }).then(function () { a.close(); d.close(); M.toast("Corrected. The old value is kept."); again(s.id); }, function () {}); };
    };
    $("obOff").onclick = function () {
      var a = M.open("ask", M.popTop("Cancel payment") + "<p>" + rs(o.amount) + ", " + M.day(o.date) + '. It stays in the list as cancelled.</p><div class="tm-pick"><label><input type="radio" name="tmAway" value="no"><span><b>Only the date is wrong</b>The money was paid. It stays in Paid, without a date.</span></label><label><input type="radio" name="tmAway" value="yes"><span><b>This money was not paid</b>' + rs(o.amount) + " goes out of Paid, and the balance goes up.</span></label></div>" + '<label class="fl" style="margin-top:14px">Reason<input class="inp" id="tmWhy" style="display:block;width:100%;margin-top:5px" maxlength="200"></label>' + foot("Cancel payment"));
      $("tmGo").onclick = function () { var w = M.picked(a, "tmAway"); M.save(this, $("tmSay"), function () { return M.api({ action: "cancelOldDate", id: o.id, rev: rev, reason: $("tmWhy").value, takeAway: w ? w === "yes" : undefined }); }).then(function () { a.close(); d.close(); M.toast("Payment cancelled"); again(s.id); }, function () {}); };
    };
  }
  function correct(r, done) {
    var s = all.find(function (x) { return x.id === r.studentId; }), show = HEADS.filter(function (h) { return r[h[0]] || (s && s.heads[h[0]][0]); });
    var d = M.open("ask", M.popTop("Correct receipt " + r.no) + '<p style="margin-bottom:14px">' + esc(r.studentName) + '. The receipt number stays, and the old values are kept. If it belongs to another student, cancel it and enter it again.</p><div class="f">' + dateField(r.date) + show.map(function (h) { return money("tm_" + h[0], h[1], r[h[0]]); }).join("") + (r.other ? money("tm_other", r.otherName, r.other) : "") + field("tmRef", "Reference or cheque number", r.refNo) + field("tmBy", "Paid by (name)", r.paidBy, 'maxlength="80"') + field("tmNote", "Note", r.remarks, 'maxlength="200"') + '</div><p class="fl" style="margin:14px 0 6px">Paid by</p>' + M.seg("tmMode", D.modes.map(function (m) { return [m, M.mode(m)]; }), r.mode) + '<label class="fl" style="margin-top:14px">Reason for the correction<input class="inp" id="tmWhy" style="display:block;width:100%;margin-top:5px" maxlength="200"></label>' + foot("Save correction"));
    $("tmGo").onclick = function () {
      var am = {}; HEADS.forEach(function (h) { am[h[0]] = $("tm_" + h[0]) ? M.val($("tm_" + h[0]).value) : r[h[0]]; }); am.other = $("tm_other") ? M.val($("tm_other").value) : "";
      M.save(this, $("tmSay"), function () { return M.api({ action: "correctReceipt", receiptNo: r.no, rev: String(r.history || "").length, date: $("tmDate").value, mode: M.picked(d, "tmMode"), refNo: $("tmRef").value, paidBy: $("tmBy").value, remarks: $("tmNote").value, otherName: r.otherName, amounts: am, reason: $("tmWhy").value }); })
        .then(function (x) { d.close(); M.toast("Receipt " + r.no + " corrected"); done(x.receipt); again(openId); }, function () {});
    };
  }
  // The student's paper for the parent, one A4 page. The payments add up to Paid; books and other extra payments stand apart.
  // No page margin: then the browser does not print its own header and web address.
  function statement(s, list, old, sign) {
    var l = lines(s, dated(list, old)), tm = add(l), rows = [], next = null, line = function (d, no, k, m, ref, a) { return { date: d, no: no, k: k, how: (m ? M.mode(m) : "") + (ref ? (m ? ", " : "") + ref : ""), amount: a }; };
    l.forEach(function (x) {
      if (one(x)) return rows.push([x.name, "Fully paid", "", num(x.net), num(x.paid), lastOf(x) ? M.day(lastOf(x)) : "Date not entered", "0"]);
      (x.terms || []).forEach(function (t, i) { rows.push([i ? "" : x.name, t.name, M.day(t.by), num(t.to), num(t.paid), t.dates.map(function (p) { return M.day(p[0]) + (t.dates.length > 1 || t.nodate ? " (" + num(p[1]) + ")" : ""); }).concat(t.nodate ? ["Date not entered" + (t.dates.length ? " (" + num(t.nodate) + ")" : "")] : []).join(", "), num(t.bal)]); }); });
    tm.terms.forEach(function (t) { if (!next && t.bal && t.by >= D.today) next = t; });
    var pay = old.filter(live).map(function (o) { return line(o.date, o.billNo, NAME[o.head], o.mode, o.refNo, o.amount); }), extra = paidItems(s).map(function (x) { return [x[0], num(x[1])]; }), more = {}, ex = s.kits;
    list.forEach(function (r) {
      var a = r.total - (Number(r.other) || 0); if (a) pay.push(line(r.date, r.no, KEYS.concat("old").filter(function (k) { return Number(r[k]); }).map(function (k) { return NAME[k]; }).join(", "), r.mode, r.refNo, a));
      if (Number(r.other) && !/BOOK|UNIFORM/i.test(r.otherName)) { more[r.otherName] = (more[r.otherName] || 0) + Number(r.other); ex += Number(r.other); }
    });
    Object.keys(more).forEach(function (k) { extra.push([k, num(more[k])]); });
    pay.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var got = rests(s, old).map(function (x) { return ["Paid before, date not entered", "", NAME[x[0]], "", num(x[1])]; }).concat(pay.map(function (x) { return [M.day(x.date), x.no, x.k, x.how, num(x.amount)]; })), box = function (t, v, c) { return '<div class="' + (c || "") + '"><span>' + t + "</span><b>" + v + "</b></div>"; };
    paper('<style>@page{size:A4;margin:0}</style><section class="sheet tm-st">' + M.head("Fee statement", yearName(), s.wing === "COLLEGE" ? "COLLEGE" : "GLOBE SCHOOL") +
      M.counts([["Student", s.name], ["Class", place(s)], ["Father", s.father], ["Student ID", s.id]].concat(s.admissionNo ? [["Adm. no.", s.admissionNo]] : [], s.stay ? [["Type", GlobeStay.name(s.stay)]] : [])) +
      '<div class="pr-h">Fee for the year</div>' + M.table([["For"], ["Fee", 1], ["Concession", 1], ["Net fee", 1], ["Paid", 1], ["Balance", 1]], l.map(function (x) { return [x.name, num(x.fee), num(x.conc), num(x.net), num(x.paid), num(x.bal)]; }), ["Total", num(s.fee), num(s.conc), num(s.net), num(s.paid), num(s.balance)]) +
      (rows.length ? '<div class="pr-h">Term by term</div>' + M.table([["For"], ["Term"], ["Last day to pay"], ["To pay", 1], ["Paid", 1], ["Date paid"], ["Balance", 1]], rows, ["Total", "", "", num(M.sum(tm.terms, "to")), num(M.sum(tm.terms, "paid")), "", num(M.sum(tm.terms, "bal"))]) : "") +
      '<div class="pr-h">Payments</div>' + (got.length ? M.table([["Date"], ["Receipt or bill"], ["For"], ["Paid by"], ["Amount", 1]], got, ["Total paid", "", "", "", num(M.sum(pay, "amount") + M.sum(rests(s, old), 1))]) : "<p>No payment yet.</p>") +
      (extra.length ? '<div class="pr-h">Books, uniform and other payments, not part of the fee above</div>' + M.table([["For"], ["Paid", 1]], extra, ["Total", num(ex)]) : "") +
      '<div class="tm-end">' + box("Total paid", rs(s.paid)) + box("Total balance", rs(s.balance)) + box("Due now", rs(s.due), s.due ? "due" : "") + (next ? box("Next: " + esc(next.name) + ", by " + M.day(next.by), rs(next.bal)) : "") + '</div><div class="pr-sign"><span>Accounts</span>' + (sign || "<span>Principal</span>") + "</div></section>", s.id + " " + s.name);
  }

  /* ---------- old bills between two dates, on the Receipts tab ---------- */
  function who(o) { return all.find(function (s) { return s.id === o.studentId; }) || { name: o.studentId, id: "" }; }
  function cl(o) { var s = who(o); return s.id ? place(s) : ""; }
  function sorted(old) { return old.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); }
  function oldList(old) {
    if (!old.length) return "";
    return '<h2 class="tm-t">Old bills, before the portal <b>' + rs(M.sum(old, "amount")) + '</b></h2><div class="list cards"><table><thead><tr><th>Bill</th><th>Student</th><th>Class</th><th class="c-opt">For</th><th>Paid by</th><th class="r">Amount</th></tr></thead><tbody>' + sorted(old).map(function (o) {
      return '<tr data-id="' + who(o).id + '"><td><b class="t1">' + esc(o.billNo || "No bill no.") + '</b><span class="sub2">' + M.day(o.date) + '</span></td><td class="c-full" style="order:1">' + esc(who(o).name) + '</td><td class="c-hide">' + esc(cl(o)) + '</td><td class="c-opt c-hide">' + NAME[o.head] + '</td><td class="c-hide">' + (o.mode ? M.mode(o.mode) : "") + '</td><td class="r n"><b class="t1">' + rs(o.amount) + "</b></td></tr>";
    }).join("") + "</tbody></table></div>";
  }
  function oldPaper(old) {
    return !old.length ? "" : '<div class="pr-h">Old bills, before the portal. Not in the total above.</div>' + M.table([["Bill"], ["Date"], ["Student"], ["Class"], ["For"], ["Paid by"], ["Amount", 1]], sorted(old).reverse().map(function (o) { return [o.billNo, M.day(o.date), who(o).name, cl(o), NAME[o.head], (o.mode ? M.mode(o.mode) : "") + (o.refNo ? ", " + o.refNo : ""), num(o.amount)]; }), ["Total", "", "", "", "", "", num(M.sum(old, "amount"))]);
  }
  function oldExcel(old) { return sorted(old).reverse().map(function (o) { return { "Bill": o.billNo, "Date": M.day(o.date), "Student name": who(o).name, "Student ID": o.studentId, "Class": cl(o), "For": NAME[o.head], "Amount": o.amount, "Paid by": o.mode ? M.mode(o.mode) : "", "Reference": o.refNo }; }); }

  /* ---------- the bill books from Excel ---------- */
  var fillHtml = '<details class="sf-more"><summary>Dates of old payments, from the bill books</summary><p class="hint">Columns: Student ID, Bill number, Date, For, Amount, Paid by, Reference. It only gives dates to money that is already in Paid. No total changes, and choosing the same file again adds nothing.</p><label class="drop"><input type="file" id="billFile" accept=".xlsx,.xls"><b>Choose the bill book file</b><span>It is checked first. Nothing is saved until you press Save.</span></label><div id="billOut" aria-live="polite"></div></details>';
  var COL = [["Student ID", "studentId"], ["Bill number", "billNo"], ["Date", "date"], ["For", "head"], ["Amount", "amount"], ["Paid by", "mode"], ["Reference", "refNo"]];
  function iso(v) {      // 2026-07-05, 5/7/2026 or a real Excel date
    if (typeof v === "number") return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
    var t = String(v).trim(), m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(t); return m ? m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2) : t;
  }
  function fillReady() {
    $("billFile").onchange = function () {
      var f = this.files[0], out = $("billOut"); this.value = ""; if (!f) return; if (!window.XLSX) return M.toast("Excel needs the internet. Try again."); out.innerHTML = "<h3>Checking…</h3>";
      f.arrayBuffer().then(function (b) {
        var wb = XLSX.read(b, { type: "array" }), raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "", blankrows: true }), at = raw.findIndex(function (r) { return r.some(function (c) { return String(c).trim() === "Student ID"; }); });
        if (at < 0) throw new Error("This file has no Student ID column.");
        var idx = COL.map(function (c) { return raw[at].findIndex(function (h) { return String(h).trim() === c[0]; }); }), lost = COL.slice(0, 5).filter(function (c, i) { return idx[i] < 0; });
        if (lost.length) throw new Error("This column is missing: " + lost.map(function (c) { return c[0]; }).join(", "));
        var rows = raw.slice(at + 1).map(function (r, i) { var o = { row: at + 2 + i }; COL.forEach(function (c, k) { var v = idx[k] < 0 ? "" : r[idx[k]]; o[c[1]] = c[1] === "date" ? iso(v) : String(v).trim(); }); return o; }).filter(function (o) { return o.studentId || o.amount; });
        return M.api({ action: "importOldBills", dryRun: true, rows: rows }).then(function (d) {
          var L = d.left, nm = function (x) { var s = all.find(function (y) { return y.id === x.studentId; }); return s ? s.name + ", " + place(s) : x.studentId || "No Student ID"; };
          out.innerHTML = "<h3>" + d.bills + " payments are ready, for " + d.students + (d.students === 1 ? " student" : " students") + "</h3>" + (d.bills ? "<p>" + KEYS.filter(function (k) { return d.sum[k]; }).map(function (k) { return NAME[k] + " <b>" + rs(d.sum[k]) + "</b>"; }).join(", ") + ". Paid and balance stay as they are.</p>" : "") + (d.same ? "<p>" + d.same + " bills are already saved.</p>" : "") +
            (L.length ? '<details class="sf-box" open><summary><b>' + L.length + "</b> students are left out, " + rs(M.sum(L, "amount")) + '</summary><p class="hint">Nothing changes for them. Correct the file and choose it again, or add the dates by hand.</p><ul>' + L.map(function (x) { return "<li><div><b>" + esc(nm(x)) + "</b><small>" + esc((NAME[x.head] || x.head) + ": " + x.error) + "</small></div></li>"; }).join("") + "</ul></details>" : "") +
            '<p class="bad-txt" id="billSay" role="alert"></p><div class="pop-foot"><button type="button" class="btn btn-white" data-close>Go back</button>' + (L.length ? '<button type="button" class="btn btn-white" id="billList">Excel of those left out</button>' : "") + '<button type="button" class="btn btn-gold" id="billSave"' + (d.bills ? "" : " disabled") + ">Save " + d.bills + " payments</button></div>";
          if ($("billList")) $("billList").onclick = function () { M.excel({ "Left out": L.map(function (x) { return { "Student ID": x.studentId, "Student": nm(x), "For": NAME[x.head] || x.head, "Amount of the bills": x.amount, "Rows in the file": x.rows.join(", "), "Why": x.error }; }) }, "Globe_Bills_Left_Out"); };
          $("billSave").onclick = function () { M.save(this, $("billSay"), function () { return M.api({ action: "importOldBills", rows: rows, expect: d.bills }); }).then(function (r) { $("setBox").close(); M.toast(r.bills + " payments saved with their dates"); load(true); }, function () {}); };
        });
      }).catch(function (e) { out.innerHTML = '<h3 class="bad-txt">' + esc(e.message) + "</h3>"; });
    };
  }
  return { reset: reset, draw: draw, print: print, excel: excel, student: student, statement: statement, history: history, correct: correct, oldList: oldList, oldPaper: oldPaper, oldExcel: oldExcel, fillHtml: fillHtml, fillReady: fillReady, split: split };
})();
