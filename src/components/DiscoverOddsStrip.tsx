import type { CSSProperties } from "react";
import type { DisplayMarket } from "../pages/HomePage";
import { formatClosesIn } from "../utils/marketCard";
import { currentSettings, oddsLabel } from "../settings/settingsStore";

/** How many markets the strip carries. */
export const ODDS_STRIP_LIMIT = 24;

/** The strip's short form of a question: no "Will" in front, no question mark, at most about 56 characters. */
export function stripLabel(question: string): string {
  const short = question.replace(/^Will\s+/i, "").replace(/\?\s*$/, "").trim();
  const text = short.charAt(0).toUpperCase() + short.slice(1);
  return text.length > 56 ? `${text.slice(0, 54).trimEnd()}…` : text;
}

/** What the strip shows beside a market: the crowd's YES share when anyone has staked, otherwise when it closes. */
export function stripValue(market: Pick<DisplayMarket, "oddsYes" | "closesAt">, format = currentSettings().oddsFormat): string {
  return typeof market.oddsYes === "number" ? `YES ${oddsLabel(market.oddsYes, format)}` : formatClosesIn(market.closesAt);
}

type DiscoverOddsStripProps = {
  items: Array<{ market: DisplayMarket; accent: string }>;
  onOpenMarket: (market: DisplayMarket) => void;
};

/**
 * Discover's live odds strip (owner, 23 Dec 2026): the most active live markets run sideways across the top of the
 * page, each with its YES share. A tap opens the market. A mouse over the strip, or a finger on it, holds it still;
 * with less motion asked for on the device it is a plain row to swipe (discoverMotion.css).
 */
export default function DiscoverOddsStrip({ items, onOpenMarket }: DiscoverOddsStripProps) {
  const shown = items.slice(0, ODDS_STRIP_LIMIT);
  if (shown.length === 0) return null;
  const run = (copy: boolean) => shown.map(({ market, accent }) => (
    <button key={`${copy ? "copy-" : ""}${market.id}`} type="button" className="discover-strip-item" style={{ "--strip-accent": accent } as CSSProperties}
      onClick={() => onOpenMarket(market)} tabIndex={copy ? -1 : undefined}>
      <i aria-hidden="true" />
      <span>{stripLabel(market.question)}</span>
      <b>{stripValue(market)}</b>
    </button>
  ));
  return (
    <div className="discover-strip" role="region" aria-label="Live markets">
      <div className="discover-strip-track" style={{ "--strip-seconds": `${Math.max(30, shown.length * 5)}s` } as CSSProperties}>
        <div className="discover-strip-run">{run(false)}</div>
        <div className="discover-strip-run" aria-hidden="true" inert>{run(true)}</div>
      </div>
    </div>
  );
}
