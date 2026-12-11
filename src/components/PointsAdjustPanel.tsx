import { useState } from "react";
import { Award } from "lucide-react";
import { adjustWalletPoints } from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";

/** Owner: add or remove a wallet's points (for abuse), with a reason that is kept with the change. */
export default function PointsAdjustPanel({ address, signMessage }: { address: string; signMessage: (message: string) => Promise<string> }) {
  const [wallet, setWallet] = useState("");
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true); setNotice(""); setError("");
    try {
      const result = await adjustWalletPoints(address, signMessage, { wallet: wallet.trim(), points: Number(points), reason });
      setNotice(`Done. ${result.summary.wallet.slice(0, 8)}… now has ${result.summary.allTime.toLocaleString()} points (${result.summary.tier ?? "no tier"}).`);
      setPoints(""); setReason("");
    } catch (err) {
      setError(friendlyError(err, "The points could not be changed."));
    } finally { setBusy(false); }
  }

  const field = { minHeight: 42, padding: "0 10px", borderRadius: 10, font: "inherit" } as const;
  return (
    <section className="account-record-section">
      <h2><Award size={20} aria-hidden="true" /> Points</h2>
      <p>Points come by themselves when markets settle, from referrals and validator votes, with ×2 for SHALOM and Genesis 625 holders and at most 500 a day. Use this only to correct abuse: a negative number removes points.</p>
      <div style={{ display: "grid", gap: 8, maxWidth: 520 }}>
        <input style={field} placeholder="Wallet (0x…)" value={wallet} onChange={(event) => setWallet(event.target.value)} aria-label="Wallet" />
        <input style={field} placeholder="Points, e.g. -200" inputMode="numeric" value={points} onChange={(event) => setPoints(event.target.value.replace(/[^0-9-]/g, ""))} aria-label="Points" />
        <input style={field} placeholder="Reason (kept with the change)" value={reason} onChange={(event) => setReason(event.target.value)} aria-label="Reason" />
        <button className="primary-button" type="button" disabled={busy || !wallet || !points || !reason} onClick={() => void submit()}>{busy ? "Saving…" : "Change points"}</button>
      </div>
      {notice && <p className="wallet-message" role="status">{notice}</p>}
      {error && <p className="wallet-message" role="alert">{error}</p>}
    </section>
  );
}
