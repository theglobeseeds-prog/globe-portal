/* The Globe: what the fees page and the day book page share. Loaded after globe_gloss.js, before the page's own script. */
var SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx0ita_SccSbDP8W9B6DfAzNG6vuKZBUxCsh4YcYWfKXuXR3NTDecMpvuFnAxXbv1Hc/exec";
var $ = function (id) { return document.getElementById(id); };
var Money = (function () {
  var MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function api(body) {
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }, function () { throw new Error("No internet. Try again."); })
      .then(function (d) { if (!d || !d.ok) { var e = new Error((d && d.error) || "No answer from the server"); e.data = d; throw e; } return d; });
  }
  var timer, note;      // kept here: a window that is drawn again would throw the box away
  function toast(t) { var b = note = note || $("toast"), top = document.querySelector("dialog[open]"); (top || document.body).appendChild(b); b.textContent = t; b.style.display = "block"; clearTimeout(timer); timer = setTimeout(function () { b.style.display = "none"; document.body.appendChild(b); }, 3600); }
  function goHome() { try { if (window.parent !== window && window.parent.closeModule) return window.parent.closeModule(); } catch (e) {} location.href = "index.html"; }
  var loader, tick;
  function busy(on, msg) {
    loader = loader || new GlobeGloss.Loader($("loading")); clearInterval(tick);
    if (!on) { loader.set(100); loader.hide(); return; }
    var p = 0; loader.show(msg); loader.set(0); tick = setInterval(function () { p += (90 - p) * .035; loader.set(p); }, 50);
  }
  function rs(n) { return (n < 0 ? "−" : "") + "₹" + Math.abs(Number(n) || 0).toLocaleString("en-IN"); }
  function num(n) { return (Number(n) || 0).toLocaleString("en-IN"); }
  function short(n) { return n >= 1e7 ? (n / 1e7).toFixed(1) + "Cr" : n >= 1e5 ? (n / 1e5).toFixed(1) + "L" : n >= 1e3 ? Math.round(n / 1e3) + "k" : String(n); }
  function day(v) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(v || ""); return m ? m[3] + " " + MON[m[2] - 1] + " " + m[1] : v || ""; }
  function addDays(d, n) { return new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10); }
  function month(d, back) { var p = d.split("-"), a = new Date(Date.UTC(+p[0], p[1] - 1 - (back || 0), 1)), b = new Date(Date.UTC(+p[0], p[1] - (back || 0), 0)); return [a.toISOString().slice(0, 10), b.toISOString().slice(0, 10)]; }
  function sum(list, k) { return list.reduce(function (t, x) { return t + (Number(typeof k === "function" ? k(x) : x[k]) || 0); }, 0); }
  function key() { return crypto.randomUUID ? crypto.randomUUID() : "k" + Date.now() + Math.random().toString(36).slice(2); }
  function mode(m) { return { CASH: "Cash", UPI: "UPI", BANK: "Bank transfer", CHEQUE: "Cheque", CARD: "Card" }[m] || m; }
  function cap(w) { return w ? w.charAt(0) + w.slice(1).toLowerCase() : ""; }

  // Rupees in words, the Indian way: crore, lakh, thousand.
  var ONE = " One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen".split(" "), TEN = "  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety".split(" ");
  function words(n) {
    function two(x) { return x < 20 ? ONE[x] : TEN[Math.floor(x / 10)] + (x % 10 ? " " + ONE[x % 10] : ""); }
    function part(x) { return [[1e7, "Crore"], [1e5, "Lakh"], [1e3, "Thousand"], [100, "Hundred"]].reduce(function (o, u) { var q = Math.floor(x / u[0]); if (q) { o.push((q > 99 ? part(q) : two(q)) + " " + u[1]); x %= u[0]; } return o; }, []).concat(x ? [two(x)] : []).join(" "); }
    return "Rupees " + (n ? part(n) : "Zero") + " only";
  }

  function head(title, small, wing) {
    return '<div class="pr-head"><img src="logo_full.webp" alt=""><div><h1>' + esc(GlobeGloss.school(wing || "")) + "</h1><small>" + esc(GlobeGloss.address) + "</small></div><div>" + esc(title) + "<span>" + esc(small) + "</span></div></div>";
  }
  function printed() { return "Printed on " + new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }
  function counts(list) { return '<div class="pr-count">' + list.map(function (x) { return "<span>" + esc(x[0]) + ": <b>" + esc(x[1]) + "</b></span>"; }).join("") + '<span class="by">' + printed() + "</span></div>"; }
  // cols: [heading, "r" for right]. rows: arrays of text. foot: one more array.
  function table(cols, rows, foot, off) {
    var row = function (r, tag) { return r.map(function (v, i) { return "<" + tag + (cols[i][1] ? ' class="r n"' : "") + ">" + esc(v) + "</" + tag + ">"; }).join(""); };
    return '<table class="pr-t"><thead><tr>' + row(cols.map(function (c) { return c[0]; }), "th") + "</tr></thead><tbody>" + rows.map(function (r, i) { return "<tr" + (off && off(i) ? ' class="off"' : "") + ">" + row(r, "td") + "</tr>"; }).join("") + (foot ? '<tr class="t">' + row(foot, "td") + "</tr>" : "") + "</tbody></table>";
  }
  function paper(html, name) {
    var old = document.title, stage = $("printStage"); stage.innerHTML = html; document.title = name;
    Promise.all(Array.from(stage.querySelectorAll("img")).map(function (i) { return i.decode().catch(function () {}); })).then(function () {
      window.addEventListener("afterprint", function () { document.title = old; stage.innerHTML = ""; }, { once: true }); window.print();
    });
  }
  // sheets: { name: [ {heading: value} ] }
  function excel(sheets, name) {
    if (!window.XLSX) return toast("Excel needs the internet. Try again.");
    var wb = XLSX.utils.book_new(); Object.keys(sheets).forEach(function (n) { if (sheets[n].length) {
      var ws = XLSX.utils.json_to_sheet(sheets[n]);      // columns as wide as their longest text
      ws["!cols"] = Object.keys(sheets[n][0]).map(function (k) { return { wch: Math.min(45, sheets[n].reduce(function (w, r) { return Math.max(w, String(r[k] === undefined || r[k] === null ? "" : r[k]).length); }, k.length) + 2) }; });
      XLSX.utils.book_append_sheet(wb, ws, n.slice(0, 31));
    } });
    if (!wb.SheetNames.length) return toast("Nothing to put in Excel");
    XLSX.writeFile(wb, name + ".xlsx"); toast("Excel file is ready");
  }
  function empty(title, text, btn) { return '<div class="empty"><img src="logo_full.webp" alt=""><h2>' + esc(title) + "</h2><p>" + esc(text) + "</p>" + (btn || "") + "</div>"; }
  function open(id, html) { var d = $(id); d.innerHTML = html; if (!d.open) d.showModal(); return d; }
  function popTop(t) { return '<div class="pop-top"><h2>' + esc(t) + '</h2><button type="button" class="x" data-close aria-label="Close">✖</button></div>'; }
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-close]"); if (b) b.closest("dialog").close(); });
  function seg(name, list, on) { return '<div class="seg" role="radiogroup">' + list.map(function (x) { return '<label><input type="radio" name="' + name + '" value="' + esc(x[0]) + '"' + (x[0] === on ? " checked" : "") + "><span>" + esc(x[1]) + "</span></label>"; }).join("") + "</div>"; }
  function picked(root, name) { var r = root.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ""; }
  function val(v) { return String(v || "").replace(/[₹,\s]/g, ""); }
  // Runs a save: the button waits, and the message shows inside the window.
  function save(btn, say, work) {
    var t = btn.innerHTML; btn.disabled = true; btn.textContent = "Saving…"; say.textContent = "";
    return work().catch(function (e) { say.textContent = e.message; btn.disabled = false; btn.innerHTML = t; say.scrollIntoView({ block: "nearest" }); throw e; });
  }
  function askReason(title, text, work) {
    var d = open("ask", popTop(title) + "<p>" + esc(text) + '</p><label class="fl" style="margin-top:14px">Reason<input class="inp" id="askWhy" style="display:block;width:100%;margin-top:5px" maxlength="200"></label><p class="bad-txt" id="askSay" role="alert"></p><div class="pop-foot"><button type="button" class="btn btn-white" data-close>Go back</button><button type="button" class="btn btn-danger" id="askGo">' + esc(title) + "</button></div>");
    $("askWhy").focus();
    $("askGo").onclick = function () { save(this, $("askSay"), function () { return work($("askWhy").value); }).then(function () { d.close(); }, function () {}); };
  }
  return { esc: esc, api: api, toast: toast, goHome: goHome, busy: busy, rs: rs, num: num, short: short, day: day, addDays: addDays, month: month, sum: sum, key: key, mode: mode, cap: cap, words: words, head: head, printed: printed, counts: counts, table: table, paper: paper, excel: excel, empty: empty, open: open, popTop: popTop, seg: seg, picked: picked, val: val, save: save, askReason: askReason };
})();
