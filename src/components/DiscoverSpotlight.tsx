import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatUnits } from "viem";
import type { DisplayMarket } from "../pages/HomePage";
import { formatClosesIn } from "../utils/marketCard";
import { formatNumber } from "../utils/intlCache";
import { NETWORK } from "../config/network";
import { useActiveFeeDecimals } from "../config/activeChain";
import { currentSettings, oddsLabel } from "../settings/settingsStore";

/** How long each market stays on the stage before the next one comes in. */
export const SPOTLIGHT_SECONDS = 6;

export type SpotlightSlide = { key: string; label: string; accent: string; market: DisplayMarket };

type DiscoverSpotlightProps = {
  slides: SpotlightSlide[];
  onOpenMarket: (market: DisplayMarket, side?: "yes" | "no") => void;
};

/**
 * Discover's Spotlight (owner, 23 Dec 2026): a large stage at the top of Discover plays one market from each category
 * in turn, like stories. The question comes in word by word, a ring fills to the crowd's YES share, and the whole stage
 * takes the category's colour. The bars at the top show where it is; the arrows step back and forward. A finger on
 * the stage, or a mouse over it, holds it; it also holds while it is off screen. With less motion asked for on the
 * device it doesn't move on by itself and nothing animates: the arrows still work.
 *
 * The step to the next market is the end of the current bar's fill animation, so pausing the animation pauses the
 * stage too, with no timer to keep in step.
 */
export default function DiscoverSpotlight({ slides, onOpenMarket }: DiscoverSpotlightProps) {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const feeDecimals = useActiveFeeDecimals();
  const count = slides.length;
  const current = count > 0 ? Math.min(index, count - 1) : 0;

  useEffect(() => {
    const element = stage.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => setOffscreen(!entries.some((entry) => entry.isIntersecting)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (count === 0) return null;
  const go = (step: number) => setIndex((value) => (Math.min(value, count - 1) + step + count) % count);
  const slide = slides[current]!;

  function pool(market: DisplayMarket): string {
    const staked = market.totalStaked ? Number(formatUnits(BigInt(market.totalStaked), feeDecimals)) : 0;
    return `${formatNumber(staked, undefined, { maximumFractionDigits: 0 })} ${NETWORK.feeToken.symbol}`;
  }

  return (
    <section ref={stage} className={`discover-spotlight${held || offscreen ? " is-held" : ""}`} aria-roledescription="carousel" aria-label="Spotlight: one market from each category"
      style={{ "--spot-accent": slide.accent, "--spot-seconds": `${SPOTLIGHT_SECONDS}s` } as CSSProperties}
      onPointerDown={(event) => { if (!(event.target as HTMLElement).closest("button")) setHeld(true); }}
      onPointerUp={() => setHeld(false)} onPointerCancel={() => setHeld(false)}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHeld(true); }}
      onPointerLeave={() => setHeld(false)}
      onFocus={(event) => { if ((event.target as HTMLElement).matches?.(":focus-visible")) setHeld(true); }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHeld(false); }}>
      <div className="spot-glow" aria-hidden="true" />
      <div className="spot-grid" aria-hidden="true" />
      <div className="spot-bars">
        <button type="button" className="spot-nav" aria-label="Previous market" onClick={() => go(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
        {slides.map((item, i) => (
          <button key={item.key} type="button" className={`spot-seg${i < current ? " is-done" : i === current ? " is-current" : ""}`}
            aria-label={`${item.label} market`} aria-current={i === current ? "true" : undefined} onClick={() => setIndex(i)}>
            {/* A new key each time restarts the fill. */}
            <span key={i === current ? `run-${current}-${slide.market.id}` : "idle"}
              onAnimationEnd={i === current && count > 1 ? (event) => { if (event.animationName === "spot-fill") go(1); } : undefined} />
          </button>
        ))}
        <button type="button" className="spot-nav" aria-label="Next market" onClick={() => go(1)}><ChevronRight size={18} aria-hidden="true" /></button>
      </div>
      {slides.map((item, i) => {
        const on = i === current;
        const market = item.market;
        const odds = typeof market.oddsYes === "number" ? market.oddsYes : null;
        const people = market.participantCount ?? 0;
        return (
          <div key={item.key} className={`spot-slide${on ? " is-on" : ""}`} aria-hidden={!on} inert={!on}
            style={{ "--spot-accent": item.accent } as CSSProperties}>
            <div className="spot-copy">
              <span className="spot-kicker">{item.label}</span>
              <h2 className="spot-question" aria-label={market.question}>
                {market.question.split(/\s+/).map((word, k) => (
                  <span key={k} className="spot-word" aria-hidden="true"><span style={{ "--k": k } as CSSProperties}>{word}</span></span>
                ))}
              </h2>
              <div className="spot-meta">
                <span><b>{pool(market)}</b> in the pool</span>
                <span><b>{people}</b> {people === 1 ? "person" : "people"}</span>
                <span><b>{formatClosesIn(market.closesAt).replace(/^Closes in /, "")}</b> left</span>
              </div>
              <div className="spot-actions">
                <button type="button" className="spot-yes" onClick={() => onOpenMarket(market, "yes")}>
                  YES{odds !== null ? ` ${oddsLabel(odds, currentSettings().oddsFormat)}` : ""}
                </button>
                <button type="button" className="spot-no" onClick={() => onOpenMarket(market, "no")}>
                  NO{odds !== null ? ` ${oddsLabel(100 - odds, currentSettings().oddsFormat)}` : ""}
                </button>
              </div>
            </div>
            <div className="spot-ring" aria-hidden="true">
              <span className="spot-orbit" />
              <svg viewBox="0 0 120 120">
                <circle className="spot-ring-track" cx="60" cy="60" r="52" />
                <circle className="spot-ring-fill" cx="60" cy="60" r="52" pathLength={100} style={{ strokeDashoffset: on && odds !== null ? 100 - odds : 100 }} />
              </svg>
              <div className="spot-ring-text">
                <b>{odds !== null ? `${odds}%` : "New"}</b>
                <span>{odds !== null ? "chance of YES" : "No predictions yet"}</span>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
