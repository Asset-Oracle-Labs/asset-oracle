import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { API_BASE_URL } from "../config/env";
import "./OwnerHealthPanel.css";
import { safeHttpUrl } from "../utils/safeUrl";

type ChainDiagnostic = {
  key: string;
  chainId: number;
  name: string;
  explorerUrl: string;
  nativeCurrency: { name: string; symbol: string; decimals: number };
  rpc: { status: "healthy" | "unavailable"; actualChainId?: number; error?: string };
  contracts: Record<string, { address: string; status: "deployed" | "missing-code" | "not-checked" }>;
  readiness: {
    configuration: boolean;
    marketManager: boolean;
    minimumChecksPassed: boolean;
  };
};

type Diagnostics = { checkedAt: string; mode: "read-only"; chains: ChainDiagnostic[] };

/** Owner-only diagnostics for configured EVM mainnets. Configuration itself remains server-managed. */
export default function ChainAdminPanel({
  address,
  authenticate,
}: {
  address: string | undefined;
  authenticate: () => Promise<{ token: string }>;
}) {
  const [data, setData] = useState<Diagnostics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!address) {
      setError("Connect the owner wallet to continue.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const session = await authenticate();
      const response = await fetch(`${API_BASE_URL}/api/admin/chains/diagnostics`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ address }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Unable to load chain diagnostics.");
      setData(result as Diagnostics);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load chain diagnostics.");
    } finally {
      setLoading(false);
    }
  }, [address, authenticate]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="owner-health">
      <div className="owner-health-head">
        <p className="market-description">Read-only RPC and contract bytecode checks for this Asset Chain deployment and additional configured EVM mainnets. RPC credentials and chain configuration are never exposed.</p>
        <button className="secondary-button refresh-action-button" type="button" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} className={loading ? "refresh-action-spinning" : ""} /> {loading ? "Checking…" : "Refresh"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          {data.chains.length === 0 && <p className="site-note">No EVM mainnets are configured on this backend.</p>}
          {data.chains.map((chain) => (
            <section className="owner-health-block" key={chain.chainId}>
              <div className="owner-health-head">
                <div>
                  <h3>{chain.name}</h3>
                  <p className="site-note">Chain ID {chain.chainId} · {chain.nativeCurrency.symbol} · <a href={safeHttpUrl(chain.explorerUrl) ?? undefined} target="_blank" rel="noopener noreferrer">Explorer</a></p>
                </div>
                <span className={`owner-health-pill is-${chain.readiness.minimumChecksPassed ? "ok" : "warn"}`}>
                  {chain.readiness.minimumChecksPassed ? "Minimum checks passed" : "Not ready"}
                </span>
              </div>
              <div className="owner-health-table" role="table">
                <div className="owner-health-row" role="row">
                  <strong role="cell">RPC network</strong>
                  <span role="cell" className={`owner-health-pill is-${chain.rpc.status === "healthy" ? "ok" : "bad"}`}>
                    {chain.rpc.status === "healthy" ? `Connected · chain ID ${chain.rpc.actualChainId}` : "Unavailable"}
                  </span>
                  {chain.rpc.error && <span role="cell">{chain.rpc.error}</span>}
                </div>
                {Object.entries(chain.contracts).map(([name, contract]) => (
                  <div className="owner-health-row" role="row" key={name}>
                    <span role="cell"><strong>{name}</strong><br /><code>{contract.address}</code></span>
                    <span role="cell" className={`owner-health-pill is-${contract.status === "deployed" ? "ok" : "bad"}`}>{contract.status}</span>
                  </div>
                ))}
                <div className="owner-health-row" role="row">
                  <strong role="cell">Market manager</strong>
                  <span role="cell" className={`owner-health-pill is-${chain.readiness.marketManager ? "ok" : "bad"}`}>{chain.readiness.marketManager ? "Bytecode present" : "No deployed bytecode"}</span>
                </div>
              </div>
            </section>
          ))}
          <p className="site-note">Last checked: {new Date(data.checkedAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })} WAT. Passing these checks does not replace contract role, token, validator or end-to-end lifecycle verification.</p>
        </>
      )}
    </div>
  );
}
