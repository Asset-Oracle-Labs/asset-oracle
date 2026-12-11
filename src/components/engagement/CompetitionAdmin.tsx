import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCompetition, getPredictorBoard, setCompetitionPrizes } from "../../markets/marketApi";
import { serverMessageOrFriendly as friendlyError } from "../../utils/friendlyError";
import { useWalletSigner } from "./useWallet";
import "./engagement.css";
import "../../pages/milestone4Pages.css";

/** Owner: set this week's (or next week's) prizes and see the leaders with full wallets, to pay prizes by hand. */
export default function CompetitionAdmin() {
  const { address, signMessage } = useWalletSigner();
  const queryClient = useQueryClient();
  const competition = useQuery({ queryKey: ["competition"], queryFn: getCompetition });
  const lastWeek = useQuery({ queryKey: ["predictor-board", "week", "", "admin"], queryFn: () => getPredictorBoard("week") });
  const [prizes, setPrizes] = useState("");
  const [sponsor, setSponsor] = useState("");
  const [nextWeek, setNextWeek] = useState(false);
  const [message, setMessage] = useState("");
  async function save() {
    if (!address) return;
    try {
      await setCompetitionPrizes(address, { prizes, sponsor, nextWeek }, signMessage);
      setMessage(nextWeek ? "Saved for next week." : "Saved for this week.");
      await queryClient.invalidateQueries({ queryKey: ["competition"] });
    } catch (error) { setMessage(friendlyError(error, "Couldn't save.")); }
  }
  return (
    <section className="moderation" aria-label="Weekly competition">
      <h2>Weekly competition</h2>
      <p className="m4-note">Most correct predictions in the week (Monday to Sunday, Lagos time) wins. Winners are posted to the admin and social groups on Monday at 09:00. You pay prizes yourself; nothing is paid automatically.</p>
      {competition.data && <p className="m4-note">This week ({competition.data.week}): {competition.data.prizes ?? "no prizes set"}{competition.data.sponsor ? ` · sponsor: ${competition.data.sponsor}` : ""}</p>}
      <label className="competition-field">Prizes (shown to everyone)
        <input value={prizes} maxLength={300} placeholder="1st 50 USDT, 2nd 30 USDT, 3rd 20 USDT" onChange={(event) => setPrizes(event.target.value)} />
      </label>
      <label className="competition-field">Sponsor (optional)
        <input value={sponsor} maxLength={80} placeholder="AssetClaw" onChange={(event) => setSponsor(event.target.value)} />
      </label>
      <label className="track-toggle"><input type="checkbox" checked={nextWeek} onChange={(event) => setNextWeek(event.target.checked)} /> Set for next week instead</label>
      <button type="button" className="primary-button" onClick={() => void save()}>Save prizes</button>
      {message && <p role="status">{message}</p>}
      {lastWeek.data && lastWeek.data.leaderboard.length > 0 && (
        <>
          <h3>Leaders this week (full wallets)</h3>
          <ol className="competition-leaders">
            {lastWeek.data.leaderboard.slice(0, 10).map((row) => <li key={row.wallet}><code>{row.wallet}</code> · {row.wins} of {row.settled}</li>)}
          </ol>
        </>
      )}
    </section>
  );
}
