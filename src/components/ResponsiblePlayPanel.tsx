import { useCallback, useState, type FormEvent } from "react";
import { HeartHandshake, RefreshCw } from "lucide-react";
import { useSignMessage } from "wagmi";
import { getPlayStatus, setPlayLimit, startPlayBreak, type PlayStatus } from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import { FEE_TOKEN_SYMBOL } from "../contracts/assetOracle";
import { breakLengthLabel } from "../utils/responsiblePlay";
import { AGENT_PREFILL_NOTE, readAgentAccount } from "../utils/agentLink";

/**
 * Responsible play for the connected wallet: a daily stake limit, a short break (cool-off) and a long break
 * (self-exclusion). Lowering a limit or taking a break works at once; raising or removing a limit waits 24 hours; a
 * break cannot be ended early. The site checks these before every stake.
 */
export default function ResponsiblePlayPanel({ address }: { address: string }) {
  const { signMessageAsync } = useSignMessage();
  const signMessage = useCallback((message: string) => signMessageAsync({ message }), [signMessageAsync]);
  const [status, setStatus] = useState<PlayStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [agent] = useState(() => readAgentAccount(window.location.search));
  const [limit, setLimit] = useState(agent.limit && agent.limit !== "none" ? agent.limit : "");
  const [confirmBreak, setConfirmBreak] = useState<{ kind: "cool-off" | "exclusion"; days: number } | null>(null);

  async function run(action: () => Promise<PlayStatus>) {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await action();
      setStatus(result);
      if (result.message) setNotice(result.message);
    } catch (err) {
      setError(friendlyError(err, "Your settings could not be loaded."));
    } finally { setBusy(false); }
  }

  const load = () => run(() => getPlayStatus(address, signMessage));

  function saveLimit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = limit.trim() === "" ? null : Math.floor(Number(limit));
    if (value !== null && (!Number.isFinite(value) || value < 1)) { setError("Enter a whole number of 1 or more, or leave it empty to remove the limit."); return; }
    void run(() => setPlayLimit(address, value, signMessage));
  }

  const settings = status?.settings;
  const onBreak = settings?.excludedUntil ?? settings?.coolOffUntil ?? null;
  const date = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

  return (
    <section className="account-record-section responsible-play">
      <h2><HeartHandshake size={20} aria-hidden="true" /> Responsible play</h2>
      {(agent.limit || agent.playBreak) && <p className="stake-disabled-note" role="note">{AGENT_PREFILL_NOTE} {status ? "" : "Press Show my limits. "}{agent.limit === "none"
        ? "Leave the new limit empty and press Remove limit."
        : agent.limit ? "Check the new limit and press Save limit."
          : agent.playBreak ? `Press ${breakLengthLabel(agent.playBreak.days)} under ${agent.playBreak.kind === "exclusion" ? "Self-exclusion" : "Take a break"} and confirm. A break can't be ended early.` : ""}</p>}
      <p>Set your own limits. Lowering a limit or taking a break works at once; raising or removing a limit waits 24 hours; a break can't be ended early. These apply on this site, including to what an AI assistant prepares for you here. The contracts don't know about them, so a transaction sent to a contract from another app isn't stopped.</p>
      {!status ? (
        <button className="secondary-button" type="button" disabled={busy} onClick={() => void load()}>
          <RefreshCw size={16} /> {busy ? "Loading…" : "Show my limits"}
        </button>
      ) : (
        <div className="account-summary-card" style={{ display: "grid", gap: 14 }}>
          {onBreak && <p role="status"><strong>{settings?.excludedUntil ? "Self-excluded" : "On a break"}</strong> until {date(onBreak)}. Staking on this site is paused until then.</p>}
          <div>
            <strong>Daily stake limit:</strong> {settings?.dailyLimit === null ? "none" : `${settings?.dailyLimit} ${FEE_TOKEN_SYMBOL}`}
            {status.stakedToday !== null && settings?.dailyLimit !== null && <> · staked today: {status.stakedToday.toFixed(2)} {FEE_TOKEN_SYMBOL}</>}
            {settings?.pendingLimit && <> · changes to {settings.pendingLimit.value === null ? "no limit" : `${settings.pendingLimit.value} ${FEE_TOKEN_SYMBOL}`} on {date(settings.pendingLimit.from)}</>}
          </div>
          <form onSubmit={saveLimit} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <label htmlFor="play-limit">New daily limit ({FEE_TOKEN_SYMBOL})</label>
            <input id="play-limit" inputMode="numeric" value={limit} onChange={(event) => setLimit(event.target.value.replace(/[^0-9]/g, ""))} placeholder="50" style={{ width: 110 }} />
            <button className="secondary-button" type="submit" disabled={busy}>{limit.trim() === "" ? "Remove limit" : "Save limit"}</button>
          </form>
          <div>
            <strong>Take a break</strong>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              {status.coolOffDays.map((days) => (
                <button key={`c${days}`} className="secondary-button" type="button" disabled={busy} onClick={() => setConfirmBreak({ kind: "cool-off", days })}>{breakLengthLabel(days)}</button>
              ))}
            </div>
          </div>
          <div>
            <strong>Self-exclusion</strong>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              {status.exclusionDays.map((days) => (
                <button key={`e${days}`} className="secondary-button" type="button" disabled={busy} onClick={() => setConfirmBreak({ kind: "exclusion", days })}>{breakLengthLabel(days)}</button>
              ))}
            </div>
          </div>
          {confirmBreak && (
            <div className="wallet-message" role="alertdialog" aria-label="Confirm break">
              <p>{confirmBreak.kind === "cool-off" ? "Take a break" : "Exclude yourself"} for {breakLengthLabel(confirmBreak.days).toLowerCase()}? It can't be ended early. It applies to this wallet on this site; other apps and wallets aren't blocked. Open predictions still settle and pay out as normal.</p>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="primary-button" type="button" disabled={busy} onClick={() => { const chosen = confirmBreak; setConfirmBreak(null); void run(() => startPlayBreak(address, chosen.kind, chosen.days, signMessage)); }}>Yes, start it</button>
                <button className="secondary-button" type="button" onClick={() => setConfirmBreak(null)}>Cancel</button>
              </div>
            </div>
          )}
          <p className="site-note">If betting is causing you harm, talk to someone you trust or a support service in your country.</p>
        </div>
      )}
      {notice && <p className="wallet-message" role="status">{notice}</p>}
      {error && <p className="wallet-message" role="alert">{error}</p>}
    </section>
  );
}
