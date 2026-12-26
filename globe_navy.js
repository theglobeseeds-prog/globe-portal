/* Marks pages that are open inside the portal, so their own Home button is not repeated. */
(function () {
  try { if (window.parent !== window && typeof window.parent.closeModule === "function") document.documentElement.classList.add("framed"); } catch (e) {}
})();
