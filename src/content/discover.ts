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
