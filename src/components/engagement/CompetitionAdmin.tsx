import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { approveCompetitionWinners, getCompetition, getCompetitionReview, setCompetitionPrizes, type CompetitionReview } from "../../markets/marketApi";
import { serverMessageOrFriendly as friendlyError } from "../../utils/friendlyError";
import { useWalletSigner } from "./useWallet";
import "./engagement.css";
import "../../pages/milestone4Pages.css";

/**
 * Owner: set this week's (or next week's) prizes, and check and approve last week's winners before paying them by
 * hand (deep audit D3). Winners go to the social group only after approval.
 */
export default function CompetitionAdmin() {
  const { address, signMessage } = useWalletSigner();
  const queryClient = useQueryClient();
  const competition = useQuery({ queryKey: ["competition"], queryFn: getCompetition });
  const [review, setReview] = useState<CompetitionReview | null>(null);
  const [keep, setKeep] = useState<Record<string, boolean>>({});
  const [reviewMessage, setReviewMessage] = useState("");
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
  async function loadReview() {
    if (!address) return;
    try {
      const next = await getCompetitionReview(address, signMessage);
      setReview(next);
      const approved = new Set(next.approval?.winners ?? []);
      setKeep(Object.fromEntries(next.top.map((row) => [row.wallet, next.approval ? approved.has(row.wallet) : row.flags.length === 0])));
      setReviewMessage("");
    } catch (error) { setReviewMessage(friendlyError(error, "Couldn't load last week.")); }
  }
  async function approve() {
    if (!address || !review) return;
    const winners = review.top.filter((row) => keep[row.wallet]).map((row) => row.wallet);
    try {
      const result = await approveCompetitionWinners(address, winners, signMessage);
      setReviewMessage(result.posted ? "Approved and posted to the social group." : "Approved. The winners post goes to the social group shortly.");
      await loadReview();
    } catch (error) { setReviewMessage(friendlyError(error, "Couldn't approve.")); }
  }
  return (
    <section className="moderation" aria-label="Weekly competition">
      <h2>Weekly competition</h2>
      <p className="m4-note">Best win rate in the week (Monday to Sunday, Lagos time) wins, with a minimum number of settled predictions. On Monday at 09:00 the admin group gets last week's top 10 to check. Winners go to the social group only after you approve them below. You pay prizes yourself; nothing is paid automatically.</p>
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
      <h3>Last week's winners</h3>
      <button type="button" className="primary-button" onClick={() => void loadReview()}>Check last week</button>
      {review && review.top.length === 0 && <p className="m4-note">Nobody had {review.minimumSettled} settled predictions in the week of {review.week}.</p>}
      {review && review.top.length > 0 && (
        <>
          <p className="m4-note">Week of {review.week}, at least {review.minimumSettled} settled predictions. A warning means the wallet often took the opposite side of another wallet, which can be one person with two wallets. Untick a wallet to leave it out.{review.approval ? ` Approved${review.approval.approvedAt ? ` on ${new Date(review.approval.approvedAt).toLocaleString()}` : ""}.` : ""}</p>
          <ol className="competition-leaders">
            {review.top.map((row) => (
              <li key={row.wallet}>
                <label className="track-toggle">
                  <input type="checkbox" checked={Boolean(keep[row.wallet])} onChange={(event) => setKeep((current) => ({ ...current, [row.wallet]: event.target.checked }))} />
                  <code>{row.wallet}</code> · {row.winRate}% ({row.wins} of {row.settled})
                </label>
                {row.flags.map((flag) => <p key={flag.other} className="m4-note" role="note">Warning: took the other side of <code>{flag.other}</code> on {flag.opposite} of {flag.shared} shared markets.</p>)}
              </li>
            ))}
          </ol>
          <button type="button" className="primary-button" onClick={() => void approve()}>{review.approval ? "Update approved winners" : "Approve winners"}</button>
        </>
      )}
      {reviewMessage && <p role="status">{reviewMessage}</p>}
    </section>
  );
}
