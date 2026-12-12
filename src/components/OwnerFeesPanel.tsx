import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL } from "../config/env";
import { NETWORK } from "../config/network";
import { amountText, reportMatchesSite, sortFeeLines, type PlatformChainFees, type PlatformFeesReport } from "../utils/platformFees";
import "../pages/milestone4Pages.css";

function ChainSection({ chain, symbol }: { chain: PlatformChainFees; symbol: string }) {
  const lines = sortFeeLines(chain.lines);
  return (
    <section className="m4-page" aria-label={`${chain.name} fees`}>
      <h2>{chain.name}</h2>
      {!chain.upToDate && <p className="m4-note">Still reading older fees from {chain.name}; the totals grow for a few minutes and this page refreshes by itself.</p>}
      {chain.problems.map((problem) => <p key={problem} className="m4-note" role="status">{problem}</p>)}
      <div className="m4-cards">
        <article className="m4-card">
          <span className="m4-label">All fees, all time</span>
          <strong>{amountText(chain.totals.allTime, symbol)}</strong>
        </article>
        <article className="m4-card">
          <span className="m4-label">All fees, last 30 days</span>
          <strong>{amountText(chain.totals.last30Days, symbol)}</strong>
        </article>
      </div>
      <div className="m4-cards">
        {lines.map((line) => (
          <article key={line.key} className="m4-card" aria-label={line.name}>
            <span className="m4-label">{line.name}</span>
            <strong>{amountText(line.allTime, symbol)}</strong>
            <p>{line.rule}</p>
            <ul className="m4-split">
              <li><span>Last 30 days</span><strong>{amountText(line.last30Days, symbol)}</strong></li>
              <li><span>Times charged</span><strong>{line.count}</strong></li>
              <li><span>Charged by</span><strong>{line.contract}</strong></li>
              <li><span>Goes to now</span><strong>{line.goesToNow}</strong></li>
            </ul>
            {line.destinations.length > 0 && (
              <>
                <span className="m4-label">Where it went</span>
                <ul className="m4-split">
                  {line.destinations.map((d) => (
                    <li key={`${d.label}-${d.wallet}`}>
                      <span>{d.label} · {d.wallet}</span>
                      <strong>{amountText(d.allTime, symbol)}</strong>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {line.note && <p>{line.note}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

/**
 * Owner only (Admin → Settings → Fees): every fee the platform charges on this site's network, per chain, with the wallets it
 * went to (half hidden). The testnet site shows testnet fees; the mainnet site shows Asset Chain, BNB Smart Chain and
 * Base.
 */
export default function OwnerFeesPanel({ address, authenticate }: { address: string | undefined; authenticate: () => Promise<{ token: string }> }) {
  const [report, setReport] = useState<PlatformFeesReport | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const load = useCallback(async (quiet = false) => {
    if (!address) { setError("Connect the owner wallet to continue."); return; }
    if (!quiet) setLoading(true);
    setError("");
    try {
      const session = await authenticate();
      const response = await fetch(`${API_BASE_URL}/api/markets/admin/platform-fees/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ address }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Unable to load fees.");
      setReport(data as PlatformFeesReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load fees.");
    } finally {
      setLoading(false);
    }
  }, [address, authenticate]);
  useEffect(() => { void load(); }, [load]);
  const stillReading = Boolean(report?.chains.some((chain) => !chain.upToDate));
  useEffect(() => {
    if (!stillReading) return;
    const timer = window.setInterval(() => { void load(true); }, 20_000);
    return () => window.clearInterval(timer);
  }, [stillReading, load]);

  const networkName = NETWORK.isTestnet ? "Testnet" : "Mainnet";
  return (
    <section className="m4-page" aria-label="Platform fees">
      <h2>{networkName} fees</h2>
      <p className="m4-note">
        Only the owner wallet sees this. Every fee the platform charges on {networkName.toLowerCase()}, what has come in, and the wallet it went to.
        Wallets show only their start and end. {NETWORK.isTestnet ? "Mainnet fees are on the mainnet site's Admin page." : "Testnet fees are on the testnet site's Admin page."}
      </p>
      {loading && <p className="m4-note">Loading fees…</p>}
      {error && <p role="alert">{error} <button type="button" className="text-action" onClick={() => void load()}>Retry</button></p>}
      {report && !reportMatchesSite(report, NETWORK.isTestnet) && (
        <p role="alert">These are {report.network} fees, but this is the {networkName.toLowerCase()} site. Check which API this site uses.</p>
      )}
      {report?.chains.map((chain) => <ChainSection key={chain.chainId} chain={chain} symbol={NETWORK.feeToken.symbol} />)}
      {report && report.chains.length === 0 && <p className="m4-note">No chains are set up on this backend yet.</p>}
    </section>
  );
}
