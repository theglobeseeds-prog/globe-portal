/* Subject mapping: the subjects of the ticked classes, the same list as in Time table > Edit > Subjects. A touch puts a subject in the box or takes it out.
   Only a help for writing: the box, its other ways of use and Save stay as they are. */
(function () {
  var lists = null, box, input;
  var INTER = { "INTER 1ST YEAR": "JUNIOR INTER", "INTER 2ND YEAR": "SENIOR INTER" };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function nice(s) { return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s\/(.-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/\bEvs\b/, "EVS") : s; }
  function parts() { return input.value.split(",").map(function (x) { return x.trim(); }).filter(Boolean); }
  function ticked(q) { return Array.from(document.querySelectorAll(q + ":checked")).map(function (x) { return x.value.toUpperCase(); }); }
  function names() {
    var secs = ticked(".chk-sec"), out = {};
    ticked(".chk-cls").forEach(function (c) { c = INTER[c] || c; Object.keys(lists).forEach(function (k) { var p = k.split("|"); if (p[0] === c && (!p[1] || secs.indexOf(p[1]) !== -1)) lists[k].forEach(function (n) { out[nice(n).toUpperCase()] = nice(n); }); }); });
    return Object.keys(out).sort().map(function (k) { return out[k]; });
  }
  function draw() {
    if (!lists) return;
    var l = input.disabled ? [] : names(), have = parts().map(function (x) { return x.toUpperCase(); }), html = l.map(function (n) { return '<button type="button" data-n="' + esc(n) + '" aria-pressed="' + (have.indexOf(n.toUpperCase()) !== -1) + '">' + esc(n) + "</button>"; }).join("");
    html = html ? "<span>Subjects of the ticked classes</span>" + html : ""; if (box.dataset.h !== html) { box.dataset.h = html; box.innerHTML = html; }
  }
  document.addEventListener("DOMContentLoaded", function () {
    var me = {}; try { me = JSON.parse(sessionStorage.getItem("globeSession")) || {}; } catch (e) {}
    if (!/^(ADMIN|PRINCIPAL)$/i.test(me.role || "")) return;
    input = document.getElementById("mSubject"); if (!input) return;
    var css = document.createElement("style");
    css.textContent = "#msPick{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;align-items:center}#msPick:empty{display:none}#msPick span{font-size:14px;color:#526270;margin-right:6px}#msPick button{min-height:40px;padding:4px 14px;border:0;border-radius:20px;background:#e3edf4;color:#12304a;font:500 14.5px Outfit,sans-serif;cursor:pointer}#msPick button[aria-pressed=true]{background:#12304a;color:#fff}";
    document.head.appendChild(css); box = document.createElement("div"); box.id = "msPick"; input.closest(".form-grid").appendChild(box);
    box.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; var l = parts(), n = b.dataset.n.toUpperCase(), i = l.findIndex(function (x) { return x.toUpperCase() === n; }); if (i === -1) l.push(b.dataset.n); else l.splice(i, 1); input.value = l.join(", "); draw(); });
    document.addEventListener("change", draw); document.addEventListener("input", draw); document.addEventListener("click", function () { setTimeout(draw, 0); });
    fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify({ action: "getClassSubjects" }) }).then(function (r) { return r.json(); }).then(function (d) { if (d && d.ok) { lists = d.lists; draw(); } }).catch(function () {});   // without it the box works as before
  });
})();
