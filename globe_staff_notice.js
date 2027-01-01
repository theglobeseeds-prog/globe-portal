/* The Globe: the boxes "On leave today" and "Staff notice" on Home, the notice window after sign-in, and for Admin the window
   "Send notice" in the Staff directory. What is shown is worked out by the server (StaffNotices.gs). The words of the notice are only here. */
window.GlobeNotice = (function () {
  "use strict";
  var FEW = innerWidth < 760 ? 5 : 8, SEEN = "staffNoticeSeen";      // not "globe...": those names are cleared at every Log out
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  // DEMO LATHA K -> Demo Latha K, TGT MATHS -> TGT Maths
  function nice(t) { return String(t || "").trim().toLowerCase().replace(/[a-z]+/g, function (w, i, all) { return /^(pet|prt|tgt|pgt|iit|co|it)$/.test(w) ? w.toUpperCase() : /^(and|of|cum|for)$/.test(w) && i ? w : w[0].toUpperCase() + w.slice(1); }); }
  function day(d) { return new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }); }
  function who(name, work) { return nice(name) + (work ? " (" + nice(work) + ")" : ""); }
  function words(n) { return [who(n.name, n.work) + " is no longer working with The Globe School & Junior College.", "For all official matters, please contact " + who(n.contact, n.contactWork) + "."]; }
  function put(box, n) { words(n).forEach(function (t) { box.appendChild(el("p", "", t)); }); return box; }

  var css = el("style"); css.textContent =
    "#awayNote,#staffNote{margin:0;padding:16px 20px;border-radius:16px;color:#142636;line-height:1.55}#awayNote[hidden],#staffNote[hidden]{display:none}" +
    "#awayNote{border-left:5px solid #1f7a6d;background:#e5f3f0}#awayNote h2{font-size:17px;font-weight:600;color:#14574d}" +
    "#awayNote ul{list-style:none;margin:10px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}" +
    "#awayNote li{padding:8px 14px;border-radius:12px;background:#fff;min-width:0;overflow-wrap:anywhere}#awayNote li b{display:block;font-weight:600}#awayNote li span{color:#4f5f6d;font-size:14.5px}#awayNote li em{font-style:normal;font-weight:600;color:#8a5a0c}" +
    "#awayNote button{margin-top:10px;min-height:44px;padding:0 16px;border:1px solid #1f7a6d;border-radius:12px;background:#fff;color:#14574d;font:600 15px Outfit,'Segoe UI',sans-serif;cursor:pointer}" +
    "#staffNote{border-left:5px solid #12304a;background:#e9eff5}#staffNote h2{font-size:17px;font-weight:600;color:#12304a}#staffNote div+div{margin-top:10px;padding-top:10px;border-top:1px solid #c6d3df}" +
    ".sn-over{position:fixed;inset:0;z-index:940;display:flex;align-items:safe center;justify-content:center;padding:16px;overflow:auto;background:#0c2133b8}" +
    ".sn-card{width:min(460px,100%);border-radius:22px;overflow:hidden;background:#fff;color:#142636;box-shadow:0 24px 70px #06121f80}.sn-card h2{padding:18px 24px;font-size:21px;font-weight:600;color:#fff;background:#12304a;border-bottom:4px solid #e3b45c}" +
    ".sn-in{padding:20px 24px 24px;font-size:16.5px;line-height:1.55}.sn-in p+p{margin-top:10px}.sn-in div+div{margin-top:16px;padding-top:16px;border-top:1px solid #d5dde4}.sn-in button{width:100%;min-height:50px;margin-top:20px;border:0;border-radius:12px;background:#12304a;color:#fff;font:600 17px Outfit,'Segoe UI',sans-serif;cursor:pointer}" +
    "#staffNoticeModal p{font-size:15.5px;line-height:1.55;color:#142636;margin:0 0 10px}#staffNoticeModal label{display:block;margin:0 0 6px;font-weight:500}#staffNoticeModal .sn-view{margin:16px 0 4px;padding:14px 16px;border-radius:12px;border-left:5px solid #12304a;background:#e9eff5}#staffNoticeModal .sn-view p:last-child{margin:0}" +
    "#staffNoticeModal .bad{color:#a3262a;font-weight:600}#staffNoticeModal .gf-btn{width:100%}#staffNoticeModal .modal-foot .btn{min-height:44px}@media print{.sn-over,#awayNote,#staffNote{display:none!important}}";
  document.head.appendChild(css);

  /* ---------- Home ---------- */
  var all = false, timer = 0, pop = null, last = null;
  function away(list) {
    var box = document.getElementById("awayNote"); box.textContent = ""; box.hidden = !list.length; if (!list.length) return;
    var ul = el("ul"), cut = list.length > FEW + 1 && !all;
    box.appendChild(el("h2", "", "On leave today"));
    list.slice(0, cut ? FEW : list.length).forEach(function (p) {
      var li = el("li"), s = el("span", "", nice(p.work)); li.appendChild(el("b", "", nice(p.name)));
      if (p.half) { if (p.work) s.appendChild(document.createTextNode(", ")); s.appendChild(el("em", "", "half day")); }
      li.appendChild(s); ul.appendChild(li);
    });
    box.appendChild(ul);
    if (cut) { var b = el("button", "", "Show all " + list.length); b.type = "button"; b.onclick = function () { all = true; away(list); }; box.appendChild(b); }
  }
  function seen() { try { var o = JSON.parse(localStorage.getItem(SEEN) || "[]"); return Array.isArray(o) ? o : []; } catch (e) { return []; } }
  function busy() {
    return !!document.querySelector(".gw-over") || ["fpModal", "pinModal"].some(function (id) { var m = document.getElementById(id); return m && getComputedStyle(m).display !== "none"; });
  }
  // With every answer of getMyDuty. d.away is not there while the server is older than this page.
  function home(user, d) {
    var list = d.notices || [], box = document.getElementById("staffNote");
    last = d.away ? d.away.filter(function (p) { return !p.half; }).length : null; figure();
    away(d.away || []); box.textContent = ""; box.hidden = !list.length;
    if (list.length) { box.appendChild(el("h2", "", "Staff notice")); list.forEach(function (n) { box.appendChild(put(el("div"), n)); }); }
    clearInterval(timer); if (pop) return;
    var had = seen(), mine = list.filter(function (n) { return had.indexOf(user.id + " " + n.id) === -1; }), calm = 0, from = Date.now(); if (!mine.length) return;
    // After the founders' greeting and the fingerprint question, and only while Home is on the screen. Otherwise at the next return to Home.
    timer = setInterval(function () {
      if (window.currentUser !== user || document.getElementById("moduleViewer").style.display === "block" || Date.now() - from > 180000) return clearInterval(timer);
      calm = busy() ? 0 : calm + 1; if (calm < 5) return;
      clearInterval(timer); show(user, mine);
    }, 200);
  }
  function show(user, list) {
    var b = pop = el("div", "sn-over"), card = el("div", "sn-card"), box = el("div", "sn-in"), ok = el("button", "", "OK"), back = document.activeElement;
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", "Staff notice"); ok.type = "button";
    list.forEach(function (n) { box.appendChild(put(el("div"), n)); }); box.appendChild(ok); card.appendChild(el("h2", "", "Staff notice")); card.appendChild(box); b.appendChild(card);
    ok.onclick = function () {
      try { localStorage.setItem(SEEN, JSON.stringify(list.map(function (n) { return user.id + " " + n.id; }).concat(seen()).slice(0, 200))); } catch (e) {}
      shut(); if (back && back.focus && document.contains(back)) back.focus({ preventScroll: true });
    };
    b.addEventListener("keydown", function (e) { if (e.key === "Escape") ok.click(); else if (e.key === "Tab") { e.preventDefault(); ok.focus(); } });
    document.body.appendChild(b); ok.focus({ preventScroll: true });
  }
  function shut() { if (pop) pop.remove(); pop = null; }
  function out() { clearInterval(timer); shut(); all = false; last = null; ["awayNote", "staffNote"].forEach(function (id) { var e = document.getElementById(id); e.textContent = ""; e.hidden = true; }); }
  // The figure "On leave today" of Admin, Principal and Accounts says the same as the box (whole days).
  function figure() { var b = document.getElementById("leaveFig"); if (b && last !== null) b.textContent = last; }

  /* ---------- Staff directory, Admin only; the server refuses everybody else ---------- */
  var D = null, M = null, wait = false, from = null;
  function ask(b) { return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(b) }).then(function (r) { return r.json(); }); }
  function part(s) { return M.querySelector(s); }
  function make() {
    M = el("div", "modal-overlay"); M.id = "staffNoticeModal"; M.setAttribute("role", "dialog"); M.setAttribute("aria-modal", "true"); M.setAttribute("aria-labelledby", "snTitle");
    // mEmpId: globe_gloss.js makes a drop-down of this name searchable by name or ID.
    M.innerHTML = '<div class="modal-box sm"><div class="modal-head"><h3 id="snTitle">Send notice to all staff</h3><button type="button" class="modal-close" aria-label="Close">✖</button></div><div class="modal-body"><p class="sn-say" role="status"></p>' +
      '<div class="sn-pick"><label for="mEmpId">Contact person for official matters</label><select id="mEmpId" class="sel"></select></div><div class="sn-view"></div></div>' +
      '<div class="modal-foot"><button type="button" class="btn btn-blue">Send notice</button><button type="button" class="btn btn-white">Close</button></div></div>';
    part(".modal-close").onclick = part(".btn-white").onclick = close; part(".btn-blue").onclick = go; part("select").onchange = function () { draw(); };
    M.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    document.body.appendChild(M);
  }
  function close() { if (wait) return; M.style.display = "none"; if (from && document.contains(from)) from.focus(); }
  function draw(say, bad) {
    var p = part(".sn-say"), view = part(".sn-view"), b = part(".btn-blue"), can = D && D.left && !D.loginOpen && !D.live, c = can && D.contacts.filter(function (x) { return x.id === part("select").value; })[0];
    if (say === undefined) say = !D ? "" : D.live ? "This notice is on the Home page of all staff till " + day(D.live.last) + "." : !D.left ? "First press Edit and set the Employment Status to RESIGNED or TERMINATED." :
      D.loginOpen ? "The login of this person is still open. Press Edit and save the Employment Status again; that closes the login." : "All staff see this once after sign-in, and on Home for " + D.days + " days. It does not go to parents.";
    p.textContent = say; p.className = "sn-say" + (bad ? " bad" : ""); part(".sn-pick").style.display = can ? "" : "none"; view.textContent = ""; view.style.display = D && (D.live || c) ? "" : "none";
    if (D && D.live) put(view, D.live); else if (c) put(view, { name: D.name, work: D.work, contact: c.name, contactWork: c.work });
    b.style.display = D && (D.live || can) ? "" : "none"; b.textContent = D && D.live ? "Take back" : "Send notice"; b.disabled = wait || !!can && !c;
  }
  function take(r) {
    D = r; var s = part("select"); s.textContent = ""; s.add(new Option("Choose the contact person", ""));
    r.contacts.forEach(function (c) { s.add(new Option(c.id + " - " + c.name, c.id)); }); s.value = "";
  }
  function open(empId) {
    from = document.activeElement; D = null; M.style.display = "flex"; draw("Opening..."); part(".modal-close").focus(); var me = open.now = {};
    ask({ action: "getStaffNotice", empId: empId }).then(function (r) { if (me !== open.now) return; if (r && r.ok) { take(r); draw(); } else draw((r && r.error) || "Could not open it. Please try again.", true); })
      .catch(function () { if (me === open.now) draw("No internet. Close this window and try again.", true); });
  }
  function go() {
    if (wait || !D) return; var live = D.live, id = D.empId; wait = true; draw(live ? "Taking it back..." : "Sending...");
    ask(live ? { action: "takeStaffNotice", empId: id, noticeId: live.id } : { action: "sendStaffNotice", empId: id, contactId: part("select").value }).then(function (r) {
      wait = false;
      if (r && r.ok) { take(r); draw(live ? "The notice is taken back. Staff do not see it any more." : undefined); return; }
      if (r && r.code === "CHANGED") return ask({ action: "getStaffNotice", empId: id }).then(function (n) { if (n && n.ok) take(n); draw(r.error, true); });
      draw((r && r.error) || "Not done. Please try again.", true);
    }).catch(function () { wait = false; D = null; draw("The answer did not come. Close this window and open it again to see if it was done.", true); });
  }
  if (/globe_staff_directory/.test(location.pathname)) make();
  return { home: home, out: out, figure: figure, open: open };
})();
