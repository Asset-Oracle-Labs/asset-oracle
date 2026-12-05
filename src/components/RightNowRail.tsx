import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { fitCard } from "../hooks/useFitCards";
import { Clock3, Flame, Zap } from "lucide-react";
import { leftLabel, timeGonePercent, urgencyOf } from "../utils/rightNow";
import "./RightNowRail.css";

/** One card in the "Right now" row. */
export type RightNowItem = {
  id: string;
  kicker: string;
  question: string;
  closesAt?: string;
  oddsYes?: number | null;
  /** "Your markets": what this wallet staked, e.g. "You: YES · 10 USDC". */
  mine?: string;
  /** Opens the market (or the match). */
  open: () => void;
  /** YES / NO open the market with that side picked; absent when the market can't take bets from here. */
  pick?: (side: "yes" | "no") => void;
  /** Market of the day: the market's own full card, shrunk to the row's size with everything still on it. */
  card?: () => ReactNode;
};

export type RightNowTab = { key: "closing" | "day" | "mine"; label: string; items: RightNowItem[] };

/**
 * Owner-approved "Right now" row (5 Dec 2026): one row with tabs (Closing soon, Market of the day, Your markets)
 * instead of three separate blocks. Cards swipe sideways; their colour shows how close they are to closing.
 * Tabs with nothing in them are left out, and the row is hidden when all are empty.
 */
export default function RightNowRail({ tabs }: { tabs: RightNowTab[] }) {
  const shown = tabs.filter((tab) => tab.items.length > 0);
  const [picked, setPicked] = useState<RightNowTab["key"] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  // The shrunk Market of the day card fits its content the same way every card does (nothing hidden).
  const rail = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    rail.current?.querySelectorAll<HTMLElement>(".right-now-fullcard-grid > *").forEach(fitCard);
  });
  if (shown.length === 0) return null;
  const active = shown.find((tab) => tab.key === picked) ?? shown[0];

  return (
    <section className="right-now" aria-label="Right now">
      <div className="right-now-head"><Zap size={18} aria-hidden="true" /><h2>Right now</h2></div>
      <div className="right-now-tabs" role="tablist" aria-label="Right now">
        {shown.map((tab) => (
          <button key={tab.key} type="button" role="tab" aria-selected={tab.key === active.key}
            className={tab.key === active.key ? `is-active is-${tab.key}` : ""} onClick={() => setPicked(tab.key)}>
            {tab.label}{tab.key !== "day" ? ` · ${tab.items.length}` : ""}
          </button>
        ))}
      </div>
      <div className="right-now-rail" ref={rail}>
        {active.items.map((item) => {
          if (item.card) return <div key={`${active.key}-${item.id}`} className="right-now-fullcard"><div className="market-grid right-now-fullcard-grid">{item.card()}</div></div>;
          const urgency = urgencyOf(item.closesAt, now);
          return (
            <article key={`${active.key}-${item.id}`} className={`right-now-card is-${urgency}`} role="button" tabIndex={0} onClick={item.open}
              onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); item.open(); } }}>
              <div className="right-now-card-top">
                <span className="right-now-left">{urgency === "hot" ? <Flame size={12} aria-hidden="true" /> : <Clock3 size={12} aria-hidden="true" />}{leftLabel(item.closesAt, now)}</span>
                <span className="right-now-kicker">{item.kicker}</span>
              </div>
              <h3>{item.question}</h3>
              {item.mine
                ? <div className="right-now-yn"><span className="right-now-mine">{item.mine}</span></div>
                : (
                  <div className="right-now-yn">
                    {(["yes", "no"] as const).map((side) => {
                      const label = `${side === "yes" ? "Yes" : "No"}${item.oddsYes != null ? ` ${side === "yes" ? item.oddsYes : 100 - item.oddsYes}%` : ""}`;
                      return item.pick
                        ? <button key={side} type="button" className={`right-now-${side}`} aria-label={`Pick ${side.toUpperCase()}: ${item.question}`}
                            onClick={(event) => { event.stopPropagation(); item.pick?.(side); }} onKeyDown={(event) => event.stopPropagation()}>{label}</button>
                        : <span key={side} className={`right-now-${side}`}>{label}</span>;
                    })}
                  </div>
                )}
              <div className="right-now-bar"><div style={{ width: `${timeGonePercent(item.closesAt, now)}%` }} /></div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
