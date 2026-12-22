/**
 * The Markets page was removed (owner, 22 Dec 2026). Its old addresses still work: each one is sent to where that
 * part of the page lives now. A market's own page (/markets/12) and the propose link are not affected.
 * - /markets and /markets/browse: Discover, which lists every market by category.
 * - /markets/quick-rounds and /markets/range-markets: Home's Crypto > Quick Rounds and Crypto > Range Markets.
 * - /markets/track-record (and /discover/track-record, its address for a few minutes): the Track record page, which
 *   only the footer links (owner, 22 Dec 2026).
 * Pure, so it is easy to test. See withQuery for keeping the old address's ?query (the old dispute link's ?disputes=1).
 */
export function legacyMarketsRedirect(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  switch (path) {
    case "/markets":
    case "/markets/browse":
      return "/discover";
    case "/markets/quick-rounds":
      return "/?sub=quick-rounds";
    case "/markets/range-markets":
      return "/?sub=range";
    case "/markets/track-record":
    case "/discover/track-record":
      return "/track-record";
    default:
      return null;
  }
}

/** The new address with the old one's query kept, unless the new address brings its own. */
export function withQuery(target: string, search: string): string {
  return target.includes("?") || !search || search === "?" ? target : `${target}${search.startsWith("?") ? search : `?${search}`}`;
}
