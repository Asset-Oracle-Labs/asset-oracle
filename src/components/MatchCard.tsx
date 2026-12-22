import "./MatchCard.css";
import { useEffect, useState } from "react";
import { ArrowRight, Clock, Users } from "lucide-react";
import MatchBanner from "./MatchBanner";
import { countdownText, crowdFavourite, type MatchGroup, type MatchMarket } from "../utils/matchCards";
import { FEE_TOKEN_SYMBOL } from "../contracts/assetOracle";
import { useActiveFeeDecimals } from "../config/activeChain";
import { formatNumber } from "../utils/intlCache";

/** Re-renders every minute, and every second in the last hour, so the countdown runs on its own. */
export function useCountdown(targetMs: number): string | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const left = targetMs - now;
    if (!Number.isFinite(left) || left <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), left <= 3_600_000 ? 1000 : 60_000 - (now % 60_000));
    return () => clearTimeout(timer);
  }, [targetMs, now]);
  return countdownText(targetMs, now);
}

function poolText(markets: MatchMarket[], feeDecimals: number): string {
  let total = 0n;
  for (const market of markets) {
    try { total += BigInt(market.totalStaked ?? "0"); } catch { /* not a number: left out */ }
  }
  if (total === 0n) return "";
  const whole = Number(total) / 10 ** feeDecimals;
  return ` · ${formatNumber(whole, "en-US", { maximumFractionDigits: 0 })} ${FEE_TOKEN_SYMBOL} in pools`;
}

/** Milestone 3 outside card: the match only (banner), the crowd favourite and a live countdown. The markets are inside. */
export default function MatchCard<T extends MatchMarket>({ group, kicker, onOpen }: { group: MatchGroup<T>; kicker: string; onOpen: () => void }) {
  // Pools are in the active chain's USDT: 18 decimals on Asset Chain and BNB Smart Chain, 6 on Base.
  const feeDecimals = useActiveFeeDecimals();
  const kickoffMs = Date.parse(group.closesAt);
  const countdown = useCountdown(kickoffMs);
  const favourite = crowdFavourite(group);
  const sport = (["basketball", "american-football", "hockey", "tennis", "cricket", "mma", "rugby", "formula-1"] as const).find((kind) => kind === group.sport) ?? "football";
  return (
    <article
      className="market-card market-card-compact market-card-match match-card"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(); } }}
      aria-label={`${group.home} vs ${group.away}: ${group.markets.length} markets`}
    >
      <div className="market-card-top">
        <span className="market-category market-card-kicker">{kicker}</span>
        <div className="market-card-badges">
          <span className={`market-status market-status-${countdown ? "open" : "closed"}`}>{countdown ? "OPEN" : "CLOSED"}</span>
        </div>
      </div>
      <MatchBanner identity={{
        home: { name: group.home, crest: group.homeCrest },
        away: { name: group.away, crest: group.awayCrest },
        competition: group.competition || undefined,
        sport,
        kickoffMs,
      }} />
      <div className="match-card-favourite">
        <Users size={18} aria-hidden="true" />
        <div>
          <span className="match-card-label">CROWD FAVOURITE</span>
          <strong>{favourite ? <>{favourite.label} · <em>{favourite.percent}%</em></> : "Be the first to pick"}</strong>
        </div>
      </div>
      {favourite && <div className="match-card-bar" aria-hidden="true"><span style={{ width: `${Math.max(3, Math.min(100, favourite.percent))}%` }} /></div>}
      <p className="match-card-countdown">
        <Clock size={15} aria-hidden="true" />
        {countdown ? <>Kicks off in <strong>{countdown}</strong></> : <>Closed: match in progress</>}
      </p>
      <div className="market-card-footline match-card-foot">
        <span>{group.markets.length} markets{poolText(group.markets, feeDecimals)}</span>
        <span className="match-card-open">View markets <ArrowRight size={14} aria-hidden="true" /></span>
      </div>
    </article>
  );
}
