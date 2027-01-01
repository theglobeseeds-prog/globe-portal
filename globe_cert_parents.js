/* GLOBE: what a parent wrote in the parents' app, beside what the portal has. Opened from "Student details" of the Certificates page.
   Nothing enters the portal before the office presses Save here. Uses globe_campus.js, globe_cert_draw.js (dates) and globe_cert_class.js (names of the lines). */
var GlobeCertParents = (function () {
  var LIST = ["studentName", "dob", "fatherName", "motherName"], ALL = LIST.concat(["guardian", "nationality", "religion", "casteText", "motherTongue", "mole1", "mole2"]);
  function name(k) { return k === "studentName" ? "Student’s name" : GlobeCertClass.name(k); }
  function shown(k, v) { return k === "dob" && v ? GlobeCert.num(v) : v; }
  function have(s, k) { return k === "studentName" ? s.name : s.values[k] || ""; }
  function waits(s) { return !!s.asked && s.asked.state === "SENT"; }

  // s: the student as in getCertClass. boss: Admin. done(next): after saving. next: another one waits.
  function open(s, place, boss, next, done) {
    var a = s.asked, pick = {}, same = [], lines = ALL.filter(function (k) {
      if (!a.values[k]) return false;
      if (a.values[k] === have(s, k)) { same.push(k); return false; }
      return a.left.indexOf(k) < 0;
    }), mine = lines.filter(function (k) { return boss || LIST.indexOf(k) < 0; }), not = ALL.filter(function (k) { return !a.values[k] && !have(s, k) && k !== "guardian" && k !== "mole2"; });
    mine.forEach(function (k) { if (!have(s, k)) pick[k] = "take"; });      // nothing in the portal yet: taken over, unless the office says no
    openBox(nice(s.name), place + ". Sent by the parent on " + when(a.at.slice(0, 16)),
      (lines.length ? '<ul class="cp">' + lines.map(function (k) {
        var old = have(s, k), may = mine.indexOf(k) >= 0;
        return '<li data-l="' + k + '"><b class="cp-n">' + esc(name(k)) + '</b><dl><div><dt>In the portal</dt><dd class="' + (old ? "" : "muted") + '">' + esc(old ? shown(k, old) : "Empty") + "</dd></div><div><dt>Parent wrote</dt><dd><strong>" + esc(shown(k, a.values[k])) + "</strong></dd></div></dl>" +
          (may ? '<div class="cp-b" role="group" aria-label="' + esc(name(k)) + '"><button type="button" data-p="take">Use</button><button type="button" data-p="leave">Do not use</button></div>' : '<span class="muted cp-a">Admin decides this line</span>') + "</li>";
      }).join("") + "</ul>" : '<p class="cp-same">Everything the parent wrote is the same as in the portal.</p>') +
      (same.length && lines.length ? '<p class="note">The same in both: ' + esc(same.map(name).join(", ")) + ".</p>" : "") + (not.length ? '<p class="note">Not written by the parent: ' + esc(not.map(name).join(", ")) + ".</p>" : "") +
      '<label class="cp-w"><span>Send back to the parent to correct (only if needed)</span><textarea class="ta" id="cpNote" rows="2" maxlength="300" placeholder="Example: Please write the full name as in the birth certificate"></textarea></label><div class="formerr" id="cpErr" role="alert" hidden></div>',
      (next ? '<button type="button" class="btn btn-white" data-s="next">Save and next</button>' : "") + '<span class="gap"></span><button type="button" class="btn btn-white" onclick="closeBox()">Close</button><button type="button" class="btn btn-gold" data-s="save">Save</button>');
    var box = $("box"), err = $("cpErr");
    function paint() { box.querySelectorAll("[data-l]").forEach(function (li) { li.querySelectorAll("[data-p]").forEach(function (b) { b.setAttribute("aria-pressed", pick[li.dataset.l] === b.dataset.p); }); }); }
    function bad(text, k) { err.textContent = text; err.hidden = false; (k && box.querySelector('[data-l="' + k + '"]') || err).scrollIntoView({ block: "center" }); }
    paint();
    box.querySelector(".in").onclick = function (e) {
      var p = e.target.closest("[data-p]"), b = e.target.closest("[data-s]");
      if (p) { pick[p.closest("[data-l]").dataset.l] = p.dataset.p; err.hidden = true; return paint(); }
      if (!b) return;
      var note = $("cpNote").value.trim(), open = mine.filter(function (k) { return !pick[k]; })[0], got = function (w) { return mine.filter(function (k) { return pick[k] === w; }); };
      if (open && !note) return bad(name(open) + ": choose Use or Do not use", open);
      if (lines.length && !mine.length && !note) return bad("These lines are decided by Admin.");
      var all = box.querySelectorAll("[data-s]"), words = b.textContent; all.forEach(function (x) { x.disabled = true; }); b.textContent = "Saving…";
      api({ action: "takeParentDetails", id: s.id, form: a.id, seen: s.seen, take: got("take"), leave: got("leave"), note: note }).then(function () { closeBox(); toast(note ? "Saved. The parent sees your words in the app" : "Saved"); done(b.dataset.s === "next"); }).catch(function (x) {
        all.forEach(function (y) { y.disabled = false; }); b.textContent = words; var f = x.data && x.data.field; bad((f ? name(f) + " " : "") + x.message, f);
      });
    };
  }
  document.head.insertAdjacentHTML("beforeend", "<style>.cc-pf{margin-top:8px}.cp{list-style:none;margin:0;padding:0}.cp li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 16px;align-items:center;padding:13px 0;border-top:1px solid #e4eaef}.cp li:first-child{border:0}.cp-n{grid-column:1/-1;font-weight:600;color:#12304a}.cp dl{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0}.cp dt{font-size:13px;color:#526270}.cp dd{margin:0;overflow-wrap:anywhere}.cp strong{font-weight:600;color:#12304a}.cp-b{display:flex;gap:8px}.cp-b button{min-height:42px;padding:8px 14px;border:1px solid #9fb0bd;border-radius:11px;background:#fff;color:#12304a;font-weight:500}.cp-b button[aria-pressed=true]{background:#12304a;border-color:#12304a;color:#fff}.cp-a{font-size:14px}.cp-same{padding:6px 0 12px}.cp-w{display:block;margin-top:14px}.cp-w span{display:block;margin-bottom:6px;font-weight:500;font-size:14.5px}.cp-w .ta{width:100%}@media(max-width:640px){.cp li{grid-template-columns:minmax(0,1fr)}.cp-b button{flex:1;min-height:44px}}</style>");
  return { open: open, waits: waits };
})();
