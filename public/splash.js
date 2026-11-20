// Opening animation (index.html): about 2 seconds, once per visit, never more than 9 seconds.
// A separate file because the site's Content-Security-Policy does not allow inline scripts.
(function () {
  var splash = document.getElementById("ao-splash");
  if (!splash) return;
  var seen = false;
  try { seen = Boolean(sessionStorage.getItem("ao-splash-seen")); } catch (e) { seen = false; }
  if (seen) { splash.remove(); return; }
  var started = Date.now();
  var MIN = 2000;
  var MAX = 9000;
  var done = false;
  function hide() {
    if (done) return;
    done = true;
    try { sessionStorage.setItem("ao-splash-seen", "1"); } catch (e) { /* private mode */ }
    splash.classList.add("ao-done");
    setTimeout(function () { if (splash.parentNode) splash.parentNode.removeChild(splash); }, 500);
  }
  // main.tsx sends this once the first screen is on the page.
  window.addEventListener("ao-app-ready", function () {
    setTimeout(hide, Math.max(0, MIN - (Date.now() - started)));
  }, { once: true });
  setTimeout(hide, MAX);
})();
