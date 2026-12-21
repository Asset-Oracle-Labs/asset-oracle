import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAmbassadorWallets } from "../markets/marketApi";
import { ambassadorSet, isAmbassadorWallet, shortWallet } from "../utils/ambassadors";
import { useQueryTab, useRouteTab } from "../hooks/useRouteTab";
import ResponsiveSectionTabs from "../components/ResponsiveSectionTabs";
import PredictorBoards from "../components/engagement/PredictorBoards";
import { TableSkeleton } from "../components/Skeletons";
import {
  CheckCircle2,
  Copy,
  Gift,
  Link2,
  Medal,
  Search,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";

const REFERRAL_SECTION_SLUGS = ["my-link", "leaderboards", "predictors"] as const;
const LEADERBOARDS = ["season", "referral", "points", "total"] as const;

type ReferralLeaderboardEntry = {
  rank: number;
  wallet: string;
  referrals: number;
  referralPoints: number;
};

type PointsLeaderboardEntry = {
  rank: number;
  wallet: string;
  points: number;
};

type TotalLeaderboardEntry = {
  rank: number;
  wallet: string;
  referrals: number;
  referralPoints: number;
  activityPoints: number;
  totalPoints: number;
};

type ReferralsPageProps = {
  address?: string;
  /** Team wallets (owner, market creators, validators) do not take part in referrals: who it is. */
  teamRole?: "owner" | "market creator" | "validator" | null;
  personalStats: { verifiedReferrals: number; pendingReferrals: number; flaggedReferrals: number; referralPoints: number; totalPoints: number; leaderboardRank: number | null; rewardsEarned: number | null; rewardsAvailable: boolean } | null;
  message: string;
  referralLink: string;
  referralCode: string;
  leaderboard: ReferralLeaderboardEntry[];
  pointsLeaderboard: PointsLeaderboardEntry[];
  /** This month's season board (Lagos time). */
  seasonLeaderboard?: PointsLeaderboardEntry[];
  totalLeaderboard: TotalLeaderboardEntry[];
  leaderboardLoading: boolean;
  leaderboardError: string;
  actionLoading: boolean;
  onGetReferralLink: () => void;
  onAttributeReferral: () => void;
  onRetryLeaderboard: () => void;
};

export default function ReferralsPage({
  address,
  teamRole = null,
  personalStats,
  message,
  referralLink,
  referralCode,
  leaderboard,
  pointsLeaderboard,
  seasonLeaderboard = [],
  totalLeaderboard,
  leaderboardLoading,
  leaderboardError,
  actionLoading,
  onGetReferralLink,
  onAttributeReferral,
  onRetryLeaderboard,
}: ReferralsPageProps) {
  // The chosen board is part of the address: /referrals/leaderboards?board=points.
  const [activeLeaderboard, setActiveLeaderboard] = useQueryTab("referrals-board", "board", LEADERBOARDS, "season");
  const [walletSearch, setWalletSearch] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  // Each tab has its own address: /referrals/my-link and /referrals/leaderboards.
  const [referralSlug, setReferralSlug] = useRouteTab("referrals-section", REFERRAL_SECTION_SLUGS, "my-link");
  const activeReferralSection: "my-referrals" | "leaderboards" | "predictors" = referralSlug === "leaderboards" ? "leaderboards" : referralSlug === "predictors" ? "predictors" : "my-referrals";
  const setActiveReferralSection = (section: "my-referrals" | "leaderboards" | "predictors") => setReferralSlug(section === "my-referrals" ? "my-link" : section);

  // Ambassador tag beside picked wallets (public list, owner switches it on from the admin page).
  const ambassadorsQuery = useQuery({ queryKey: ["ambassador-wallets"], queryFn: getAmbassadorWallets, staleTime: 60_000, retry: 1 });
  const ambassadors = ambassadorSet(ambassadorsQuery.data?.wallets);
  const walletCell = (wallet: string) => (
    <span className="leaderboard-wallet">
      {shortWallet(wallet)}{wallet.toLowerCase() === address?.toLowerCase() ? " (You)" : ""}
      {isAmbassadorWallet(ambassadors, wallet) && <span className="ambassador-tag" title="Official Asset Oracle ambassador">Ambassador</span>}
    </span>
  );

  async function copyReferralLink() {
    if (!referralLink) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(referralLink);
      setCopyMessage("Referral link copied.");
    } catch {
      setCopyMessage("Copy unavailable. Select the link to copy.");
    }
  }
  const searchTerm = walletSearch.trim().toLowerCase();
  const filteredReferrals = leaderboard.filter((entry) => entry.wallet.toLowerCase().includes(searchTerm));
  const filteredPoints = pointsLeaderboard.filter((entry) => entry.wallet.toLowerCase().includes(searchTerm));
  const filteredSeason = seasonLeaderboard.filter((entry) => entry.wallet.toLowerCase().includes(searchTerm));
  const seasonName = new Date(Date.now() + 3_600_000).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
  const filteredTotals = totalLeaderboard.filter((entry) => entry.wallet.toLowerCase().includes(searchTerm));
  const walletEntry = totalLeaderboard.find(
    (entry) => entry.wallet.toLowerCase() === address?.toLowerCase(),
  );
  return (
    <section className="page-section referral-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow">COMMUNITY REWARDS</span>
          <h1>Points leaderboard</h1>
          <p>Earn points when your predictions settle, for being right, for daily streaks, for referrals and for published market proposals. SHALOM and AssetClaw Genesis 625 holders earn double.</p>
        </div>
        <div className="referral-heading-icon"><Trophy size={28} /></div>
      </div>

      <ResponsiveSectionTabs as="nav" className="page-section-tabs" ariaLabel="Referral sections">
        <button type="button" className={activeReferralSection === "my-referrals" ? "active" : ""} aria-pressed={activeReferralSection === "my-referrals"} onClick={() => setActiveReferralSection("my-referrals")}>My referral link</button>
        <button type="button" className={activeReferralSection === "leaderboards" ? "active" : ""} aria-pressed={activeReferralSection === "leaderboards"} onClick={() => setActiveReferralSection("leaderboards")}>Leaderboards & points</button>
        <button type="button" className={activeReferralSection === "predictors" ? "active" : ""} aria-pressed={activeReferralSection === "predictors"} onClick={() => setActiveReferralSection("predictors")}>Top predictors</button>
      </ResponsiveSectionTabs>
      {activeReferralSection === "predictors" && <PredictorBoards address={address} />}
      {activeReferralSection === "my-referrals" && <>
      {teamRole && (
        <p className="wallet-message" role="status">
          Team wallets ({teamRole === "owner" ? "the owner" : `${teamRole}s`}) don't take part in referrals, so the leaderboard stays fair. To invite people and earn points, use a personal wallet.
        </p>
      )}
      <div className="referral-overview-grid">
        <article className="referral-stat-card">
          <span className="referral-stat-icon"><Users size={19} /></span>
          <span>Your verified referrals</span>
          <strong>{personalStats ? personalStats.verifiedReferrals : walletEntry ? walletEntry.referrals : address ? "0" : "—"}</strong>
          <small>{personalStats ? `${personalStats.pendingReferrals} pending · ${personalStats.flaggedReferrals} flagged` : teamRole ? "Not available for team wallets." : address ? "Create your link to start earning." : "Connect your wallet to see your referrals."}</small>
        </article>
        <article className="referral-stat-card">
          <span className="referral-stat-icon"><Medal size={19} /></span>
          <span>Your leaderboard rank</span>
          <strong>{walletEntry ? `#${walletEntry.rank}` : teamRole ? "—" : address ? "Not ranked yet" : "—"}</strong>
          <small>{"Your all-time rank by earned activity points"}</small>
        </article>
        <article className="referral-stat-card">
          <span className="referral-stat-icon"><Gift size={19} /></span>
          <span>Referral points earned</span>
          <strong>{personalStats ? personalStats.referralPoints.toLocaleString() : address ? "0" : "—"}</strong>
          <small>{personalStats ? "20 points when a referral's first prediction settles." : teamRole ? "Not available for team wallets." : address ? "20 points when a referral's first prediction settles." : "Connect your wallet to see your points."}</small>
        </article>
      </div>

      <section className="referral-link-card">
        <div className="referral-link-heading">
          <div className="referral-link-icon"><Link2 size={21} /></div>
          <div>
            <h2>Your referral link</h2>
            <p>Create your link once: your wallet asks you to sign a short message (no transaction, no fee). After that it is saved here.</p>
          </div>
        </div>
        <div className="referral-link-field">
          <span>{referralLink || (address ? `${address.slice(0, 8)}…${address.slice(-6)} · No link yet` : "Connect your wallet to get started")}</span>
          {referralLink ? (
            <button className="referral-copy-button" type="button" onClick={() => { void copyReferralLink(); }} aria-label="Copy referral link">
              <Copy size={16} /><span>{copyMessage === "Referral link copied." ? "Copied" : "Copy link"}</span>
            </button>
          ) : (
            !address
              ? <span className="referral-link-status" role="status">Connect your wallet to create your unique link</span>
              : teamRole
                ? <span className="referral-link-status" role="status">Team wallets don't get referral links</span>
                : <button className="referral-copy-button" type="button" onClick={onGetReferralLink} disabled={actionLoading}>
                    <Link2 size={16} /><span>{actionLoading ? "Check your wallet…" : "Create my referral link"}</span>
                  </button>
          )}
        </div>
        {copyMessage && <p className="referral-message" role="status">{copyMessage}</p>}
        {referralCode && (
          <div className="referral-link-field">
            <span>Referral code detected: {referralCode}</span>
            <button className="referral-copy-button" type="button" onClick={onAttributeReferral} disabled={!address || actionLoading}>
              <Link2 size={16} /><span>{actionLoading ? "Working…" : "Register referral"}</span>
            </button>
          </div>
        )}
        {message && <p className="referral-message" role="status">{message}</p>}
      </section>

      </>}
      {activeReferralSection === "leaderboards" && <>
      <section className="referral-leaderboard-card">
        <div className="referral-table-heading">
          <div><span className="eyebrow">COMMUNITY RANKINGS</span><h2>Leaderboard</h2></div>
          <span className="network-label">All time</span>
        </div>
        <ResponsiveSectionTabs as="div" className="referral-view-tabs" ariaLabel="Leaderboard view" role="tablist">
          <button type="button" role="tab" aria-selected={activeLeaderboard === "season"} className={activeLeaderboard === "season" ? "active" : ""} onClick={() => setActiveLeaderboard("season")}>This season</button>
          <button type="button" role="tab" aria-selected={activeLeaderboard === "referral"} className={activeLeaderboard === "referral" ? "active" : ""} onClick={() => setActiveLeaderboard("referral")}>Referral</button>
          <button type="button" role="tab" aria-selected={activeLeaderboard === "points"} className={activeLeaderboard === "points" ? "active" : ""} onClick={() => setActiveLeaderboard("points")}>Points</button>
          <button type="button" role="tab" aria-selected={activeLeaderboard === "total"} className={activeLeaderboard === "total" ? "active" : ""} onClick={() => setActiveLeaderboard("total")}>Total</button>
        </ResponsiveSectionTabs>
        <label className="leaderboard-search">
          <Search size={17} aria-hidden="true" />
          <span className="leaderboard-search-label">Find a wallet</span>
          <input
            type="search"
            value={walletSearch}
            onChange={(event) => setWalletSearch(event.target.value)}
            placeholder="Type the first 4 characters of a wallet address"
            aria-label="Search leaderboard by wallet address"
            autoComplete="off"
            spellCheck={false}
          />
          {walletSearch && <button type="button" className="leaderboard-search-clear" onClick={() => setWalletSearch("")} aria-label="Clear wallet search">Clear</button>}
        </label>
        <p className="leaderboard-search-hint">Search wallets in the selected leaderboard. Scroll within the list to browse more entries.</p>
        {leaderboardLoading ? (
          <TableSkeleton label="Loading leaderboard" />
        ) : leaderboardError ? (
          <div className="referral-table-empty" role="alert"><Trophy size={30} /><h3>Leaderboard unavailable</h3><p>{leaderboardError}</p><button className="text-action" type="button" onClick={onRetryLeaderboard}>Retry</button></div>
        ) : (
          <div className="referral-table-wrap">
            {activeLeaderboard === "season" ? (
              filteredSeason.length === 0 ? <div className="referral-table-empty"><Trophy size={30} /><h3>{searchTerm ? "No matching wallet" : `No points yet in ${seasonName}`}</h3><p>{searchTerm ? "Try another wallet prefix or clear your search." : "The season board starts at zero on the 1st of each month (Lagos time). All-time totals never reset."}</p></div> :
              <table className="referral-table"><thead><tr><th>Rank</th><th>Wallet address</th><th>Points in {seasonName}</th></tr></thead><tbody>
                {filteredSeason.map((entry) => <tr key={entry.wallet}><td>#{entry.rank}</td><td>{walletCell(entry.wallet)}</td><td>{entry.points}</td></tr>)}
              </tbody></table>
            ) : activeLeaderboard === "referral" ? (
              filteredReferrals.length === 0 ? <div className="referral-table-empty"><Users size={30} /><h3>{searchTerm ? "No matching wallet" : "No qualified referrals yet"}</h3><p>{searchTerm ? "Try another wallet prefix or clear your search." : "Qualified referrers will appear here after an invited wallet completes a qualifying prediction."}</p></div> :
              <table className="referral-table"><thead><tr><th>Rank</th><th>Wallet address</th><th>Total referrals</th><th>Points earned</th></tr></thead><tbody>
                {filteredReferrals.map((entry) => <tr key={entry.wallet}><td>#{entry.rank}</td><td>{walletCell(entry.wallet)}</td><td>{entry.referrals}</td><td>{entry.referralPoints}</td></tr>)}
              </tbody></table>
            ) : activeLeaderboard === "points" ? (
              filteredPoints.length === 0 ? <div className="referral-table-empty"><Medal size={30} /><h3>{searchTerm ? "No matching wallet" : "No points earned yet"}</h3><p>{searchTerm ? "Try another wallet prefix or clear your search." : "Wallets appear here after recorded proposals or qualifying trades earn points."}</p></div> :
              <table className="referral-table"><thead><tr><th>Rank</th><th>Wallet address</th><th>Points</th></tr></thead><tbody>
                {filteredPoints.map((entry) => <tr key={entry.wallet}><td>#{entry.rank}</td><td>{walletCell(entry.wallet)}</td><td>{entry.points}</td></tr>)}
              </tbody></table>
            ) : (
              filteredTotals.length === 0 ? <div className="referral-table-empty"><Trophy size={30} /><h3>{searchTerm ? "No matching wallet" : "No leaderboard activity yet"}</h3><p>{searchTerm ? "Try another wallet prefix or clear your search." : "Combined totals will appear once wallets earn points or qualify referrals."}</p></div> :
              <table className="referral-table"><thead><tr><th>Rank</th><th>Wallet address</th><th>Referrals</th><th>Referral points</th><th>Activity points</th><th>Total points</th></tr></thead><tbody>
                {filteredTotals.map((entry) => <tr key={entry.wallet}><td>#{entry.rank}</td><td>{walletCell(entry.wallet)}</td><td>{entry.referrals}</td><td>{entry.referralPoints}</td><td>{entry.activityPoints}</td><td><strong>{entry.totalPoints}</strong></td></tr>)}
              </tbody></table>
            )}
          </div>
        )}
        <div className="referral-table-footer"><ShieldCheck size={16} />Only qualified referrals and verified activity earn points.</div>
      </section>
      <section className="referral-rules-card">
        <div className="referral-rules-heading"><CheckCircle2 size={21} /><h2>Points schedule</h2></div>
        {[
          ["10", "A prediction settles", "When the market settles with a result. A market with stakes on both sides that is cancelled or ends INVALID earns half, without the winning bonus; a market refunded because one side was empty earns nothing. Stake at least 1 unit."],
          ["+50", "Stake size", "Plus 1 point per whole unit staked, up to 50 per market."],
          ["+10", "Being right", "Plus 10 when your side wins."],
          ["+35", "Daily streak", "5 points for each day in a row you predict, up to 35 (7 days)."],
          ["2 + 3", "Quick Rounds", "2 for each round that ends UP or DOWN, plus 3 when you called it right. Stake at least 1 unit. At most 100 a day."],
          ["20", "Refer a participant", "When the invited wallet's first prediction settles."],
          ["50", "Paid market proposal published", "When your proposal goes live on-chain."],
          ["15", "Validator vote", "For each vote that matches the final result."],
          ["×2", "Holder booster", "Hold 100,000+ SHALOM through the past week, or an AssetClaw Genesis 625 NFT, and every point above counts double."],
        ].map(([value, title, text]) => (
          <div className="referral-rule" key={title}>
            <span>{value}</span>
            <div><strong>{title}</strong><p>{text}</p></div>
          </div>
        ))}
        <p className="leaderboard-search-hint">At most 500 points a day per wallet, boosters included. Wallets marked Ambassador are official Asset Oracle ambassadors. Testnet wallets with 5+ settled predictions get the Early Tester badge, kept on mainnet. Testnet points carry over to mainnet as all-time points (not season points). Tiers: Bronze 100, Silver 1,000, Gold 5,000, Diamond 20,000 all-time points.</p>
        <div className="referral-rules-heading"><CheckCircle2 size={21} /><h2>When a referral counts</h2></div>
        <div className="referral-rule">
          <span>01</span>
          <div><strong>The invited wallet connects</strong><p>A referral link may attribute the visit, but a wallet connection alone does not qualify the referral.</p></div>
        </div>
        <div className="referral-rule">
          <span>02</span>
          <div><strong>The invited wallet makes its first qualifying prediction</strong><p>The referral is registered only after the first qualifying prediction is confirmed. Link clicks and wallet connections alone do not count.</p></div>
        </div>
        <div className="referral-rule">
          <span>03</span>
          <div><strong>Anti-abuse checks pass</strong><p>The system rejects self-referrals and flags suspicious repeated activity. IP signals may support abuse detection, but shared networks alone should not automatically disqualify users.</p></div>
        </div>
      </section>

      </>}
      <p className="market-disclaimer">
        Points are not a token or cash payout, and a points balance does not promise one.
      </p>
    </section>
  );
}
