// Phones narrower than 441 show the page as a 441-wide screen, scaled to fit (owner, 16 Dec 2026), so every phone
// shows the same layout. Wider screens (bigger phones, tablets, PCs) keep their own width. Pinch zoom still works.
(function () {
  var MIN_WIDTH = 441;
  var meta = document.querySelector('meta[name="viewport"]');
  if (!meta || !window.screen) return;
  function currentWidth() {
    var w = screen.width, h = screen.height;
    var type = screen.orientation && screen.orientation.type;
    var landscape = type ? type.indexOf("landscape") === 0 : Math.abs(window.orientation || 0) === 90;
    // iPhones report the portrait size in both orientations; use the side that is across the screen now.
    return landscape ? Math.max(w, h) : Math.min(w, h);
  }
  function apply() {
    var content = currentWidth() < MIN_WIDTH ? "width=" + MIN_WIDTH : "width=device-width, initial-scale=1.0";
    if (meta.getAttribute("content") !== content) meta.setAttribute("content", content);
  }
  apply();
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener("change", apply);
  else window.addEventListener("orientationchange", apply);
})();
