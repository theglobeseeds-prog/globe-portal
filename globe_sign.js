/* The Globe: signature, name stamp and round stamp on the printed fee statement, fee receipts and report cards. Used by globe_fees.html and globe_exams.html.
   No picture is in this file or on the site: the server (Signs.gs) sends them for one print, after login, and writes who printed what.
   Without them (switched off, not uploaded, no answer) the paper has the empty line to sign on, as before. */
var GlobeSign = (function () {
  var css = document.createElement("style"); css.textContent =
    ".sg{display:flex;align-items:flex-end;gap:3mm;flex:none}.sg img{display:block;width:auto;height:22mm;max-width:52mm;object-fit:contain}.sg img:first-child{height:21mm}" +
    ".pr-sign:has(.sg),.rc-end:has(.sg),.rc-s:has(.sg){align-items:flex-end}.pr-sign:has(.sg){margin-top:14px!important}.rc-end:has(.sg){margin-top:4px}#printStage .rc-end .sg img{height:20mm}#printStage .rc:has(.rc-end .sg) td{padding:3.5px 10px}.rc-s:has(.sg){padding-top:8px!important;padding-bottom:6px}" +
    ".sg-side{margin-top:12px;padding:14px 16px;border-radius:14px;background:#f1f6f9}.sg-side h3{margin:0 0 8px;font-size:16px;font-weight:600;color:#12304a}.sg-pic{display:flex;flex-wrap:wrap;align-items:center;gap:14px;min-height:90px;margin-bottom:10px;padding:10px 14px;border-radius:10px;background:#fff}.sg-pic img{height:86px;max-width:100%;object-fit:contain}" +
    ".sg-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}.sg-log{max-height:220px;overflow:auto;margin-top:8px}.sg-log table{width:100%;border-collapse:collapse}.sg-log td{padding:6px 8px;font-size:13.5px;border-bottom:1px solid #e4eaef}";
  document.head.appendChild(css);
  var PNG = "data:image/png;base64,", OK = /^iVBORw0KGgo[A-Za-z0-9+\/]+={0,2}$/, SIDES = [["SCHOOL", "Head Mistress: Nursery to X"], ["COLLEGE", "Principal: Inter"]];
  function ask(b) { return window.Money ? Money.api(b) : api(b); }
  function say(t) { if (window.Money) Money.toast(t); else toast(t); }
  function pics(p) { return OK.test(p.sign) && OK.test(p.stamp) ? '<img src="' + PNG + p.stamp + '" alt=""><img src="' + PNG + p.sign + '" alt="">' : ""; }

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

  /* ---------- Admin: the window on the Fees page ---------- */
  var PAPER = { STATEMENT: "Fee statement", RECEIPT: "Fee receipt", REPORT: "Report card" };
  function settings() {
    var M = Money, esc = M.esc, fresh = {};
    if (!$("signBox")) { var d = document.createElement("dialog"); d.id = "signBox"; d.className = "pop big-pop"; d.setAttribute("aria-label", "Signatures"); document.body.appendChild(d); }
    M.open("signBox", M.popTop("Signatures") + "<p>Opening…</p>");
    return ask({ action: "getSignPhotos" }).then(function (s) {
      var box = M.open("signBox", M.popTop("Signatures") + '<p>Printed on the fee statement, fee receipts and report cards. Not on the Transfer Certificate or Study Certificate: sign those by hand.</p><div class="sg-row" style="margin-top:12px"><b>' + (s.on ? "On: papers are printed with the signature" : "Off: papers have an empty line to sign") + '</b><button type="button" class="btn ' + (s.on ? "btn-white" : "btn-gold") + '" id="sgOn">' + (s.on ? "Switch off" : "Switch on") + "</button></div>" +
        SIDES.map(function (x) {
          var p = s.sides[x[0]]; return '<section class="sg-side" data-side="' + x[0] + '"><h3>' + x[1] + '</h3><div class="sg-pic">' + (p ? pics(p) : "No picture yet") + '</div><div class="sg-row"><label class="btn btn-white">Choose picture<input type="file" accept="image/png,image/jpeg" hidden></label><button type="button" class="btn btn-gold" data-save hidden>Save this signature</button>' + (p ? '<button type="button" class="btn btn-white" data-gone>Remove</button><span class="hint">Saved by ' + esc(p.by) + ", " + M.day(p.at) + "</span>" : "") + '</div><p class="bad-txt" role="alert"></p></section>';
        }).join("") + '<section class="sg-side"><h3>Printed with a signature</h3>' + (s.log.length ? '<div class="sg-log"><table>' + s.log.map(function (l) { return "<tr><td>" + M.day(l.at) + " " + esc(l.at.slice(11, 16)) + "</td><td>" + esc(l.by) + "</td><td>" + (PAPER[l.paper] || "") + (l.count > 1 ? ", " + l.count + " students" : "") + "</td><td>" + esc(l.count > 1 ? l.what.slice(0, 12) + "…" : l.what) + "</td></tr>"; }).join("") + '</table></div><p class="hint">The last 30. All are in the Sheet, tab Sign_Log.</p>' : '<p class="hint">Nothing yet.</p>') + "</section>");
      function send(btn, err, body, done) { M.save(btn, err, function () { return ask(Object.assign({ action: "saveSign" }, body)); }).then(function () { M.toast(done); settings(); }, function () {}); }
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
  return { get: get, settings: settings, cut: cut };
})();
