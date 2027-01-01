/* The Globe: loading screen, glossy report pictures and styled Excel files. Loaded on every inner page, after globe_navy.js. */
(function () {
  var STYLE = "plant";           // loading screen: "plant", "page", "ring" or "steps"
  var XLSX_URL = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.min.js";
  var XLSX_SRI = "sha384-TKzdYxq/t9UpLrJcIQu2hpfQg+oSoJVDkhWcS4zuzQmzQTBx5gSMhINXD2uGv0jw";
  var NAMES = {
    getStaff: "Staff list", getStaffAttendance: "Attendance", getHolidays: "Holidays", getSelfAttendanceLogs: "Selfie punches",
    getPayrollData: "Payroll", getPayrollRequests: "Payslip requests", getLeaveRequests: "Leave requests",
    getSubjectMapping: "Subjects", getSubjectMappings: "Subjects", getTimeTable: "Time table"
  };

  /* ---------- letterhead: which name goes on top ---------- */
  var ADDRESS = "D.No. 27-15/31, Ayodhya Nagar, Madhurawada, Visakhapatnam-48";
  // One wing only gives that institution's own name; anything else gives the full name.
  function school(wing) {
    var w = String(wing || "").toUpperCase(), both = /BOTH|ALL|&/.test(w), jc = /COLLEGE/.test(w), sc = /GLOBE SCHOOL|PRIMARY|HIGH_SCHOOL|HS_CO/.test(w);
    return both || jc === sc ? "The Globe School & Junior College" : jc ? "The Globe Junior College" : "The Globe School";
  }
  function put(q, t) { document.querySelectorAll(q).forEach(function (e) { e.textContent = t; }); }
  function letterhead(title, wing) {
    return '<div class="lh"><img src="logo_full.webp" alt=""><div><h2>' + school(wing).replace("&", "&amp;") + "</h2><small>" + ADDRESS + "</small><p>" + title + "</p></div></div>";
  }

  /* ---------- loading screen ---------- */
  function el(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }
  function rep(n, s) { return new Array(n + 1).join(s); }
  var LEAVES = [3, 2, 1, 4, 5];
  var BODY = {
    plant: function () {
      return '<div class="gl-card"><div class="gl-plant">' + ["stem", "globe"].concat(LEAVES.map(function (n) { return "leaf" + n; })).map(function (p) {
        return '<img alt="" class="p-' + p + '" src="logo_' + p + '.webp">';
      }).join("") + '</div><b class="gl-msg"></b><div class="gl-bar"><i></i></div><span class="gl-pct"></span></div>';
    },
    page: function () {
      return '<div class="gl-top"><i></i></div><div class="gl-skel"><div class="gl-sh"><img alt="" src="logo_full.webp"><div><b class="gl-msg"></b><span class="gl-pct"></span></div></div>' +
        '<div class="gl-k">' + rep(5, "<s></s>") + '</div><s class="gl-f"></s><div class="gl-t"><s class="gl-th"></s>' + rep(7, "<div>" + rep(5, "<s></s>") + "</div>") + "</div></div>";
    },
    ring: function () {
      return '<div class="gl-glass"><div class="gl-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><circle class="gl-arc" cx="60" cy="60" r="54" pathLength="100"/></svg><span class="gl-orbit"></span><div class="gl-disc"><img alt="" src="logo_full.webp"></div></div><b class="gl-msg"></b><span class="gl-pct"></span></div>';
    },
    steps: function () {
      return '<div class="gl-card gl-wide"><div class="gl-sh"><img alt="" src="logo_full.webp"><div><b class="gl-msg"></b><span class="gl-pct"></span></div></div><ul></ul><div class="gl-bar"><i></i></div></div>';
    }
  };
  function Loader(box, style) {
    this.box = box; this.style = style || STYLE; this.steps = {};
    box.className = "gl gs-" + this.style; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite");
    box.innerHTML = BODY[this.style]();
  }
  Loader.prototype = {
    // It comes only when the wait is longer than a moment: what is already here shows without it.
    show: function (msg) {
      var b = this.box; clearTimeout(this.t); clearTimeout(this.d); b.classList.remove("gl-out"); if (msg) this.msg(msg);
      if (b.style.display !== "flex") { b.style.display = "none"; this.d = setTimeout(function () { b.style.display = "flex"; }, 350); }
    },
    msg: function (m) { this.box.querySelector(".gl-msg").textContent = m; },
    set: function (p) {
      p = Math.max(0, Math.min(100, p)); this.at = p; this.box.style.setProperty("--p", p.toFixed(2));
      var need = [2, 14, 26, 38, 50, 62, 74]; this.box.querySelectorAll(".gl-plant img").forEach(function (i, n) { i.classList.toggle("on", p >= need[n]); });
    },
    count: function (n, of) { this.box.querySelector(".gl-pct").textContent = of ? n + " of " + of + " ready" : ""; },
    // Moves all the time: it glides towards the next real answer and never reaches it before the server does.
    run: function () {
      var me = this, last = performance.now(); cancelAnimationFrame(me.raf); me.set(0);
      (function tick(now) {
        if (live !== me) return; var dt = Math.min(100, now - last) / 1000, aim = total ? 96 * (done + .9 * (done < total)) / total : 20; last = now;
        me.set(me.at + Math.max(0, aim - me.at) * (1 - Math.exp(-dt / (me.at < 96 * done / (total || 1) ? .35 : 2.6)))); me.raf = requestAnimationFrame(tick);
      })(last);
    },
    step: function (name, done) {
      var ul = this.box.querySelector("ul"); if (!ul || !name) return;
      if (!this.steps[name]) { this.steps[name] = document.createElement("li"); this.steps[name].textContent = name; ul.appendChild(this.steps[name]); }
      if (done) this.steps[name].className = "ok";
    },
    hide: function () { var b = this.box; clearTimeout(this.d); if (b.style.display !== "flex") return; b.classList.add("gl-out"); clearTimeout(this.t); this.t = setTimeout(function () { b.style.display = "none"; }, 260); }
  };

  var total = 0, done = 0, live = null;
  function progress() { if (live) live.count(done, total); }
  // Counts the real server answers. The calls themselves are not changed or delayed.
  var send = window.fetch;
  window.fetch = function (u, o) {
    var m = /[?&]action=([A-Za-z]+)/.exec(String(u && u.url || u)), name = m && NAMES[m[1]], p = send.apply(window, arguments);
    if (name) {
      total++; if (live) live.step(name); progress();
      var end = function () { done++; if (live) live.step(name, true); progress(); };
      p.then(end, end);
    }
    return p;
  };
  function start(loader, msg) { if (live !== loader) { total = 0; done = 0; loader.steps = {}; var ul = loader.box.querySelector("ul"); if (ul) ul.innerHTML = ""; } var again = live === loader; live = loader; loader.show(msg); progress(); if (!again) loader.run(); }
  function stop(loader) { if (live !== loader) return; live = null; loader.set(100); loader.hide(); }

  document.addEventListener("DOMContentLoaded", function () {
    [["attLoadingOverlay", "setAttLoading", "Opening attendance"], ["payLoadingOverlay", "setPayLoading", "Opening payroll"]].forEach(function (x) {
      var box = document.getElementById(x[0]); if (!box || !window[x[1]]) return;
      var L = new Loader(box);
      window[x[1]] = function (show) { if (show) start(L, x[2]); else stop(L); };
    });
    // Pages without their own loading screen: show it only when the first load takes a moment and there is nothing on the page yet.
    var pg = location.pathname, first = /directory/.test(pg) ? "Opening staff directory" : /subject_mapping/.test(pg) ? "Opening subjects" : /staff_leave/.test(pg) ? "Opening leave" : "";
    if (first) window.addEventListener("load", function () {
      setTimeout(function () {
        if (total <= done || document.querySelector("tbody tr td:nth-child(3)")) return;
        var box = document.body.appendChild(document.createElement("div")), L = new Loader(box); live = L; L.show(first); progress(); L.run();
        var end = Date.now() + 45000, iv = setInterval(function () { if (done >= total || Date.now() > end) { clearInterval(iv); stop(L); } }, 80);
      }, 200);
    });
  });

  /* ---------- find a person: a drop-down that can be searched by name or ID ---------- */
  // The page's own <select> stays as it is underneath, so the page code keeps working.
  function finder(sel, word) {
    if (!sel || sel.finder) return; sel.finder = true;
    var btn = document.createElement("button"), pop = el('<div class="gf" role="dialog"><div class="gf-box"><div class="gf-top"><input type="text" class="gf-q" role="combobox" aria-expanded="true" aria-controls="gf-' + sel.id + '" autocomplete="off" spellcheck="false"><button type="button" class="gf-x" aria-label="Close">✖</button></div><ul class="gf-l" role="listbox" id="gf-' + sel.id + '"></ul></div></div>');
    var q = pop.querySelector("input"), list = pop.querySelector("ul"), at = 0, rows = [];
    btn.type = "button"; btn.className = "sel gf-btn"; btn.setAttribute("aria-haspopup", "dialog"); btn.style.minWidth = sel.style.minWidth;
    q.placeholder = word; q.setAttribute("aria-label", word); pop.setAttribute("aria-label", word);
    sel.classList.add("gf-old"); sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true"); sel.after(btn); document.body.appendChild(pop);
    var parts = function (t) { var m = /^([A-Z0-9-]*\d)\s*[-\u2013\u2014]\s*(.+)$/.exec(t.trim()); return m ? { id: m[1], name: m[2] } : { id: "", name: t.trim() }; };
    function label() {
      var o = sel.options[sel.selectedIndex], p = parts(o ? o.text : ""); btn.textContent = ""; btn.style.display = sel.style.display === "none" ? "none" : ""; btn.disabled = sel.disabled;
      var b = document.createElement("span"); b.textContent = p.name || word; btn.appendChild(b); if (p.id) { var i = document.createElement("em"); i.textContent = p.id; btn.appendChild(i); }
    }
    function mark() { list.querySelectorAll("li").forEach(function (li, i) { var on = i === at; li.classList.toggle("on", on); li.setAttribute("aria-selected", on); if (on) { q.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); } }); }
    function fill() {
      var words = q.value.toLowerCase().split(/\s+/).filter(Boolean); list.textContent = ""; at = 0;
      rows = Array.from(sel.options).filter(function (o) { var t = (o.text + " " + o.text.replace(/[^a-z0-9]/gi, "")).toLowerCase(); return (o.value || !words.length) && words.every(function (w) { return t.indexOf(w) >= 0; }); });
      rows.forEach(function (o, i) {
        var p = parts(o.text), li = document.createElement("li"), b = document.createElement("b"), e = document.createElement("em"); b.textContent = p.name; e.textContent = p.id; li.append(b, e);
        li.id = "gf-" + sel.id + "-" + i; li.setAttribute("role", "option"); if (o.selected && !words.length) at = i; li.addEventListener("click", function () { pick(o); }); list.appendChild(li);
      });
      if (!rows.length) { var n = document.createElement("li"); n.className = "gf-none"; n.textContent = "No name or ID matches"; list.appendChild(n); } else mark();
    }
    function pick(o) { sel.value = o.value; label(); close(); sel.dispatchEvent(new Event("change", { bubbles: true })); }
    function close() { pop.classList.remove("open"); btn.focus({ preventScroll: true }); }
    function open() {
      q.value = ""; pop.classList.add("open"); fill(); var r = btn.getBoundingClientRect(), box = pop.firstElementChild;
      if (innerWidth > 700) { var w = Math.max(r.width, 340), h = Math.min(420, Math.max(innerHeight - r.bottom, r.top) - 16), up = innerHeight - r.bottom < h; box.style.cssText = "width:" + w + "px;max-height:" + h + "px;left:" + Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px;" + (up ? "bottom:" + (innerHeight - r.top + 6) + "px" : "top:" + (r.bottom + 6) + "px"); } else box.style.cssText = "";
      q.focus(); mark();
    }
    btn.addEventListener("click", open); q.addEventListener("input", fill); pop.querySelector(".gf-x").addEventListener("click", close);
    pop.addEventListener("mousedown", function (e) { if (e.target === pop) { e.preventDefault(); close(); } });
    btn.addEventListener("keydown", function (e) { if (e.key === "ArrowDown") { e.preventDefault(); open(); } });
    q.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); at = Math.max(0, Math.min(rows.length - 1, at + (e.key === "ArrowDown" ? 1 : -1))); mark(); }
      else if (e.key === "Enter") { e.preventDefault(); if (rows[at]) pick(rows[at]); } else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); close(); }
    });
    // The page fills the list later and sometimes sets the value itself: follow both.
    new MutationObserver(function () { label(); if (pop.classList.contains("open")) fill(); }).observe(sel, { childList: true, attributes: true, attributeFilter: ["style", "disabled"] });
    var own = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
    Object.defineProperty(sel, "value", { configurable: true, get: function () { return own.get.call(sel); }, set: function (v) { own.set.call(sel, v); label(); } });
    sel.addEventListener("change", label); label();
  }

  /* ---------- school name on every page, photo of the signed-in person on Home ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    var bar = document.querySelector(".topbar h1, .hero h1"), home = document.querySelector("#dashHome .home-head > div");
    if (bar) { var logo = document.querySelector(".topbar .brand-logo"); if (logo) logo.remove(); bar.before(el('<div class="gp-brand"><img src="logo_full.webp" alt="">The Globe School &amp; Junior College</div>')); }
    if (home) home.prepend(el('<div class="gh-name"><b>The Globe School &amp; Junior College</b><span>Madhurawada, Visakhapatnam</span></div>'));
  });
  function face(user, staff) {
    var top = document.querySelector("#userMenu summary"); if (!top || !user) return;
    var id = String(user.id || "").toUpperCase(), me = (staff || []).filter(function (s) { return String(s.EmpID || "").replace(/^'/, "").toUpperCase() === id; })[0];
    var name = String(user.name || id), old = top.querySelector("svg, .gh-face"), box = document.createElement("i"); box.className = "gh-face";
    box.textContent = name.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase(); if (old) old.replaceWith(box);
    var m = /(?:id=|\/d\/)([A-Za-z0-9_-]{10,})/.exec(me && me.PhotoURL || ""); if (!m) return;
    // globe_secure.js fetches this address through the signed-in session; the photo itself is never public.
    var img = document.createElement("img"); img.alt = ""; img.onload = function () { if (img.naturalWidth > 1) box.classList.add("has"); }; img.onerror = function () { img.remove(); box.classList.remove("has"); };
    img.src = "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w200"; box.appendChild(img);
  }
  // Home already asks for the staff list; its answer is reused here, so nothing is asked twice.
  if (!/globe_/.test(location.pathname)) {
    var ask = window.fetch;
    window.fetch = function (u, o) {
      var p = ask.apply(window, arguments), act = o && typeof o.body === "string" && (/"action":"(getStaff|empLogin)"/.exec(o.body) || [])[1];
      if (act && document.getElementById("userMenu")) {
        var user = window.currentUser;
        p.then(function (r) { return r.clone().json(); }).then(function (d) {
          if (!d || !d.ok || user !== window.currentUser) return;
          if (act === "getStaff") face(user, d.staff);
          else face(user, d.employee && [{ EmpID: d.employee.empId, PhotoURL: d.employee.photoUrl }]);
        }).catch(function () {});
      }
      return p;
    };
  }

  document.addEventListener("DOMContentLoaded", function () {
    finder(document.getElementById("selEmpSummary"), "Type a name or Emp ID"); finder(document.getElementById("mEmpId"), "Type a name or Emp ID"); finder(document.getElementById("teacherPick"), "Type a name or Emp ID"); finder(document.getElementById("fFaculty"), "Type a teacher name");
  });

  /* ---------- report pictures (PNG) ---------- */
  var C = { navy: "#12304a", mid: "#1f5f8b", gold: "#e3b45c", pale: "#e3edf4", ink: "#142636", grey: "#526270", line: "#d5dde4" };
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function mix(hex, k) { // k above 0 is lighter, below 0 is darker
    var n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 0; k = Math.abs(k);
    return "rgb(" + [n >> 16, n >> 8 & 255, n & 255].map(function (v) { return Math.round(v + (to - v) * k); }).join() + ")";
  }
  function Paper(w, h) {
    var s = 2, cv = document.createElement("canvas"); cv.width = w * s; cv.height = h * s;
    var c = cv.getContext("2d"); c.scale(s, s); this.cv = cv; this.c = c; this.w = w; this.h = h;
    var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#f7fafc"); g.addColorStop(1, "#dfe8ef"); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  Paper.prototype = {
    text: function (t, x, y, size, o) {
      o = o || {}; var c = this.c; t = String(t == null ? "" : t); c.fillStyle = o.fill || C.ink; c.textAlign = o.align || "left"; c.textBaseline = "alphabetic";
      do { c.font = (o.w || 500) + " " + size + "px Outfit, 'Segoe UI', sans-serif"; } while (o.max && c.measureText(t).width > o.max && --size > 8);
      c.fillText(t, x, y); return c.measureText(t).width;
    },
    // a solid colour panel with a lit top edge and a soft reflection
    gloss: function (x, y, w, h, r, hex, flat) {
      var c = this.c, g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, mix(hex, .26)); g.addColorStop(.48, hex); g.addColorStop(1, mix(hex, -.16));
      c.save(); if (!flat) { c.shadowColor = "#12304a38"; c.shadowBlur = 16; c.shadowOffsetY = 6; } rr(c, x, y, w, h, r); c.fillStyle = g; c.fill(); c.restore();
      c.save(); rr(c, x, y, w, h, r); c.clip(); var s = c.createLinearGradient(0, y, 0, y + h * .5); s.addColorStop(0, "#ffffff52"); s.addColorStop(1, "#ffffff10");
      c.fillStyle = s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h * .36); c.quadraticCurveTo(x + w / 2, y + h * .58, x, y + h * .44); c.closePath(); c.fill(); c.restore();
      rr(c, x + .5, y + .5, w - 1, h - 1, r); c.strokeStyle = mix(hex, -.2); c.lineWidth = 1; c.stroke();
    },
    card: function (x, y, w, h, r) {
      var c = this.c, g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#f1f6fa");
      c.save(); c.shadowColor = "#12304a26"; c.shadowBlur = 18; c.shadowOffsetY = 6; rr(c, x, y, w, h, r); c.fillStyle = g; c.fill(); c.restore();
      rr(c, x + .5, y + .5, w - 1, h - 1, r); c.strokeStyle = "#ffffff"; c.lineWidth = 1.5; c.stroke();
    },
    head: function (logo, title, sub, wing) {
      var c = this.c, w = this.w, h = 118; this.gloss(24, 24, w - 48, h, 20, C.navy);
      var g = c.createLinearGradient(24, 0, w - 24, 0); g.addColorStop(0, "#b98a35"); g.addColorStop(.5, "#ffe6ad"); g.addColorStop(1, "#b98a35");
      c.save(); rr(c, 24, 24, w - 48, h, 20); c.clip(); c.fillStyle = g; c.fillRect(24, 24 + h - 5, w - 48, 5); c.restore();
      c.save(); c.shadowColor = "#00000055"; c.shadowBlur = 12; c.beginPath(); c.arc(92, 81, 41, 0, 7); c.fillStyle = "#fff"; c.fill(); c.restore();
      if (logo) c.drawImage(logo, 60, 48, 64, 64);
      this.text(school(wing), 152, 74, 29, { w: 600, fill: "#fff" });
      this.text(ADDRESS, 152, 102, 15, { fill: "#d5e1ea" });
      this.text(title, w - 52, 74, 23, { w: 600, fill: "#ffe0a0", align: "right" }); this.text(sub, w - 52, 102, 15, { fill: "#d5e1ea", align: "right" });
    },
    foot: function (left) { this.text(left, 30, this.h - 20, 13, { fill: C.grey }); this.text("Generated " + new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }), this.w - 30, this.h - 20, 13, { fill: C.grey, align: "right" }); },
    save: function (name) { var a = document.createElement("a"); a.download = name; a.href = this.cv.toDataURL("image/png"); document.body.appendChild(a); a.click(); a.remove(); }
  };
  function ready() {
    var fonts = document.fonts ? Promise.all(["500", "600"].map(function (w) { return document.fonts.load(w + " 16px Outfit"); })).catch(function () {}) : Promise.resolve();
    var logo = new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = "logo_full.webp"; });
    return Promise.all([logo, fonts]).then(function (r) { return r[0]; });
  }
  function monthName(ym) { var p = String(ym).split("-"); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" }); }
  var CODE = { P: ["Present", "#22704f"], A: ["Absent", "#b3372f"], H: ["Holiday", "#8a94a0"], PH: ["Festival", "#b0832e"], SS: ["2nd Saturday", "#5b7690"], CL: ["Casual leave", "#1f5f8b"], S: ["Sick leave", "#7a3f68"], EL: ["Earned leave", "#2b8089"], PL: ["Paternity leave", "#4c5f9a"], HD: ["Half day", "#b0602f"] };

  // d: { emp, ym, days: [{code, title, first}], sum, pct }
  function monthCard(d) {
    return ready().then(function (logo) {
      var cols = 7, first = d.first, rows = Math.ceil((first + d.days.length) / 7), p = new Paper(1440, 330 + 46 + rows * 104 + 64);
      p.head(logo, "Attendance report", monthName(d.ym), d.emp.Wing);
      p.card(24, 164, 1392, 128, 18);
      p.text(d.emp.FullName, 52, 214, 30, { w: 600, fill: C.navy, max: 620 }); p.text([d.emp.EmpID, d.emp.Designation, d.emp.Wing].filter(Boolean).join("  •  "), 52, 246, 16, { fill: C.grey, max: 700 });
      p.gloss(1180, 182, 212, 92, 16, C.gold, true); p.text(d.pct, 1286, 230, 32, { w: 600, fill: C.navy, align: "center" }); p.text("Attendance", 1286, 256, 15, { fill: C.navy, align: "center" });
      p.c.fillStyle = C.line; rr(p.c, 52, 264, 1100, 10, 5); p.c.fill(); var f = Math.max(10, 1100 * Math.min(1, parseFloat(d.pct) / 100 || 0)); p.gloss(52, 264, f, 10, 5, C.mid, true);
      // month as a calendar
      var x0 = 24, y0 = 316, cw = 146, ch = 104;
      p.card(x0, y0, cw * 7 + 24, 54 + rows * ch, 18); p.gloss(x0, y0, cw * 7 + 24, 44, 14, C.mid, true);
      ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(function (n, i) { p.text(n, x0 + 12 + i * cw + cw / 2, y0 + 28, 16, { w: 600, fill: "#fff", align: "center" }); });
      d.days.forEach(function (q, i) {
        var k = first + i, x = x0 + 12 + (k % 7) * cw + 5, y = y0 + 52 + Math.floor(k / 7) * ch, m = CODE[q.code], w = cw - 10, h = ch - 10;
        if (m) p.gloss(x, y, w, h, 12, m[1], true); else { rr(p.c, x, y, w, h, 12); p.c.fillStyle = "#e9eff4"; p.c.fill(); }
        p.text(i + 1, x + 12, y + 26, 17, { w: 600, fill: m ? "#fff" : C.grey });
        p.text(m ? q.code : "-", x + w - 12, y + 40, m ? 30 : 20, { w: 600, fill: m ? "#fff" : C.grey, align: "right" });
        if (m) p.text(q.title || m[0], x + 12, y + h - 14, 14, { fill: "#fff", max: w - 24 });
      });
      // totals
      var tx = x0 + cw * 7 + 48, tw = 1416 - tx; p.card(tx, y0, tw, 54 + rows * ch, 18); p.text("Month total", tx + 22, y0 + 34, 19, { w: 600, fill: C.navy });
      var keys = Object.keys(CODE), rh = (rows * ch) / keys.length;
      keys.forEach(function (k, i) { var y = y0 + 52 + i * rh; p.gloss(tx + 20, y, 42, Math.min(32, rh - 8), 8, CODE[k][1], true); p.text(k, tx + 41, y + Math.min(32, rh - 8) / 2 + 5, 14, { w: 600, fill: "#fff", align: "center" }); p.text(CODE[k][0], tx + 76, y + 21, 16, { fill: C.ink }); p.text(d.sum[k] || 0, tx + tw - 24, y + 22, 20, { w: 600, fill: C.navy, align: "right" }); });
      p.foot("Attendance counts a half day as 0.5. Holidays are not counted."); return p;
    });
  }
  // d: { emp, rows: [{ym, s, pct}], tot, pct, note }
  function yearCard(d) {
    return ready().then(function (logo) {
      var p = new Paper(1440, 1010), keys = Object.keys(CODE), xs = keys.map(function (k, i) { return 262 + i * 76; });
      p.head(logo, "Yearly attendance", "April 2026 to March 2027", d.emp.Wing);
      p.card(24, 164, 1392, 104, 18); p.text(d.emp.FullName, 52, 210, 28, { w: 600, fill: C.navy, max: 800 }); p.text([d.emp.EmpID, d.emp.Designation, d.emp.Wing].filter(Boolean).join("  •  "), 52, 242, 16, { fill: C.grey, max: 900 });
      p.gloss(1180, 178, 212, 76, 16, C.gold, true); p.text(d.pct, 1286, 218, 28, { w: 600, fill: C.navy, align: "center" }); p.text("Whole year", 1286, 241, 15, { fill: C.navy, align: "center" });
      p.card(24, 292, 1392, 640, 18); p.gloss(24, 292, 1392, 50, 14, C.mid, true); p.text("Month", 52, 324, 16, { w: 600, fill: "#fff" });
      keys.forEach(function (k, i) { p.text(k, xs[i], 324, 16, { w: 600, fill: "#fff", align: "center" }); }); p.text("Attendance", 1030, 324, 16, { w: 600, fill: "#fff" });
      d.rows.forEach(function (r, i) {
        var y = 348 + i * 44, v = parseFloat(r.pct); if (i % 2) { p.c.fillStyle = "#e9f0f5"; p.c.fillRect(34, y, 1372, 44); }
        p.text(monthName(r.ym), 52, y + 28, 16, { w: 600, fill: C.navy });
        keys.forEach(function (k, j) { p.text(r.s[k] || "-", xs[j], y + 28, 16, { w: r.s[k] ? 600 : 400, fill: r.s[k] ? CODE[k][1] : "#9aa7b3", align: "center" }); });
        rr(p.c, 1030, y + 16, 270, 13, 6.5); p.c.fillStyle = "#d3dde5"; p.c.fill(); if (v > 0) p.gloss(1030, y + 16, Math.max(13, 270 * v / 100), 13, 6.5, v >= 90 ? "#22704f" : v >= 75 ? C.mid : "#b3372f", true);
        p.text(isNaN(v) ? "-" : r.pct, 1388, y + 28, 16, { w: 600, fill: C.navy, align: "right" });
      });
      p.gloss(34, 880, 1372, 44, 12, C.navy, true); p.text("Year total", 52, 908, 17, { w: 600, fill: "#fff" }); keys.forEach(function (k, j) { p.text(d.tot[k] || 0, xs[j], 908, 17, { w: 600, fill: "#fff", align: "center" }); }); p.text(d.pct, 1388, 908, 18, { w: 600, fill: "#ffe0a0", align: "right" });
      p.text("Festival holidays: " + (d.note || "none listed"), 30, 962, 14, { fill: C.grey, max: 1380 });
      p.foot("P present, A absent, H holiday, PH festival, SS 2nd Saturday, CL casual, S sick, EL earned, PL paternity, HD half day"); return p;
    });
  }
  // m: time table model made by globe_timetable.html
  function timetable(m) {
    return ready().then(function (logo) {
      var dw = 122, rh = m.tall ? 142 : 82, hh = m.groups ? 92 : 58, narrow = 58, wide = Math.max(182, Math.min(190, 1500 / m.cols.filter(function (c) { return !c.merged; }).length)), W = 48 + dw + 16;
      m.cols.forEach(function (c) { c.w = c.merged ? narrow : wide; W += c.w; }); W = Math.round(W);
      var p = new Paper(Math.max(1080, W), 164 + hh + 12 + m.days.length * rh + 86), left = (p.w - W) / 2; p.head(logo, m.title, "Time table, session 2026-27", m.wing);
      var x0 = 24 + left, y0 = 164, bw = W - 48; p.card(x0, y0, bw, hh + 12 + m.days.length * rh + 8, 18); p.gloss(x0, y0, bw, hh, 14, C.navy, true);
      p.text(m.head || "Day", x0 + 20, y0 + hh / 2 + 6, 16, { w: 600, fill: "#fff" });
      var x = x0 + dw + 8, gx = {};
      m.cols.forEach(function (c) {
        if (c.group) { gx[c.group] = gx[c.group] || [x, x]; gx[c.group][1] = x + c.w; }
        if (c.merged) { p.gloss(x + 4, y0 + hh + 10, c.w - 8, m.days.length * rh - 6, 12, c.merged.kind === "break" ? C.gold : "#6b8299", true);
          p.c.save(); p.c.translate(x + c.w / 2 + 6, y0 + hh + 8 + m.days.length * rh / 2); p.c.rotate(-Math.PI / 2); p.text(c.merged.text, 0, 0, m.days.length > 1 ? 18 : 14, { w: 600, fill: c.merged.kind === "break" ? C.navy : "#fff", align: "center" }); p.c.restore();
          var t = c.label.split("-"); p.text(t[0], x + c.w / 2, y0 + hh / 2 - 3, 13, { fill: "#d5e1ea", align: "center" }); p.text(t[1] || "", x + c.w / 2, y0 + hh / 2 + 14, 13, { fill: "#d5e1ea", align: "center" });
        } else { var cy = m.groups ? y0 + 62 : y0 + 26; if (c.no) p.text("Period " + c.no, x + c.w / 2, cy, 15, { w: 600, fill: "#ffe0a0", align: "center" }); p.text(c.label.replace("-", " - "), x + c.w / 2, cy + (c.no ? 20 : 8), 14, { fill: "#fff", align: "center" }); }
        x += c.w;
      });
      Object.keys(gx).forEach(function (g) { p.text(g, (gx[g][0] + gx[g][1]) / 2, y0 + 30, 17, { w: 600, fill: "#ffe0a0", align: "center" }); });
      m.days.forEach(function (d, i) {
        var y = y0 + hh + 8 + i * rh; p.gloss(x0 + 8, y + 2, dw - 6, rh - 6, 12, C.mid, true); p.text(d.day, x0 + 8 + (dw - 6) / 2, y + rh / 2 + 5, 16, { w: 600, fill: "#fff", align: "center" });
        var x = x0 + dw + 8;
        m.cols.forEach(function (c, j) {
          var q = d.cells[j]; if (c.merged) { x += c.w; return; } var w = c.w - 8, h = rh - 6, tx = x + 4, ty = y + 2;
          if (!q) { rr(p.c, tx, ty, w, h, 12); p.c.fillStyle = "#e6edf2"; p.c.fill(); p.text(m.free || "-", tx + w / 2, ty + h / 2 + 5, 14, { fill: "#8595a3", align: "center" }); x += c.w; return; }
          p.card(tx, ty, w, h, 12); p.c.save(); rr(p.c, tx, ty, w, h, 12); p.c.clip(); p.c.fillStyle = q.color; p.c.fillRect(tx, ty, 6, h); p.c.restore();
          p.gloss(tx + 14, ty + 10, 34, 24, 7, q.color, true); p.text(q.code, tx + 31, ty + 27, 14, { w: 600, fill: "#fff", align: "center" });
          if (m.tall) { // the A4 page of the PDF: the subject beside the code, the full name of the teacher below in up to three lines
            p.text(q.name, tx + 56, ty + 29, 19, { w: 600, fill: C.navy, max: w - 62 });
            var line = [""]; p.c.font = "500 17px Outfit, 'Segoe UI', sans-serif";
            String(q.sub || "").split(/\s+/).forEach(function (t) { var a = line[line.length - 1], b = a ? a + " " + t : t; if (a && line.length < 3 && p.c.measureText(b).width > w - 24) line.push(t); else line[line.length - 1] = b; });
            line.forEach(function (t, z) { p.text(t, tx + 14, ty + 62 + z * 23, 17, { fill: C.ink, max: w - 24 }); }); x += c.w; return;
          }
          if (q.sub) p.text(q.sub, tx + w - 9, ty + 27, 14, { fill: C.grey, align: "right", max: w - 62 });
          p.text(q.name, tx + 14, ty + 59, 17, { w: 600, fill: q.clash ? "#b3372f" : C.navy, max: w - 22 }); x += c.w;
        });
      });
      p.foot("Educate, Empower, Excel"); return p;
    });
  }

  /* ---------- Excel ---------- */
  var TITLES = { Month_Register: "Monthly attendance register", Attendance: "Staff attendance", Payroll: "Staff payroll", Bank_Transfer: "Bank transfer sheet", Bank_Payroll: "Bank payroll sheet", TimeTable_Master: "Time table, full list" };
  // Fees: school, hostel, bus, last year and total in their own colours. Only a sheet that has the heading "School net fee".
  var TONES = { School: "DDEBF7", Hostel: "FCE8D6", Bus: "E2F0D9", "Last year": "EADFF2", Total: "FFF2CC" }, RUPEES = '[>=10000000]##\\,##\\,##\\,##0;[>=100000]##\\,##\\,##0;#,##0';
  // Payroll Excel: days, cuts, additions and net pay in the same colours. Only the sheet "Payroll" that has the heading "LOP deduction".
  var PAY_TONES = { Days: "DDEBF7", P: "DDEBF7", Hol: "DDEBF7", HD: "DDEBF7", CL: "DDEBF7", "LOP days": "FCE8D6", "LOP deduction": "FCE8D6", Lates: "FCE8D6", "Late days": "FCE8D6", "Late deduction": "FCE8D6", Bonus: "E2F0D9", Advance: "EADFF2", "Net pay": "FFF2CC" };
  var PAY_WIDTH = { "S.No": 7, Salary: 12, "LOP deduction": 12, "Late deduction": 12, Bonus: 10, Advance: 10, "Net pay": 13 }, PAY_MONEY = /^(Salary|LOP deduction|Late deduction|Bonus|Advance|Net pay)$/;
  function toneOf(h) { var m = /^(School|Hostel|Bus|Last year|Total) (fee|concession|net fee|paid|balance|due now)$/.exec(h); return m ? TONES[m[1]] : ""; }
  // Saves the file. A sheet in those colours also keeps its heading rows and first column in sight. If that cannot be added, the file is saved without it.
  function saveBook(X, wb, name) {
    var ids = wb.SheetNames.map(function (n, i) { return wb.Sheets[n]["!stay"] ? i + 1 : 0; }).filter(Boolean), data = null;
    if (ids.length) try {
      var z = X.CFB.read(new Uint8Array(X.write(wb, { type: "array", bookType: "xlsx" })), { type: "array" });
      ids.forEach(function (i) {
        var part = X.CFB.find(z, "/xl/worksheets/sheet" + i + ".xml"), xml = new TextDecoder().decode(new Uint8Array(part.content)), s = wb.Sheets[wb.SheetNames[i - 1]]["!stay"], k = wb.Sheets[wb.SheetNames[i - 1]]["!side"] || 1, at = X.utils.encode_col(k) + (s + 1);
        var now = xml.replace(/<sheetView([^>]*?)\/>/, '<sheetView$1><pane xSplit="' + k + '" ySplit="' + s + '" topLeftCell="' + at + '" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="' + at + '" sqref="' + at + '"/></sheetView>');
        if (now === xml) throw new Error("no sheet view"); part.content = new TextEncoder().encode(now); part.size = part.content.length;
      });
      data = new Uint8Array(X.CFB.write(z, { type: "array", fileType: "zip", compression: true }));
    } catch (e) { data = null; }
    if (!data) return X.writeFile(wb, name);
    var a = document.createElement("a"), url = URL.createObjectURL(new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  function dress(X, wb) {
    var line = { style: "thin", color: { rgb: "D5DDE4" } }, box = { top: line, bottom: line, left: line, right: line };
    var solid = function (c) { return { patternType: "solid", fgColor: { rgb: c } }; }, today = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    wb.SheetNames.slice().forEach(function (n) {
      var raw = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "", blankrows: false }); if (!raw.length) return;
      // Banks read the first row as the headings, so that sheet stays plain and a print copy with the letterhead is added.
      if (/^bank/i.test(n)) { paint(n, raw, false); var copy = n.replace(/_/g, " ").slice(0, 20) + " print"; if (wb.SheetNames.indexOf(copy) < 0) wb.SheetNames.push(copy); paint(copy, raw, true, n); }
      else paint(n, raw, true, n);
    });
    function paint(name, raw, top, key) {
      var heads = raw[0].map(String), cols = heads.length, wi = heads.indexOf("Wing"), wings = {}; if (wi >= 0) raw.slice(1).forEach(function (r) { wings[school(r[wi])] = 1; });
      var one = Object.keys(wings), last = Math.max(cols, 6) - 1, h0 = top ? 4 : 0, fees = top && heads.indexOf("School net fee") >= 0, pay = top && key === "Payroll" && heads.indexOf("LOP deduction") >= 0, title = (wb.Sheets[name] || {})["!title"];
      var rows = top ? [[one.length === 1 ? one[0] : school("")], [ADDRESS], [(title || TITLES[key] || String(key).replace(/_/g, " ")) + "   |   " + today], []].concat(raw) : raw;
      var ws = X.utils.aoa_to_sheet(rows), wid = [];
      for (var R = h0; R < rows.length; R++) for (var K = 0; K < cols; K++) {
        var a = X.utils.encode_cell({ r: R, c: K }), cell = ws[a] || (ws[a] = { t: "s", v: "" }), h = heads[K];
        wid[K] = Math.max(wid[K] || 7, Math.min(38, String(cell.v == null ? "" : cell.v).length + 4));
        cell.s = R === h0 ? { font: { name: "Calibri", sz: 12, bold: true, color: { rgb: "FFFFFF" } }, fill: solid("1F5F8B"), alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: { bottom: { style: "medium", color: { rgb: "E3B45C" } }, left: line, right: line } }
          : { font: { name: "Calibri", sz: 11, color: { rgb: "142636" }, bold: /name|net ?pay/i.test(h) }, fill: solid((R - h0) % 2 ? "FFFFFF" : "EDF3F7"), alignment: { vertical: "center", horizontal: cell.t === "n" ? "right" : "left" }, border: box };
        if (fees) {
          var tone = toneOf(h); wid[K] = /together/.test(h) ? 20 : tone || /books|uniform/i.test(h) ? 13 : Math.min(30, wid[K]); if (!K && R > h0) cell.s.alignment.wrapText = true;
          if (tone) { cell.s.fill = solid(tone); cell.s.border = box; if (R === h0) cell.s.font.color = { rgb: "142636" }; else cell.s.alignment.horizontal = "right"; }
          if (R > h0 && cell.t === "n") cell.z = RUPEES;
          if (R > h0 && R === rows.length - 1) cell.s.font.bold = true;
        }
        if (pay) {
          var soft = PAY_TONES[h], end = R === rows.length - 1; wid[K] = PAY_WIDTH[h] || (soft ? 8 : Math.min(30, wid[K]));
          if (soft) { cell.s.fill = solid(soft); cell.s.border = box; if (R === h0) cell.s.font.color = { rgb: "142636" }; }
          if (R > h0 && (soft || h === "S.No" && !end)) cell.s.alignment.horizontal = PAY_MONEY.test(h) ? "right" : "center"; else if (R > h0 && !soft && h !== "Salary") cell.s.alignment.wrapText = h !== "S.No";
          if (R > h0 && cell.t === "n" && PAY_MONEY.test(h)) cell.z = RUPEES; if (end) cell.s.font.bold = true;
        } else if (R > h0 && cell.t === "n" && /salary|pay$|deduction|bonus|advance|gross/i.test(h)) cell.z = "#,##0";
      }
      if (top) {
        [["12304A", "FFFFFF", 20], ["12304A", "D5E1EA", 11], ["E3B45C", "12304A", 13]].forEach(function (t, r) {
          for (var c = 0; c <= last; c++) { var a = X.utils.encode_cell({ r: r, c: c }); ws[a] = ws[a] || { t: "s", v: "" }; ws[a].s = { fill: solid(t[0]), font: { name: "Calibri", sz: t[2], bold: r !== 1, color: { rgb: t[1] } }, alignment: { horizontal: "left", vertical: "center", indent: 1 } }; }
        });
        ws["!merges"] = [0, 1, 2].map(function (r) { return { s: { r: r, c: 0 }, e: { r: r, c: last } }; });
      }
      ws["!ref"] = X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: top ? last : cols - 1 } });
      for (var c = cols; top && c <= last; c++) wid[c] = 14;
      ws["!cols"] = wid.map(function (w) { return { wch: w }; }); ws["!rows"] = top ? [{ hpt: 32 }, { hpt: 18 }, { hpt: 24 }, { hpt: 8 }, { hpt: fees || pay ? 36 : 24 }] : [{ hpt: 24 }]; if (fees || pay) ws["!stay"] = h0 + 1; if (pay) ws["!side"] = 3;
      ws["!autofilter"] = { ref: X.utils.encode_range({ s: { r: h0, c: 0 }, e: { r: rows.length - (pay ? 2 : 1), c: cols - 1 } }) }; wb.Sheets[name] = ws;
    }
  }
  // Import Excel: finds the heading row, with or without the letterhead above it.
  function readRows(ws) {
    var all = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" }), i = 0; all.some(function (r, k) { return r.some(function (v) { return /^emp ?id$/i.test(String(v).trim()); }) && ((i = k), true); });
    return XLSX.utils.sheet_to_json(ws, { defval: "", range: i });
  }
  var styled;
  function styler() {
    return styled || (styled = new Promise(function (ok, no) {
      var plain = window.XLSX, s = document.createElement("script"); s.src = XLSX_URL; s.integrity = XLSX_SRI; s.crossOrigin = "anonymous";
      s.onload = function () { var X = window.XLSX; window.XLSX = plain; ok(X); }; s.onerror = function () { styled = null; no(); }; document.head.appendChild(s);
    }));
  }
  window.addEventListener("load", function () {
    if (!window.XLSX || !XLSX.writeFile) return; var plain = XLSX.writeFile;
    var write = function (wb, name) { styler().then(function (X) { dress(X, wb); saveBook(X, wb, name); }).catch(function () { plain(wb, name); }); };
    try { XLSX.writeFile = write; } catch (e) {}
    if (XLSX.writeFile !== write) window.XLSX = Object.assign({}, XLSX, { writeFile: write });
  });

  window.GlobeGloss = { Paper: Paper, ready: ready, Loader: Loader, monthCard: monthCard, yearCard: yearCard, timetable: timetable, dress: dress, readRows: readRows, school: school, address: ADDRESS, put: put, letterhead: letterhead };
})();
