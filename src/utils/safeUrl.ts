/**
 * Returns a clickable http(s) URL, or null. Use it for every link whose address comes from
 * the backend, a provider, a validator or the chain, so a `javascript:` or other non-web
 * address can never become an href.
 *
 * A bare domain (for example "Firescreener.com", which validators sometimes record) is
 * normalised to https so it is still clickable.
 */
export function safeHttpUrl(value: string | null | undefined): string | null {
  const source = typeof value === "string" ? value.trim() : "";
  if (!source || /[\s<>"']/u.test(source)) return null;
  try {
    const candidate = /^[a-z][a-z\d+.-]*:/i.test(source) ? source : `https://${source}`;
    const url = new URL(candidate);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".") || url.hostname.startsWith(".") || url.hostname.endsWith(".")) return null;
    return url.href;
  } catch {
    return null;
  }
}
