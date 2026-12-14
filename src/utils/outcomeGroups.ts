import { formatTiny } from "./tinyNumber";
/**
 * Multi-outcome and range markets (mainnet): several YES/NO markets that answer one question, such as
 * "Where will Bitcoin be in one week?" with five price levels. The backend ties them with
 * resolutionRule.query.groupKey and groupTitle; each level is still its own market, staked and settled on its own.
 * Pure helpers, easy to test.
 */

export type OutcomeMarket = {
  id: string;
  question: string;
  closesAt: string;
  oddsYes?: number | null;
  totalStaked?: string | null;
  resolutionRule?: {
    sourceId?: string | null;
    comparison?: string | null;
    targetValue?: number | null;
    currency?: string | null;
    query?: Record<string, unknown> | null;
  } | null;
};

export type OutcomeOption<T extends OutcomeMarket> = { label: string; market: T; percent: number | null };
export type OutcomeGroup<T extends OutcomeMarket> = { key: string; title: string; closesAt: string; options: OutcomeOption<T>[]; markets: T[] };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** The group a market belongs to (its groupKey and close time, so each week's set is its own group), or null. */
export function outcomeKeyOf(market: OutcomeMarket): string | null {
  const groupKey = text(market.resolutionRule?.query?.groupKey);
  if (!groupKey) return null;
  const close = Date.parse(market.closesAt);
  // Markets of one set open within seconds of each other; their close times match to the minute.
  const minute = Number.isFinite(close) ? Math.round(close / 60_000) : market.closesAt;
  return `${groupKey}|${minute}`;
}

/** A range market: one level of a range set, whose groupKey starts with "range:" (e.g. "range:BTC:2026-12-14").
 *  Owner's rule (11 Dec 2026): range markets show only under Range markets, not in Browse markets. */
export function isRangeMarket(market: OutcomeMarket): boolean {
  return text(market.resolutionRule?.query?.groupKey).toLowerCase().startsWith("range:");
}

const WORD: Record<string, string> = { ABOVE: "Above", AT_LEAST: "At least", BELOW: "Below", EQUALS: "Exactly" };

/** "Above $108,000", "Above 1,520 NGN"; a market without a level keeps its question. */
export function optionLabel(market: OutcomeMarket): string {
  const label = text(market.resolutionRule?.query?.optionLabel);
  if (label) return label;
  const value = market.resolutionRule?.targetValue;
  const word = WORD[text(market.resolutionRule?.comparison).toUpperCase()];
  if (typeof value !== "number" || !Number.isFinite(value) || !word) return market.question;
  const currency = text(market.resolutionRule?.currency).toUpperCase();
  const number = formatTiny(value) ?? value.toLocaleString("en-US", { maximumFractionDigits: 8 });
  return currency === "USD" ? `${word} $${number}` : `${word} ${number}${currency ? ` ${currency}` : ""}`;
}

/** Pure: markets grouped into multi-outcome sets (two or more markets make a set); the rest are left as they are. */
export function groupByOutcome<T extends OutcomeMarket>(markets: readonly T[]): { groups: OutcomeGroup<T>[]; singles: T[] } {
  const byKey = new Map<string, T[]>();
  const singles: T[] = [];
  for (const market of markets) {
    const key = outcomeKeyOf(market);
    if (!key) { singles.push(market); continue; }
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key)!.push(market);
  }
  const groups: OutcomeGroup<T>[] = [];
  for (const [key, list] of byKey) {
    if (list.length < 2) { singles.push(...list); continue; }
    // Highest level first, as a price ladder reads.
    const sorted = [...list].sort((a, b) => (b.resolutionRule?.targetValue ?? 0) - (a.resolutionRule?.targetValue ?? 0));
    const close = sorted.map((market) => Date.parse(market.closesAt)).filter(Number.isFinite);
    groups.push({
      key,
      title: text(sorted[0].resolutionRule?.query?.groupTitle) || sorted[0].question,
      closesAt: close.length ? new Date(Math.min(...close)).toISOString() : sorted[0].closesAt,
      options: sorted.map((market) => ({
        label: optionLabel(market),
        market,
        percent: typeof market.oddsYes === "number" ? Math.round(market.oddsYes) : null,
      })),
      markets: sorted,
    });
  }
  return { groups, singles };
}
