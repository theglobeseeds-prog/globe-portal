/* GLOBE marks: the poster of Rank 1, 2, 3 of one class. Used by globe_exams.html, after globe_campus.js.
   The designs are in rank_poster.js, which is loaded when the first poster is opened.
   Photos come one by one from the server after login (getStudentPhoto: only students this login may see) and stay in the
   memory of this page. The poster is made in the browser. Nothing is saved or sent from here: the person downloads or shares it.
   GlobePoster.open({ name, className, section, exam, school, students: [{ id, rank, name, percent }] }) */
(function () {
  var st = null, kept = {}, percentOn = false, loading = null;      // kept: student ID -> photo from the portal

  function designs() {
    if (window.GlobeRankPoster) return Promise.resolve();
    return loading = loading || new Promise(function (ok, no) {
      var s = document.createElement("script"); s.src = "rank_poster.js"; s.onload = ok;
      s.onerror = function () { loading = null; s.remove(); no(new Error("The poster designs did not load. Try again.")); };
      document.head.appendChild(s);
    });
  }
  // Only whole ranks: if Rank 3 does not fit, all of Rank 3 stays out and the page says so.
  function fitting(list, max) {
    var out = [];
    [1, 2, 3].some(function (r) { var g = list.filter(function (s) { return s.rank === r; }); if (out.length + g.length > max) return true; out = out.concat(g); return false; });
    return out;
  }
  function open(o) {
    busy(true, "Opening the poster");
    designs().then(function () {
      busy(false);
      var max = GlobeRankPoster.maxStudents, list = fitting(o.students, max);
      if (!list.length) return toast(o.students.length ? "More than " + max + " students share Rank 1. A poster has room for " + max + "." : "No student has a rank yet");
      st = { o: o, list: list, n: GlobeRankPoster.suggest(), photos: {}, word: {}, wait: 0, run: 0, url: "", blob: null, thumbs: [] };
      var last = list[list.length - 1].rank;
      $("box").classList.add("po-box");
      openBox("Poster, " + o.name, o.exam, '<div class="po"><div class="po-l"><div class="po-v" id="poView"><span>Please wait…</span></div></div><div class="po-r">' +
        (list.length < o.students.length ? '<p class="note">' + o.students.length + " students have Rank 1 to 3. A poster has room for " + max + ", so this one shows " + (last === 1 ? "Rank 1 only" : "Rank 1 and 2") + ".</p>" : "") +
        '<h3>Design</h3><div class="po-t" id="poDesigns" role="group" aria-label="Design">' + GlobeRankPoster.templates.map(function (t) { return '<button type="button" data-n="' + t.id + '"><i></i><span>' + esc(t.name) + "</span></button>"; }).join("") + "</div>" +
        '<label class="po-p"><input type="checkbox" id="poPct"' + (percentOn ? " checked" : "") + '><span>Show the percentage</span></label><h3>Photos</h3><ul class="po-s" id="poKids"></ul><input type="file" id="poFile" accept="image/*" hidden></div></div>',
        '<p class="po-n">Take the parents’ permission before you share this outside the school.</p><span class="gap"></span><button type="button" class="btn btn-white" id="poPrint">Print</button><button type="button" class="btn btn-blue" id="poSave">Download picture</button><button type="button" class="btn btn-gold" id="poShare" hidden>Share</button>');
      var mine = st;
      $("box").addEventListener("close", function () { $("box").classList.remove("po-box"); clear(mine); if (st === mine) st = null; }, { once: true });
      $("poDesigns").onclick = function (e) { var b = e.target.closest("[data-n]"); if (b) { st.n = Number(b.dataset.n); draw(); } };
      $("poPct").onchange = function () { percentOn = this.checked; draw(true); };
      $("poKids").onclick = function (e) { var b = e.target.closest("[data-k]"); if (b) { st.pick = b.dataset.k; $("poFile").value = ""; $("poFile").click(); } };
      $("poFile").onchange = function () { if (this.files[0]) own(st, st.pick, this.files[0]); };
      $("poSave").onclick = save; $("poShare").onclick = share; $("poPrint").onclick = print;
      photos(mine);
    }).catch(function (e) { busy(false); toast(e.message); });
  }
  function clear(s) { s.run++; [s.url].concat(s.thumbs).forEach(function (u) { if (u) URL.revokeObjectURL(u); }); s.url = ""; s.blob = null; s.thumbs = []; s.photos = {}; }

  /* ---------- photos ---------- */
  function photos(s) {
    s.list.forEach(function (k) {
      if (kept[k.id]) { s.photos[k.id] = kept[k.id]; s.word[k.id] = "Photo from the portal"; return; }
      s.wait++; s.word[k.id] = "Bringing the photo…";
      api({ action: "getStudentPhoto", studentId: k.id }).then(function (d) {
        var t = atob(d.photo), a = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i);
        kept[k.id] = new Blob([a], { type: "image/jpeg" });
        if (!s.photos[k.id]) { s.photos[k.id] = kept[k.id]; s.word[k.id] = "Photo from the portal"; }
      }).catch(function (e) { if (!s.photos[k.id]) s.word[k.id] = e.message === "No photo" ? "No photo in the portal" : "The portal photo did not open"; })
        .then(function () { s.wait--; if (st !== s) return; kids(); if (!s.wait) draw(true); });
    });
    kids(); draw(true);
  }
  function kids() {
    $("poKids").innerHTML = st.list.map(function (k) {
      return '<li><i class="md m' + k.rank + '" aria-label="Rank ' + k.rank + '">' + k.rank + "</i><div><b>" + esc(k.name) + "</b><small>" + esc(st.word[k.id]) + '</small></div><button type="button" class="btn btn-white" data-k="' + esc(k.id) + '" aria-label="' + (st.photos[k.id] ? "Change" : "Choose") + " the photo of " + esc(k.name) + '">' + (st.photos[k.id] ? "Change" : "Choose photo") + "</button></li>";
    }).join("");
  }
  // A photo from the phone or computer, for this poster only.
  function own(s, id, file) {
    var u = URL.createObjectURL(file), img = new Image(), bad = function () { URL.revokeObjectURL(u); toast("This photo did not open. Choose a JPG or PNG photo."); };
    img.onerror = bad;
    img.onload = function () {
      var k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(function (b) { if (!b) return bad(); URL.revokeObjectURL(u); if (st !== s) return; s.photos[id] = b; s.word[id] = "Your photo, only for this poster"; kids(); draw(true); }, "image/jpeg", .92);
    };
    img.src = u;
  }

  /* ---------- the picture ---------- */
  function want(s, n, scale) {
    return { className: s.o.className, section: s.o.section, exam: s.o.exam, schoolName: s.o.school, template: n, showPercent: percentOn, scale: scale,
      students: s.list.map(function (k) { return { rank: k.rank, name: k.name, percent: k.percent, photo: s.photos[k.id] || null }; }) };
  }
  function ready(on) { ["poSave", "poShare", "poPrint"].forEach(function (id) { $(id).disabled = !on; }); }
  function draw(all) {
    var s = st, run = ++s.run, n = s.n; ready(false);
    $("poDesigns").querySelectorAll("[data-n]").forEach(function (b) { b.setAttribute("aria-pressed", Number(b.dataset.n) === n); });
    GlobeRankPoster.png(want(s, n, 1)).then(function (blob) {
      if (st !== s || s.run !== run) return;
      var old = s.url; s.blob = blob; s.url = URL.createObjectURL(blob); s.shown = n;
      $("poView").innerHTML = '<img src="' + s.url + '" alt="Poster of ' + esc(s.o.name) + ", " + esc(s.o.exam) + '">'; if (old) URL.revokeObjectURL(old);
      s.file = new File([blob], fileName(s), { type: "image/png" });
      $("poShare").hidden = !(navigator.canShare && navigator.canShare({ files: [s.file] }));
      ready(!s.wait);      // not before every portal photo has come
      if (all || s.old) return small(s, run);
    }).catch(function () { if (st === s && s.run === run) $("poView").innerHTML = "<span>The poster was not made. Close this and try again.</span>"; });
  }
  function small(s, run) {      // the six designs with these students, one after another
    s.old = true;
    return GlobeRankPoster.templates.reduce(function (p, t, i) {
      return p.then(function () { return st === s && s.run === run ? GlobeRankPoster.png(want(s, t.id, .2)) : null; }).then(function (b) {
        if (!b || st !== s || s.run !== run) return;
        var u = URL.createObjectURL(b), at = $("poDesigns").querySelector('[data-n="' + t.id + '"] i'); at.innerHTML = '<img src="' + u + '" alt="">'; if (s.thumbs[i]) URL.revokeObjectURL(s.thumbs[i]); s.thumbs[i] = u;
        if (i === GlobeRankPoster.templates.length - 1) s.old = false;
      });
    }, Promise.resolve());
  }
  function fileName(s) { return ("Globe " + s.o.exam + " Rank 1 2 3 " + s.o.name).replace(/[^\w .-]+/g, " ").replace(/\s+/g, " ") + ".png"; }
  function save() { var a = document.createElement("a"); a.href = st.url; a.download = st.file.name; document.body.appendChild(a); a.click(); a.remove(); GlobeRankPoster.used(st.shown); toast("The picture is in your downloads"); }
  function share() {
    var n = st.shown;
    navigator.share({ files: [st.file] }).then(function () { GlobeRankPoster.used(n); }).catch(function (e) { if (e.name !== "AbortError") toast("Sharing did not open. Use Download picture."); });
  }
  function print() {
    var s = st, n = s.shown; ready(false);
    GlobeRankPoster.png(want(s, n, 2)).then(function (b) {
      if (st !== s) return;
      var u = URL.createObjectURL(b); window.addEventListener("afterprint", function () { URL.revokeObjectURL(u); }, { once: true });
      GlobeRankPoster.used(n); paper('<img class="po-paper" src="' + u + '" alt="">', s.file.name.replace(/\.png$/, ""));
    }).catch(function () { toast("The print was not made. Try again."); }).then(function () { if (st === s) ready(!s.wait); });
  }
  window.GlobePoster = { open: open };
})();
