/* The Globe: day scholar or hosteler. The words every page uses, and the window where Admin sets it for one or many students.
   GlobeStay.open({ api, saved, openFee }): api = the page's own server call, saved = after a save, openFee(id) = optional, shows the fee of a student. */
var GlobeStay = (function () {
  var WORD = { RESIDENTIAL: "Hosteler", "DAY SCHOLAR": "Day scholar" };
  function name(t) { return WORD[t] || "Not given"; }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function tag(t) { return '<span class="stay ' + (t === "RESIDENTIAL" ? "s-h" : t ? "s-d" : "s-n") + '">' + name(t) + "</span>"; }
  // For a filter: value "NONE" = not given.
  function fits(t, want) { return !want || (want === "NONE" ? !t : t === want); }
  var OPTIONS = '<option value="">Day scholar or hosteler: All</option><option value="DAY SCHOLAR">Day scholars</option><option value="RESIDENTIAL">Hostelers</option><option value="NONE">Not given</option>';
  // [["Day scholars", 4], ["Hostelers", 2], ["Not given", 1]], only the ones that are there
  function tally(list) { return [["Day scholars", "DAY SCHOLAR"], ["Hostelers", "RESIDENTIAL"], ["Not given", "NONE"]].map(function (x) { return [x[0], list.filter(function (s) { return fits(s.stay, x[1]); }).length]; }).filter(function (x) { return x[1]; }); }

  function rs(n) { return "₹" + Number(n || 0).toLocaleString("en-IN"); }
  function clsName(c) { return c === "NURSERY" ? "Nursery" : c === "LKG" || c === "UKG" ? c : c === "JUNIOR INTER" ? "Inter 1st year" : c === "SENIOR INTER" ? "Inter 2nd year" : "Class " + c; }
  function place(s) { return clsName(s.className) + (s.section ? " " + (/INTER/.test(s.className) ? s.section.replace("BIPC", "BiPC") : s.section === "CO" ? "CO" : s.section.charAt(0) + s.section.slice(1).toLowerCase()) : ""); }
  function plural(n) { return n + (n === 1 ? " student" : " students"); }
  function money(m) { return rs(m.fee) + (m.conc ? ", concession " + rs(m.conc) : "") + ", paid " + rs(m.paid) + ", balance " + rs(m.left); }
  // What does not fit, in one line. Nothing is changed by itself.
  function problem(s) {
    return s.todo === "CLASH" ? "Two places do not agree. Choose the right one." : s.todo === "BUS" ? "Hosteler, but there is a bus" + (s.bus ? " fee: " + money(s.bus) : "") + ". Take the bus away, or choose Day scholar." :
      s.todo === "HOSTEL" ? "Day scholar, but there is a hostel " + (s.hostel && s.hostel.left ? "fee: " + money(s.hostel) : "bed") + ". Correct it, or choose Hosteler." : "";
  }

  function open(o) {
    var box = document.getElementById("stayBox"), all = [], view = [], picked = {}, tab = "", changed = false, $ = function (id) { return document.getElementById(id); };
    if (!box) { box = document.createElement("dialog"); box.id = "stayBox"; box.setAttribute("aria-labelledby", "stTitle"); document.body.appendChild(box); }
    box.innerHTML = '<div class="st-top"><div><h2 id="stTitle">Day scholar or hosteler</h2><p>Tick the students, then press Day scholar or Hosteler. Fees and payments are not changed.</p></div><button type="button" class="x" id="stClose" aria-label="Close">✖</button></div>' +
      '<div class="st-tabs" id="stTabs" role="group" aria-label="Which students"></div><div class="st-tools"><input type="search" class="inp" id="stQ" placeholder="Name or adm. no." aria-label="Search students" autocomplete="off"><select class="sel" id="stCls" aria-label="Class"></select><button type="button" class="btn btn-white" id="stXl">Fill from Excel</button></div>' +
      '<label class="st-all" id="stAllL"><input type="checkbox" id="stAll"> <span id="stAllT"></span></label><div class="st-list" id="stList">Opening…</div><div class="st-foot"><span id="stSay" role="status"></span><button type="button" class="btn btn-white" data-set="DAY SCHOLAR" disabled>Day scholar</button><button type="button" class="btn btn-gold" data-set="RESIDENTIAL" disabled>Hosteler</button></div>';
    if (!box.open) box.showModal();
    var TABS = [["NONE", "Not given", function (s) { return s.todo === "NONE"; }], ["FIX", "To correct", function (s) { return s.todo && s.todo !== "NONE"; }], ["ALL", "All", function () { return true; }]];
    function load() {
      return o.api({ action: "getStays" }).then(function (d) {
        var order = Object.keys(d.classes), was = $("stCls").value; picked = {};
        all = d.students.sort(function (a, b) { return order.indexOf(a.className) - order.indexOf(b.className) || a.section.localeCompare(b.section) || a.name.localeCompare(b.name); });
        $("stCls").innerHTML = '<option value="">All classes</option>' + order.filter(function (c) { return all.some(function (s) { return s.className === c; }); }).map(function (c) { return '<option value="' + c + '">' + clsName(c) + "</option>"; }).join(""); $("stCls").value = was;
        if (!tab) tab = (TABS.find(function (t) { return t[0] !== "ALL" && all.some(t[2]); }) || TABS[2])[0];
        draw();
      }).catch(function (e) { $("stList").textContent = e.message; });
    }
    function draw() {
      var words = $("stQ").value.toLowerCase().split(/\s+/).filter(Boolean), c = $("stCls").value, now = TABS.find(function (t) { return t[0] === tab; });
      $("stTabs").innerHTML = TABS.map(function (t) { return '<button type="button" data-t="' + t[0] + '" aria-pressed="' + (t[0] === tab) + '">' + t[1] + " <b>" + all.filter(t[2]).length + "</b></button>"; }).join("");
      view = all.filter(function (s) { return now[2](s) && (!c || s.className === c) && words.every(function (w) { return (s.name + " " + s.admissionNo + " " + s.id).toLowerCase().indexOf(w) !== -1; }); });
      $("stList").innerHTML = view.map(function (s) {
        var p = problem(s); return '<div class="st-row"><label><input type="checkbox" data-id="' + esc(s.id) + '"' + (picked[s.id] ? " checked" : "") + "><span><b>" + esc(s.name) + "</b><small>" + esc(place(s)) + (s.admissionNo ? ", adm. no. " + esc(s.admissionNo) : "") + "</small>" + (s.why.length ? "<small>" + esc(s.why.join(". ")) + "</small>" : "") + (p ? '<small class="st-p">' + esc(p) + "</small>" : "") + "</span></label><div>" + tag(s.type) + (p && o.openFee && (s.todo === "BUS" || s.todo === "HOSTEL") && (s.bus || s.hostel) ? '<button type="button" class="btn btn-white btn-sm" data-fee="' + esc(s.id) + '">Open fee</button>' : "") + "</div></div>";
      }).join("") || '<p class="st-none">' + (words.length || c ? "No student matches." : tab === "NONE" ? "It is given for every student." : "Nothing to correct.") + "</p>";
      count();
    }
    function chosen() { return all.filter(function (s) { return picked[s.id]; }); }
    function count() {
      var n = chosen().length; $("stSay").textContent = n ? plural(n) + " ticked" : "";
      $("stAllL").hidden = !view.length; $("stAllT").textContent = "Tick all " + view.length + " shown"; $("stAll").checked = view.length > 0 && view.every(function (s) { return picked[s.id]; });
      box.querySelectorAll("[data-set]").forEach(function (b) { b.disabled = !n; });
    }
    $("stTabs").onclick = function (e) { var b = e.target.closest("[data-t]"); if (b) { tab = b.dataset.t; picked = {}; draw(); } };
    $("stQ").oninput = $("stCls").onchange = function () { picked = {}; draw(); };      // only students in sight can be ticked
    $("stAll").onchange = function () { var on = this.checked; view.forEach(function (s) { if (on) picked[s.id] = true; else delete picked[s.id]; }); $("stList").querySelectorAll("[data-id]").forEach(function (i) { i.checked = on; }); count(); };
    $("stList").onchange = function (e) { var i = e.target; if (!i.dataset.id) return; if (i.checked) picked[i.dataset.id] = true; else delete picked[i.dataset.id]; count(); };
    $("stList").onclick = function (e) { var b = e.target.closest("[data-fee]"); if (b) { box.close(); o.openFee(b.dataset.fee); } };
    box.querySelector(".st-foot").onclick = function (e) {
      var b = e.target.closest("[data-set]"), list = chosen(), t = b && b.dataset.set; if (!b || !list.length) return;
      if (list.length > 10 && !confirm("Mark " + plural(list.length) + " as " + name(t) + "?")) return;
      box.inert = true; $("stSay").textContent = "Saving…";
      o.api({ action: "saveStays", list: list.map(function (s) { return { id: s.id, type: t }; }) }).then(function (r) { changed = true; return load().then(function () { $("stSay").textContent = plural(r.saved) + " saved as " + name(t); }); })
        .catch(function (er) { $("stSay").textContent = er.message; }).finally(function () { box.inert = false; });
    };
    // The school's own hostel and free student list. Its code is loaded only when Admin presses the button.
    $("stXl").onclick = function () {
      var go = function () { GlobeStayExcel.open({ api: o.api, changed: function () { changed = true; }, closed: load }); };
      if (window.GlobeStayExcel) return go();
      var b = this, s = document.createElement("script"); s.src = "globe_stay_excel.js"; b.disabled = true;
      s.onload = function () { b.disabled = false; go(); }; s.onerror = function () { b.disabled = false; s.remove(); $("stSay").textContent = "It could not be opened. Check the internet and press again."; };
      document.head.appendChild(s);
    };
    $("stClose").onclick = function () { box.close(); };
    box.onclose = function () { if (changed && o.saved) o.saved(); };
    load();
  }

  document.head.insertAdjacentHTML("beforeend", "<style>" +
    ".stay{display:block;margin-top:3px;font-size:13px;color:#526270}.stay.s-h{color:#174a6e;font-weight:600}.stay.s-n{color:#7f5207}" +
    "#stayBox{width:min(760px,calc(100vw - 20px));height:min(820px,calc(100dvh - 24px));max-width:none;max-height:none;margin:auto;padding:0;border:0;border-radius:20px;background:#fff;color:#142636;font-size:15px;overflow:hidden}#stayBox[open]{display:flex;flex-direction:column}#stayBox [hidden]{display:none!important}#stayBox::backdrop{background:#0c2133b8}" +
    ".st-top{display:flex;justify-content:space-between;gap:14px;padding:18px 22px;color:#fff;background:linear-gradient(160deg,#1d4566,#12304a 55%,#0c2235);border-bottom:4px solid #e3b45c}.st-top h2{font-size:21px;font-weight:600}.st-top p{margin-top:3px;color:#d5e1ea;font-size:14.5px}.st-top .x{flex:none;width:42px;height:42px;border:0;border-radius:12px;color:#fff;background:#ffffff24;font-size:17px;cursor:pointer}" +
    ".st-tabs{display:flex;flex-wrap:wrap;gap:8px;padding:14px 22px 0}.st-tabs button{padding:8px 14px;border:1px solid #d5dde4;border-radius:11px;background:#fff;font:inherit;font-size:14.5px;color:#12304a;cursor:pointer}.st-tabs b{font-weight:600}.st-tabs [aria-pressed=true]{color:#fff;background:#12304a;border-color:#12304a}" +
    ".st-tools{display:flex;gap:10px;padding:12px 22px 6px}.st-tools .inp{flex:1;min-width:0}.st-tools .sel{flex:0 1 180px}" +
    ".st-all{display:flex;align-items:center;gap:12px;padding:8px 22px;font-size:14.5px;color:#12304a;border-bottom:1px solid #d5dde4;cursor:pointer}#stayBox input[type=checkbox]{flex:none;width:20px;height:20px;accent-color:#1f5f8b}" +
    ".st-list{flex:1;overflow:auto;padding:0 22px}.st-row{display:flex;justify-content:space-between;align-items:center;gap:14px;border-bottom:1px solid #e4eaef}.st-row label{flex:1;display:flex;align-items:center;gap:12px;min-width:0;padding:10px 0;cursor:pointer}.st-row b{display:block;font-weight:600;color:#12304a}.st-row small{display:block;font-size:13.5px;color:#526270}.st-row .st-p{color:#7f5207}.st-row>div{flex:none;text-align:right}.st-row .btn{margin-top:6px}.st-none{padding:34px 0;text-align:center;color:#526270}" +
    ".st-foot{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:10px;padding:14px 22px;border-top:1px solid #d5dde4}.st-foot span{margin-right:auto;color:#526270}.st-foot .btn:disabled{opacity:.5}" +
    "@media(max-width:560px){.st-top,.st-tabs,.st-tools,.st-all,.st-list,.st-foot{padding-left:14px;padding-right:14px}.st-tools{flex-wrap:wrap}.st-tools .inp{flex:1 1 100%}.st-tools .sel,.st-tools .btn{flex:1 1 40%}.st-foot span{flex-basis:100%}.st-foot .btn{flex:1}.st-tabs button{padding:8px 11px}}" +
    "</style>");
  return { esc: esc, rs: rs, place: place, plural: plural, name: name, tag: tag, fits: fits, tally: tally, OPTIONS: OPTIONS, open: open };
})();
