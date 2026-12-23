import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Trophy } from "lucide-react";
import { getAmbassadorWallets, getPointsBoard, type BoardCategory, type BoardPeriod, type PointsBoardRow } from "../markets/marketApi";
import { ambassadorSet, isAmbassadorWallet, shortWallet } from "../utils/ambassadors";
import { displayName } from "../utils/profileRules";
import { moveLabel } from "../utils/portfolioStats";
import { BOARD_CATEGORY_TABS, BOARD_PERIOD_TABS } from "../content/leaderboard";
import MedalIcon, { type MedalTier } from "../components/MedalIcon";
import WalletAvatar from "../components/WalletAvatar";
import { boardRowsWithYou } from "../utils/portfolioStats";
import "./leaderboardPage.css";

/**
 * The Leaderboard (owner, 22 Dec 2026, approved from the preview): This week, This season and All time; a category
 * filter (All, Referral, On-chain); your own row marked You in its place, or pinned on top when you are outside the list (owner, 22 Dec 2026);
 * drawn gold, silver and bronze medals for the top 3; arrows for places moved since a week ago;
 * and Last week and Total points columns.
 */
export default function LeaderboardPage({ address, onBack }: { address?: string; onBack: () => void }) {
  const [period, setPeriod] = useState<BoardPeriod>("week");
  const [category, setCategory] = useState<BoardCategory>("all");
  const board = useQuery({
    queryKey: ["points-board", period, category, (address ?? "").toLowerCase()],
    queryFn: () => getPointsBoard(period, category, address),
    staleTime: 60_000,
    retry: 1,
  });
  const ambassadorsQuery = useQuery({ queryKey: ["ambassador-wallets"], queryFn: getAmbassadorWallets, staleTime: 60_000, retry: 1 });
  const ambassadors = ambassadorSet(ambassadorsQuery.data?.wallets);
  const rows = board.data?.leaderboard ?? [];
  const you = board.data?.you ?? null;
  const { pinned, inList } = boardRowsWithYou(rows, you);
  const totalLabel = period === "week" ? "This week" : period === "season" ? "This season" : "Total points";

  const row = (item: PointsBoardRow, mine: boolean) => {
    const move = moveLabel(item.move);
    const medal = item.rank >= 1 && item.rank <= 3 ? (["gold", "silver", "bronze"] as MedalTier[])[item.rank - 1] : null;
    const name = displayName(item.username, shortWallet(item.wallet));
    return (
      <li key={(mine ? "you:" : "") + item.wallet} className={mine ? "board-row is-you" : "board-row"}>
        {medal ? <span className="board-medal"><MedalIcon tier={medal} place={item.rank} size={30} /></span> : <span className="board-rank">{item.rank}</span>}
        <WalletAvatar wallet={item.wallet} name={name} className="board-avatar" />
        <span className="board-who">
          <strong title={item.username ? undefined : item.wallet}>{name}{mine && <em> You</em>}</strong>
          <span className="board-sub">
            <span className={`board-move is-${move.tone}`} aria-label={move.tone === "up" ? `Up ${item.move} places` : move.tone === "down" ? `Down ${-(item.move ?? 0)} places` : move.tone === "new" ? "New this week" : "No change"}>{move.text}</span>
            {isAmbassadorWallet(ambassadors, item.wallet) && <span className="ambassador-tag">Ambassador</span>}
          </span>
        </span>
        <span className="board-num board-week">{item.lastWeek.toLocaleString()}</span>
        <span className="board-num board-total">{item.total.toLocaleString()}</span>
      </li>
    );
  };

  return (
    <section className="page-section board-page">
      <div className="board-head">
        <button type="button" className="board-back" aria-label="Back" onClick={onBack}><ArrowLeft size={18} /></button>
        <h1>Leaderboard</h1>
      </div>

      <div className="board-periods" role="tablist" aria-label="Leaderboard period">
        {BOARD_PERIOD_TABS.map((tab) => (
          <button key={tab.key} type="button" role="tab" aria-selected={period === tab.key} className={period === tab.key ? "is-on" : ""} onClick={() => setPeriod(tab.key)}>{tab.label}</button>
        ))}
      </div>
      <div className="board-cats" aria-label="Category">
        {BOARD_CATEGORY_TABS.map((tab) => (
          <button key={tab.key} type="button" aria-pressed={category === tab.key} className={category === tab.key ? "is-on" : ""} onClick={() => setCategory(tab.key)}>{tab.label}</button>
        ))}
      </div>

      <div className="board-columns" aria-hidden="true"><span>Predictor</span><span>Last week</span><span>{totalLabel}</span></div>

      {board.isLoading ? <div className="board-empty" role="status">Loading the leaderboard…</div>
        : board.isError ? <div className="board-empty" role="alert"><Trophy size={26} /><p>The leaderboard didn't load.</p><button type="button" className="text-action" onClick={() => void board.refetch()}>Try again</button></div>
        : (
          <ol className="board-list">
            {pinned && row(pinned, true)}
            {rows.length === 0
              ? <li className="board-empty"><Trophy size={26} /><p>{category === "referral" ? "No referral points yet for this period." : category === "onchain" ? "No on-chain points yet for this period." : "No points yet for this period."}</p></li>
              : rows.map((item) => row(item, inList && item.wallet.toLowerCase() === you?.wallet.toLowerCase()))}
          </ol>
        )}

      <p className="board-note">
        Arrows show places gained or lost since a week ago; New means no points then. Weeks start Monday, Lagos time, and a season is a calendar month. {category === "referral" ? "Referral counts only referral points. " : category === "onchain" ? "On-chain counts points from predictions, streaks, Quick Rounds, votes and proposals, without referral points. " : "All is referral and on-chain points together. "}Tiers: Bronze 100, Silver 1,000, Gold 5,000, Diamond 20,000 all-time points.
      </p>
    </section>
  );
}
