import { useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import {
  addAmbassador, getAmbassadorAdmin, getAmbassadorReferred, removeAmbassador, setAmbassadorBoost,
  type AmbassadorRow, type ReferredUser,
} from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import { boostInput, shortWallet } from "../utils/ambassadors";
import AmbassadorProgrammeAdmin from "./AmbassadorProgrammeAdmin";

type Sign = (message: string) => Promise<string>;

/**
 * Owner: pick ambassadors, set their points boost, and see the users each one brought (owner's request, 21 Dec 2026).
 * Adding a wallet switches on its Ambassador tag on the leaderboards and its badge on the stats page; removing it
 * switches both off and stops the boost. Points earned stay.
 */
export default function AmbassadorsPanel({ address, signMessage }: { address: string; signMessage: Sign }) {
  const [rows, setRows] = useState<AmbassadorRow[] | null>(null);
  const [boost, setBoost] = useState("0");
  const [savedBoost, setSavedBoost] = useState(0);
  const [wallet, setWallet] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState<{ wallet: string; referred: ReferredUser[] } | null>(null);

  async function load() {
    setError("");
    try {
      const data = await getAmbassadorAdmin(address, signMessage);
      setRows(data.ambassadors);
      setBoost(String(data.boostPercent));
      setSavedBoost(data.boostPercent);
    } catch (err) {
      setError(friendlyError(err, "The ambassadors could not be loaded."));
    }
  }

  useEffect(() => { void load(); }, [address]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(action: () => Promise<unknown>, done: string, fallback: string) {
    setBusy(true); setNotice(""); setError("");
    try {
      await action();
      setNotice(done);
      await load();
    } catch (err) {
      setError(friendlyError(err, fallback));
    } finally { setBusy(false); }
  }

  async function showReferred(target: string) {
    if (open?.wallet === target) { setOpen(null); return; }
    setError("");
    try {
      setOpen(await getAmbassadorReferred(address, signMessage, target));
    } catch (err) {
      setError(friendlyError(err, "That ambassador's users could not be loaded."));
    }
  }

  const boostValue = boostInput(boost);
  const field = { minHeight: 42, padding: "0 10px", borderRadius: 10, font: "inherit" } as const;
  return (
    <section className="account-record-section ambassadors-panel">
      <h2><Megaphone size={20} aria-hidden="true" /> Ambassadors</h2>
      <AmbassadorProgrammeAdmin address={address} signMessage={signMessage} onChanged={() => void load()} />
      <h3>All ambassadors</h3>
      <p>Approving an application adds the wallet here with a 30-day trial. You can still add a wallet by hand; it starts the same trial. Adding a wallet shows the Ambassador tag beside it on the leaderboards and an Ambassador badge on its stats page. Team wallets can't be ambassadors. Removing a wallet takes the tag and the boost away; points already earned stay.</p>

      <div className="ambassadors-form">
        <input style={field} placeholder="Wallet (0x…)" value={wallet} onChange={(event) => setWallet(event.target.value)} aria-label="Ambassador wallet" />
        <input style={field} placeholder="Note, e.g. @handle on X (only you see it)" maxLength={40} value={label} onChange={(event) => setLabel(event.target.value)} aria-label="Note" />
        <button className="primary-button" type="button" disabled={busy || !/^0x[0-9a-fA-F]{40}$/.test(wallet.trim())}
          onClick={() => void run(async () => { await addAmbassador(address, signMessage, { wallet: wallet.trim(), label }); setWallet(""); setLabel(""); }, "Ambassador added. The tag shows within a minute.", "The ambassador could not be added.")}>
          {busy ? "Saving…" : "Add ambassador"}
        </button>
      </div>

      <div className="ambassadors-boost">
        <label htmlFor="ambassador-boost">Points boost for ambassadors (%)</label>
        <input id="ambassador-boost" style={{ ...field, width: 90 }} inputMode="numeric" value={boost} onChange={(event) => setBoost(event.target.value.replace(/[^0-9]/g, ""))} />
        <button className="secondary-button" type="button" disabled={busy || boostValue === null || boostValue === savedBoost}
          onClick={() => void run(() => setAmbassadorBoost(address, signMessage, boostValue ?? 0), boostValue ? `Boost set to ${boostValue}%. It applies to points earned from now on.` : "Boost switched off.", "The boost could not be saved.")}>
          Save boost
        </button>
        <small>0 is off. Ambassadors get this much extra on each points award they earn from now on, still within 500 points a day.</small>
      </div>

      {notice && <p className="wallet-message" role="status">{notice}</p>}
      {error && <p className="wallet-message" role="alert">{error}</p>}

      {rows === null ? <p className="m4-note">Loading ambassadors…</p> : rows.length === 0 ? <p className="m4-note">No ambassadors yet. Add the first wallet above.</p> : (
        <div className="referral-table-wrap">
          <table className="referral-table ambassadors-table">
            <thead>
              <tr><th>Ambassador</th><th title="Verified referrals: first prediction confirmed">Verified</th><th>This month</th><th title="Verified referrals with a prediction in the last 30 days">Active (30 days)</th><th>Pending</th><th>Flagged</th><th>Season points</th><th>Boost points</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.wallet}>
                  <td>
                    <span className="leaderboard-wallet">{shortWallet(row.wallet)}<span className="ambassador-tag">Ambassador</span></span>
                    {row.label && <small className="ambassadors-note">{row.label}</small>}
                  </td>
                  <td>{row.verifiedReferrals}</td>
                  <td>{row.verifiedThisMonth}</td>
                  <td><strong>{row.activeReferred}</strong></td>
                  <td>{row.pendingReferrals}</td>
                  <td>{row.flaggedReferrals}</td>
                  <td>{row.seasonPoints.toLocaleString()}</td>
                  <td>{row.boostPoints.toLocaleString()}</td>
                  <td className="ambassadors-actions">
                    <button className="secondary-button" type="button" onClick={() => void showReferred(row.wallet)}>{open?.wallet === row.wallet ? "Hide users" : "Users"}</button>
                    <button className="secondary-button" type="button" disabled={busy}
                      onClick={() => { if (window.confirm(`Remove ${shortWallet(row.wallet)} as an ambassador? The tag and boost stop; points earned stay.`)) void run(() => removeAmbassador(address, signMessage, row.wallet), "Ambassador removed.", "The ambassador could not be removed."); }}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="ambassadors-referred">
          <h3>Users brought by {shortWallet(open.wallet)}</h3>
          {open.referred.length === 0 ? <p className="m4-note">No one has joined through this ambassador's link yet.</p> : (
            <div className="referral-table-wrap">
              <table className="referral-table">
                <thead><tr><th>Wallet</th><th>Status</th><th>Joined</th><th>Last prediction</th><th>Active</th></tr></thead>
                <tbody>
                  {open.referred.map((user) => (
                    <tr key={user.wallet}>
                      <td>{shortWallet(user.wallet)}</td>
                      <td>{user.status === "QUALIFIED" ? "Verified" : user.status === "FLAGGED" ? "Flagged (shared IP)" : "Waiting for first prediction"}</td>
                      <td>{new Date(user.joinedAt).toLocaleDateString()}</td>
                      <td>{user.lastPredictionAt ? new Date(user.lastPredictionAt).toLocaleDateString() : "None yet"}</td>
                      <td>{user.active ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
