/* GLOBE portal: what was opened in this login stays ready. Used by index.html only; globe_secure.js in each page talks to it.
   1. A page that is left stays behind, hidden, with its tab, filters and typing. Coming back shows it at once.
   2. The server's answers are kept, so a tab that was opened before shows at once.
   Both are asked again quietly. The page changes only when something is new.
   Everything is in the memory of this window only: nothing is written to the browser's storage. It is thrown away at
   logout, when the login has ended, when another user signs in, and when the window closes. */
var GlobeKeep = (function () {
  var FRESH = 15000, HOUR = 3600000, WAIT = 15000;
  var mem = navigator.deviceMemory || 8, small = Math.min(screen.width, screen.height) < 600;
  var LIMIT = mem <= 2 ? 2 : small || mem <= 4 ? 3 : 6;               // pages that stay behind
  var ROOM = small || mem <= 4 ? 8e6 : 24e6;                          // letters of answers that are kept

  // Never kept: photos, and one person's full record, which is opened to be changed. (Of an admission form only a check number is kept.)
  var NEVER = /Photo|^getOldNames$|^getStaffNotice$|^getTimeTableEdit$|^getClassSubjects$|^getStudent$|^getAdmission$|^getStudentMore$|^getCertStudent$|^getCertPaper$|^getCertClass$|^getCertTeacher$|^getAll$|^getReminder$|^getCounselling$|^getRights$|^getTalkList$|^getSickPhone$|^getSick$/;
  // Shown again only when just read: the marks of a class are opened to be typed.
  var ALWAYS_ASK = /^getMyDuty$|^getExamClass$|^getPhones$|^getPunchChecks$|^getResetRequests$|^getWrongSignIns$|^getSignInHistory$/;
  // Not a change of data, or about this phone only. They go out at once: Log out empties the login right after sending setReminder.
  var NEUTRAL = /^(login|logout|empLogin|updateCredentials|punchChallenge|passkey\w+|forgot\w+|setReminder|testReminder)$/;
  // The server itself refuses these when they come from an old page, or they only add a new line.
  var SERVER_CHECKS = /^(saveRight|saveOldNames|sendStaffNotice|takeStaffNotice|saveTimeTableEdit|saveClassSubjects|saveNewTimeTable|undoTimeTableEdit|saveStudentAtt|noteStudentAlert|saveExamMarks|saveExamSettings|saveFurniture|saveHoliday|saveCalendarItem|publishCalendar|startCalendar|updateStudent|issueCertificate|printCertificate|finishCertificate|cancelCertificate|saveCertDetails|takeParentDetails|saveCertLanguages|fixSections|saveReceipt|cancelReceipt|correctReceipt|saveOldDate|correctOldDate|cancelOldDate|saveVoucher|cancelVoucher|approveLeaveRequest|decideReset|requestLeave|requestPayslip|answerParent|selfPunch|registerPhone|punchConsent|saveGatePass|moveGatePass|saveBusNote|closeDay|addStaff|addAlbumPhoto|removeAlbumPhoto|savePeriodChange|cancelPeriodChange|saveDuty|saveExamWork|saveSick|saveTeacherDiary|decideTeacherDiary|saveCounselling|saveDisplay)$/;
  // These only add when they carry no id (or take one away): the server looks at beds, places and entries itself.
  var ADDS = /^(saveDiary|saveNews|saveHostelResident|saveBusStudent)$/;
  function safe(act, body) { return SERVER_CHECKS.test(act) || ADDS.test(act) && (!body.id || body.remove === true); }

  // Changes by itself all day, without anybody changing what the page is about.
  var BY_ITSELF = {
    getHostel: function (d) { delete d.now; },
    getReminderSettings: function (d) { (d.staff || []).forEach(function (s) { delete s.phone; }); },      // an employee turned reminders on or off
    getParents: function (d) { delete d.status; (d.families || []).forEach(function (f) { delete f.lastLogin; }); }
  };
  /* ---------- the pages ----------
     fresh: draws the page again from new answers, on the same tab. Without it: load().
     old:   throws away what the page itself remembers of other tabs.
     busy:  someone is in the middle of something, so the page is not changed by itself.
     edits: where a press or typing of Admin is unsaved work, and which save takes it. Forms and boxes in a table count on every page. */
  function shown(w, ids) { return ids.some(function (id) { var e = w.document.getElementById(id); return e && w.getComputedStyle(e).display !== "none"; }); }
  function hid(w, id) { var e = w.document.getElementById(id); return !e || e.hidden; }
  var PAGES = {
    "globe_staff_attendance.html": {
      fresh: function (w) { w.fetchFreshAttBundle_(false); if (shown(w, ["selfieTbody"]) && w.document.getElementById("tabSelfie").classList.contains("active")) w.loadSelfieLogs(); if (w.document.getElementById("tabPhones").classList.contains("active")) w.switchTab("PHONES"); },
      edits: { saveStaffAttendance: "#dailyTbody,#markAllPBtn,#resetAllBtn", saveMonthRegister: "#calTbody,#cellPicker,#fillTools,#importExcelLabel,#bulkPrevBtn,#autoSunBtn,#sheetHolBtn", saveReminderSettings: ".rm-adm input,#rmAdd,.rm-adm [data-del]" }
    },
    "globe_staff_directory.html": { fresh: function (w) { w.fetchFreshStaff_(false); }, busy: function (w) { return shown(w, ["photoModal", "idModal", "bulkIdModal", "profileModal", "editModal", "settingsModal", "oldNamesModal", "staffNoticeModal"]); } },
    "globe_staff_payroll.html": { fresh: function (w) { w.loadPayrollSync(false); }, busy: function (w) { return shown(w, ["slipOverlay"]); } },
    "globe_staff_leave.html": { fresh: function (w) { w.loadLeaves(); }, calm: true },                       // the form is not touched by a new list
    "globe_subject_mapping.html": { fresh: function (w) { w.loadAllData(); }, edits: { saveSubjectMapping: "#adminFormCard" } },
    "globe_timetable.html": { fresh: function (w) { w.fetchFreshTT_(false); }, busy: function (w) { return !!(w.TTEdit && w.TTEdit.open()); } },
    "globe_staff_form.html": { fresh: null },
    "globe_fees.html": { fresh: function (w) { return w.load(true); } },
    "globe_student_attendance.html": {
      fresh: function (w) { var t = w.tab; if (t !== "month") w.M = null; if (t !== "totals") w.T = null; return w.loadDay(w.document.getElementById("dDate").value, true).then(function () { if (t === "month") w.loadMonth(); if (t === "totals") w.loadTotals(); }); },
      old: function (w) { if (w.tab !== "month") w.M = null; if (w.tab !== "totals") w.T = null; },
      busy: function (w) { return !!w.open && typeof w.open === "object"; }
    },
    "globe_exams.html": { old: function (w) { if (w.tab !== "entry") w.room = {}; }, busy: function (w) { return !!(w.D && (hid(w, "tabs") && w.D.classes.length || w.tab === "entry" && w.at.cls && w.E)); } },
    "globe_certificates.html": { fresh: function (w) { return w.load(true); }, busy: function (w) { return !!w.S || !!w.document.getElementById("pReg"); } },
    "globe_hostel.html": { old: function (w) { w.months = {}; } },
    "globe_transport.html": { old: function (w) { w.months = {}; } },
    "globe_inter_students.html": { fresh: function (w) { if (!hid(w, "listView")) w.toList(); }, calm: true }  // an open form is left alone
  };
  // Never stays behind: the punch page uses the camera and the place, and must always be new.
  var SINGLE = { "globe_staff_self_attendance.html": 1 };

  /* ---------- who is signed in ---------- */
  var owner = "", saving = [], gen = 0, answers = {}, size = 0, recs = [], cur = null, home = null;
  function who() {
    try { var u = JSON.parse(sessionStorage.getItem("globeSession") || "null"); return u && u.id && sessionStorage.getItem("globeToken") ? u.id + "|" + u.role : ""; } catch (e) { return ""; }
  }
  function sameUser() { var me = who(); if (me !== owner) { clear(); owner = me; } return !!me; }

  function forget() { gen++; answers = {}; size = 0; }
  // Everything goes. "but" is the page that is asking for it: it is leaving by itself.
  function clear(but) {
    forget(); owner = ""; home = null; note(null);
    recs = recs.filter(function (f) { if (but && f.el.contentWindow === but) return true; f.el.remove(); return false; });
    cur = recs[0] || null;
  }

  /* ---------- the server's answers ---------- */
  function keyOf(body) { return JSON.stringify(Object.keys(body).filter(function (k) { return k !== "token"; }).sort().map(function (k) { return [k, body[k]]; })); }
  function put(key, text) {
    if (answers[key]) size -= answers[key].text.length;
    delete answers[key]; if (text.length > ROOM / 2) return;
    answers[key] = { text: text, at: Date.now() }; size += text.length;
    Object.keys(answers).some(function (k) { if (size <= ROOM) return true; if (k !== key) { size -= answers[k].text.length; delete answers[k]; } });     // the oldest first
  }
  function recOf(win) {
    if (win === window) return home = home || { home: true, asked: {}, had: {}, touched: {}, news: {}, unsure: {}, name: "index.html" };
    return recs.filter(function (f) { return f.el.contentWindow === win; })[0] || null;
  }
  function good(text) { try { var d = JSON.parse(text); return !!(d && d.ok); } catch (e) { return false; } }

  // A page asks for something. ask(body) goes to the server and gives a Response.
  function read(win, body, ask) {
    var act = String(body.action), f = sameUser() && recOf(win);
    if (f && act === "getAdmission") return record(f, body.wing, body.recordId, ask);
    if (!f || NEVER.test(act) || body.showNumbers) return ask(body);
    f.ask = ask;
    var key = keyOf(body), a = answers[key], age = a ? Date.now() - a.at : HOUR;
    if (a && age < HOUR && !f.force && (age < FRESH || !f.gone && !ALWAYS_ASK.test(act))) {
      var had = f.gone || f.had[key]; f.had[key] = 1;                   // the first time a page asks something it is always checked, however new the answer is
      took(f, act, key, body, a.text);
      if (age >= FRESH || !had) check(f, [f.asked[act]]);
      return Promise.resolve(handed(f, new win.Response(a.text, { headers: { "Content-Type": "application/json" } }), count(f)));
    }
    var g = gen, el = f.el, over = count(f); f.had[key] = 1;
    return ask(Object.assign({}, body)).then(function (res) {
      return res.clone().text().then(function (text) {
        handed(f, res, over);
        if (el !== f.el || !here(f) || !good(text)) return res;
        if (g === gen) put(key, text);
        took(f, act, key, body, text);
        if (g !== gen && !f.gone) { f.unsure[act] = true; f.saved = true; }         // something was saved while this answer was on its way
        else if (!f.running) f.at = Date.now();
        return res;
      }, function () { return handed(f, res, over); });
    }, function (e) { over(); throw e; });
  }

  // How many answers the page still waits for or has not drawn yet. Until then it is not drawn again: the older drawing would come on top.
  function count(f) {
    var el = f.el, open = true; f.out = (f.out || 0) + 1;
    return function () {
      if (!open) return; open = false;
      setTimeout(function () {                                          // the page draws right after it has read the answer, before this runs
        if (el !== f.el || !here(f) || --f.out) return;
        if (!refresh(f) && f.late && !f.checking) { f.late = false; settle(f); }
      }, 0);
    };
  }
  // The answer goes to the page. It counts as open until the page has read it.
  function handed(f, res, over) {
    ["json", "text", "arrayBuffer", "blob"].forEach(function (k) { var read = res[k]; res[k] = function () { var p = read.call(res); p.then(over, over); return p; }; });
    setTimeout(over, 5000); return res;                                 // a page that never reads it
  }

  // The page has the newest answer to this question now.
  function took(f, act, key, body, text) {
    f.asked[act] = { key: key, body: Object.assign({}, body), text: text, at: Date.now() };
    delete f.unsure[act];
   
    if (f.news[act]) { delete f.news[act]; if (f === cur && !any(f.news)) note(null); }
    if (f.offline && !any(f.unsure)) { f.offline = false; if (f === cur && !any(f.news)) note(null); }
  }
  function here(f) { return f === home || recs.indexOf(f) !== -1; }
  function any(o) { return Object.keys(o).length > 0; }

  /* ---------- is it news? ---------- */
  function clean(act, text) { if (!BY_ITSELF[act]) return text; try { var d = JSON.parse(text); BY_ITSELF[act](d); return JSON.stringify(d); } catch (e) { return text; } }
  // The newest answer against the one the page shows.
  function compare(f, act, key, text) {
    var now = f.asked[act]; if (!now || now.key !== key) return;
    if (now.text === text || clean(act, now.text) === clean(act, text)) { now.text = text; delete f.news[act]; return; }
    f.news[act] = true;
  }
  // Asks again without a loading screen, and compares. "unsure" are the questions whose newest answer is not known yet.
  function check(f, list) {
    var g = gen, el = f.el; list.forEach(function (q) { f.unsure[q.body.action] = true; });
    f.running = (f.running || 0) + 1;
    if (!f.checking) f.checking = new Promise(function (ok) { f.done = ok; });
    var done = f.done;
    Promise.all(list.map(function (q) {
      return f.ask(Object.assign({}, q.body)).then(function (r) { return r.text(); }).then(function (text) {
        if (g !== gen || el !== f.el) return;
        var act = q.body.action, now = f.asked[act];
        if (!good(text)) {
          if (/"code":"(NOT_ALLOWED|LOGIN_REQUIRED|CHANGE_PASSWORD)"/.test(text)) { forget(); f.news.any = true; delete f.unsure[act]; } else f.broken = true;
          return;
        }
        put(q.key, text);
        if (now && now.key === q.key) { delete f.unsure[act]; compare(f, act, q.key, text); }
      }, function () { f.broken = false; });
    })).then(function () {
      if (el !== f.el) return;                                          // the page was opened again meanwhile
      if (any(f.unsure) && g !== gen) f.saved = true;                    // something was saved meanwhile: ask once more
      f.offline = any(f.unsure) && !f.saved; if (!any(f.unsure) && g === gen) { f.at = Date.now(); f.tries = 0; }
      if (--f.running) return;
      if (f.offline && f === cur && f.tries < 3) setTimeout(function () { if (el === f.el && f === cur && f.offline && !f.checking) recheck(f); }, [4000, 15000, 60000][f.tries++]);      // it comes back by itself
      f.checking = null; done(); if (!refresh(f) && (f === cur || f.home)) settle(f);
    });
    return f.checking;
  }

  // The page on the screen, after something was saved from another page: ask now, not at the next opening.
  function refresh(f) {
    if (f !== cur || f.gone || f.waiting || !f.saved || f.checking || f.out || !owner || any(f.news) || !Object.keys(f.asked).length) return false;
    recheck(f); return true;
  }

  // Before a save that the server does not compare itself: is what the page shows the newest? "" is yes. A page that could not be asked is asked once more.
  function ready(f, el, until, again) {
    if (f.el !== el || !here(f)) return Promise.resolve("GONE");
    if (any(f.news)) return Promise.resolve("CHANGED");
    var on = f.checking || (saving.filter(function (x) { return x.f !== f && Date.now() - x.at < 60000; })[0] || {}).end;
    if (!on) {
      if (!f.saved && !any(f.unsure)) return Promise.resolve("");
      if (again && f.offline) return Promise.resolve("UNCHECKED");
      again = true; recheck(f); on = f.checking || Promise.resolve();
    }
    if (Date.now() >= until) return Promise.resolve("UNCHECKED");
    return soon(on, until - Date.now()).then(function () { return ready(f, el, until, again); });
  }
  function soon(what, ms) { return Promise.race([what, new Promise(function (ok) { setTimeout(ok, ms); })]); }

  // An admission form is saved as a whole and its record is not held here. So a form that was left and opened again is read once more before it is saved.
  function sum(text) {
    try { var t = JSON.stringify(JSON.parse(text).fields), a = 3735928559, b = 1103547991, i, c; if (!t) return null; } catch (e) { return null; }
    for (i = 0; i < t.length; i++) { c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    return (a >>> 0) + "." + (b >>> 0);
  }
  function record(f, wing, id, ask) {
    var el = f.el;
    return ask({ action: "getAdmission", wing: wing, recordId: id }).then(function (res) {
      return res.clone().text().then(function (t) { if (el === f.el && good(t)) f.record = { id: id, sum: sum(t), at: Date.now() }; return res; }, function () { return res; });
    });
  }
  function sameRecord(f, act, body, ask) {
    var r = f.record;
    if (act !== "saveAdmission" || !body.recordId || !r || r.id !== body.recordId || !(f.left > r.at)) return "";
    return soon(ask({ action: "getAdmission", wing: body.wing, recordId: body.recordId }).then(function (x) { return x.text(); }).then(function (t) {
      if (!good(t)) return "UNCHECKED";
      if (sum(t) !== r.sum) { f.news.record = true; return "CHANGED"; }
      r.at = Date.now(); return "";
    }, function () { return "UNCHECKED"; }), WAIT).then(function (why) { return why === undefined ? "UNCHECKED" : why; });
  }

  var SAY = {
    CHANGED: "Someone changed this information after you opened it. Nothing is saved. Press Show new, check it, and save again.",
    UNCHECKED: "Nothing is saved yet. This page could not be compared with the newest information. What you typed is still here. Check the internet and press Save again.",
    GONE: "This page was opened again. Nothing is saved. Check it and save again."
  };
  // Something is saved. It never goes out from a page that is old, or that could not be checked.
  function write(win, body, ask) {
    var act = String(body.action), f = sameUser() && recOf(win);
    if (!f || NEUTRAL.test(act) || body.dryRun === true || body.list === true) return ask(body);      // a try without saving, or only a list
    var el = f.el, me = owner, first, press = Date.now();
    f.waiting = (f.waiting || 0) + 1;                                   // from here the page is not drawn again and not thrown away
    var over = function () { if (f.el === el) f.waiting--; };
    if (f.home) first = Promise.resolve(any(f.news) && !safe(act, body) ? "CHANGED" : "");
    else if (safe(act, body)) first = f.checking ? soon(f.checking, WAIT) : Promise.resolve();
    else if (f.gone && !any(f.news) && !any(f.unsure) && !f.checking) first = Promise.resolve(sameRecord(f, act, body, ask));
    else first = ready(f, el, Date.now() + WAIT, false).then(function (why) { return why || sameRecord(f, act, body, ask); });
    return first.then(function (why) {
      if (owner !== me || f.el !== el || !here(f)) why = "GONE";
      if (why) {
        over();
        if (why !== "GONE") { f.tried = true; if (f === cur) note(why === "CHANGED" ? "news" : f.checking ? "wait" : "offline", f); }
        return new win.Response(JSON.stringify({ ok: false, code: why, error: SAY[why] }), { headers: { "Content-Type": "application/json" } });
      }
      var known = any(f.unsure) || any(f.news) || f.saved || f.checking;
      forget();                                                        // before: an answer that is on its way is old
      var mine = { f: f, at: Date.now() }, sent = ask(body); mine.end = sent.then(function () {}, function () {}); saving.push(mine);
      var after = function () {
        saving = saving.filter(function (x) { return x !== mine; });
        if (owner !== me) return;
        forget(); recs.concat(home || []).forEach(function (x) { if (x !== f) x.saved = true; });
        if (cur && cur !== f) refresh(cur);
      };
      // Saved: from now on this page is like today's pages. What it shows is not compared any more, and when it is left it goes away.
      var ended = function (saved, sure) {                               // not sure: no answer came, it may have been saved
        over(); if (f.home || f.el !== el || !here(f)) return;
        if (saved) {
          if (!known) { f.unsure = {}; f.saved = false; }                // only its own save crossed its own questions
          f.gone = true; if (sure) {
          f.tried = false;
          [act, "any"].forEach(function (k) { if (f.touched[k] <= press) delete f.touched[k]; });      // typed after the press is not saved yet
          if (f.typed <= press) f.typed = 0;
          if (f.boxAt <= press) f.box = null; }
        } else refresh(f);
        if (f !== cur) setTimeout(function () { if (f !== cur && here(f) && f.el === el && !f.waiting && (f.leaving || f.gone && !work(f))) drop(f); }, 3000);     // a page that sends one after the other
      };
      return sent.then(function (res) {
        after();
        return res.clone().text().then(function (t) {
          ended(good(t), true); return res;
        }, function () { ended(true); return res; });
      }, function (e) { after(); ended(true); throw e; });
    });
  }

  /* ---------- unsaved work ---------- */
  function touch(win, el, typed) {
    var f = recOf(win); if (!f || f.home || !el || !el.closest) return;
    if (typed && !/^(search|date|month|checkbox|radio|file)$/.test(el.type) && /^(INPUT|TEXTAREA)$/.test(el.tagName) && !/search|find|filter/i.test([el.id, el.placeholder, el.name, el.getAttribute("aria-label")].join(" "))) f.typed = Date.now();
    var own = (PAGES[f.name] || {}).edits || {}, act = Object.keys(own).filter(function (k) { return el.closest(own[k]); })[0];
    if (act) { if (/\|ADMIN$/.test(owner)) f.touched[act] = Date.now(); }
    else if (typed && el.closest("dialog")) {                           // a small window: unsaved until it is closed or saved
      var d = el.closest("dialog"); if (el.type === "search") return;
      f.boxAt = Date.now(); if (f.box === d) return;
      f.box = d; d.addEventListener("close", function () { if (f.box === d) f.box = null; }, { once: true });
    }
    else if (typed && (el.closest("form") || el.tagName === "TEXTAREA" || el.closest("td") || el.type === "checkbox" && el.id !== "onlySelectedChk")) f.touched.any = Date.now();
  }
  function unsaved(f) { return !f.home && (!!f.waiting || work(f)); }
  // Something typed that was not sent.
  function work(f) {
    if (f.gone && (f.typed || f.tried)) return true;
    var w = f.el.contentWindow;
    try { if (any(f.touched) || f.box && f.box.open && f.box.isConnected) return true; var e = new w.Event("beforeunload", { cancelable: true }); w.dispatchEvent(e); return e.defaultPrevented; } catch (x) { return false; }
  }
  function busy(f) {
    var p = PAGES[f.name] || {}, w = f.home ? window : f.el.contentWindow;
    if (p.calm) return false;
    if (w.document.querySelector("dialog[open]")) return true;
    if (f.home) return false;
    return unsaved(f) || !!(p.busy && p.busy(w));
  }

  /* ---------- the line above the page: only when there is something to say. It has its own place, so it never covers a Save button ---------- */
  var bar = null, extra = null;
  function room() { document.documentElement.style.setProperty("--gk", ((bar && !bar.hidden && bar.dataset.kind !== "wait" ? bar.offsetHeight : 0) + (extra && !extra.hidden ? extra.offsetHeight : 0)) + "px"); }
  window.addEventListener("resize", room);
  function note(kind, f) { say(kind, f); room(); }
  function say(kind, f) {
    if (!kind) { if (bar) bar.hidden = true; return; }
    if (!bar) { bar = document.createElement("div"); bar.className = "gk-bar"; bar.setAttribute("role", "status"); document.getElementById("moduleViewer").prepend(bar); }
    bar.dataset.kind = kind; bar.textContent = ""; bar.hidden = false;
    var t = document.createElement("span"), b = document.createElement("button"); b.type = "button"; bar.appendChild(t);
    if (kind === "wait") { t.textContent = f && f.tried ? "Nothing is saved yet. Checking for new information. Press Save again in a moment." : "Updating"; return; }
    t.textContent = (f && f.tried ? "Nothing is saved. " : "") + (kind === "news" ? "There is new information for this page."   : (f.broken ? "Could not look for new information." : "No internet.") + " This is what you saw at " + new Date(f.at || f.born).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) + ".");
    b.textContent = kind === "news" ? "Show new" : "Try again"; bar.appendChild(b);
    b.onclick = function () {
      if (kind !== "news") { f.tried = false; note("wait"); return recheck(f); }
      if ((unsaved(f) || f.tried || f.typed) && !confirm("What you changed here is not saved. It will be cleared. Show the new information?")) return;
      note(null); reopen(f);
    };
  }

  // globe_update.js: a line of its own about a new version of the app. Empty text takes it away.
  function line(text, word, fn) {
    if (!text && !extra) return;
    if (!extra) { extra = document.createElement("div"); extra.className = "gk-bar"; extra.setAttribute("role", "status"); document.getElementById("moduleViewer").prepend(extra); }
    if (extra.dataset.text === text) return;
    extra.dataset.text = text; extra.textContent = ""; extra.hidden = !text;
    if (text) { var t = document.createElement("span"), b = document.createElement("button"); t.textContent = text; b.type = "button"; b.textContent = word; b.onclick = fn; extra.append(t, b); }
    room();
  }
  // The site has newer files for this page. Hidden without unsaved work it goes now, else when it is left.
  function old(el) { recs.slice().forEach(function (f) { if (f.el !== el) return; f.old = true; if (f !== cur && !unsaved(f)) drop(f); }); }

  // After a check: draw the page again, say that there is something new, or do nothing.
  function settle(f, again) {
    if (f.out) { f.late = true; return; }                               // comes back from count()
    if (f.home) { if (any(f.news) && document.getElementById("moduleViewer").style.display !== "block" && !document.querySelector("dialog[open]")) { f.news = {}; if (window.loadToday && window.currentUser) loadToday(); } return; }
    if (f !== cur || f.checking && !again) return;
    if (f.offline) return note("offline", f);
    if (!any(f.news)) return note(null);
    if (!f.el.contentWindow.GlobeSecure || f.waiting || f.tried || (PAGES[f.name] || {}).fresh === null || busy(f)) return note("news", f);
    note(null); f.news = {}; f.typed = 0; draw(f);
  }
  function draw(f) {
    var p = PAGES[f.name] || {}, w = f.el.contentWindow, y = w.scrollY, moved = false, stop = function () { moved = true; };
    if (p.fresh === null) return;
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (n) { w.addEventListener(n, stop, { once: true, passive: true }); });
    try { if (p.old) p.old(w); if (p.fresh) p.fresh(w); else w.load(); } catch (e) { console.error(e); return reopen(f); }
    [30, 120, 300, 600].forEach(function (ms) { setTimeout(function () { if (!moved && f === cur && Math.abs(w.scrollY - y) > 2) w.scrollTo(0, y); }, ms); });
  }

  /* ---------- the pages that stay behind ---------- */
  function frame(file) {
    var el = document.createElement("iframe"); el.title = "Module"; el.allow = "camera; geolocation; microphone";
    el.src = file + (file.indexOf("?") === -1 ? "?t=" : "&t=") + Date.now();
    document.getElementById("moduleViewer").appendChild(el); return el;
  }
  function reopen(f) { var el = frame(f.file); f.el.remove(); f.el = el; f.asked = {}; f.had = {}; f.touched = {}; f.news = {}; f.unsure = {}; f.broken = false; f.tries = 0; f.typed = 0; f.record = f.box = null; f.saved = f.offline = f.tried = f.gone = f.leaving = f.late = f.old = false; f.running = f.out = f.waiting = 0; f.checking = null; f.born = f.at = Date.now(); }
  function drop(f) { recs = recs.filter(function (x) { return x !== f; }); f.el.remove(); if (cur === f) cur = null; }
  function filming(f) { try { return [].some.call(f.el.contentDocument.querySelectorAll("video"), function (v) { return !!v.srcObject; }); } catch (e) { return true; } }

  function leave() {
    var f = cur; if (!f) return; cur = null; note(null);
    try { f.y = f.el.contentWindow.scrollY; } catch (e) {}
    if (f.gone) { f.leaving = true; if (!f.waiting) return drop(f); }    // something was saved from it: the next opening reads it anew
    if (SINGLE[f.name] || filming(f) || f.old && !unsaved(f) || f.file.indexOf("?") !== -1 && !unsaved(f)) return drop(f);
    f.el.style.display = "none"; f.left = Date.now();
    // Above the limit the page that was left first goes. One with unsaved work is never thrown away.
    var rest = recs.filter(function (x) { return x !== f; }).sort(function (a, b) { return a.left - b.left; });
    for (var i = 0; recs.length > LIMIT && i < rest.length; i++) if (!unsaved(rest[i])) drop(rest[i]);
  }
  function open(file) {
    sameUser();
    var name = file.split("?")[0], f = recs.filter(function (x) { return x.file === file; })[0];
    if (cur !== f || f && f.gone) leave();
    if (f && recs.indexOf(f) !== -1 && (f.leaving || f.gone && !work(f))) { if (f.waiting) { f.leaving = true; f.file = ""; } else drop(f); f = null; }      // its last save may finish behind
    if (f && recs.indexOf(f) === -1) f = null;
    if (!f) { cur = { file: file, name: name, asked: {}, had: {}, touched: {}, news: {}, unsure: {}, tries: 0, out: 0, born: Date.now(), at: Date.now() }; cur.el = frame(file); recs.push(cur); return; }
    f.el.style.display = ""; cur = f;
    var w = f.el.contentWindow, day = function (t) { return new Date(t).toDateString(); };
    if (!w.GlobeSecure && w.document.readyState === "complete" || !unsaved(f) && (f.old || Date.now() - f.born > HOUR || day(f.born) !== day(Date.now()) || w.document.readyState === "complete" && f.name !== "globe_staff_form.html" && !f.out && !Object.keys(f.asked).length)) return reopen(f);
    if (f.y !== undefined) w.scrollTo(0, f.y);
    if (any(f.news) && !f.saved && !f.checking) settle(f);               // known already: draw it before asking again
    if (any(f.news) || f.offline || f.saved || Date.now() - f.at > FRESH) recheck(f);
  }
  function recheck(f) {
    var list = Object.keys(f.asked).map(function (a) { return f.asked[a]; }); if (!list.length) { f.saved = f.offline = false; f.unsure = {}; return; }
    var p = PAGES[f.name] || {}; try { if (p.old && !unsaved(f)) p.old(f.el.contentWindow); } catch (e) {}
    if (f.saved) note("wait"); f.saved = false; check(f, list);
  }

  // A page from which something was saved goes away when it is left. If something else is typed in it, ask first.
  function mayLeave() { return !cur || !cur.gone || !work(cur) || confirm("Something you typed on this page is not saved. It will be cleared. Leave the page?"); }
  // Runs before globe_app.js puts the phone's Back button around the same two.
  document.addEventListener("DOMContentLoaded", function () {
    var go = window.openModule, home_ = window.closeModule; if (!go || !home_) return;
    window.openModule = function (file, id) { if (mayLeave()) go(file, id); };
    window.closeModule = function () {
      if (mayLeave()) return home_();
      if (!(history.state && history.state.globePage)) history.pushState({ globePage: 1 }, "");      // Back was pressed, but the page stays
    };
  });

  // Before logout: the names of the pages that have unsaved work.
  function open_work() { return recs.filter(unsaved); }
  // The Back button can bring back a window that was left: without a login nothing of it is shown.
  window.addEventListener("pageshow", function (e) { if (e.persisted && !who()) { clear(); location.reload(); } });

  return { read: read, write: write, touch: touch, clear: clear, open: open, leave: leave, line: line, old: old,
    isOld: function (some) { return some ? recs.some(function (f) { return f.old; }) : !!(cur && cur.old); },
    renew: function () { if (cur) { note(null); reopen(cur); } },
    sending: function () { return recs.some(function (f) { return f.waiting; }); }, unsaved: function () { return open_work().length; },
    force: function (win) { var f = recOf(win); if (f) { f.force = true; setTimeout(function () { f.force = false; }, 0); } },
    size: function () { return { pages: recs.length, letters: size, limit: LIMIT }; } };
})();
