import { useState } from "react";
import { Gift, RefreshCw } from "lucide-react";
import { getHolderBonusOverview, type HolderBonusOverview } from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import { FEE_TOKEN_SYMBOL } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";

const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;

/** Owner view of the holder bonus: the bonus wallet, this month's refunds against the cap, and the latest refunds. */
export default function HolderBonusAdminPanel({ address, signMessage }: { address: string; signMessage: (message: string) => Promise<string> }) {
  const [data, setData] = useState<HolderBonusOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setBusy(true); setError("");
    try { setData(await getHolderBonusOverview(address, signMessage)); }
    catch (err) { setError(friendlyError(err, "The holder bonus could not be loaded.")); }
    finally { setBusy(false); }
  }

  const money = (value: string | null) => (value === null ? "—" : `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${FEE_TOKEN_SYMBOL}`);

  return (
    <section className="account-record-section">
      <h2><Gift size={20} aria-hidden="true" /> Holder bonus</h2>
      <p>SHALOM and AssetClaw Genesis 625 NFT holders get the trading fee back on their first predictions. The bot pays refunds once a week from the bonus wallet, within the monthly cap.</p>
      <button className="secondary-button" type="button" disabled={busy} onClick={() => void load()}>
        <RefreshCw size={16} /> {busy ? "Loading…" : data ? "Refresh" : "Show holder bonus"}
      </button>
      {error && <p className="wallet-message" role="alert">{error}</p>}
      {data && !data.enabled && <p role="status">Off. Add HOLDER_BONUS_PRIVATE_KEY (a separate wallet holding {FEE_TOKEN_SYMBOL} and a little RWA) in the backend's Environment on Render to turn it on.</p>}
      {data && data.enabled && (
        <div className="account-summary-card" style={{ display: "grid", gap: 8 }}>
          <div><strong>Bonus wallet:</strong> {data.wallet ? <a href={`${NETWORK.explorerUrl}/address/${data.wallet}`} target="_blank" rel="noopener noreferrer">{short(data.wallet)}</a> : "—"} · {money(data.balanceUsdt)}</div>
          <div><strong>This month:</strong> {money(data.paidThisMonthUsdt)} of {money(String(data.monthlyCapUsdt))} · waiting {money(data.dueUsdt)}</div>
          <div><strong>Claimed:</strong> {data.claims.shalom} SHALOM · {data.claims.nft} NFT · {data.predictions} predictions each · minimum {data.shalomMin.toLocaleString()} SHALOM</div>
          {data.recent.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse", textAlign: "left" }}>
                <thead><tr><th>Wallet</th><th>Bonus</th><th>Fee</th><th>Status</th><th>When</th></tr></thead>
                <tbody>
                  {data.recent.map((row, index) => (
                    <tr key={`${row.wallet}-${row.at}-${index}`}>
                      <td>{short(row.wallet)}</td>
                      <td>{row.kind === "shalom" ? "SHALOM" : "NFT"}</td>
                      <td>{money(row.feeUsdt)}</td>
                      <td>{row.status === "paid" && row.payoutTx
                        ? <a href={`${NETWORK.explorerUrl}/tx/${row.payoutTx}`} target="_blank" rel="noopener noreferrer">paid</a>
                        : row.status === "skipped" ? "skipped (no longer held)" : "waiting"}</td>
                      <td>{new Date(row.at).toLocaleDateString()}</td>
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
