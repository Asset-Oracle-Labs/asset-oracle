import { useCallback, useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { formatUnits } from "viem";
import { API_BASE_URL } from "../config/env";
import { NETWORK, feeTokenDecimals } from "../config/network";
import type { FeeTotals, TreasuryReport } from "../markets/marketApi";
import "../pages/milestone4Pages.css";

const explorer = (path: string) => `${NETWORK.explorerUrl.replace(/\/$/, "")}/${path}`;

function amount(raw: string): string {
  const value = Number(formatUnits(BigInt(raw || "0"), feeTokenDecimals() ?? 6));
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${NETWORK.feeToken.symbol}`;
}

function Totals({ title, totals }: { title: string; totals: FeeTotals }) {
  return (
    <article className="m4-card">
      <span className="m4-label">{title}</span>
      <strong>{amount(totals.total)}</strong>
      <ul className="m4-split">
        <li><span>Trading fees → treasury</span><strong>{amount(totals.trading)}</strong></li>
        <li><span>Settlement fees → validators</span><strong>{amount(totals.settlementToValidators)}</strong></li>
        <li><span>Settlement fees → treasury</span><strong>{amount(totals.settlementToTreasury)}</strong></li>
      </ul>
      <p>From {totals.markets} market{totals.markets === 1 ? "" : "s"}</p>
    </article>
  );
}

/** Owner only (Admin → Fees earned): what the Markets contract has paid in fees, and the recent payments. */
export default function OwnerFeesPanel({ address, authenticate }: { address: string | undefined; authenticate: () => Promise<{ token: string }> }) {
  const [report, setReport] = useState<TreasuryReport | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    if (!address) { setError("Connect the owner wallet to continue."); return; }
    setLoading(true);
    setError("");
    try {
      const session = await authenticate();
      const response = await fetch(`${API_BASE_URL}/api/markets/admin/treasury/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ address }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Unable to load fees.");
      setReport(data as TreasuryReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load fees.");
    } finally {
      setLoading(false);
    }
  }, [address, authenticate]);
  useEffect(() => { void load(); }, [load]);

  return (
    <section className="m4-page" aria-label="Fees earned">
      <h2>Fees earned</h2>
      <p className="m4-note">Only the owner wallet sees these amounts. The public Treasury page shows the fee rules and addresses only.</p>
      {loading && <p className="m4-note">Loading fees…</p>}
      {error && <p role="alert">{error} <button type="button" className="text-action" onClick={() => void load()}>Retry</button></p>}
      {report && !report.upToDate && <p className="m4-note">Still reading older fee payments from the chain; totals will grow for a few minutes.</p>}
      {report && (
        <div className="m4-cards">
          <Totals title="All time" totals={report.allTime} />
          <Totals title="Last 30 days" totals={report.last30Days} />
        </div>
      )}
      {report && report.recent.length > 0 && (
        <section className="m4-list" aria-label="Recent fee payments">
          <h2>Recent fee payments</h2>
          <ul>
            {report.recent.map((row) => (
              <li key={`${row.txHash}-${row.kind}-${row.marketId}`}>
                <span>Market #{row.marketId} · {row.kind === "TRADING" ? "trading fee" : "settlement fee"} · {new Date(row.at).toLocaleDateString()}</span>
                <a href={explorer(`tx/${row.txHash}`)} target="_blank" rel="noreferrer">
                  {row.kind === "TRADING" ? amount(row.toTreasury) : `${amount(row.toTreasury)} + ${amount(row.toValidators)}`} <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {report && report.recent.length === 0 && <p className="m4-note">No fees paid yet on this contract.</p>}
    </section>
  );
}
