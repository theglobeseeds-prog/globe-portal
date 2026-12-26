/* GLOBE portal: "Install app" on phones, and the phone's Back button inside the app. Used by index.html only. */
(function () {
  if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(function () {});

  var UA = navigator.userAgent, inApp = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  var phone = /Android|iPhone|iPad/i.test(UA) || (navigator.maxTouchPoints > 1 && innerWidth < 900), ask = null;

  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); ask = e; });
  window.addEventListener("appinstalled", function () { ask = null; document.querySelectorAll(".ga-card,.ga-menu").forEach(function (n) { n.remove(); }); });

  // What to press, for browsers that do not let a page open the install box by itself.
  function steps() {
    if (/iPhone|iPad/i.test(UA)) return ["Open this page in Safari", "Tap the Share button", "Tap “Add to Home Screen”, then “Add”"];
    if (/SamsungBrowser/i.test(UA)) return ["Tap the menu ☰ at the bottom", "Tap “Add page to”, then “Home screen”", "Tap “Add”"];
    if (/EdgA/i.test(UA)) return ["Tap the menu ☰ at the bottom", "Tap “Add to phone”", "Tap “Add” or “Install”"];
    return ["Tap the menu ⋮ at the top", "Tap “Install app” or “Add to Home screen”", "Tap “Install”"];
  }
  function install() {
    if (ask) { var e = ask; ask = null; e.prompt(); return; }
    var box = document.createElement("dialog"), other = /Android/i.test(UA) && /EdgA|Firefox|OPR|SamsungBrowser/i.test(UA); box.className = "ga-sheet";
    box.innerHTML = '<img src="app_icon_192.png" alt=""><h2>Install The Globe app</h2><p>It opens full screen, without the address bar.</p>' +
      (other ? '<a class="ga-go" href="intent://' + location.host + location.pathname + '#Intent;scheme=https;package=com.android.chrome;end">Open in Chrome to install</a><p class="ga-or">Chrome installs it best. To stay in this browser:</p>' : "") +
      "<ol>" + steps().map(function (s) { return "<li>" + s + "</li>"; }).join("") + '</ol><button type="button">Close</button>';
    box.querySelector("button").onclick = function () { box.close(); }; box.onclose = function () { box.remove(); };
    document.body.appendChild(box); box.showModal();
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (phone && !inApp) {
      var card = document.createElement("div"); card.className = "ga-card";
      card.innerHTML = '<img src="app_icon_192.png" alt=""><div><b>The Globe app</b><span>Full screen on your phone</span></div><button type="button">Install app</button>';
      card.querySelector("button").onclick = install;
      var form = document.querySelector(".auth-card"); if (form) form.prepend(card);
      var menu = document.querySelector("#userMenu > div");
      if (menu) { var b = document.createElement("button"); b.type = "button"; b.className = "ga-menu"; b.textContent = "Install app"; b.onclick = install; menu.insertBefore(b, menu.querySelector("button")); }
    }

    // Without browser buttons the phone's own Back must go from a page to Home, not close the app.
    var frame = document.getElementById("moduleFrame"), open = window.openModule, close = window.closeModule;
    if (!frame || !open || !close) return;
    // Loading a page in the frame no longer adds its own Back step; the one added below is enough.
    Object.defineProperty(frame, "src", { get: function () { return frame.contentWindow.location.href; }, set: function (u) { frame.contentWindow.location.replace(new URL(u, location.href).href); } });
    var inside = function () { return document.getElementById("moduleViewer").style.display === "block"; };
    window.openModule = function (file, id) {
      if (!inside()) history.pushState({ globePage: 1 }, "");
      open(file, id);
    };
    window.closeModule = function () { if (history.state && history.state.globePage && inside()) history.back(); else close(); };
    window.addEventListener("popstate", function (e) { if (!(e.state && e.state.globePage) && inside()) close(); });
  });
})();
