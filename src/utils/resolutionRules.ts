/** Pure helpers for a market's Resolution tab: the tie rule, the missing-reading rule and how fresh the bot is. */

import type { Rule } from "./marketInsights";

/** Sources with no history or timestamps: the bot must read them live, close to the observation time. */
const LIVE_ONLY_SOURCES = new Set(["rwapipe", "coinmarketcap-rwa", "coinmarketcap"]);

/** Pure: what happens when the reading lands exactly on the market's line, or null for a yes/no source. */
export function tieRuleText(rule: Pick<Rule, "comparison" | "targetValue" | "currency">): string | null {
  if (rule.comparison === "EQUALS" && rule.targetValue === 1) return null;
  const line = `${rule.targetValue.toLocaleString("en-US", { maximumFractionDigits: 8 })}${rule.currency ? ` ${rule.currency}` : ""}`;
  switch (rule.comparison) {
    case "ABOVE": return `A reading of exactly ${line} counts as NO, because the value has to be above it.`;
    case "BELOW": return `A reading of exactly ${line} counts as NO, because the value has to be below it.`;
    case "AT_LEAST": return `A reading of exactly ${line} counts as YES, because "at least" includes it.`;
    case "EQUALS": return `Only a reading of exactly ${line} counts as YES.`;
    default: return null;
  }
}

/** Pure: what happens if the bot can't get the closing reading, for this market's source. */
export function missingReadingText(sourceId: string): string {
  const source = sourceId.trim().toLowerCase();
  if (source === "rwapipe") {
    return "This source keeps no history, so the bot reads it live, within 45 minutes of the time. If it misses that, it uses its own stored readings from before and after the time (up to 12 hours away) when both show the same value. If they differ, the validators check the source by hand.";
  }
  // African stocks (27 Dec 2026): the NGX All-Share keeps dated closes; other indices are read before the next session.
  if (source === "ngnmarket") {
    return "The bot reads the close this market is about from NGN Market. All-Share closes are dated, so they can be read late. Other NGX indices show only their latest value, so the bot reads them before the next trading session opens. If it misses that, the validators check the source by hand.";
  }
  if (source === "mansa") {
    return "This source keeps no history, so the bot reads it live, within 50 minutes of the time, before the exchange opens. If it misses that, the validators check the source by hand.";
  }
  if (LIVE_ONLY_SOURCES.has(source)) {
    return "This source keeps no history, so the bot reads it live, within 45 minutes of the time. If it misses that, the validators check the source by hand.";
  }
  return "The bot reads the value for that exact time from the source's own records. If it can't, the validators check the source by hand.";
}

/** The no-result deadline shown on every market (docs/resolution.md, docs/market-lifecycle.md). */
export const NO_RESULT_TEXT = "Validators have 48 hours to agree. If 3 matching votes don't come in time, the result becomes INVALID and every stake is refunded. Backstop: a market with no final result 30 days after it closes can be made refundable by anyone.";

export type BotFreshness = { tone: "ok" | "late" | "unknown"; text: string };

/** Pure: a short line on when the resolution bot last did something, from the public status endpoint. */
export function botFreshness(lastActivityAt: string | null | undefined, botOk: boolean | null | undefined, nowMs: number): BotFreshness {
  const at = lastActivityAt ? Date.parse(lastActivityAt) : NaN;
  if (!Number.isFinite(at)) return { tone: "unknown", text: "Resolution bot status unavailable" };
  const minutes = Math.max(0, Math.round((nowMs - at) / 60_000));
  const ago = minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h ago` : `${Math.round(minutes / 1440)} days ago`;
  const late = botOk === false || minutes > 30;
  return { tone: late ? "late" : "ok", text: `Resolution bot active ${ago}` };
}
