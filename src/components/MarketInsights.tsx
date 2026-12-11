import { useEffect, useState } from "react";
import { Clock, ShieldCheck } from "lucide-react";
import { useCountdown } from "./MatchCard";
import { getOddsHistory } from "../markets/marketApi";
import { providerName } from "../utils/providerName";
import "./MatchCard.css";

import { conditionText, oddsPath, type Rule } from "../utils/marketInsights";

/** Milestone 3 market page: live countdown, how the market settles, and how the crowd's odds have moved. */
export default function MarketInsights({ onchainMarketId, closeTimeMs, rule, marketClosed }: {
  onchainMarketId: string | null;
  closeTimeMs: number;
  rule?: Rule;
  marketClosed: boolean;
}) {
  const countdown = useCountdown(closeTimeMs);
  const [points, setPoints] = useState<number[] | null>(null);
  useEffect(() => {
    if (!onchainMarketId) return;
    let cancelled = false;
    getOddsHistory(onchainMarketId)
      .then((result) => {
        if (cancelled) return;
        setPoints(result.points.map((point) => point.probabilityYes).filter((value): value is number => typeof value === "number").map((value) => value <= 1 ? value * 100 : value));
      })
      .catch(() => { if (!cancelled) setPoints([]); });
    return () => { cancelled = true; };
  }, [onchainMarketId]);
  const path = points ? oddsPath(points, 300, 80) : "";
  return (
    <section className="market-insights" aria-label="Market overview">
      {!marketClosed && countdown && (
        <p className="match-card-countdown"><Clock size={15} aria-hidden="true" /> Closes in <strong>{countdown}</strong></p>
      )}
      {rule && (
        <div className="market-insights-settles">
          <ShieldCheck size={18} aria-hidden="true" />
          <div>
            <strong>How this settles</strong>
            <p>
              The bot reads {providerName(rule.sourceId)} at {new Date(rule.observationTime).toUTCString().replace(" GMT", " UTC")}.
              YES if {conditionText(rule)}; otherwise NO. The line was set from the data when the market opened, and three of five validators confirm the result.
            </p>
          </div>
        </div>
      )}
      {path && (
        <figure className="market-insights-chart">
          <figcaption>Crowd's YES share, last 14 days{points && points.length ? ` · now ${Math.round(points[points.length - 1])}%` : ""}</figcaption>
          <svg viewBox="0 0 300 80" preserveAspectRatio="none" role="img" aria-label="How the crowd's YES share has moved">
            <line x1="0" y1="40" x2="300" y2="40" className="market-insights-mid" />
            <path d={path} className="market-insights-line" />
          </svg>
        </figure>
      )}
    </section>
  );
}
