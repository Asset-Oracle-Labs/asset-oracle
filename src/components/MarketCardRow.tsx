import { useEffect, useRef, type ReactNode } from "react";
import type { DisplayMarket } from "../pages/HomePage";
import MarketCard from "./MarketCard";
import { useProgressiveCount } from "../hooks/useProgressiveCount";
import { useDriftRow } from "../hooks/useDriftRow";
import { useRegionalReadings } from "../data/queries";
import { regionalSceneOf } from "../utils/regionalScene";
import type { RegionalReading } from "../markets/marketApi";

/** How often the moving row steps on by one card. */
export const AUTO_SCROLL_MS = 3500;
/** After a touch, swipe or mouse wheel, the row waits this long before it moves again. */
const RESUME_AFTER_MS = 5000;

type MarketCardRowProps = {
  markets: DisplayMarket[];
  /** Starts the row again from its first card when it changes (a tab or a filter). */
  listKey: string;
  liveMarketIds: Set<string>;
  settledMarketIds: Set<string>;
  onOpenMarket: (market: DisplayMarket, side?: "yes" | "no") => void;
  onVerify: (market: DisplayMarket) => void;
  /** Trending (owner, 22 Dec 2026): the row moves by itself, one card at a time, back to the start at the end. */
  autoScroll?: boolean;
  /** Discover (owner, 23 Dec 2026): the row drifts on its own, smoothly and without end, in this direction (see useDriftRow). */
  drift?: "left" | "right";
  ariaLabel: string;
  /** Cards drawn before the markets, such as match cards in Trending and Live (owner, 27 Dec 2026). Not for drifting rows. */
  leading?: ReactNode[];
};

/**
 * One sideways row of normal market cards (the Markets page's card), as on the Markets page: swipe left and right,
 * cards drawn a few at a time. Home uses it for Trending, Live, Disputed, Refunded and Settled, and for each category.
 */
export default function MarketCardRow({ markets, listKey, liveMarketIds, settledMarketIds, onOpenMarket, onVerify, autoScroll = false, drift, ariaLabel, leading = [] }: MarketCardRowProps) {
  const row = useRef<HTMLDivElement>(null);
  const progressive = useProgressiveCount(markets.length, listKey, { row });
  const shown = markets.slice(0, progressive.count);
  const cloneCount = useDriftRow(row, { direction: drift ?? "left", enabled: Boolean(drift), itemCount: shown.length, complete: shown.length >= markets.length });
  const regionalIds = shown.filter((market) => market.category === "Regional" && regionalSceneOf(market) && regionalSceneOf(market) !== "award").map((market) => market.id).slice(0, 40).sort().join(",");
  const regionalReadings: Record<string, RegionalReading> = useRegionalReadings(regionalIds).data ?? {};

  // A new tab or category starts at the first card.
  useEffect(() => { row.current?.scrollTo({ left: 0 }); }, [listKey]);

  useEffect(() => {
    const element = row.current;
    if (!autoScroll || !element || markets.length + leading.length < 2) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let pausedUntil = 0;
    let hovering = false;
    const pause = () => { pausedUntil = Date.now() + RESUME_AFTER_MS; };
    const enter = () => { hovering = true; };
    const leave = () => { hovering = false; };
    element.addEventListener("pointerdown", pause, { passive: true });
    element.addEventListener("touchstart", pause, { passive: true });
    element.addEventListener("wheel", pause, { passive: true });
    element.addEventListener("focusin", pause);
    element.addEventListener("mouseenter", enter);
    element.addEventListener("mouseleave", leave);
    const timer = window.setInterval(() => {
      if (hovering || Date.now() < pausedUntil || document.hidden) return;
      const first = element.firstElementChild as HTMLElement | null;
      if (!first) return;
      const gap = parseFloat(getComputedStyle(element).columnGap) || 12;
      const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 4;
      element.scrollTo({ left: atEnd ? 0 : element.scrollLeft + first.getBoundingClientRect().width + gap, behavior: "smooth" });
    }, AUTO_SCROLL_MS);
    return () => {
      window.clearInterval(timer);
      element.removeEventListener("pointerdown", pause);
      element.removeEventListener("touchstart", pause);
      element.removeEventListener("wheel", pause);
      element.removeEventListener("focusin", pause);
      element.removeEventListener("mouseenter", enter);
      element.removeEventListener("mouseleave", leave);
    };
  }, [autoScroll, markets.length, leading.length, listKey]);

  return (
    <div className="markets-section home-card-row" role="region" aria-label={ariaLabel}>
      <div className="market-grid" ref={row}>
        {leading}
        {shown.map((market, index) => (
          <MarketCard key={market.id} market={market} index={index} liveMarketIds={liveMarketIds} settledMarketIds={settledMarketIds}
            regionalReading={regionalReadings[market.id]} onOpenMarket={onOpenMarket} onVerify={onVerify} />
        ))}
        {markets.slice(0, cloneCount).map((market, index) => (
          <MarketCard key={`loop-${market.id}`} market={market} index={index} liveMarketIds={liveMarketIds} settledMarketIds={settledMarketIds}
            regionalReading={regionalReadings[market.id]} onOpenMarket={onOpenMarket} onVerify={onVerify} />
        ))}
      </div>
    </div>
  );
}
