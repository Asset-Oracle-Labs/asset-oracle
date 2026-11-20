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
