import { useQuery } from "@tanstack/react-query";
import { Award, Zap } from "lucide-react";
import { getPointsSummary } from "../markets/marketApi";

const LABELS: Record<string, string> = {
  MARKET_SETTLED: "Settled predictions",
  STREAK: "Daily streaks",
  REFERRAL_SETTLED: "Referrals",
  QUALIFIED_REFERRAL: "Referrals (earlier rule)",
  VALIDATOR_VOTE: "Validator votes",
  QUALIFIED_PAID_SUBMISSION: "Published proposals",
  MARKET_PARTICIPATION: "Predictions (earlier rule)",
  HOLDER_BOOST: "Holder booster (×2)",
  ADJUSTMENT: "Adjustments",
};

/** Portfolio: this season's points, all-time points, tier, progress to the next tier, and the holder booster. */
export default function PointsCard({ address }: { address: string }) {
  const summary = useQuery({ queryKey: ["points-summary", address.toLowerCase()], queryFn: () => getPointsSummary(address), staleTime: 60_000 });
  const data = summary.data;
  const nextMin = data?.nextTier ? data.tiers.find((tier) => tier.name === data.nextTier)?.min ?? null : null;
  const progress = data && nextMin ? Math.max(0, Math.min(100, (Math.max(0, data.allTime) / nextMin) * 100)) : 100;
  return (
    <section className="account-record-section">
      <h2><Award size={20} aria-hidden="true" /> Points</h2>
      {summary.isLoading && <p>Loading your points…</p>}
      {summary.isError && <p role="alert">Your points could not be loaded. Try again later.</p>}
      {data && (
        <div className="account-summary-card" style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            <div><small>This season</small><div><strong style={{ fontSize: "1.4rem" }}>{data.seasonPoints.toLocaleString()}</strong></div></div>
            <div><small>All-time</small><div><strong style={{ fontSize: "1.4rem" }}>{data.allTime.toLocaleString()}</strong></div></div>
            <div><small>Tier</small><div><strong style={{ fontSize: "1.4rem" }}>{data.tier ?? "No tier yet"}</strong></div></div>
          </div>
          {data.nextTier && data.pointsToNext !== null && (
            <div>
              <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} aria-label={`Progress to ${data.nextTier}`}
                style={{ height: 8, borderRadius: 8, background: "rgba(127,127,127,.25)", overflow: "hidden" }}>
                <div style={{ width: `${progress}%`, height: "100%", background: "var(--accent, #12d9f5)" }} />
              </div>
              <small>{data.pointsToNext.toLocaleString()} points to {data.nextTier}</small>
            </div>
          )}
          <div>
            <Zap size={15} aria-hidden="true" />{" "}
            {data.boosted === true
              ? "Holder booster active: your points count double."
              : "Hold 100,000+ SHALOM or an AssetClaw Genesis 625 NFT to earn double points."}
          </div>
          {Object.keys(data.byType).length > 0 && (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {Object.entries(data.byType).filter(([, points]) => points !== 0).map(([type, points]) => (
                <li key={type}>{LABELS[type] ?? type}: {points.toLocaleString()}</li>
              ))}
            </ul>
          )}
          <small>Season {data.season} (Lagos time). At most {data.dailyCap} points a day. Points are not a token or cash payout.</small>
        </div>
      )}
    </section>
  );
}
