/* Staff Directory, Admin only: names that were corrected before the portal kept them, and names of the time table that fit nobody.
   The server works everything out (StaffNames.gs). This window only shows it and asks for the save. */
window.GlobeOldNames = (function () {
  "use strict";
  var D = null, busy = false, box = null;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function many(n, one, more) { return n + " " + (n === 1 ? one : more); }
  function ask(b) { return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(b) }).then(function (r) { return r.json(); }); }

  var css = el("style"); css.textContent =
    "#oldNamesModal h4{font:600 16px Outfit,sans-serif;color:var(--blue-deep);margin:18px 0 6px}#oldNamesModal h4:first-child{margin-top:0}" +
    "#oldNamesModal p{font-size:14.5px;line-height:1.5;color:var(--text);margin:0 0 8px}#oldNamesModal ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--border)}" +
    "#oldNamesModal li{padding:9px 0;border-bottom:1px solid var(--border);font-size:14.5px;line-height:1.45;overflow-wrap:anywhere}#oldNamesModal li span{display:block;color:var(--muted);font-size:13.5px}" +
    "#oldNamesModal li del{color:var(--muted)}#oldNamesModal .modal-foot .btn{min-height:44px}#oldNamesModal .bad{color:#a3262a;font-weight:600}";
  document.head.appendChild(css);

  function make() {
    if (box) return;
    box = el("div", "modal-overlay"); box.id = "oldNamesModal"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "oldNamesTitle");
    box.innerHTML = '<div class="modal-box sm"><div class="modal-head"><h3 id="oldNamesTitle">Names in Reports</h3><button type="button" class="modal-close" aria-label="Close">✖</button></div>' +
      '<div class="modal-body" aria-live="polite"></div><div class="modal-foot"><button type="button" class="btn btn-blue">Save</button><button type="button" class="btn btn-white">Close</button></div></div>';
    box.querySelector(".modal-close").onclick = box.querySelector(".btn-white").onclick = close; box.querySelector(".btn-blue").onclick = save;
    box.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    document.body.appendChild(box);
  }
  function close() { if (busy) return; box.style.display = "none"; document.getElementById("oldNamesBtn").focus(); }

  function where(x) { return x.places.map(function (p) { return p === "COMPUTER_LAB" ? "Computer lab" : p; }).join(", "); }
  function list(body, rows, draw) { var u = el("ul"); rows.forEach(function (x) { var li = el("li"); draw(li, x); u.appendChild(li); }); body.appendChild(u); }
  function pair(li, x, more) { li.appendChild(el("del", "", x.from || "no name")); li.appendChild(document.createTextNode(" → ")); li.appendChild(el("b", "", x.to)); li.appendChild(el("span", "", more)); }
  var WHY = { TWO: "Two employees have this name now", MANY: "This name belonged to more than one employee", GONE: "This employee is not in the Directory", NONE: "No employee has or had this name" };

  function draw(top, bad) {
    var body = box.querySelector(".modal-body"), go = box.querySelector(".btn-blue"); body.textContent = "";
    if (top) body.appendChild(el("p", bad ? "bad" : "", top));
    go.style.display = D && D.items.length ? "" : "none"; if (!D) return;
    go.textContent = "Save " + many(D.items.length, "name", "names");
    if (!D.items.length && !D.unsure.length) { body.appendChild(el("p", "", "All reports show the names of the Staff Directory. Nothing to correct.")); return; }
    if (D.change.length) {
      body.appendChild(el("h4", "", "Old names in the time table")); body.appendChild(el("p", "", "After Save, these show the present name. Nothing is saved yet."));
      list(body, D.change, function (li, x) { pair(li, x, x.id + ", " + many(x.n, "period", "periods") + ": " + where(x)); });
    }
    if (D.users.length) {
      body.appendChild(el("h4", "", "Old names in the login")); body.appendChild(el("p", "", "This name shows on Home and beside attendance and marks. Password and rights stay the same."));
      list(body, D.users, function (li, x) { pair(li, x, x.id); });
    }
    if (D.unsure.length) {
      body.appendChild(el("h4", "", "Not sure whose name")); body.appendChild(el("p", "", "These stay as they are. For a class, choose the teacher in Subject Mapping. For study hours, correct the name in the Sheet, tab TimeTable_Master."));
      list(body, D.unsure, function (li, x) { li.appendChild(el("b", "", x.from)); li.appendChild(el("span", "", WHY[x.why] + ". " + many(x.n, "period", "periods") + ": " + where(x))); });
    }
  }
  function open() {
    make(); D = null; box.style.display = "flex"; draw("Reading the names..."); box.querySelector(".modal-close").focus();
    ask({ action: "getOldNames" }).then(function (r) { if (r && r.ok) { D = r; draw(); } else draw((r && r.error) || "Could not read the names. Please try again.", true); })
      .catch(function () { draw("No internet. Close this window and try again.", true); });
  }
  function save() {
    if (busy || !D || !D.items.length) return;
    var go = box.querySelector(".btn-blue"); busy = true; go.disabled = true; go.textContent = "Saving...";
    var end = function () { busy = false; go.disabled = false; };
    ask({ action: "saveOldNames", items: D.items }).then(function (r) {
      end();
      if (r && r.ok) { D = r; draw(many(r.saved, "name is", "names are") + " saved. Every report shows the present name now."); return; }
      if (r && r.code === "CHANGED") { return ask({ action: "getOldNames" }).then(function (n) { if (n && n.ok) D = n; draw(r.error, true); }); }
      draw((r && r.error) || "Not saved. Please try again.", true);
    }).catch(function () { end(); draw("The answer did not come. Close this window and open it again to see if the names were saved.", true); });
  }
  // The page decides who is Admin (initRoleFromSession); the server refuses everybody else in any case.
  function show() { var b = document.getElementById("oldNamesBtn"); if (b && window.isAdminEditor) b.style.display = ""; }
  if (document.readyState === "complete") show(); else window.addEventListener("load", show);
  return { open: open };
})();
