/* The Globe: signature, name stamp and round stamp on the printed fee statement, fee receipts and report cards. Used by globe_fees.html and globe_exams.html.
   No picture is in this file or on the site: the server (Signs.gs) sends them for one print, after login, and writes who printed what.
   Without them (switched off, not uploaded, no answer) the paper has the empty line to sign on, as before. */
var GlobeSign = (function () {
  var css = document.createElement("style"); css.textContent =
    ".sg{display:flex;align-items:flex-end;gap:3mm;flex:none}.sg img{display:block;width:auto;height:22mm;max-width:52mm;object-fit:contain}.sg img:first-child{height:21mm}" +
    ".pr-sign:has(.sg),.rc-end:has(.sg),.rc-s:has(.sg){align-items:flex-end}.pr-sign:has(.sg){margin-top:14px!important}.rc-end:has(.sg){margin-top:4px}#printStage .rc-end .sg img{height:20mm}#printStage .rc:has(.rc-end .sg) td{padding:3.5px 10px}.rc-s:has(.sg){padding-top:8px!important;padding-bottom:6px}" +
    ".sg-t{flex:0 1 170px;text-align:center}.rc-s .sg-t img{display:block;height:14mm;max-width:100%;margin:0 auto 1mm;object-fit:contain}.rc-s .sg-t span{display:block}" +
    ".sg-list td{padding:9px 8px;border-bottom:1px solid #dfe7ed;font-size:14.5px;vertical-align:middle}.sg-list{width:100%;border-collapse:collapse}.sg-list img{display:block;height:52px;max-width:220px;margin-bottom:6px;padding:4px 8px;border-radius:8px;background:#fff;object-fit:contain}.sg-list .btn{margin:2px 4px 2px 0}@media(max-width:700px){.sg-list tr{display:block;padding:8px 0;border-bottom:1px solid #dfe7ed}.sg-list td{display:block;padding:3px 0;border:0}}" +
    ".sg-side{margin-top:12px;padding:14px 16px;border-radius:14px;background:#f1f6f9}.sg-side h3{margin:0 0 8px;font-size:16px;font-weight:600;color:#12304a}.sg-pic{display:flex;flex-wrap:wrap;align-items:center;gap:14px;min-height:90px;margin-bottom:10px;padding:10px 14px;border-radius:10px;background:#fff}.sg-pic img{height:86px;max-width:100%;object-fit:contain}" +
    ".sg-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}.sg-log{max-height:220px;overflow:auto;margin-top:8px}.sg-log table{width:100%;border-collapse:collapse}.sg-log td{padding:6px 8px;font-size:13.5px;border-bottom:1px solid #e4eaef}";
  document.head.appendChild(css);
  var PNG = "data:image/png;base64,", OK = /^iVBORw0KGgo[A-Za-z0-9+\/]+={0,2}$/, SIDES = [["SCHOOL", "Head Mistress: Nursery to X"], ["COLLEGE", "Principal: Inter"]];
  function ask(b) { return window.Money ? Money.api(b) : api(b); }
  function say(t) { if (window.Money) Money.toast(t); else toast(t); }
  function pics(p) { return OK.test(p.sign) && OK.test(p.stamp) ? '<img src="' + PNG + p.stamp + '" alt=""><img src="' + PNG + p.sign + '" alt="">' : ""; }

  // One copy of a picture for the whole print, however many cards. It is let go after the print.
  var urls = [];
  function once(b64) {
    if (!OK.test(b64)) return "";
    var s = atob(b64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    var u = URL.createObjectURL(new Blob([a], { type: "image/png" })); urls.push(u); return u;
  }
  function letGo() { urls.splice(0).forEach(function (u) { URL.revokeObjectURL(u); }); }

  // For report cards of one class: { teacher, head } as HTML, "" for an empty line. Never fails.
  function card(ids, btn) {
    var t = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = "Opening…"; }
    return ask({ action: "getSignPhoto", paper: "REPORT", studentIds: ids }).then(function (d) {
      if (!d.on) return null; letGo(); window.addEventListener("afterprint", letGo, { once: true });
      var a = once(d.stamp), b = once(d.sign), c = once(d.teacher);
      return { head: a && b ? '<div class="sg"><img src="' + a + '" alt=""><img src="' + b + '" alt=""></div>' : "", teacher: c && '<div class="sg-t"><img src="' + c + '" alt=""><span>Class teacher</span></div>' };
    }).catch(function (e) { if (!e.data || e.data.code !== "NOT_ALLOWED") say("Printed without signature: " + e.message); return null; })
      .then(function (r) { if (btn) { btn.disabled = false; btn.textContent = t; } return r; });
  }

  // what: { paper, studentIds } or { paper, receiptNo }. Gives the pictures as HTML, or "" for the empty line. Never fails.
  function get(what, btn) {
    var t = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = "Opening…"; }
    return ask(Object.assign({ action: "getSignPhoto" }, what)).then(function (d) { var h = d.on ? pics(d) : ""; return h && '<div class="sg">' + h + "</div>"; })
      .catch(function (e) { say("Printed without signature: " + e.message); return ""; })
      .then(function (h) { if (btn) { btn.disabled = false; btn.textContent = t; } return h; });
  }

  /* ---------- a photo of the paper becomes two pictures: round stamp (left), signature with name stamp (right) ---------- */
  // Only the white of the paper is made clear. On white paper every point looks the same as in the photo.
  function cut(file) {
    return createImageBitmap(file).then(function (im) {
      var k = Math.min(1, 1500 / im.width), W = Math.round(im.width * k), H = Math.round(im.height * k), c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
      c.width = W; c.height = H; x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.drawImage(im, 0, 0, W, H);
      var img = x.getImageData(0, 0, W, H), p = img.data, i, X, Y, ink = function (X, Y) { var j = (Y * W + X) * 4; return Math.min(p[j], p[j + 1], p[j + 2]) < 190; };
      var cols = []; for (X = 0; X < W; X++) { var n = 0; for (Y = 0; Y < H; Y++) if (ink(X, Y)) n++; cols.push(n > 2); }
      var a = cols.indexOf(true), z = cols.lastIndexOf(true), gap = [0, 0], from = -1;
      for (X = a; X <= z; X++) { if (!cols[X]) { if (from < 0) from = X; } else if (from >= 0) { if (X - from > gap[1] - gap[0]) gap = [from, X]; from = -1; } }
      if (a < 0 || gap[1] - gap[0] < W * .04) throw new Error("The round stamp (left) and the signature with the name stamp (right) were not found. Choose the photo with both on white paper.");
      for (i = 0; i < p.length; i += 4) {
        var m = Math.min(p[i], p[i + 1], p[i + 2]), f = m > 244 ? 0 : 1 - m / 255;
        p[i + 3] = Math.round(f * 255); for (var q = 0; q < 3; q++) p[i + q] = f ? Math.max(0, Math.min(255, Math.round((p[i + q] - 255 * (1 - f)) / f))) : 255;
      }
      function part(l, r) {
        var t = -1, b = -1, y, xx, n; for (y = 0; y < H; y++) { n = 0; for (xx = l; xx < r; xx++) if (p[(y * W + xx) * 4 + 3] > 65) n++; if (n > 2) { if (t < 0) t = y; b = y; } }
        l = Math.max(0, l - 6); r = Math.min(W, r + 6); t = Math.max(0, t - 6); b = Math.min(H, b + 7);
        var o = document.createElement("canvas"); o.width = r - l; o.height = b - t; o.getContext("2d").putImageData(img, -l, -t, l, t, r - l, b - t); return o.toDataURL("image/png").slice(PNG.length);
      }
      return { stamp: part(a, gap[0]), sign: part(gap[1], z + 1) };
    }, function () { throw new Error("This is not a picture"); });
  }

  // A class teacher's signature alone, also from a phone photo: the paper is made evenly white first, then clear.
  function cutOne(file) {
    return createImageBitmap(file).then(function (im) {
      var k = Math.min(1, 1400 / Math.max(im.width, im.height)), W = Math.round(im.width * k), H = Math.round(im.height * k), S = 40, c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
      c.width = W; c.height = H; x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.drawImage(im, 0, 0, W, H);
      var img = x.getImageData(0, 0, W, H), p = img.data, w = Math.ceil(W / S), h = Math.ceil(H / S), g = document.createElement("canvas"), gx = g.getContext("2d"), gd, X, Y, i, q;
      g.width = w; g.height = h; gd = gx.createImageData(w, h);
      for (Y = 0; Y < h; Y++) for (X = 0; X < w; X++) for (q = 0; q < 4; q++) {      // the paper in each small square: brighter than nearly all of it
        if (q === 3) { gd.data[(Y * w + X) * 4 + 3] = 255; continue; }
        var v = []; for (var yy = Y * S; yy < Math.min(H, (Y + 1) * S); yy += 2) for (var xx = X * S; xx < Math.min(W, (X + 1) * S); xx += 2) v.push(p[(yy * W + xx) * 4 + q]);
        v.sort(function (a, b) { return a - b; }); gd.data[(Y * w + X) * 4 + q] = Math.max(1, v[Math.floor(v.length * .85)]);
      }
      gx.putImageData(gd, 0, 0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(g, 0, 0, w * S, h * S);
      var bg = x.getImageData(0, 0, W, H).data, row = new Array(H).fill(0), col = new Array(W).fill(0);
      for (i = 0; i < p.length; i += 4) {
        var o = [0, 1, 2].map(function (n) { return Math.min(255, p[i + n] / bg[i + n] * 255); }), f = 1 - Math.min(o[0], o[1], o[2]) / 255, a = Math.max(0, Math.min(1, (f - .12) / .5));
        for (q = 0; q < 3; q++) p[i + q] = f ? Math.max(0, Math.min(255, Math.round(255 - (255 - o[q]) / f))) : 255;
        p[i + 3] = Math.round(a * 255); if (a > .4) { row[Math.floor(i / 4 / W)]++; col[i / 4 % W]++; }
      }
      var ends = function (l) { var a = l.findIndex(function (n) { return n > 1; }), b = l.length; while (b-- && l[b] < 2); return [Math.max(0, a - 8), Math.min(l.length, b + 9), a]; }, r = ends(row), e = ends(col), ink = row.reduce(function (s, n) { return s + n; }, 0);
      if (r[2] < 0 || ink < 150) throw new Error("No signature was found. Sign on plain white paper and take the photo again.");
      if (ink > (r[1] - r[0]) * (e[1] - e[0]) * .45) throw new Error("This is not a signature on white paper. Only the paper and the signature may be in the photo.");
      var z = Math.min(1, 700 / (e[1] - e[0]), 320 / (r[1] - r[0])), t = document.createElement("canvas"), n = document.createElement("canvas"); t.width = e[1] - e[0]; t.height = r[1] - r[0]; t.getContext("2d").putImageData(img, -e[0], -r[0], e[0], r[0], t.width, t.height);
      n.width = Math.round(t.width * z); n.height = Math.round(t.height * z); var nx = n.getContext("2d"); nx.imageSmoothingQuality = "high"; nx.drawImage(t, 0, 0, n.width, n.height); return n.toDataURL("image/png").slice(PNG.length);
    }, function () { throw new Error("This is not a picture"); });
  }

  /* ---------- Admin: the window on the Fees page ---------- */
  function clsName(c, s) { return (/^(LKG|UKG)$/.test(c) ? c : c === "NURSERY" ? "Nursery" : c === "JUNIOR INTER" ? "Inter 1st year" : c === "SENIOR INTER" ? "Inter 2nd year" : "Class " + c) + (s ? " " + (/^(CO|MPC|BIPC)$/.test(s) ? s : Money.cap(s)) : ""); }
  // One row for each class. A save changes only its own rows, so the window stays where it is.
  function teachers(box, list) {
    var M = Money, esc = M.esc, sec = box.querySelector("#sgT"), fresh = {};
    function pill(ok, t) { return '<span class="pill' + (ok ? " ok" : "") + '">' + t + "</span>"; }
    function row(t) {
      return "<tr data-emp=\"" + esc(t.id) + "\"><td><b>" + esc(clsName(t.className, t.section)) + "</b></td><td>" + (t.id ? esc(t.name) + ' <span class="hint">' + esc(t.id) + "</span>" : t.left ? esc(t.name) + ' <span class="hint">has left, choose the new class teacher in Students</span>' : '<span class="hint">No class teacher saved, choose in Students</span>') + "</td><td>" + (t.id ? pill(t.saved, t.saved ? "Saved" : "Missing") : "") + "</td><td>" +
        (t.id ? '<span class="sg-see"></span><label class="btn btn-white btn-sm">Choose picture<input type="file" accept="image/png,image/jpeg" hidden></label><button type="button" class="btn btn-gold btn-sm" data-save hidden>Save</button>' + (t.saved ? '<button type="button" class="btn btn-white btn-sm" data-see>Show</button><button type="button" class="btn btn-white btn-sm" data-gone>Remove</button>' : "") + '<span class="bad-txt" role="alert" style="display:block"></span>' : "") + "</td></tr>";
    }
    function count() { var on = list.filter(function (t) { return t.id; }); sec.querySelector("[data-n]").textContent = on.filter(function (t) { return t.saved; }).length + " of " + list.length + " classes have a signature"; }
    sec.innerHTML = '<h3>Class teachers: report cards</h3><p class="hint" style="margin:0 0 6px">Sign on plain white paper. Only the paper and the signature in the photo.</p><p data-n style="margin:0 0 6px;font-weight:600"></p><table class="sg-list"><tbody>' + list.map(row).join("") + "</tbody></table>"; count();
    function again(emp, saved) { list.forEach(function (t, i) { if (t.id === emp) { t.saved = saved; sec.querySelectorAll("tr")[i].outerHTML = row(t); } }); count(); }
    function show(tr, b64) { tr.querySelector(".sg-see").innerHTML = OK.test(b64) ? '<img src="' + PNG + b64 + '" alt="Signature">' : ""; }
    sec.onchange = function (e) {
      var tr = e.target.closest("tr"), f = e.target.files && e.target.files[0]; if (!f) return; var err = tr.querySelector(".bad-txt"), emp = tr.dataset.emp; e.target.value = ""; err.textContent = "";
      cutOne(f).then(function (p) { fresh[emp] = p; show(tr, p); tr.querySelector("[data-save]").hidden = false; }).catch(function (x) { err.textContent = x.message; });
    };
    sec.onclick = function (e) {
      var b = e.target.closest("button"), tr = b && b.closest("tr"); if (!tr) return; var emp = tr.dataset.emp, err = tr.querySelector(".bad-txt"), gone = b.hasAttribute("data-gone");
      if (b.hasAttribute("data-see")) { b.disabled = true; ask({ action: "getSignPhotos", empId: emp }).then(function (d) { show(tr, d.sign); }).catch(function (x) { err.textContent = x.message; }).then(function () { b.disabled = false; }); return; }
      if (gone && !confirm("Remove this signature? The report card will have an empty line to sign.")) return;
      M.save(b, err, function () { return ask(Object.assign({ action: "saveSign", empId: emp }, gone ? { remove: true } : { photoBase64: fresh[emp] })); }).then(function () { M.toast(gone ? "Signature removed" : "Signature saved"); again(emp, !gone); }, function () {});
    };
  }
  var PAPER = { STATEMENT: "Fee statement", RECEIPT: "Fee receipt", REPORT: "Report card" };
  function settings() {
    var M = Money, esc = M.esc, fresh = {};
    if (!$("signBox")) { var d = document.createElement("dialog"); d.id = "signBox"; d.className = "pop big-pop"; d.setAttribute("aria-label", "Signatures"); document.body.appendChild(d); }
    M.open("signBox", M.popTop("Signatures") + "<p>Opening…</p>");
    return ask({ action: "getSignPhotos" }).then(function (s) {
      var box = M.open("signBox", M.popTop("Signatures") + '<p>Printed on the fee statement, fee receipts and report cards. Not on the Transfer Certificate or Study Certificate: sign those by hand.</p><div class="sg-row" style="margin-top:12px"><b>' + (s.on ? "On: papers are printed with the signature" : "Off: papers have an empty line to sign") + '</b><button type="button" class="btn ' + (s.on ? "btn-white" : "btn-gold") + '" id="sgOn">' + (s.on ? "Switch off" : "Switch on") + "</button></div>" +
        SIDES.map(function (x) {
          var p = s.sides[x[0]]; return '<section class="sg-side" data-side="' + x[0] + '"><h3>' + x[1] + '</h3><div class="sg-pic">' + (p ? pics(p) : "No picture yet") + '</div><div class="sg-row"><label class="btn btn-white">Choose picture<input type="file" accept="image/png,image/jpeg" hidden></label><button type="button" class="btn btn-gold" data-save hidden>Save this signature</button>' + (p ? '<button type="button" class="btn btn-white" data-gone>Remove</button><span class="hint">Saved by ' + esc(p.by) + ", " + M.day(p.at) + "</span>" : "") + '</div><p class="bad-txt" role="alert"></p></section>';
        }).join("") + '<section class="sg-side" id="sgT"></section><section class="sg-side"><h3>Printed with a signature</h3>' + (s.log.length ? '<div class="sg-log"><table>' + s.log.map(function (l) { return "<tr><td>" + M.day(l.at) + " " + esc(l.at.slice(11, 16)) + "</td><td>" + esc(l.by) + "</td><td>" + (PAPER[l.paper] || "") + (l.count > 1 ? ", " + l.count + " students" : "") + "</td><td>" + esc(l.count > 1 ? l.what.split(":")[0].slice(0, 24) : l.what) + "</td></tr>"; }).join("") + '</table></div><p class="hint">The last 30. All are in the Sheet, tab Sign_Log.</p>' : '<p class="hint">Nothing yet.</p>') + "</section>");
      function send(btn, err, body, done) { M.save(btn, err, function () { return ask(Object.assign({ action: "saveSign" }, body)); }).then(function () { M.toast(done); settings(); }, function () {}); }
      teachers(box, s.teachers || []);
      $("sgOn").onclick = function () { send(this, box.querySelector(".bad-txt"), { on: !s.on }, s.on ? "Signatures are off" : "Signatures are on"); };
      box.querySelectorAll("[data-side]").forEach(function (sec) {
        var side = sec.dataset.side, err = sec.querySelector(".bad-txt"), save = sec.querySelector("[data-save]"), gone = sec.querySelector("[data-gone]");
        sec.querySelector("input").onchange = function () {
          var f = this.files[0]; this.value = ""; if (!f) return; err.textContent = "";
          cut(f).then(function (p) { fresh[side] = p; sec.querySelector(".sg-pic").innerHTML = pics(p); save.hidden = false; }).catch(function (e) { err.textContent = e.message; });
        };
        save.onclick = function () { send(save, err, { side: side, photoBase64: fresh[side].sign, thumbBase64: fresh[side].stamp }, "Signature saved"); };
        if (gone) gone.onclick = function () { if (confirm("Remove this signature? Papers will have an empty line to sign.")) send(gone, err, { side: side, remove: true }, "Signature removed"); };
      });
    }).catch(function (e) { M.open("signBox", M.popTop("Signatures") + '<p class="bad-txt">' + esc(e.message) + "</p>"); });
  }
  return { get: get, card: card, settings: settings, cut: cut, cutOne: cutOne };
})();
