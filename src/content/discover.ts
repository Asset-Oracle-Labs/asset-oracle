import { HOME_CATEGORIES, marketsInHomeCategory } from "./homeCategories";

/** Discover's rows: live markets by Home's categories, then a last row for any live market none of them covers. */
export function discoverSections<T extends Parameters<typeof marketsInHomeCategory>[0][number]>(markets: readonly T[]) {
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
  onchainLifecycleStatus?: string | null;
  closesAt?: string;
  headlineAt?: string | null;
};

/**
 * Discover's other side (owner, 22 Dec 2026): the markets the removed Markets page showed that Home and Discover's
 * category rows did not. Each row only shows when it has markets.
 * - Headline markets: today's market of the day, then up to five live markets the owner pinned, newest pin first.
 *   (They are live, so they are in the category rows too; this keeps the owner's pick in its own place.)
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
  const waiting = markets.filter((market) => !liveIds.has(market.id) && !settledIds.has(market.id)
    && (status(market) === "OPEN" || status(market) === "CLOSED"));
  const cancelled = markets.filter((market) => !settledIds.has(market.id) && status(market) === "CANCELLED");
  return [
    { key: "headlines", label: "Headline markets", markets: motd ? [motd, ...pinned] : pinned },
    { key: "waiting", label: "Waiting for a result", markets: waiting },
    { key: "cancelled", label: "Cancelled", markets: cancelled },
  ].filter((section) => section.markets.length > 0);
}
