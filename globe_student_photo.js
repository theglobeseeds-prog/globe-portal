/* GLOBE students: photos. Used by globe_students.html, after its own script.
   Pictures come from the server after login and stay in the memory of this page only: nothing is kept in the browser's storage.
   GlobePhotos.face(s)        round picture or initials
   GlobePhotos.load()         the small pictures of the list
   GlobePhotos.openClass()    camera, one student after another
   GlobePhotos.openOne(s)     one student: see, take, change or remove */
(function () {
  var W = 480, H = 600, SW = 96, SH = 120;
  var small = {}, full = {}, queue = [], sending = false, sent = 0;      // small, full: student ID -> address of the picture in memory
  var box, mode = "", list = [], at = 0, state = "", shot = null, stream = null, camRun = 0, facing = "environment", problem = "";

  function byId(id) { return all.find(function (s) { return s.id === id; }); }
  function toUrl(b64) { var t = atob(b64), a = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return URL.createObjectURL(new Blob([a], { type: "image/jpeg" })); }
  function put(store, id, url) { if (store[id]) URL.revokeObjectURL(store[id]); if (url) store[id] = url; else delete store[id]; }
  function waiting(id) { return queue.find(function (q) { return q.id === id; }); }
  function has(s) { return s.photo || !!waiting(s.id); }

  function face(s) {
    return '<span class="face' + (s.gender === "FEMALE" ? " g" : "") + '" data-face="' + s.id + '" aria-hidden="true">' + (small[s.id] ? '<img src="' + small[s.id] + '" alt="">' : esc(initials(s.studentName))) + "</span>";
  }
  function redraw(id) { var s = byId(id); if (s) document.querySelectorAll('[data-face="' + id + '"]').forEach(function (f) { f.outerHTML = face(s); }); }

  function load() {
    if (!all.some(function (s) { return s.photo; })) return Promise.resolve();
    return api({ action: "getStudentPhotos" }).then(function (d) {
      Object.keys(d.photos).forEach(function (id) { if (!waiting(id)) { put(small, id, toUrl(d.photos[id])); put(full, id, ""); redraw(id); } });
    }).catch(function () { toast("The photos did not open. Press Refresh."); });
  }
  function getFull(id) {
    if (full[id]) return Promise.resolve(full[id]);
    return api({ action: "getStudentPhoto", studentId: id }).then(function (d) { if (!full[id]) put(full, id, toUrl(d.photo)); return full[id]; });
  }

  /* ---------- sending: one after another, while the teacher goes on ---------- */
  function send(id, big, tiny) {
    queue = queue.filter(function (q) { return q.id !== id || q.busy; });
    queue.push({ id: id, big: big, tiny: tiny });
    put(small, id, toUrl(tiny)); put(full, id, toUrl(big)); redraw(id); next();
  }
  function next() {
    var q = queue.find(function (x) { return !x.failed; });
    if (sending || !q) return status();
    sending = q.busy = true; status();
    api({ action: "saveStudentPhoto", studentId: q.id, photoBase64: q.big, thumbBase64: q.tiny }).then(function () {
      queue.splice(queue.indexOf(q), 1); sent++; var s = byId(q.id); if (s) s.photo = true;
      if (!queue.length && !(box && box.open)) toast("All photos are saved");
    }, function (e) { q.failed = e.message; toast(((byId(q.id) || {}).studentName || q.id) + ": photo is not saved"); }).finally(function () { sending = q.busy = false; strip(); next(); });
  }
  function status() {
    var el = document.getElementById("cStatus"), bad = queue.filter(function (q) { return q.failed; }).length, n = queue.length - bad;
    if (!el) return;
    el.innerHTML = (n ? "Saving " + n + "…" : bad || !sent ? "" : "All saved") + (bad ? ' <button type="button" class="btn btn-gold btn-sm" id="cAgain">' + bad + " not saved. Send again</button>" : "");
    if (bad) document.getElementById("cAgain").onclick = function () { queue.forEach(function (q) { q.failed = ""; }); strip(); next(); };
  }
  window.addEventListener("beforeunload", function (e) { if (queue.length) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------- camera ---------- */
  function stopCam() { camRun++; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
  function startCam() {
    var v = document.getElementById("cVideo"), run; problem = "";
    if (stream) { v.srcObject = stream; return; }
    run = ++camRun;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return noCam("This browser does not give the camera to the page.");
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } } }).then(function (st) {
      if (run !== camRun || !box.open) return st.getTracks().forEach(function (t) { t.stop(); });
      stream = st; if (state === "live") show("live");
    }, function (e) { if (run === camRun) noCam(e.name === "NotAllowedError" ? "The camera is not allowed. Allow the camera for this site in the browser settings, then open this again." : e.name === "NotReadableError" ? "Another app is using the camera. Close it and try again." : "No camera was found."); });
  }
  function noCam(t) { problem = t; if (state === "live") show("live"); }
  // The middle of the picture, 4 wide and 5 high, as the frame on the screen shows it.
  function cut(src, w, h, top) {
    var cw = Math.min(w, h * W / H), ch = cw * H / W, make = function (a, b, q) {
      var c = document.createElement("canvas"), x = c.getContext("2d"); c.width = a; c.height = b; x.imageSmoothingQuality = "high"; x.fillStyle = "#fff"; x.fillRect(0, 0, a, b);
      x.drawImage(src, (w - cw) / 2, (h - ch) * top, cw, ch, 0, 0, a, b); return c.toDataURL("image/jpeg", q).split(",")[1];
    };
    return { big: make(W, H, .82), tiny: make(SW, SH, .7) };
  }
  function take() { var v = document.getElementById("cVideo"); if (!stream || !v.videoWidth) return; shot = cut(v, v.videoWidth, v.videoHeight, .5); show("still"); }
  function fromFile(input) {
    var f = input.files[0], who = list[at], i = new Image(), u; input.value = ""; if (!f) return;
    u = URL.createObjectURL(f);
    i.onload = function () { if (box.open && list[at] === who) { shot = cut(i, i.naturalWidth, i.naturalHeight, .25); show("still"); } URL.revokeObjectURL(u); };
    i.onerror = function () { toast("This file is not a picture"); URL.revokeObjectURL(u); };
    i.src = u;
  }

  /* ---------- the window ---------- */
  function build() {
    if (!box) {
      box = document.createElement("dialog"); box.id = "cam"; box.setAttribute("aria-labelledby", "cName"); document.body.appendChild(box);
      box.addEventListener("close", function () {
        stopCam(); state = ""; shot = null; box.innerHTML = "";
        var bad = queue.filter(function (q) { return q.failed; }).length;
        if (bad) toast(bad + " not saved. Open Class photos and press Send again."); else if (queue.length) toast("Photos are still being saved. Keep this page open.");
        if (document.getElementById("fPhoto").value) drawList();
      });
    }
    box.className = mode;
    box.innerHTML = '<div class="c-top">' + (mode === "class" ? '<select class="sel" id="cClass" aria-label="Class"></select>' : "<b>Photo</b>") + '<span id="cStatus" role="status"></span><button type="button" class="x" id="cClose" aria-label="Close">✖</button></div>' +
      '<div class="c-main"><div class="c-view"><div class="c-frame" id="cFrame"></div></div><div class="c-name"><b id="cName"></b><span id="cInfo"></span></div><div class="c-btns" id="cBtns"></div></div>' +
      '<div class="c-strip" id="cStrip"></div><input type="file" id="cFile" accept="image/jpeg,image/png,image/webp" hidden><input type="file" id="cApp" accept="image/*" capture="environment" hidden>';
    document.getElementById("cClose").onclick = function () { box.close(); };
    ["cFile", "cApp"].forEach(function (k) { document.getElementById(k).onchange = function () { fromFile(this); }; });
    if (!box.open) box.showModal();
    status();
  }
  function openOne(s) {
    if (!canPhoto && !s.photo) return;
    mode = "one"; list = [s]; at = 0; build(); show(has(s) ? "saved" : "live");
  }
  function openClass() {
    var names = [], sel;
    all.forEach(function (s) { var p = place(s); if (names.indexOf(p) === -1) names.push(p); });
    var from = pick.cls && all.find(function (s) { return s.className === pick.cls && (pick.sec === null || s.section === pick.sec); }) || all.find(function (s) { return !has(s); }) || all[0];
    mode = "class"; build(); sel = document.getElementById("cClass");
    sel.innerHTML = names.map(function (n) { return "<option>" + esc(n) + "</option>"; }).join("");
    sel.value = place(from); sel.onchange = function () { choose(sel.value); }; choose(sel.value);
  }
  function choose(name) { list = all.filter(function (s) { return place(s) === name; }); at = -1; onward(); }
  // Forward to the next student without a photo. Absent students are left and come again at the end.
  function onward() {
    for (var i = at + 1; i < list.length; i++) if (!has(list[i])) { at = i; return show("live"); }
    show("done");
  }
  function strip() {
    var el = document.getElementById("cStrip"); if (!el || mode !== "class") return;
    el.innerHTML = list.map(function (s, i) {
      var q = waiting(s.id), mark = q ? (q.failed ? "bad" : "wait") : s.photo ? "ok" : "";
      return '<button type="button" data-i="' + i + '" class="' + mark + '"' + (i === at && state !== "done" ? ' aria-current="true"' : "") + ">" + face(s) + "<span>" + esc(s.studentName) + "<small>" + (mark === "bad" ? "Not saved" : mark === "wait" ? "Saving" : mark ? "Photo saved" : "No photo") + "</small></span></button>";
    }).join("");
    el.onclick = function (e) { var b = e.target.closest("button"); if (b) { at = +b.dataset.i; show(has(list[at]) ? "saved" : "live"); } };
    var cur = el.querySelector("[aria-current]"); if (cur) { el.scrollLeft = cur.offsetLeft - el.offsetLeft - (el.clientWidth - cur.offsetWidth) / 2; el.scrollTop = cur.offsetTop - el.offsetTop - (el.clientHeight - cur.offsetHeight) / 2; }
  }
  function btn(id, cls, text) { return '<button type="button" class="btn ' + cls + '" id="' + id + '">' + text + "</button>"; }
  function show(to) {
    state = to; if (to !== "still") shot = null;
    var s = list[at], cls = mode === "class", frame = document.getElementById("cFrame"), btns = document.getElementById("cBtns"), left = list.filter(function (x) { return !has(x); }).length, on = {};
    document.getElementById("cName").textContent = to === "done" ? place(list[0]) : s.studentName;
    document.getElementById("cInfo").textContent = to === "done" ? list.length + " students" : (cls ? (at + 1) + " of " + list.length : place(s)) + (s.admissionNo ? ", adm. no. " + s.admissionNo : "") + (cls ? ", " + left + " without photo" : "");
    if (to === "live") {
      frame.innerHTML = problem ? '<div class="c-msg"><p>' + esc(problem) + "</p>" + btn("cUse", "btn-blue", "Open the camera app") + "</div>" :
        '<video id="cVideo" autoplay playsinline muted' + (facing === "user" ? ' class="flip"' : "") + '></video><i class="c-oval" aria-hidden="true"></i><button type="button" class="c-turn" id="cTurn" aria-label="Change the camera"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9a8 8 0 0114-3l2 2M20 4v4h-4M20 15a8 8 0 01-14 3l-2-2M4 20v-4h4"/></svg></button>';
      btns.innerHTML = btn("cPick", "btn-white", "Choose file") + '<button type="button" class="c-shoot" id="cShoot" aria-label="Take photo"' + (stream ? "" : " disabled") + "></button>" + (cls ? btn("cSkip", "btn-white", "Skip") : has(s) ? btn("cBack", "btn-white", "Back") : btn("cBack", "btn-white", "Cancel"));
      on = { cUse: function () { document.getElementById("cApp").click(); }, cPick: function () { document.getElementById("cFile").click(); }, cShoot: take, cSkip: onward, cBack: function () { if (has(s)) show("saved"); else box.close(); },
        cTurn: function () { facing = facing === "user" ? "environment" : "user"; stopCam(); show("live"); } };
    } else if (to === "still") {
      frame.innerHTML = '<img src="data:image/jpeg;base64,' + shot.big + '" alt="The new photo">';
      btns.innerHTML = btn("cRe", "btn-white", "Take again") + btn("cSave", "btn-gold", cls ? "Save and next" : "Save photo");
      on = { cRe: function () { show("live"); }, cSave: function () { send(s.id, shot.big, shot.tiny); if (cls) onward(); else { box.close(); } } };
    } else if (to === "saved") {
      frame.innerHTML = '<img id="cBig" src="' + (full[s.id] || small[s.id] || "") + '" alt="' + esc(s.studentName) + '">';
      btns.innerHTML = canPhoto ? btn("cDel", "btn-white", "Remove") + btn("cRe", "btn-blue", "Take again") + (cls ? btn("cSkip", "btn-gold", "Next") : "") : "";
      on = { cRe: function () { show("live"); }, cSkip: onward, cDel: function () { remove(s); } };
      getFull(s.id).then(function (u) { if (state === "saved" && list[at] === s && box.open) document.getElementById("cBig").src = u; }, function (e) { if (state === "saved" && list[at] === s && box.open) frame.innerHTML = '<div class="c-msg"><p>' + esc(e.message) + "</p></div>"; });
    } else {
      frame.innerHTML = '<div class="c-msg"><h3>' + (left ? left + (left === 1 ? " student has" : " students have") + " no photo yet" : "All " + list.length + " photos are taken") + "</h3></div>";
      btns.innerHTML = (left ? btn("cRest", "btn-white", "Take the rest") : "") + btn("cEnd", "btn-gold", "Finish");
      on = { cRest: function () { at = -1; onward(); }, cEnd: function () { box.close(); } };
    }
    Object.keys(on).forEach(function (k) { var b = document.getElementById(k); if (b) b.onclick = on[k]; });
    if (to === "live") { if (!problem) startCam(); } else if (to === "done") stopCam();
    strip();
    var main = document.getElementById(to === "live" ? "cShoot" : to === "still" ? "cSave" : "cClose"); if (main && !main.disabled) main.focus({ preventScroll: true });
  }
  function remove(s) {
    if (waiting(s.id)) return toast("This photo is still being saved. Try again in a moment.");
    if (!confirm("Remove the photo of " + s.studentName + "?")) return;
    var b = document.getElementById("cDel"); b.disabled = true;
    api({ action: "saveStudentPhoto", studentId: s.id, remove: true }).then(function () {
      var now = byId(s.id); if (now) now.photo = false; s.photo = false; put(small, s.id, ""); put(full, s.id, ""); redraw(s.id); toast("Photo removed");
      if (box.open && list[at] === s) { if (mode === "class") show("live"); else box.close(); }
    }).catch(function (e) { b.disabled = false; toast(e.message); });
  }
  // The camera is off while the page is not on the screen.
  document.addEventListener("visibilitychange", function () { if (!box || !box.open) return; if (document.hidden) stopCam(); else if (state === "live") show("live"); });

  window.GlobePhotos = { face: face, load: load, full: getFull, openOne: openOne, openClass: openClass, has: has };
})();
