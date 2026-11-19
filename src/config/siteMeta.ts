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
