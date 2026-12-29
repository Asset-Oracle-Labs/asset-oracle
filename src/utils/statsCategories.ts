import { HOME_CATEGORIES, type HomeCategory, type HomeCategoryMarket } from "../content/homeCategories";
import type { WalletStats } from "../markets/marketApi";

/**
 * My stats by the site's Home categories (owner, 22 Dec 2026): Crypto, Sports, RWA, Economics, Culture, Weather and
 * Community, each with its subcategories (RWA: Commodities, Yield, Wealth…; Economics: FX rate, Treasury,
 * Inflation, Interest rate, Unemployment, Growth). A market people proposed counts under Community, since Community
 * takes markets from every category; any other market counts under the first category that takes it. Pure.
 */
export type StatsSubcategory = { key: string; label: string; settled: number; wins: number };
export type StatsCategory = { key: HomeCategory["key"] | "other"; label: string; settled: number; wins: number; subcategories: StatsSubcategory[] };

/** A range set's market: its markets share a "range:" group key (as on Home). */
const isRange = (market: HomeCategoryMarket) => String(market.resolutionRule?.query?.groupKey ?? "").trim().toLowerCase().startsWith("range:");

/** The category (and subcategory, when one takes it) a settled market counts under. */
export function statsCategoryOf(market: (HomeCategoryMarket & { community?: boolean }) | null): { key: StatsCategory["key"]; sub: string | null } {
  if (!market) return { key: "other", sub: null };
  if (market.community) return { key: "community", sub: null };
  // Past AfriFlux results still count under RWA, though its Fintech tab left Home on 29 Dec 2026.
  if (String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase() === "afriflux") return { key: "rwa", sub: null };
  const category = HOME_CATEGORIES.find((item) => item.key !== "community" && item.matches(market));
  if (!category) return { key: "other", sub: null };
  const sub = category.subcategories.find((item) => (item.view === "range" ? isRange(market) : item.matches ? item.matches(market) : false));
  return { key: category.key, sub: sub?.key ?? null };
}

/** The older API's own category names, for an API that sends no per-market results yet. */
const LEGACY_LABELS: Record<string, string> = { "Digital Assets": "Crypto" };

export function statsByCategory(stats: Pick<WalletStats, "categories" | "results">): StatsCategory[] {
  if (!stats.results) {
    return stats.categories.map((item) => ({ key: "other" as const, label: LEGACY_LABELS[item.category] ?? item.category, settled: item.settled, wins: item.wins, subcategories: [] }));
  }
  const totals = new Map<StatsCategory["key"], { settled: number; wins: number; subs: Map<string, { settled: number; wins: number }> }>();
  for (const result of stats.results) {
    const place = statsCategoryOf(result.market ? { ...result.market, closesAt: result.market.closesAt ?? undefined } : null);
    const entry = totals.get(place.key) ?? { settled: 0, wins: 0, subs: new Map() };
    entry.settled += 1;
    if (result.won) entry.wins += 1;
    if (place.sub) {
      const sub = entry.subs.get(place.sub) ?? { settled: 0, wins: 0 };
      sub.settled += 1;
      if (result.won) sub.wins += 1;
      entry.subs.set(place.sub, sub);
    }
    totals.set(place.key, entry);
  }
  const rows: StatsCategory[] = [];
  for (const category of HOME_CATEGORIES) {
    const entry = totals.get(category.key);
    if (!entry) continue;
    rows.push({
      key: category.key, label: category.label, settled: entry.settled, wins: entry.wins,
      subcategories: category.subcategories.flatMap((sub) => {
        const counted = entry.subs.get(sub.key);
        return counted ? [{ key: sub.key, label: sub.label, ...counted }] : [];
      }),
    });
  }
  const other = totals.get("other");
  if (other) rows.push({ key: "other", label: "Other", settled: other.settled, wins: other.wins, subcategories: [] });
  return rows.sort((a, b) => b.settled - a.settled);
}
