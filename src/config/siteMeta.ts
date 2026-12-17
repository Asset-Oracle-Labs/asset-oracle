/**
 * index.html is shared by the testnet and mainnet builds. Its canonical link and its social preview tags
 * (Open Graph, X) use the %SITE_URL% placeholder, which the build fills with that network's own site
 * address, so a mainnet link never shows the testnet address or image.
 */
export const SITE_URL_PLACEHOLDER = "%SITE_URL%";

export function fillSiteUrl(html: string, siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  return html.split(SITE_URL_PLACEHOLDER).join(base);
}

export const ROBOTS_PLACEHOLDER = "%ROBOTS%";
export const STRUCTURED_DATA_PLACEHOLDER = "%STRUCTURED_DATA%";

/** Fills every build-time placeholder in index.html for one network. */
export function fillIndexHtml(html: string, values: { siteUrl: string; listed: boolean; structuredData: string }): string {
  return fillSiteUrl(html, values.siteUrl)
    .split(ROBOTS_PLACEHOLDER).join(values.listed ? "index, follow, max-image-preview:large" : "noindex, nofollow")
    .split(STRUCTURED_DATA_PLACEHOLDER).join(values.structuredData);
}

const escapeAttr = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The built index.html, rewritten for one public page (/markets, /faq, ...): its own title, description, canonical
 * address and link preview text. Mainnet saves one copy per public page (markets.html, faq.html, ...), which Cloudflare
 * serves at /markets, /faq, ... so search engines read each page's own address and title before any script runs.
 * Without it every page carried the home page's canonical address and Google folded them into the home page.
 */
export function pageHtml(builtIndexHtml: string, siteUrl: string, page: { path: string; title: string; description: string }): string {
  const url = `${siteUrl.replace(/\/+$/, "")}${page.path === "/" ? "/" : page.path}`;
  const title = escapeAttr(page.title);
  const description = escapeAttr(page.description);
  const setContent = (html: string, attr: string, value: string) =>
    html.replace(new RegExp(`(<meta\\s+${attr}\\s+content=")[^"]*(")`), `$1${value}$2`);
  let html = builtIndexHtml
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`);
  html = setContent(html, 'name="description"', description);
  html = setContent(html, 'property="og:url"', url);
  html = setContent(html, 'property="og:title"', title);
  html = setContent(html, 'property="og:description"', description);
  html = setContent(html, 'name="twitter:title"', title);
  html = setContent(html, 'name="twitter:description"', description);
  return html;
}
