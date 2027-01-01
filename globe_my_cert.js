/* GLOBE: "Certificate details" of My class. The class teacher fills the first and second language and sees whose parents have not sent the details yet.
   What a parent wrote never comes to this page. Uses globe_campus.js and the small helpers of globe_my_class.html. */
var GlobeMyCert = (function () {
  var LANG = ["TELUGU", "HINDI", "ENGLISH", "SANSKRIT", "URDU"], K = [["firstLanguage", "First language"], ["secondLanguage", "Second language"]], C = null, typed = {}, only = false;
  var PART = { "": ["Not sent yet", "bad"], SENT: ["Sent, with the office", "soon"], AGAIN: ["Parent must correct", "bad"], DONE: ["Seen by the office", "ok"], READY: ["Ready", "ok"] };
  function val(s, k) { return typed[s.id] && typed[s.id][k] !== undefined ? typed[s.id][k] : s[k]; }
  function late(s) { return s.part === "" || s.part === "AGAIN"; }
  function changed() { return C.students.filter(function (s) { return K.some(function (q) { return val(s, q[0]) && val(s, q[0]) !== s[q[0]]; }); }); }

  function open(key, place, picker) {
    if (!key) { $("view").innerHTML = picker + emptyBox("Choose a class", "Certificate details are shown for one class."); return; }
    if (C && C.key === key) { draw(place, picker); return; }
    load(key, place, picker);
  }
  function load(key, place, picker) {
    busy(true, "Opening the details");
    return api({ action: "getCertTeacher", key: key }).then(function (d) { d.students.sort(function (a, b) { return a.name.localeCompare(b.name); }); C = d; if (tab === "cert") draw(place, picker); }).catch(function (e) { if (tab !== "cert") return; $("view").innerHTML = picker + emptyBox("The details did not open", e.message, '<button type="button" class="btn btn-blue" id="mcAgain">Try again</button>'); $("mcAgain").onclick = function () { load(key, place, picker); }; }).finally(function () { busy(false); });
  }
  function draw(place, picker) {
    var n = C.students.length, lang = C.students.filter(function (s) { return s.firstLanguage && s.secondLanguage; }).length, no = C.students.filter(late).length;
    var choose = function (id, now, words) { return '<select class="sel" ' + id + ">" + options([["", words]].concat(LANG.concat(now && LANG.indexOf(now) < 0 ? [now] : []).map(function (x) { return [x, nice(x)]; })), now) + "</select>"; };
    $("view").innerHTML = picker + '<div class="panel card"><h2>For the study and transfer certificates</h2><p class="muted" style="margin-top:4px">You fill the two languages. Parents fill their part in the parents’ app, and the office checks it.</p><div class="mc-sum"><span><b>' + lang + " of " + n + "</b> have both languages</span>" + (C.open ? "<span><b>" + (n - no) + " of " + n + "</b> parents’ parts are sent or ready</span>" : "<span>The parents’ app is not open for this class. Parents use the paper page from the office.</span>") +
      '</div><div class="mc-all"><label>First language' + choose('id="mcA"', "TELUGU", "Choose") + "</label><label>Second language" + choose('id="mcB"', "HINDI", "Choose") + '</label><button type="button" class="btn btn-white" id="mcFill">Fill the empty ones</button></div>' + (C.open ? '<label class="mc-only"><input type="checkbox" id="mcOnly"' + (only ? " checked" : "") + "> <span>Only those whose parents have not sent</span></label>" : "") + "</div>" +
      '<div class="panel tbl cards" style="margin-top:14px"><table><thead><tr><th>Student</th><th>First language</th><th>Second language</th>' + (C.open ? "<th>Parent’s part</th><th></th>" : "") + '</tr></thead><tbody id="mcRows"></tbody></table></div><div class="mc-foot"><p class="formerr" id="mcErr" role="alert" hidden></p><button type="button" class="btn btn-gold" id="mcSave">Save languages</button></div>';
    var rows = function () {
      var l = C.students.filter(function (s) { return !only || !C.open || late(s); });
      $("mcRows").innerHTML = l.map(function (s) {
        var p = PART[s.part], ok = isMobile(s.mobile);
        return '<tr data-r="' + esc(s.id) + '"><td><b>' + esc(nice(s.name)) + "</b></td>" + K.map(function (q) { return '<td><small class="mc-l">' + q[1] + "</small>" + choose('data-k="' + q[0] + '" aria-label="' + q[1] + " of " + esc(nice(s.name)) + '"', val(s, q[0]), "Choose") + "</td>"; }).join("") +
          (C.open ? '<td><span class="pill ' + p[1] + '">' + p[0] + "</span></td><td>" + (!late(s) ? "" : ok ? '<div class="btns"><a class="btn btn-white" target="_blank" rel="noopener noreferrer" href="https://wa.me/91' + s.mobile + "?text=" + encodeURIComponent(letter(s, place)) + '">Remind</a><a class="btn btn-white" href="tel:+91' + s.mobile + '">Call</a></div>' : '<span class="muted">No mobile number</span>') + "</td>" : "") + "</tr>";
      }).join("") || '<tr><td colspan="5">Every parent has sent the details.</td></tr>';
      count();
    };
    var count = function () { var c = changed().length; $("mcSave").disabled = !c; $("mcSave").textContent = c ? "Save languages of " + plural(c, "student") : "Save languages"; };
    rows();
    $("mcRows").onchange = function (e) { var k = e.target.dataset.k, r = e.target.closest("[data-r]"); if (!k) return; (typed[r.dataset.r] = typed[r.dataset.r] || {})[k] = e.target.value; $("mcErr").hidden = true; count(); };
    if ($("mcOnly")) $("mcOnly").onchange = function () { only = this.checked; rows(); };
    $("mcFill").onclick = function () {
      var v = [$("mcA").value, $("mcB").value], n = 0;
      C.students.forEach(function (s) { K.forEach(function (q, i) { if (v[i] && !val(s, q[0])) { (typed[s.id] = typed[s.id] || {})[q[0]] = v[i]; n++; } }); });
      rows(); toast(n ? "Filled. Look at them, then press Save" : "Nothing is empty");
    };
    $("mcSave").onclick = function () {
      var b = this, l = changed(); b.disabled = true; b.textContent = "Saving…";
      api({ action: "saveCertLanguages", key: C.key, rows: l.map(function (s) { var o = { id: s.id, seen: s.seen }; K.forEach(function (q) { var v = val(s, q[0]); if (v && v !== s[q[0]]) o[q[0]] = v; }); return o; }) }).then(function () { l.forEach(function (s) { delete typed[s.id]; }); toast("Saved"); return load(C.key, place, picker); }).catch(function (e) { count(); var m = $("mcErr"); if (m) { m.textContent = e.message; m.hidden = false; m.scrollIntoView({ block: "center" }); } else toast(e.message); });
    };
  }
  // Opens the teacher's own WhatsApp; nothing is sent by itself.
  function letter(s, place) {
    var inter = /Inter/.test(place);
    return "నమస్కారం. " + s.name + " (" + place + ") సర్టిఫికెట్ వివరాలు ఇంకా రాలేదు. దయచేసి The Globe పేరెంట్స్ యాప్‌లో Certificate details తెరిచి వివరాలు నింపండి.\n\nDear parent, please open Certificate details in The Globe parents' app and " + (s.part === "AGAIN" ? "correct" : "fill") + " the details of " + s.name + " (" + place + "). - The Globe " + (inter ? "Junior College" : "School");
  }
  document.head.insertAdjacentHTML("beforeend", "<style>.mc-sum{display:flex;flex-wrap:wrap;gap:6px 26px;margin:14px 0}.mc-sum b{font-weight:600;color:#12304a}.mc-all{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;padding-top:14px;border-top:1px solid #e4eaef}.mc-all label{flex:0 1 200px;font-size:14px;font-weight:500}.mc-all .sel{width:100%;margin-top:5px}.mc-only{display:flex;gap:10px;align-items:center;margin-top:14px;cursor:pointer}.mc-only input{width:19px;height:19px}.mc-l{display:none!important}#mcRows .sel{width:100%;min-width:130px}#mcRows .btns{flex-wrap:nowrap}.mc-foot{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:12px;margin-top:14px}@media(max-width:900px){.mc-l{display:block!important;margin-bottom:4px}#mcRows td:first-child{grid-column:1/-1;flex-basis:100%}#mcRows td{min-width:0}#mcRows .sel{min-width:0}.mc-all label{flex:1 1 130px}.mc-foot .btn{width:100%}}</style>");
  return { open: open, forget: function () { C = null; } };
})();
