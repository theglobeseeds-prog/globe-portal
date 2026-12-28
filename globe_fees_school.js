/* The Globe: reads the school's own fee files (one sheet for each class, and the two Inter files) in Admin's browser.
   The files have names only, no Student ID. A student is taken only when the name is the same in the same class;
   every other name is listed, and Admin chooses the student or leaves it out. Nothing is saved before "Save".
   Used by openFill() of globe_fees.html, which gives D, all, place, clsName and load. */
var SchoolFees = (function () {
  var REASON = "As in the school's fee list", M = Money, esc = M.esc, rs = M.rs;
  var ROMAN = " I II III IV V VI VII VIII IX X".split(" "), SECTION = { O: "Orchid", T: "Tulip", P: "Pearls", R: "Ruby", CO: "CO" };
  var hasCO = false;      // the file has a sheet named CO, so P in it is really Pearls
  var rows, notes, sheets, tuition, box, run = 0, told = false;      // told: Save was pressed once while names were still open

  function up(v) { return String(v == null ? "" : v).trim().replace(/\s+/g, " ").toUpperCase(); }
  function letters(n) { return up(n).replace(/[^A-Z]/g, ""); }
  function words(n) { return (up(n).match(/[A-Z]+/g) || []).sort().join(""); }      // the same words in another order
  // An empty cell is 0. Anything that is not a whole number of rupees is null.
  function money(v) { var s = up(v).replace(/[₹,\s]/g, ""); return s === "" ? 0 : /^\d+(\.0+)?$/.test(s) && Number(s) <= 1e7 ? Number(s) : null; }

  /* ---------- reading ---------- */
  function classOf(sheet) {
    var m = /^(NUR|NURSERY|LKG|UKG|10|[1-9])(?:\s*(CO|[A-Z])(\d?))?$/.exec(up(sheet)); if (!m) return null;
    if (m[1] === "6" && m[2] === "R" && m[3]) return { cls: "VI", sec: m[3] === "1" ? "Pearls" : "Ruby" };      // the school's older letters, see Sections.gs
    if (/^[6-9]$/.test(m[1]) && m[2] === "P" && !hasCO) return { cls: ROMAN[m[1]], sec: "CO" };
    return { cls: m[1].slice(0, 3) === "NUR" ? "NURSERY" : ROMAN[m[1]] || m[1], sec: SECTION[m[2]] || "" };
  }
  // Which column is what. The school's sheets repeat PAID and BALANCE, so they are looked for after the heading they belong to.
  function columns(h) {
    var at = function (names, from) { for (var i = from || 0; i < h.length; i++) if (names.indexOf(h[i]) !== -1) return i; return -1; }, c = { name: at(["STUDENT NAME", "NAME OF THE STUDENT"]) };
    if (c.name < 0 || h.some(function (x) { return /AADHA/.test(x); })) return null;      // a details sheet, not a fee sheet
    c.no = at(["S.NO", "S NO.", "S NO", "S.NO."]); c.books = at(["BOOKS"]); c.uniform = at(["UNIFORM"]); c.kit = at(["BOOKS AND UNIFORM"]);
    if (at(["ACTUAL FEE"]) >= 0) {
      c.fee = at(["ACTUAL FEE"]); c.conc = at(["NEW CON"]); c.net = at(["NET FEE"]); c.paid = at(["PAID"], c.net); c.bal = at(["BALANCE"], c.paid);
      c.uses = at(["TRANSPORT"]); c.bus = at(["COMMITMENT"], c.uses);
    } else if (at(["COLLEGE COMMITMENT"]) >= 0) {
      c.inter = true; c.sum = at(["COMMITMENT"]); c.fee = at(["COLLEGE COMMITMENT"]); c.paid = at(["COLLEGE FEE PAID"]); c.bal = at(["BALANCE"], c.paid);
      c.hostel = at(["HOSTEL COMMITMENT"]); c.hostelPaid = at(["HOSTEL FEE PAID"]); c.hostelBal = at(["BALANCE"], c.hostelPaid); c.bus = at(["TRANSPORT"]);
      if (c.hostel < 0 || c.hostelPaid < 0 || c.hostelBal < 0) return { bad: true };
    } else return null;
    c.busPaid = at(["PAID"], c.bus); c.busBal = at(["BALANCE"], c.busPaid);
    if ([c.fee, c.paid, c.bal, c.bus, c.busPaid, c.busBal].concat(c.inter ? c.sum : [c.conc, c.net, c.uses]).some(function (i) { return i < 0; })) return { bad: true };
    return c;
  }
  var PARTS = ["fee", "conc", "net", "paid", "bal", "bus", "busPaid", "busBal", "hostel", "hostelPaid", "hostelBal", "books", "uniform", "kit", "sum"];
  function readSheet(file, name, grid) {
    var top = -1, c = null, i;
    for (i = 0; i < Math.min(12, grid.length) && !c; i++) { c = columns(grid[i].map(up)); top = i; }
    if (!c) return;
    var cl = c.inter ? { cls: "", sec: "" } : classOf(name);
    if (c.bad || !cl) { notes.push('Sheet "' + name + '" was not read: ' + (c.bad ? "a heading is missing or changed." : "its name does not tell the class.")); return; }
    var mine = [], total = null, last = Math.max.apply(null, PARTS.map(function (k) { return c[k] === undefined ? -1 : c[k]; }));
    grid.slice(top + 1).forEach(function (g, k) {
      var nm = up(g[c.name]), r = { file: file, sheet: name, row: top + 2 + k, name: nm, cls: cl.cls, sec: cl.sec, inter: !!c.inter, bad: [] };
      PARTS.forEach(function (p) { r[p] = c[p] === undefined || c[p] < 0 ? 0 : money(g[c[p]]); if (r[p] === null) { r.bad.push('"' + up(g[c[p]]) + '" is not an amount'); r[p] = 0; } });
      if (!nm) { if (!total && r.fee) total = r; return; }
      if (c.no >= 0 && up(g[c.no]) === "") { notes.push(name + ", row " + r.row + ": " + nm + ". Not read, it is not in the list."); return; }
      r.left = g.slice(last + 1).some(function (x) { return /\bLEFT\b/.test(up(x)); });
      r.noBus = !c.inter && up(g[c.uses]) === "YES" && !r.bus;
      if (c.inter) { r.net = r.fee; if (r.sum !== r.fee + r.hostel) r.bad.push("commitment " + M.num(r.sum) + " is not college and hostel together, " + M.num(r.fee + r.hostel)); }
      else if (r.net !== r.fee - r.conc) r.bad.push("net fee " + M.num(r.net) + " is not fee minus concession");
      if (r.conc > r.fee) r.bad.push("the concession is more than the fee");
      [["Tuition", r.net, r.paid, r.bal], ["Bus", r.bus, r.busPaid, r.busBal], ["Hostel", r.hostel, r.hostelPaid, r.hostelBal]].forEach(function (x) {
        if (x[2] > x[1]) r.bad.push(x[0] + ": paid " + M.num(x[2]) + " is more than the fee " + M.num(x[1]));
        else if (x[3] !== x[1] - x[2]) r.bad.push(x[0] + ": balance " + M.num(x[3]) + " is not fee minus paid");
      });
      mine.push(r);
    });
    var above = mine.filter(function (r) { return total && r.row < total.row; });
    if (total) [["fee", "Fee"], ["conc", "Concession"], ["paid", "Paid"], ["bal", "Balance"], ["bus", "Bus fee"], ["busPaid", "Bus paid"], ["hostel", "Hostel fee"], ["hostelPaid", "Hostel paid"]].forEach(function (k) {
      var t = M.sum(above, k[0]); if (t !== total[k[0]]) notes.push(name + ", total row " + total.row + ": " + k[1] + " is written as " + M.num(total[k[0]]) + ", the students add up to " + M.num(t) + ".");
    });
    sheets.push(name + " " + mine.length); rows = rows.concat(mine);
  }

  /* ---------- finding the student ---------- */
  function inClass(r, s) { return r.inter ? s.wing === "COLLEGE" : s.className === r.cls; }
  function sameSec(r, s) { return r.inter || !r.sec || !s.section || up(s.section).split(" ")[0] === up(r.sec); }
  function find() {
    var taken = {};
    rows.forEach(function (r) {
      var hit = []; r.id = "";
      [letters, words].some(function (key) { var k = key(r.name); hit = all.filter(function (s) { return inClass(r, s) && key(s.name) === k; }); return hit.length; });
      if (hit.length > 1) { var sec = hit.filter(function (s) { return sameSec(r, s); }); if (sec.length === 1) hit = sec; }
      r.many = hit.length > 1; if (hit.length === 1) { r.id = hit[0].id; (taken[r.id] = taken[r.id] || []).push(r); }
    });
    Object.keys(taken).forEach(function (id) { if (taken[id].length > 1) taken[id].forEach(function (r) { r.id = ""; r.many = true; }); });
    rows.forEach(function (r) { r.ask = !r.id; });
    var free = freeOnes();
    rows.forEach(function (r) {
      if (!r.ask) return; var best = null, top = 0;
      free.forEach(function (s) { var p = near(r.name, s.name); if (!inClass(r, s)) p = p >= .95 ? p - .3 : 0; if (p > top) { top = p; best = s; } });
      r.guess = top >= .6 ? best.id : "";
    });
  }
  function student(id) { return all.find(function (s) { return s.id === id; }); }
  function freeOnes() { var used = {}; rows.forEach(function (r) { if (r.id) used[r.id] = 1; }); return all.filter(function (s) { return !used[s.id]; }); }
  function ratio(a, b) {
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
    return 1 - p[b.length] / Math.max(a.length, b.length, 1);
  }
  // How alike two names are, 0 to 1. "K.ANITHA" is compared with "KOTA ANITA" by the long word when the initial fits.
  function near(a, b) {
    var best = ratio(letters(a), letters(b)), x = up(a).match(/[A-Z]+/g) || [], y = up(b).match(/[A-Z]+/g) || [], one = x.filter(function (w) { return w.length < 3; });
    if (one.length && one.every(function (w) { return y.some(function (v) { return v[0] === w[0]; }); })) x.forEach(function (w) { if (w.length > 3) y.forEach(function (v) { if (v.length > 3) best = Math.max(best, ratio(w, v) * .95); }); });
    return best;
  }

  /* ---------- what is saved ---------- */
  // The class fee is the one most students of the class have in the file. A fee already in Fee settings stays.
  function classFees() {
    tuition = {}; var count = {};
    rows.forEach(function (r) { if (!r.id || r.inter || !r.fee) return; var k = r.cls + (r.sec === "Pearls" || r.sec === "CO" ? " " + up(r.sec) : ""); count[k] = count[k] || {}; count[k][r.fee] = (count[k][r.fee] || 0) + 1; });
    var most = function (k) { return Number(Object.keys(count[k] || {}).sort(function (a, b) { return count[k][b] - count[k][a] || a - b; })[0]) || 0; };
    Object.keys(D.classes).forEach(function (c) {
      var two = [c + " CO", c + " PEARLS"], main = most(c) || most(two[1]) || most(two[0]); if (/INTER/.test(c) || !main) return;
      if (!D.settings.tuition[c]) tuition[c] = main;
      two.forEach(function (p) { if (count[p] && !D.settings.tuition[p] && most(p) !== (D.settings.tuition[c] || main)) tuition[p] = most(p); });
    });
  }
  function classFee(s) { var f = function (k) { return D.settings.tuition[k] || tuition[k] || 0; }; return (/^(CO|PEARLS)$/.test(s.section) && f(s.className + " " + s.section)) || f(s.className); }
  function ready() { return rows.filter(function (r) { return r.id && !r.bad.length && !student(r.id).last; }); }
  function payload() {
    return ready().map(function (r, i) {
      var s = student(r.id), o = { row: i + 1, studentId: r.id, ownFee: !r.inter && r.fee === classFee(s) ? "" : String(r.fee), tuitionConc: r.conc, tuitionBefore: r.paid, busBefore: r.busPaid, ownBusFee: r.bus ? String(r.bus) : "" };
      if (r.inter) { o.ownHostelFee = r.hostel ? String(r.hostel) : ""; o.hostelBefore = r.hostelPaid; }
      if (r.conc && !s.acc.concReason) o.concReason = REASON;
      [["books", "booksBefore"], ["uniform", "uniformBefore"], ["kit", "kitBefore"]].forEach(function (k) { if (r[k[0]]) o[k[1]] = r[k[0]]; });
      return o;
    });
  }

  /* ---------- the window ---------- */
  function amounts(list) {
    var t = function (n, f, c, p) { f = M.sum(list, f); c = c ? M.sum(list, c) : 0; p = M.sum(list, p); return [n, f, c, p, f - c - p]; };
    var a = [t("Tuition", "fee", "conc", "paid"), t("Bus", "bus", "", "busPaid"), t("Hostel", "hostel", "", "hostelPaid")].filter(function (x) { return x[1] || x[3]; });
    return a.concat([["Total"].concat([1, 2, 3, 4].map(function (i) { return a.reduce(function (n, x) { return n + x[i]; }, 0); }))]);
  }
  function where(r) { return r.sheet + ", row " + r.row; }
  function fees(r) { return "Fee " + rs(r.fee + r.bus + r.hostel) + (r.conc ? ", concession " + rs(r.conc) : "") + ", paid " + rs(r.paid + r.busPaid + r.hostelPaid); }
  function line(name, small, more) { return "<li><div><b>" + esc(name) + "</b><small>" + esc(small) + "</small></div>" + (more ? '<div class="sf-pick">' + more + "</div>" : "") + "</li>"; }
  function group(id, title, list, hint, open) { return list.length ? '<details class="sf-box" data-g="' + id + '"' + (open ? " open" : "") + "><summary><b>" + list.length + "</b> " + esc(title) + "</summary>" + (hint ? '<p class="hint">' + esc(hint) + "</p>" : "") + "<ul>" + list.map(function (x) { return x[0]; }).join("") + "</ul></details>" : ""; }

  function lists() {
    var free = freeOnes(), out = {};
    out.ask = rows.filter(function (r) { return r.ask; }).map(function (r) {
      var g = r.guess && free.some(function (s) { return s.id === r.guess; }) ? student(r.guess) : null, i = rows.indexOf(r), pool = free.concat(r.id ? [student(r.id)] : []).filter(function (s) { return inClass(r, s) || s.id === r.guess; });
      var opts = '<option value="">Leave out</option>' + pool.map(function (s) { return '<option value="' + s.id + '"' + (s.id === r.id ? " selected" : "") + ">" + esc(s.name + ", " + place(s)) + "</option>"; }).join("");
      return [line(r.name, where(r) + ". " + (r.many ? "This name is there more than once. " : "") + (r.left ? "Marked LEFT. " : "") + fees(r),
        !pool.length ? "<small>Not in the portal</small>" : (!r.id && g ? '<button type="button" class="btn btn-white btn-sm" data-same="' + i + '">Same as ' + esc(g.name + ", " + place(g)) + "</button>" : "") + '<select class="sel" data-pick="' + i + '" aria-label="Student for ' + esc(r.name) + '">' + opts + "</select>"), r, "", !r.id && !!g];
    });
    out.ask.sort(function (a, b) { return !!b[1].guess - !!a[1].guess; });      // the ones with an answer first
    out.bad = rows.filter(function (r) { return r.bad.length; }).map(function (r) { return [line(r.name, where(r) + ". " + r.bad.join(". ")), r, r.bad.join(". ")]; });
    var found = rows.filter(function (r) { return r.id; });
    out.receipts = found.filter(function (r) { return student(r.id).last; }).map(function (r) { return [line(r.name, where(r) + ". Last receipt " + M.day(student(r.id).last)), r, "Has a receipt in the portal"]; });
    out.section = found.filter(function (r) { var s = student(r.id); return !inClass(r, s) || !sameSec(r, s); }).map(function (r) { return [line(r.name, "File: " + r.sheet + ", portal: " + place(student(r.id))), r, "Portal: " + place(student(r.id))]; });
    out.left = found.filter(function (r) { return r.left; }).map(function (r) { return [line(r.name, where(r) + ". " + fees(r)), r, "Marked LEFT"]; });
    out.noBus = rows.filter(function (r) { return r.noBus; }).map(function (r) { return [line(r.name, where(r)), r, "Transport YES, no bus fee"]; });
    out.missing = free.filter(function (s) { return rows.some(function (r) { return inClass(r, s); }); }).map(function (s) { return [line(s.name, place(s) + ", " + s.id), { name: s.name, sheet: place(s), row: "" }, "In the portal, not in the file"]; });
    out.notes = notes.map(function (n) { return ["<li><div>" + esc(n) + "</div></li>", { name: "", sheet: "", row: "" }, n]; });
    return out;
  }
  function draw() {
    var mine = ++run, L = lists(), go = ready(), rest = rows.filter(function (r) { return go.indexOf(r) === -1; }), opened = {}; classFees();
    box.querySelectorAll("details[data-g]").forEach(function (d) { opened[d.dataset.g] = d.open; });
    var isOpen = function (k, first) { return opened[k] === undefined ? first : opened[k]; };
    var a = amounts(go), b = amounts(rest).pop(), all4 = a[a.length - 1], kit = M.sum(rows, "books") + M.sum(rows, "uniform") + M.sum(rows, "kit"), tr = function (x, c) { return "<tr" + (c ? ' class="t"' : "") + ">" + x.slice(0, 3).concat(x[1] - x[2], x.slice(3)).map(function (v, i) { return "<td>" + (i ? rs(v) : esc(v)) + "</td>"; }).join("") + "</tr>"; };
    var open = L.ask.filter(function (x) { return x[3]; }).length;
    box.innerHTML = '<p class="sf-head">' + go.length + " of " + rows.length + " students are ready to save</p>" +
      (open ? '<div class="sf-stop"><b>' + open + (open === 1 ? " name needs" : " names need") + ' your answer.</b> The spelling or the class is not the same in the portal. Press "Same as" if it is the same student.</div>' : "") +
      group("ask", "names are not the same in the portal", L.ask, "Choose the student, or leave it out. A name left out is not saved.", isOpen("ask", true)) +
      '<div class="sf-wrap"><table class="sf-t"><thead><tr><th></th><th>Fee</th><th>Concession</th><th>Net fee</th><th>Paid</th><th>Balance</th></tr></thead><tbody>' + a.map(function (x, i) { return tr(x, i === a.length - 1); }).join("") +
      (rest.length ? tr(["Left out, " + rest.length + " names"].concat(b.slice(1))) + tr(["Whole file"].concat([1, 2, 3, 4].map(function (i) { return all4[i] + b[i]; })), 1) : "") + "</tbody></table></div>" +
      '<p class="hint" style="margin-top:8px">' + (kit ? "Books and uniform already paid, whole file: " + rs(kit) + ". Kept only to know, no balance. " : "") + "Sheets read: " + esc(sheets.join(", ")) + ".</p>" +
      (Object.keys(tuition).length ? '<p class="hint">Class fees that will be entered: ' + esc(Object.keys(tuition).map(function (c) { return clsName(c).replace("PEARLS", "Pearls") + " " + rs(tuition[c]); }).join(", ")) + ".</p>" : "") +
      group("bad", "rows with amounts that do not agree", L.bad, "These are not saved. Correct them in the file and choose it again.", isOpen("bad", true)) +
      group("receipts", "students already have a receipt here", L.receipts, "They are not changed, because the paid amount could be counted twice. Change them in the student's fee account.", isOpen("receipts")) +
      group("section", "students are in another class or section in the portal", L.section, "The fee is saved. The class is not changed; correct it in Students if the file is right.", isOpen("section")) +
      group("left", "students are marked LEFT in the file", L.left, "The fee is saved and the balance shows as due.", isOpen("left")) +
      group("noBus", "students have transport YES but no bus fee", L.noBus, "", isOpen("noBus")) +
      group("missing", "portal students are not in the file", L.missing, "Nothing is changed for them.", isOpen("missing")) +
      group("notes", "other notes from the file", L.notes, "", isOpen("notes")) +
      '<p id="sfSay" class="bad-txt" role="alert" style="margin-top:12px"></p><div class="pop-foot"><button type="button" class="btn btn-white" data-close>Go back</button><button type="button" class="btn btn-white" id="sfList">Excel of these lists</button><button type="button" class="btn btn-gold" id="sfSave" disabled>Checking…</button></div>';
    box.querySelectorAll("[data-pick]").forEach(function (e) { e.onchange = function () { rows[e.dataset.pick].id = e.value; draw(); }; });
    box.querySelectorAll("[data-same]").forEach(function (e) { e.onclick = function () { rows[e.dataset.same].id = rows[e.dataset.same].guess; draw(); }; });
    $("sfList").onclick = function () {
      var L = lists(), o = []; Object.keys(L).forEach(function (k) { L[k].forEach(function (x) { o.push({ "Name": x[1].name, "Sheet": x[1].sheet, "Row": x[1].row, "Check": x[2] || (x[1].id ? "Saved as " + student(x[1].id).name : "Name not found in the portal") }); }); });
      M.excel({ "To check": o }, "Globe_Fee_File_To_Check");
    };
    var send = payload(), b1 = $("sfSave"), say = $("sfSay"), body = function (dry) { return { action: "importFeeAccounts", dryRun: dry, tuition: tuition, rows: send }; };
    if (!send.length) { b1.textContent = "Nothing to save"; return; }
    var faults = function (d) { return (d.errors || []).slice(0, 8).map(function (e) { return (go[e.row - 1] || {}).name + ": " + e.error; }).join(". "); };
    M.api(body(true)).then(function (d) {
      if (mine !== run) return;
      if (d.errorCount) { b1.textContent = "Not ready"; say.textContent = faults(d); return; }
      b1.textContent = d.changed || d.classFees ? "Save " + go.length + " students" : "Everything is already saved"; b1.disabled = !d.changed && !d.classFees;
    }).catch(function (e) { if (mine === run) { b1.textContent = "Not checked"; say.textContent = e.message; } });
    b1.onclick = function () {
      if (open && !told) {
        told = true; say.textContent = open + (open === 1 ? " name needs" : " names need") + " your answer at the top. Press Save again to save without " + (open === 1 ? "it." : "them.");
        box.querySelector(".sf-stop").scrollIntoView({ block: "start", behavior: "smooth" }); M.toast(say.textContent); return;
      }
      M.save(b1, say, function () { return M.api(body(false)); }).then(function (d) { $("setBox").close(); M.toast(go.length + " students saved"); load(true); }, function (e) { if (e.data && e.data.errors) say.textContent = e.message + " " + faults(e.data); });
    };
  }
  function choose(files, out) {
    box = out; if (!files.length) return; if (!window.XLSX) { M.toast("Excel needs the internet. Try again."); return; }
    rows = []; notes = []; sheets = []; told = false; run++; box.innerHTML = '<p class="sf-head">Checking…</p>';
    Promise.all(Array.from(files).map(function (f) { return f.arrayBuffer().then(function (b) { return [f.name, XLSX.read(b, { type: "array" })]; }, function () { throw new Error(f.name + " could not be opened."); }); })).then(function (list) {
      list.forEach(function (x) { x[1].SheetNames.forEach(function (n) { if (x[1].Sheets[n]["!ref"]) readSheet(x[0], n, XLSX.utils.sheet_to_json(x[1].Sheets[n], { header: 1, defval: "", blankrows: true, range: 0 })); }); });
      if (!rows.length) throw new Error("No fee sheet was found. " + notes.join(" "));
      find(); draw();
    }).catch(function (e) { box.innerHTML = '<p class="sf-head bad-txt">' + esc(e.message) + "</p>"; });
  }
  return { choose: choose, get: function () { return { rows: rows, notes: notes, tuition: tuition, lists: lists() }; } };
})();
