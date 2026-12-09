import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Database, Eye } from "lucide-react";
import { API_BASE_URL } from "../config/env";

type TableInfo = {
  name: string;
  estimatedRows: number;
  sizeBytes: number;
  columns: Array<{ name: string; type: string; nullable: boolean }>;
  indexes: string[];
};
type Overview = { environment: string; mode: string; databaseEngine: string; schema: string; tableCount: number; tables: TableInfo[]; note: string };

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}

export default function OwnerDatabasePanel({ address, authenticate }: {
  address?: string;
  authenticate: () => Promise<{ address: string; token: string }>;
}) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [selected, setSelected] = useState("");
  const [preview, setPreview] = useState<{ table: string; columns: string[]; rows: Record<string, unknown>[]; limit: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const headers = useCallback(async () => {
    const session = await authenticate();
    return {
      Authorization: `Bearer ${session.token}`,
      "X-Wallet-Address": session.address,
    };
  }, [authenticate]);

  const loadOverview = useCallback(async () => {
    if (!address) { setError("Connect the owner wallet to inspect the database."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/owner/database`, { headers: await headers() });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to inspect the database.");
      setOverview(data as Overview);
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to inspect the database.");
    } finally { setBusy(false); }
  }, [address, headers]);

  const loadPreview = useCallback(async (table: string) => {
    setSelected(table); setBusy(true); setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/owner/database/${encodeURIComponent(table)}/preview`, { headers: await headers() });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to preview this table.");
      setPreview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to preview this table.");
      setPreview(null);
    } finally { setBusy(false); }
  }, [headers]);

  useEffect(() => { if (address) void loadOverview(); }, [address, loadOverview]);

  return <section className="page-section">
    <div className="section-heading">
      <div><span className="eyebrow">OWNER ONLY · READ ONLY</span><h2>Database</h2><p>Inspect the connected Supabase PostgreSQL database. No database changes can be made here.</p></div>
      <Database size={28} />
    </div>
    <div className="account-summary-grid admin-summary-grid">
      <article className="account-summary-card"><span>Environment</span><strong>{overview?.environment ?? "—"}</strong></article>
      <article className="account-summary-card"><span>Tables</span><strong>{overview?.tableCount ?? "—"}</strong></article>
      <article className="account-summary-card"><span>Schema</span><strong>{overview?.schema ?? "public"}</strong></article>
      <article className="account-summary-card"><span>Access</span><strong>READ ONLY</strong></article>
    </div>
    <button className="primary-button" type="button" onClick={() => void loadOverview()} disabled={busy || !address}><RefreshCw size={16}/>{busy ? "Loading..." : "Refresh database"}</button>
    {error && <p role="alert">{error}</p>}
    {overview?.note && <p className="market-description">{overview.note}</p>}
    {overview && <div className="market-grid admin-proposal-grid">
      {overview.tables.map(table => <article className="market-card" key={table.name}>
        <div className="market-card-top"><strong>{table.name}</strong><span className="market-status">{formatBytes(table.sizeBytes)}</span></div>
        <div className="market-meta"><span>Estimated rows</span><span>{table.estimatedRows.toLocaleString()}</span></div>
        <div className="market-meta"><span>Columns</span><span>{table.columns.length}</span></div>
        <div className="market-meta"><span>Indexes</span><span>{table.indexes.length}</span></div>
        <details><summary>Column definitions</summary><div className="market-description">{table.columns.map(col => <p key={col.name}><strong>{col.name}</strong> · {col.type} · {col.nullable ? "nullable" : "not null"}</p>)}</div></details>
        <button className="text-action" type="button" disabled={busy} onClick={() => void loadPreview(table.name)}><Eye size={15}/> Preview up to 20 rows</button>
      </article>)}
    </div>}
    {preview && <section className="market-card" aria-live="polite">
      <h3>{preview.table} · sample data</h3>
      <p className="market-description">Read-only preview, maximum {preview.limit} rows. Sensitive columns and authentication tables are excluded.</p>
      <div style={{ overflowX: "auto" }}><table><thead><tr>{preview.columns.map(col => <th key={col}>{col}</th>)}</tr></thead>
        <tbody>{preview.rows.map((row, index) => <tr key={index}>{preview.columns.map(col => <td key={col}>{row[col] === null ? "NULL" : typeof row[col] === "object" ? JSON.stringify(row[col]) : String(row[col])}</td>)}</tr>)}</tbody>
      </table></div>
      {!preview.rows.length && <p>No rows in this table.</p>}
    </section>}
  </section>;
}
