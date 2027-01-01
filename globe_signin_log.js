/* GLOBE portal: Admin's list of wrong sign-ins, and the recent sign-ins of one employee. First card of the tab "Phones and sign-ins" in the
   attendance page. Loaded after globe_phone_admin.js and globe_remind_admin.js. Only shows; nothing is saved from here. */
(function () {
  var box = null, pop = null, D = null, all = false, run = 0, started = false, FEW = 10;
  var HOW = { PASSWORD: "password", PIN: "PIN", FINGER: "fingerprint", CHANGE: "old password, when changing it", "": "password or PIN" };
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function send(body) {
    return fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (d) { if (!d || !d.ok) throw new Error((d && d.error) || "Server error"); return d; });
  }
  function when(t) { var h = Number(t.slice(11, 13)); return Number(t.slice(8, 10)) + " " + MON[Number(t.slice(5, 7)) - 1] + ", " + (h % 12 || 12) + t.slice(13, 16) + (h < 12 ? " AM" : " PM"); }
  function times(n) { return n + (n === 1 ? " time" : " times"); }
  function log(id) { return '<button type="button" class="btn btn-sm btn-white" data-log="' + esc(id) + '">See sign-ins</button>'; }

  function load() {
    var mine = ++run;
    return send({ action: "getWrongSignIns" }).then(function (d) {
      if (mine !== run) return;
      // Who did not get in afterwards comes first, then the most tries.
      d.people.sort(function (a, b) { return !!a.after - !!b.after || b.count - a.count || (a.last < b.last ? 1 : -1); });
      D = d; draw();
    }).catch(function (e) { if (!D) box.innerHTML = '<div class="at-h" style="padding-bottom:18px"><h2>Wrong sign-ins</h2><p>The list did not open. ' + esc(e.message) + "</p></div>"; else showToast(e.message); });
  }
  function draw() {
    if (!D.total) { box.innerHTML = '<div class="at-h" style="padding-bottom:18px"><h2>Wrong sign-ins</h2><p>None in the last 24 hours.</p></div>'; return; }
    var OTHER = { MOBILE: "A mobile number was typed in place of the ID", ID: "An employee ID that does not exist", OTHER: "Something else was typed in place of the ID", FINGER: "A fingerprint that is not linked any more" };
    box.innerHTML = '<div class="at-h" style="padding-bottom:14px"><h2>Wrong sign-ins</h2><p><b>' + D.total + "</b> wrong " + (D.total === 1 ? "try" : "tries") + " in the last 24 hours, for " + D.ids + (D.ids === 1 ? " ID" : " IDs") + ". Passwords and PINs are never shown." + "</p></div>" +
      '<div class="table-wrap"><table class="at-list"><thead><tr><th>Employee</th><th>Wrong tries</th><th>Last wrong try</th><th>Now</th><th></th></tr></thead><tbody>' +
      (all ? D.people : D.people.slice(0, FEW)).map(function (p) {
        var how = Object.keys(p.how).map(function (k) { return HOW[k]; }).join(", ");
        return '<tr><td class="at-who full"><b>' + esc(p.name) + "</b><span>" + esc(p.empId) + '</span></td><td class="full" data-l="Wrong tries"><b>' + p.count + '</b> <span class="sl-how">with ' + how + '</span></td><td class="full" data-l="Last wrong try">' + when(p.last) + '</td><td class="full" data-l="Now">' +
          (!p.login ? "The login is not open" : p.after ? '<span style="color:var(--success)">Signed in after that, ' + when(p.after) + "</span>" : '<b style="color:var(--danger)">Not signed in after that</b>') + (p.locked ? '<span class="at-sub">Locked for some minutes, up to 15</span>' : "") + '</td><td class="full"><div class="at-acts">' + log(p.empId) + "</div></td></tr>";
      }).join("") + D.others.map(function (o) { return '<tr><td class="full">' + OTHER[o.kind] + '</td><td class="full" data-l="Wrong tries"><b>' + o.count + '</b></td><td class="full" data-l="Last wrong try">' + when(o.last) + '</td><td class="sl-no"></td><td class="sl-no"></td></tr>'; }).join("") +
      "</tbody></table></div>" + (D.people.length > FEW ? '<div class="at-bar"><button type="button" class="btn btn-white" data-all="1">' + (all ? "Show fewer" : "Show all " + D.people.length) + "</button></div>" : "");
  }

  function history(id) {
    pop.innerHTML = '<div class="sl-top"><div><h2 id="slName">' + esc(id) + '</h2><p>Recent sign-ins</p></div><button type="button" class="btn btn-white" data-close="1">Close</button></div><div class="sl-in" role="status">Opening…</div>';
    if (!pop.open) pop.showModal();
    pop.dataset.id = id;
    send({ action: "getSignInHistory", empId: id }).then(function (d) {
      if (pop.dataset.id !== id) return;
      document.getElementById("slName").innerText = d.name;
      pop.querySelector(".sl-top p").innerText = d.empId + (d.login ? "" : ", the login is not open") + (d.locked ? ", locked for some minutes" : "");
      pop.querySelector(".sl-in").innerHTML = (d.rows.map(function (r) {
        var word = r.how === "CHANGE" && r.ok ? "Password or PIN changed" : r.how === "FORGOT" ? "New password after “Forgot password?”" : (r.ok ? "Signed in with " : "Wrong: ") + HOW[r.how];
        return '<div class="sl-r' + (r.ok ? "" : " no") + '"><span>' + when(r.at) + "</span><div><b>" + word + "</b><small>" + esc(r.device || "Device not noted") + "</small></div></div>";
      }).join("") || "<p>No sign-in found.</p>") + '<p class="sl-end">' + (d.rows.length >= 40 ? "The last 40 are shown." : d.since ? "Looked back to " + when(d.since) + "." : "") + " The device is noted only from the day this list started. It is a hint: the phone or computer tells it by itself.</p>";
    }).catch(function (e) { if (pop.dataset.id === id) pop.querySelector(".sl-in").innerHTML = "<p>" + esc(e.message) + "</p>"; });
  }

  function click(e) {
    var b = e.target.closest("[data-log],[data-all]"); if (!b) return;
    if (b.dataset.log) history(b.dataset.log); else { all = !all; draw(); }
  }

  var open = GlobePhoneAdmin.open;
  GlobePhoneAdmin.open = function (node) {
    open(node);
    if (!box) {
      var st = document.createElement("style");
      st.textContent = ".sl-how{color:var(--muted)}#slPop{width:min(560px,calc(100vw - 24px));max-height:86vh;margin:auto;padding:0;border:0;border-radius:18px;overflow:auto;color:var(--text);box-shadow:0 24px 70px #12304a66}#slPop::backdrop{background:#0d2233a6}" +
        ".sl-top{position:sticky;top:0;display:flex;gap:12px;align-items:center;justify-content:space-between;padding:16px 18px;background:#fff;border-bottom:1px solid var(--border)}.sl-top h2{font-size:18px;font-weight:600;color:var(--navy);overflow-wrap:anywhere}.sl-top p{font-size:14.5px;color:var(--muted)}" +
        ".sl-in{padding:4px 18px 18px;font-size:15px}.sl-in>p{padding-top:14px}.sl-r{display:grid;grid-template-columns:130px 1fr;gap:12px;padding:11px 0;border-bottom:1px solid #e4eaef}.sl-r b{display:block;font-weight:500}.sl-r small{font-size:14px;color:var(--muted)}.sl-r.no b{color:var(--danger);font-weight:600}.sl-end{font-size:14px;color:var(--muted)}" +
        "@media(max-width:700px){.at-list td.sl-no{display:none!important}}";
      document.head.appendChild(st);
      box = document.createElement("div"); box.className = "at-card"; box.id = "slCard"; box.innerHTML = '<div class="at-h" style="padding-bottom:18px"><h2>Wrong sign-ins</h2><p>Opening…</p></div>';
      Promise.resolve().then(function () { node.prepend(box); });      // after the two others have put themselves on top
      pop = document.createElement("dialog"); pop.id = "slPop"; pop.setAttribute("aria-labelledby", "slName"); document.body.appendChild(pop);
      pop.onclick = function (e) { if (e.target === pop || e.target.closest("[data-close]")) pop.close(); };
      node.addEventListener("click", click);
    }
    load();
  };
  // From the red line on the Admin's Home: the page opens on this tab, once.
  window.GlobeSignLog = { start: function () { if (started || !/[?&]open=signins\b/.test(location.search)) return; started = true; switchTab("PHONES"); } };
})();
