import "./engagement.css";
import "../../pages/milestone4Pages.css";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { getPractice, placePractice, topUpPractice } from "../../markets/marketApi";
import { serverMessageOrFriendly as friendlyError } from "../../utils/friendlyError";
import { useWalletSigner } from "./useWallet";
import { AGENT_PREFILL_NOTE, readAgentAccount } from "../../utils/agentLink";
import { useViewOnlyWallet } from "../../ui/viewOnlyWallet";

/** Milestone 5 free-to-play: predict with practice points (no money) at the crowd's odds right now. */
export default function PracticePanel({ marketId, closed }: { marketId: string; closed: boolean }) {
  const { address, signMessage } = useWalletSigner();
  const queryClient = useQueryClient();
  const practice = useQuery({ queryKey: ["practice", address?.toLowerCase()], queryFn: () => getPractice(address!), enabled: Boolean(address) });
  const [agentPick] = useState(() => readAgentAccount(window.location.search).practice);
  const [yes, setYes] = useState(agentPick?.yesSide ?? true);
  const [amount, setAmount] = useState(agentPick?.points ?? "100");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(agentPick !== null);
  // The Support admin wallet only looks at markets, so it makes no practice picks either.
  const viewOnly = useViewOnlyWallet();
  if (!address || viewOnly) return null;
  const mine = practice.data?.recent.find((pick) => pick.marketId === marketId);
  const balance = practice.data?.balance ?? 0;

  async function place() {
    if (!address) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await placePractice(address, marketId, yes, Number(amount), signMessage);
      setMessage(`Practice pick placed at ${result.odds}% odds. If right, you get ${result.potentialPayout.toLocaleString()} practice points.`);
      await queryClient.invalidateQueries({ queryKey: ["practice", address.toLowerCase()] });
    } catch (error) {
      setMessage(friendlyError(error, "Couldn't place your practice pick."));
    } finally {
      setBusy(false);
    }
  }
  async function topUp() {
    if (!address) return;
    try {
      await topUpPractice(address, signMessage);
      await queryClient.invalidateQueries({ queryKey: ["practice", address.toLowerCase()] });
    } catch (error) {
      setMessage(friendlyError(error, "Couldn't top up."));
    }
  }

  return (
    <section className="practice-panel" aria-label="Practice mode">
      <button type="button" className="practice-toggle" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <GraduationCap size={17} aria-hidden="true" /> Practice for free {practice.data ? `· ${balance.toLocaleString()} practice points` : ""}
      </button>
      {open && (
        <div className="practice-body">
          {agentPick && !mine && !closed && <p className="stake-disabled-note" role="note">{AGENT_PREFILL_NOTE} Press Practice {yes ? "YES" : "NO"}.</p>}
          <p className="practice-note">Practice points aren't money and can't be withdrawn. Learn how it works, then predict for real when you're ready.</p>
          {mine ? (
            <p className="practice-note"><strong>Your practice pick:</strong> {mine.side} with {mine.amount} points at {mine.oddsPercent}% odds{mine.payout !== null ? ` · ${mine.payout > 0 ? `won ${mine.payout}` : "lost"}` : ""}.</p>
          ) : closed ? (
            <p className="practice-note">This market has closed for practice picks.</p>
          ) : (
            <>
              <div className="practice-sides" role="group" aria-label="Practice side">
                <button type="button" className={yes ? "active" : ""} aria-pressed={yes} onClick={() => setYes(true)}>YES</button>
                <button type="button" className={!yes ? "active" : ""} aria-pressed={!yes} onClick={() => setYes(false)}>NO</button>
              </div>
              <label className="practice-amount">Practice points (up to 500)
                <input type="number" inputMode="numeric" min={1} max={500} value={amount} onChange={(event) => setAmount(event.target.value)} />
              </label>
              <button type="button" className="primary-button" disabled={busy || !Number.isInteger(Number(amount)) || Number(amount) < 1} onClick={() => void place()}>{busy ? "Placing…" : `Practice ${yes ? "YES" : "NO"}`}</button>
            </>
          )}
          {practice.data?.canTopUp && <button type="button" className="text-action" onClick={() => void topUp()}>Top up to 1,000 practice points</button>}
          {message && <p className="wallet-message" role="status">{message}</p>}
        </div>
      )}
    </section>
  );
}
