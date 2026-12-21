import "./referralProfile.css";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import MonthlyReferralBoard from "../components/MonthlyReferralBoard";
import { getAmbassadorWallets, type PersonalReferralStats, type WalletProfile } from "../markets/marketApi";
import { displayName, timeLeft, usernameProblem } from "../utils/profileRules";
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
  username?: string | null;
  referrals: number;
  referralPoints: number;
};

type PointsLeaderboardEntry = {
  rank: number;
  wallet: string;
  username?: string | null;
  points: number;
};

type TotalLeaderboardEntry = {
  rank: number;
  wallet: string;
  username?: string | null;
  referrals: number;
  referralPoints: number;
  activityPoints: number;
  totalPoints: number;
};

type ReferralsPageProps = {
  address?: string;
  /** Team wallets (owner, market creators, validators) do not take part in referrals: who it is. */
  teamRole?: "owner" | "market creator" | "validator" | null;
  personalStats: Pick<PersonalReferralStats, "verifiedReferrals" | "pendingReferrals" | "flaggedReferrals" | "referralPoints" | "totalPoints" | "leaderboardRank" | "rewardsEarned" | "rewardsAvailable" | "referredBy" | "canAddReferrer" | "addReferrerUntil" | "addReferrerClosedReason"> | null;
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
  /** Registers who referred this wallet, with the code typed or taken from a link. */
  onAttributeReferral: (code: string) => void;
  onRetryLeaderboard: () => void;
  /** Username and personal referral code (owner, 21 Dec 2026). */
  profile?: WalletProfile | null;
  /** Saves a new username; resolves to an error to show, or null when saved. */
  onChangeUsername?: (username: string) => Promise<string | null>;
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
  profile = null,
  onChangeUsername,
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
  const walletCell = (wallet: string, username?: string | null) => (
    <span className="leaderboard-wallet" title={username ? undefined : wallet}>
      {displayName(username, shortWallet(wallet))}{wallet.toLowerCase() === address?.toLowerCase() ? " (You)" : ""}
      {isAmbassadorWallet(ambassadors, wallet) && <span className="ambassador-tag" title="Official Asset Oracle ambassador">Ambassador</span>}
    </span>
  );

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const [nameMessage, setNameMessage] = useState("");
  const [referrerDraft, setReferrerDraft] = useState(referralCode.toUpperCase());
  useEffect(() => { if (referralCode) setReferrerDraft(referralCode.toUpperCase()); }, [referralCode]);
  // The signed-in stats name the referrer; the public profile is enough to know whether the box is open.
  const referredBy = personalStats?.referredBy ?? null;
  const referrerKnown = Boolean(referredBy) || Boolean(profile?.referrerSet);
  const canAddReferrer = !referrerKnown && Boolean(personalStats ? personalStats.canAddReferrer : profile?.canAddReferrer);
  const addReferrerLeft = timeLeft(personalStats?.addReferrerUntil ?? profile?.addReferrerUntil);
  const shareText = profile?.referralCode && referralLink
    ? `Join me on Asset Oracle. Connect your wallet and use my code ${profile.referralCode}, or open ${referralLink}`
    : "";
  async function copyText(text: string, done: string) {
    if (!text) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setCopyMessage(done);
    } catch {
      setCopyMessage("Copy unavailable. Select the text to copy.");
    }
  }
  async function submitUsername() {
    if (!onChangeUsername || usernameProblem(nameDraft)) return;
    setNameSaving(true);
    setNameMessage("");
    try {
      const error = await onChangeUsername(nameDraft.trim());
      if (error) setNameMessage(error);
      else { setEditingName(false); setNameMessage("Username saved."); }
    } finally {
      setNameSaving(false);
    }
  }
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
  const searchTerm = walletSearch.trim().toLowerCase().replace(/^@/, "");
  const matches = (entry: { wallet: string; username?: string | null }) =>
    entry.wallet.toLowerCase().includes(searchTerm) || Boolean(entry.username?.toLowerCase().includes(searchTerm));
  const filteredReferrals = leaderboard.filter(matches);
  const filteredPoints = pointsLeaderboard.filter(matches);
  const filteredSeason = seasonLeaderboard.filter(matches);
  const seasonName = new Date(Date.now() + 3_600_000).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
  const filteredTotals = totalLeaderboard.filter(matches);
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
          <small>{personalStats ? "20 points per real user, held 14 days." : teamRole ? "Not available for team wallets." : address ? "20 points per real user, held 14 days." : "Connect your wallet to see your points."}</small>
        </article>
      </div>

      <section className="referral-link-card">
        <div className="referral-link-heading">
          <div className="referral-link-icon"><Link2 size={21} /></div>
          <div>
            <h2>{profile?.referralCode ? "Your code and link" : "Your referral link"}</h2>
            <p>{profile?.referralCode
              ? "Share your code or your link. Anyone who types your code when they connect, or opens your link, counts as your referral."
              : "Create your link once: your wallet asks you to sign a short message (no transaction, no fee). After that it is saved here."}</p>
          </div>
        </div>
        {profile?.username && (
          <div className="referral-username-row">
            <span>Username <strong>{profile.username}</strong></span>
            {!editingName && (
              <button type="button" className="text-action" onClick={() => { setEditingName(true); setNameDraft(profile.username ?? ""); setNameMessage(""); }}>Change</button>
            )}
          </div>
        )}
        {editingName && profile?.username && (
          <form className="referral-username-form" onSubmit={(event) => { event.preventDefault(); void submitUsername(); }}>
            <label htmlFor="referral-username-input">New username</label>
            <div className="referral-link-field">
              <input id="referral-username-input" value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={20} />
              <button className="referral-copy-button" type="submit" disabled={actionLoading || nameSaving || Boolean(usernameProblem(nameDraft))}>{nameSaving ? "Check your wallet…" : "Save"}</button>
            </div>
            <p className="referral-message">{usernameProblem(nameDraft) ?? "You can change your username once every 30 days."} <button type="button" className="text-action" onClick={() => setEditingName(false)}>Cancel</button></p>
          </form>
        )}
        {nameMessage && <p className="referral-message" role="status">{nameMessage}</p>}
        {profile?.referralCode && (
          <div className="referral-code-box">
            <div>
              <span className="referral-code-label">YOUR REFERRAL CODE</span>
              <strong className="referral-code-value">{profile.referralCode}</strong>
            </div>
            <button className="referral-copy-button" type="button" onClick={() => { void copyText(profile.referralCode ?? "", "Code copied."); }}>
              <Copy size={16} /><span>{copyMessage === "Code copied." ? "Copied" : "Copy code"}</span>
            </button>
          </div>
        )}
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
        {profile?.referralCode && referralLink && (
          <div className="referral-share-text">
            <p>“{shareText}”</p>
            <button type="button" className="text-action" onClick={() => { void copyText(shareText, "Message copied."); }}>{copyMessage === "Message copied." ? "Copied" : "Copy this message to share"}</button>
          </div>
        )}
        {copyMessage && copyMessage !== "Referral link copied." && copyMessage !== "Code copied." && copyMessage !== "Message copied." && <p className="referral-message" role="status">{copyMessage}</p>}
      </section>
      {address && !teamRole && (profile || personalStats) && (
        <section className="referral-link-card">
          <div className="referral-link-heading">
            <div className="referral-link-icon"><Users size={21} /></div>
            <div>
              <h2>Who referred you?</h2>
              <p>{referrerKnown
                ? "You joined through someone's code or link. Once you've made 3 predictions on 3 different days, you get 50 bonus points and they get 20."
                : canAddReferrer
                  ? `Missed it when you connected? Type the code of the person who invited you. You can add it until your first prediction, or 7 days after joining${addReferrerLeft ? ` (${addReferrerLeft})` : ""}.`
                  : personalStats?.addReferrerClosedReason ?? "Adding who referred you has closed for this wallet, because it has already predicted or joined more than 7 days ago."}</p>
            </div>
          </div>
          {referredBy && (
            <p className="referral-referred-by"><CheckCircle2 size={16} aria-hidden="true" /> <strong>{referredBy.username || shortWallet(referredBy.wallet)}</strong>{referredBy.code ? ` · code ${referredBy.code}` : ""}. This can't be changed.</p>
          )}
          {canAddReferrer && (
            <form onSubmit={(event) => { event.preventDefault(); if (referrerDraft.trim()) onAttributeReferral(referrerDraft.trim()); }}>
              <label htmlFor="referrer-code-input" className="referral-input-label">Their referral code</label>
              <div className="referral-link-field">
                <input id="referrer-code-input" value={referrerDraft} onChange={(event) => setReferrerDraft(event.target.value.toUpperCase())} placeholder="e.g. CHIDI" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={64} />
                <button className="referral-copy-button" type="submit" disabled={!address || actionLoading || !referrerDraft.trim()}>
                  <Link2 size={16} /><span>{actionLoading ? "Working…" : "Add referrer"}</span>
                </button>
              </div>
            </form>
          )}
          {message && <p className="referral-message" role="status">{message}</p>}
        </section>
      )}
      {(!address || teamRole || !(profile || personalStats)) && message && <p className="referral-message" role="status">{message}</p>}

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
          <span className="leaderboard-search-label">Find a name or wallet</span>
          <input
            type="search"
            value={walletSearch}
            onChange={(event) => setWalletSearch(event.target.value)}
            placeholder="Type a username or the start of a wallet address"
            aria-label="Search leaderboard by username or wallet address"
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
              <table className="referral-table"><thead><tr><th>Rank</th><th>Name</th><th>Points in {seasonName}</th></tr></thead><tbody>
                {filteredSeason.map((entry) => <tr key={entry.wallet}><td>#{entry.rank}</td><td>{walletCell(entry.wallet, entry.username)}</td><td>{entry.points}</td></tr>)}
              </tbody></table>
            ) : activeLeaderboard === "referral" ? (
              filteredReferrals.length === 0 ? <div className="referral-table-empty"><Users size={30} /><h3>{searchTerm ? "No matching wallet" : "No qualified referrals yet"}</h3><p>{searchTerm ? "Try another wallet prefix or clear your search." : "Qualified referrers will appear here after an invited wallet completes a qualifying prediction."}</p></div> :
              <table className="referral-table"><thead><tr><th>Rank</th><th>Name</th><th>Total referrals</th><th>Points earned</th></tr></thead><tbody>
                {filteredReferrals.map((entry) => <tr key={entry.wallet}><td>#{entry.rank}</td><td>{walletCell(entry.wallet, entry.username)}</td><td>{entry.referrals}</td><td>{entry.referralPoints}</td></tr>)}
              </tbody></table>
            ) : activeLeaderboard === "points" ? (
              filteredPoints.length === 0 ? <div className="referral-table-empty"><Medal size={30} /><h3>{searchTerm ? "No matching wallet" : "No points earned yet"}</h3><p>{searchTerm ? "Try another wallet prefix or clear your search." : "Wallets appear here after recorded proposals or qualifying trades earn points."}</p></div> :
              <table className="referral-table"><thead><tr><th>Rank</th><th>Name</th><th>Points</th></tr></thead><tbody>
                {filteredPoints.map((entry) => <tr key={entry.wallet}><td>#{entry.rank}</td><td>{walletCell(entry.wallet, entry.username)}</td><td>{entry.points}</td></tr>)}
              </tbody></table>
            ) : (
              filteredTotals.length === 0 ? <div className="referral-table-empty"><Trophy size={30} /><h3>{searchTerm ? "No matching wallet" : "No leaderboard activity yet"}</h3><p>{searchTerm ? "Try another wallet prefix or clear your search." : "Combined totals will appear once wallets earn points or qualify referrals."}</p></div> :
              <table className="referral-table"><thead><tr><th>Rank</th><th>Name</th><th>Referrals</th><th>Referral points</th><th>Activity points</th><th>Total points</th></tr></thead><tbody>
                {filteredTotals.map((entry) => <tr key={entry.wallet}><td>#{entry.rank}</td><td>{walletCell(entry.wallet, entry.username)}</td><td>{entry.referrals}</td><td>{entry.referralPoints}</td><td>{entry.activityPoints}</td><td><strong>{entry.totalPoints}</strong></td></tr>)}
              </tbody></table>
            )}
          </div>
        )}
        <div className="referral-table-footer"><ShieldCheck size={16} />Only qualified referrals and verified activity earn points.</div>
      </section>
      <MonthlyReferralBoard />
      <section className="referral-rules-card">
        <div className="referral-rules-heading"><CheckCircle2 size={21} /><h2>Points schedule</h2></div>
        {[
          ["10", "A prediction settles", "When the market settles with a result. A market with stakes on both sides that is cancelled or ends INVALID earns half, without the winning bonus; a market refunded because one side was empty earns nothing. Stake at least 1 unit."],
          ["+50", "Stake size", "Plus 1 point per whole unit staked, up to 50 per market."],
          ["+10", "Being right", "Plus 10 when your side wins."],
          ["+35", "Daily streak", "5 points for each day in a row you predict, up to 35 (7 days)."],
          ["2 + 3", "Quick Rounds", "2 for each round that ends UP or DOWN, plus 3 when you called it right. Stake at least 1 unit. At most 100 a day."],
          ["20", "Refer a real user", "When the person you invited has made 3 predictions on 3 different days. Held for 14 days, and cancelled if the referral is flagged."],
          ["+10", "Referral's 10th prediction", "When a real user you referred makes their 10th prediction."],
          ["50", "Join with a code", "For the new user, once they've made 3 predictions on 3 different days."],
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
          <div><strong>The invited wallet becomes a real user</strong><p>It counts once it has made 3 predictions on 3 different days. Link clicks and wallet connections alone do not count. Each wallet can have only one referrer, and it can't be changed.</p></div>
        </div>
        <div className="referral-rule">
          <span>03</span>
          <div><strong>Anti-abuse checks pass</strong><p>Self-referrals and your own linked wallets don't count. Shared networks are flagged for review. Wallets funded from the referrer's own wallet are flagged, and an ambassador who does this is removed and loses all points.</p></div>
        </div>
      </section>

      </>}
      <p className="market-disclaimer">
        Points are not a token or cash payout, and a points balance does not promise one.
      </p>
    </section>
  );
}
