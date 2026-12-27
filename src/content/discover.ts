import { HOME_CATEGORIES, isOlderMarket, marketsInHomeCategory, type HomeCategoryMarket } from "./homeCategories";

/** One level of a range set: its groupKey starts with "range:". */
export const isRangeLevel = (market: HomeCategoryMarket) =>
  String(market.resolutionRule?.query?.groupKey ?? "").trim().toLowerCase().startsWith("range:");

/**
 * Discover's rows: live markets by Home's categories, then a last row for any live market none of them covers.
 * Older markets (no Home tab carries them) are left out here and shown on the other side instead (owner, 22 Dec 2026).
 */
export function discoverSections<T extends Parameters<typeof marketsInHomeCategory>[0][number]>(allMarkets: readonly T[]) {
  // Range levels (owner, 27 Dec 2026) show as their set, in Discover's Range row, as on Home's Range and FX rate tabs:
  // never one level on its own in a category row, the odds strip or the spotlight.
  const markets = allMarkets.filter((market) => !isOlderMarket(market) && !isRangeLevel(market));
  const placed = new Set<T>();
  const sections = HOME_CATEGORIES.map((category) => {
    const list = marketsInHomeCategory(markets, category.key).filter((market) => !placed.has(market));
    list.forEach((market) => placed.add(market));
    return { key: category.key as string, label: category.label, markets: list };
  });
  sections.push({ key: "more", label: "More markets", markets: markets.filter((market) => !placed.has(market)) });
  return sections.filter((section) => section.markets.length > 0);
}

export type DiscoverOtherMarket = {
  id: string;
  question?: string;
  category?: string;
  onchainLifecycleStatus?: string | null;
  closesAt?: string;
  headlineAt?: string | null;
};

/**
 * Discover's other side (owner, 22 Dec 2026): the markets the removed Markets page showed that Home and Discover's
 * category rows did not. Each row only shows when it has markets.
 * - Headline markets: today's market of the day, then up to five live markets the owner pinned, newest pin first.
 *   (They are live, so they are in the category rows too; this keeps the owner's pick in its own place.)
 * - Older markets (owner, 22 Dec 2026): live markets no Home tab carries any more, such as the earlier Bitcoin,
 *   Ethereum, Solana and gold price markets. They stay here until they settle; no new ones are made.
 * - Waiting for a result: markets that closed and are not decided yet. Home's top row has Live, Disputed, Refunded
 *   and Settled, so these were only on the Markets page.
 * - Cancelled: cancelled markets, which were only on the Markets page too.
 * `markets` is every market but the range sets (they keep their own cards on Home), most active first.
 */
export function discoverOtherSections<T extends DiscoverOtherMarket>(
  markets: readonly T[],
  liveIds: ReadonlySet<string>,
  settledIds: ReadonlySet<string>,
  marketOfTheDayId: string | null,
): Array<{ key: string; label: string; markets: T[] }> {
  const status = (market: T) => (market.onchainLifecycleStatus ?? "").toUpperCase();
  const live = markets.filter((market) => liveIds.has(market.id));
  const motd = marketOfTheDayId ? live.find((market) => market.id === marketOfTheDayId) : undefined;
  const pinned = live
    .filter((market) => market.headlineAt && market.id !== motd?.id)
    .sort((a, b) => Date.parse(b.headlineAt ?? "") - Date.parse(a.headlineAt ?? ""))
    .slice(0, 5);
  const older = live.filter((market) => typeof market.question === "string" && typeof market.category === "string"
    && isOlderMarket(market as unknown as HomeCategoryMarket));
  const waiting = markets.filter((market) => !liveIds.has(market.id) && !settledIds.has(market.id)
    && (status(market) === "OPEN" || status(market) === "CLOSED"));
  const cancelled = markets.filter((market) => !settledIds.has(market.id) && status(market) === "CANCELLED");
  return [
    { key: "headlines", label: "Headline markets", markets: motd ? [motd, ...pinned] : pinned },
    { key: "older", label: "Older markets", markets: older },
    { key: "waiting", label: "Waiting for a result", markets: waiting },
    { key: "cancelled", label: "Cancelled", markets: cancelled },
  ].filter((section) => section.markets.length > 0);
}

/** Each Discover category's colour (owner, 23 Dec 2026): the Spotlight stage and the odds strip wear it. */
export const DISCOVER_ACCENTS: Record<string, string> = {
  crypto: "#12D9F5",
  sports: "#4F8CFF",
  rwa: "#2FD98A",
  economics: "#F5B93A",
  culture: "#F26B8A",
  weather: "#7DD3FC",
  community: "#C79BFF",
  more: "#12D9F5",
};

/**
 * Discover's Spotlight (owner, 23 Dec 2026): the stage at the top plays one market from each category in turn, the
 * category's most active live market, in the categories' own order.
 */
export function discoverSpotlight<T>(sections: ReadonlyArray<{ key: string; label: string; markets: readonly T[] }>) {
  return sections
    .filter((section) => section.key in DISCOVER_ACCENTS && section.markets.length > 0)
    .map((section) => ({ key: section.key, label: section.label, accent: DISCOVER_ACCENTS[section.key]!, market: section.markets[0]! }));
}

/** Discover's moving rows (owner, 23 Dec 2026): neighbouring rows drift in opposite directions. */
export function driftDirection(index: number): "left" | "right" {
  return index % 2 === 0 ? "left" : "right";
}
