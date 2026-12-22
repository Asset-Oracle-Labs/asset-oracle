import { useQuery } from "@tanstack/react-query";
import { Award, Zap } from "lucide-react";
import { getPointsSummary } from "../markets/marketApi";
import "./PointsCard.css";

const LABELS: Record<string, string> = {
  MARKET_SETTLED: "Settled predictions",
  MARKET_REFUNDED: "Refunded predictions (half)",
  STREAK: "Daily streaks",
  REFERRAL_SETTLED: "Referrals",
  QUALIFIED_REFERRAL: "Referrals (earlier rule)",
  VALIDATOR_VOTE: "Validator votes",
  QUICK_ROUND: "Quick Rounds",
  MAKER_FILL: "Filled orders you placed",
  QUALIFIED_PAID_SUBMISSION: "Published proposals",
  MARKET_PARTICIPATION: "Predictions (earlier rule)",
  HOLDER_BOOST: "Holder booster (×2)",
  AMBASSADOR_BOOST: "Ambassador boost",
  ADJUSTMENT: "Adjustments",
};

/** My stats (moved from Portfolio Overview, owner 22 Dec 2026): this season's points, all-time points, tier, progress to the next tier, and the holder booster. */
export default function PointsCard({ address }: { address: string }) {
  const summary = useQuery({ queryKey: ["points-summary", address.toLowerCase()], queryFn: () => getPointsSummary(address), staleTime: 60_000 });
  const data = summary.data;
  const nextMin = data?.nextTier ? data.tiers.find((tier) => tier.name === data.nextTier)?.min ?? null : null;
  const progress = data && nextMin ? Math.max(0, Math.min(100, (Math.max(0, data.allTime) / nextMin) * 100)) : 100;
  const breakdown = data ? Object.entries(data.byType).filter(([, points]) => points !== 0) : [];
  return (
    <section className="account-record-section points-card">
      <h2 className="points-card-title"><Award size={20} aria-hidden="true" /> Points</h2>
      {summary.isLoading && <p className="points-card-note">Loading your points…</p>}
      {summary.isError && <p className="points-card-note" role="alert">Your points could not be loaded. Try again later.</p>}
      {data?.teamWallet && <p className="points-card-note">Team wallets (owner, validators, market creators and Support admin) don't earn points.</p>}
      {data && !data.teamWallet && (
        <div className="points-card-body">
          <div className="points-card-stats">
            <div className="points-card-stat"><span>This season</span><strong>{data.seasonPoints.toLocaleString()}</strong></div>
            <div className="points-card-stat"><span>All-time</span><strong>{data.allTime.toLocaleString()}</strong></div>
            <div className="points-card-stat"><span>Tier</span><strong>{data.tier ?? "No tier yet"}</strong></div>
          </div>

          {data.nextTier && data.pointsToNext !== null && (
            <div className="points-card-progress">
              <div className="points-card-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} aria-label={`Progress to ${data.nextTier}`}>
                <div style={{ width: `${progress}%` }} />
              </div>
              <span>{data.pointsToNext.toLocaleString()} points to {data.nextTier}</span>
            </div>
          )}

          <div className={`points-card-booster${data.boosted === true ? " active" : ""}`}>
            <Zap size={16} aria-hidden="true" />
            <span>{data.boosted === true
              ? "Holder booster active: your points count double."
              : "Hold 100,000+ SHALOM or an AssetClaw Genesis 625 NFT to earn double points."}</span>
          </div>

          {breakdown.length > 0 && (
            <div className="points-card-breakdown">
              <h3>Where your points came from</h3>
              <ul>
                {breakdown.map(([type, points]) => (
                  <li key={type}><span>{LABELS[type] ?? type}</span><strong>{points.toLocaleString()}</strong></li>
                ))}
              </ul>
            </div>
          )}

          <p className="points-card-footnote">Season {data.season} (Lagos time). At most {data.dailyCap} points a day. Points are not a token or cash payout.</p>
        </div>
      )}
    </section>
  );
}
