import "./engagement.css";
import "../../pages/milestone4Pages.css";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { getCompetition, getPredictorBoard } from "../../markets/marketApi";
import BrandedSelect from "../BrandedSelect";
import { NETWORK } from "../../config/network";

const CATEGORIES = ["Digital Assets", "Sports", "Economics", "Regional", "RWA"] as const;
const shortAddress = (wallet: string) => `${wallet.slice(0, 6)}…${wallet.slice(-4)}`;
/** Just the username once the wallet has one, with no @ and no address (owner, 21 Dec 2026); else the short address. */
const short = (wallet: string, username?: string | null) => username || shortAddress(wallet);
function left(iso: string, now: number): string {
  const ms = Date.parse(iso) - now;
  if (ms <= 0) return "ending now";
  const hours = Math.floor(ms / 3_600_000);
  return hours >= 24 ? `${Math.floor(hours / 24)} d ${hours % 24} h left` : `${hours} h ${Math.floor((ms % 3_600_000) / 60_000)} min left`;
}

/** Milestone 5: top predictors this week (the weekly competition) or all time, overall or by category. */
export default function PredictorBoards({ address }: { address?: string }) {
  const [period, setPeriod] = useState<"week" | "all">("week");
  const [category, setCategory] = useState("");
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(timer); }, []);
  const board = useQuery({ queryKey: ["predictor-board", period, category], queryFn: () => getPredictorBoard(period, category || undefined), staleTime: 60_000 });
  const competition = useQuery({ queryKey: ["competition"], queryFn: getCompetition, staleTime: 60_000 });
  const rows = board.data?.leaderboard ?? [];
  return (
    <section className="predictor-boards">
      {competition.data && (
        <div className="competition-banner">
          <Trophy size={20} aria-hidden="true" />
          <div>
            <strong>Weekly prediction competition</strong>
            <p>Best win rate this week wins, with at least {competition.data.minimumSettled ?? 10} settled predictions{!NETWORK.isTestnet && competition.data.prizes ? `: ${competition.data.prizes}` : "."}{!NETWORK.isTestnet && competition.data.sponsor ? ` Sponsored by ${competition.data.sponsor}.` : ""}{NETWORK.isTestnet ? "" : " The owner checks the top 10 before prizes are paid."}</p>
            {competition.data.top.length > 0 && (
              <p className="competition-left">Leading now: {competition.data.top.slice(0, 3).map((row) => `${short(row.wallet, row.username)} ${row.winRate}% (${row.wins} of ${row.settled})`).join(" · ")}</p>
            )}
            <p className="competition-left">{left(competition.data.endsAt, now)} · ends Sunday midnight, Lagos time</p>
          </div>
        </div>
      )}
      <div className="predictor-controls">
        <div className="predictor-period" role="group" aria-label="Period">
          <button type="button" className={period === "week" ? "active" : ""} aria-pressed={period === "week"} onClick={() => setPeriod("week")}>This week</button>
          <button type="button" className={period === "all" ? "active" : ""} aria-pressed={period === "all"} onClick={() => setPeriod("all")}>All time</button>
        </div>
        <BrandedSelect ariaLabel="Category" value={category} onChange={setCategory}
          options={[{ value: "", label: "All categories" }, ...CATEGORIES.map((value) => ({ value, label: value === "RWA" ? "RWA" : value }))]} />
      </div>
      <p className="m4-note">Ranked by correct predictions, then win rate. At least {board.data?.minimumSettled ?? 3} settled results to appear. Team wallets don't take part.</p>
      {board.isLoading && <p className="m4-note">Loading…</p>}
      {board.data && rows.length === 0 && <div className="empty-state"><h3>No one yet</h3><p>Predictions appear here once their markets settle.</p></div>}
      {rows.length > 0 && (
        <ol className="predictor-list">
          {rows.map((row) => (
            <li key={row.wallet} className={address && row.wallet === address.toLowerCase() ? "mine" : ""}>
              <span className="predictor-rank">{row.rank}</span>
              <a href={`/stats?wallet=${row.wallet}`} title={row.username ? undefined : row.wallet}>{short(row.wallet, row.username)}</a>
              <span className="predictor-score"><strong>{row.wins}</strong> of {row.settled} · {row.winRate}%</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
