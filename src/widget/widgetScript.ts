/**
 * The embeddable market widget (owner's approval, 7 Dec 2026). The build writes it to /widget.js with this network's
 * API and site address. Any website shows a live market with:
 *
 *   <script async src="https://assetoracleapp.xyz/widget.js" data-market="14"></script>
 *
 * It draws a small card (question, YES/NO split, closing time, "Predict on Asset Oracle") inside a shadow root, so the
 * host page's styles cannot change it and it cannot change the host page. It only reads public data.
 * The market link from the API is used only when it is https (or on this site's own origin); anything else, such as a
 * javascript: link, falls back to this site's market page.
 */
export function widgetScript(apiBase: string, siteUrl: string): string {
  const api = JSON.stringify(apiBase.replace(/\/$/, ""));
  const site = JSON.stringify(siteUrl.replace(/\/$/, ""));
  return `/* Asset Oracle market widget. Usage: <script async src="${siteUrl.replace(/\/$/, "")}/widget.js" data-market="ID"></script> */
(function () {
  var API = ${api}, SITE = ${site};
  var CSS = ":host{all:initial;display:block;max-width:420px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}" +
    ".c{box-sizing:border-box;border:1px solid #DDD7CB;border-radius:16px;background:#FFFFFF;color:#0B1F2A;padding:16px;display:grid;gap:10px}" +
    ".k{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0B6B5D}" +
    ".q{font-size:17px;font-weight:700;line-height:1.3;margin:0}" +
    ".r{display:flex;justify-content:space-between;font-size:13px;font-weight:700}.y{color:#0B7D6C}.n{color:#B42318}" +
    ".b{height:8px;border-radius:4px;background:#F3D4D2;overflow:hidden}.b i{display:block;height:100%;background:#0E9F8A}" +
    ".m{font-size:12px;color:#4A5A62}.a{display:inline-flex;justify-content:center;align-items:center;min-height:44px;border-radius:12px;background:#0B1F2A;color:#fff;font-weight:700;font-size:15px;text-decoration:none}" +
    ".a:focus-visible{outline:3px solid #0E9F8A;outline-offset:2px}.f{font-size:11px;color:#4A5A62;text-align:center}";
  function link(u, id) {
    var fallback = SITE + "/markets/" + id;
    if (typeof u !== "string" || !u) return fallback;
    try {
      var p = new URL(u, SITE + "/");
      return p.protocol === "https:" || p.origin === new URL(SITE).origin ? p.href : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function when(iso, status) {
    if (status !== "OPEN") return status === "SETTLED" ? "Settled" : "Closed";
    var ms = Date.parse(iso) - Date.now();
    if (!(ms > 0)) return "Closing now";
    var h = Math.floor(ms / 3600000), d = Math.floor(h / 24);
    return "Closes in " + (d >= 1 ? d + (d === 1 ? " day" : " days") : h >= 1 ? h + "h" : Math.max(1, Math.round(ms / 60000)) + "m");
  }
  function draw(root, m) {
    var yes = Math.max(0, Math.min(100, Number(m.yesPercent) || 0));
    var result = m.status === "SETTLED" && (m.outcome === "YES" || m.outcome === "NO") ? " · Result: " + m.outcome : "";
    root.innerHTML = "<style>" + CSS + "</style><div class='c' role='group' aria-label='Asset Oracle market'>" +
      "<span class='k'>" + esc(m.category || "Asset Oracle") + "</span><p class='q'>" + esc(m.question) + "</p>" +
      "<div class='r'><span class='y'>Yes " + yes + "%</span><span class='n'>No " + (100 - yes) + "%</span></div>" +
      "<div class='b' aria-hidden='true'><i style='width:" + yes + "%'></i></div>" +
      "<span class='m'>" + esc(when(m.closesAt, m.status) + result) + "</span>" +
      "<a class='a' href='" + esc(link(m.url, m.marketId)) + "' target='_blank' rel='noopener'>Predict on Asset Oracle</a>" +
      "<span class='f'>Results settled on-chain</span></div>";
  }
  function mount(script) {
    if (script.__aoWidget) return;
    script.__aoWidget = true;
    var id = String(script.getAttribute("data-market") || "").trim();
    if (!/^\\d{1,9}$/.test(id)) return;
    var host = document.createElement("div");
    host.className = "asset-oracle-widget";
    script.parentNode.insertBefore(host, script.nextSibling);
    var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    root.innerHTML = "<style>" + CSS + "</style><div class='c'><span class='m'>Loading market…</span></div>";
    function load() {
      fetch(API + "/api/widget/market/" + id, { credentials: "omit" })
        .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
        .then(function (m) { draw(root, m); })
        .catch(function () { root.innerHTML = "<style>" + CSS + "</style><div class='c'><a class='a' href='" + SITE + "/markets/" + id + "' target='_blank' rel='noopener'>See this market on Asset Oracle</a></div>"; });
    }
    load();
    setInterval(load, 60000);
  }
  var scripts = document.querySelectorAll("script[data-market]");
  for (var i = 0; i < scripts.length; i++) if (/\\/widget\\.js(\\?|$)/.test(scripts[i].src)) mount(scripts[i]);
})();
`;
}
