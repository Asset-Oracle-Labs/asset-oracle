// Opening animation (index.html): about 2 seconds, once per visit, never more than 9 seconds. Ink draw in the Light
// theme, Price pulse in the Dark theme.
// A separate file because the site's Content-Security-Policy does not allow inline scripts.
// The one-tap install offer (Chrome, Edge, Samsung Internet) can arrive before the app starts; keep it for the app.
try {
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    window.__aoInstallPrompt = event;
    try { window.dispatchEvent(new Event("ao-install-ready")); } catch (e) { /* old browser */ }
  });
} catch (e) { /* old browser */ }
(function () {
  // The theme goes on the page first, so the opening screen (and the page) match it: Dark unless the visitor picked
  // Light or "Same as my device" (src/settings/settingsStore.ts parseTheme keeps the same rule; a saved "light"
  // without themePicked was the old default and shows Dark).
  try {
    var saved = JSON.parse(localStorage.getItem("ao-settings-v1") || "{}") || {};
    var choice = saved.theme === "system" || (saved.theme === "light" && saved.themePicked === true) ? saved.theme : "dark";
    var light = choice === "system" ? Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) : choice === "light";
    document.documentElement.setAttribute("data-theme", light ? "light" : "dark");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", light ? "#F7F5F0" : "#071A24");
  } catch (e) { document.documentElement.setAttribute("data-theme", "dark"); }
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
