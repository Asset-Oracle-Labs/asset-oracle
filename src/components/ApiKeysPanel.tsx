import { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound } from "lucide-react";
import { useAccount, useSignMessage } from "wagmi";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import "./apiKeys.css";

/** The developer API runs as its own service. VITE_DEVELOPER_API_URL overrides it (required on mainnet). */
const DEVELOPER_API_URL = (import.meta.env.VITE_DEVELOPER_API_URL as string | undefined)?.trim().replace(/\/+$/, "")
  || "https://api-testnet.assetoracleapp.xyz";

type KeyRow = { id: string; prefix: string; label: string; plan: string; createdAt: string; revokedAt: string | null; usedToday: number };
type Plan = { name: string; dailyLimit: number; perMinute: number; maxKeysPerWallet: number };
type Session = { token: string; address: string; expiresAt: number };
const SESSION_KEY = "asset-oracle-developer-api-session";

class SignInNeeded extends Error {}

function clearDeveloperSession() {
  try { window.localStorage.removeItem(SESSION_KEY); } catch { /* ignore unavailable storage */ }
  try { window.sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore unavailable storage */ }
}

function persistDeveloperSession(session: Session) {
  const serialized = JSON.stringify(session);
  try { window.localStorage.setItem(SESSION_KEY, serialized); }
  catch { window.sessionStorage.setItem(SESSION_KEY, serialized); }
}

async function call<T>(path: string, init: RequestInit & { session?: Session } = {}): Promise<T> {
  const { session, ...rest } = init;
  let response: Response;
  try {
    response = await fetch(`${DEVELOPER_API_URL}${path}`, {
      ...rest,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(session ? { Authorization: `Bearer ${session.token}`, "X-Wallet-Address": session.address } : {}),
      },
    });
  } catch {
    throw new Error("The API service could not be reached. If it was idle, wait a minute and try again.");
  }
  const body = await response.json().catch(() => ({}));
  if (response.status === 401 && session) throw new SignInNeeded();
  if (!response.ok) throw new Error(typeof body?.error === "string" ? body.error : "Something went wrong. Please try again.");
  return body as T;
}

function when(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export default function ApiKeysPanel() {
  const { address, isConnected, status } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { openConnectModal } = useConnectModal();
  const [session, setSession] = useState<Session | null>(() => {
    let persistent: string | null = null;
    let legacy: string | null = null;
    try { persistent = window.localStorage.getItem(SESSION_KEY); } catch { /* storage may be unavailable */ }
    try { legacy = window.sessionStorage.getItem(SESSION_KEY); } catch { /* storage may be unavailable */ }
    const raw = persistent ?? legacy;
    if (!raw) return null;
    let saved: Session;
    try { saved = JSON.parse(raw) as Session; }
    catch { clearDeveloperSession(); return null; }
    if (!saved.token || !saved.address || !Number.isFinite(saved.expiresAt) || saved.expiresAt <= Date.now()) {
      clearDeveloperSession();
      return null;
    }
    if (!persistent && legacy) {
      try {
        window.localStorage.setItem(SESSION_KEY, legacy);
        window.sessionStorage.removeItem(SESSION_KEY);
      } catch {
        // Keep the legacy session if persistent storage is unavailable.
      }
    }
    return saved;
  });
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [label, setLabel] = useState("");
  const [newKey, setNewKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Wait for Wagmi to finish reconnecting before treating a temporary disconnected
  // state as a real wallet disconnect. This preserves the developer session on refresh.
  const hasConnectedWalletRef = useRef(false);
  useEffect(() => {
    if (status === "connecting" || status === "reconnecting") return;

    const switchedAccount = Boolean(
      isConnected && address && session &&
      session.address.toLowerCase() !== address.toLowerCase()
    );
    const disconnectedAfterConnection = !isConnected && status === "disconnected" && hasConnectedWalletRef.current;
    if (isConnected && address) hasConnectedWalletRef.current = true;
    if (!switchedAccount && !disconnectedAfterConnection) return;

    if (session) {
      void fetch(`${DEVELOPER_API_URL}/keys/session/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Wallet-Address": session.address, Authorization: `Bearer ${session.token}` },
      }).catch(() => undefined);
    }
    setSession(null);
    clearDeveloperSession();
    setKeys([]);
    setNewKey("");
    if (disconnectedAfterConnection) hasConnectedWalletRef.current = false;
  }, [address, isConnected, status, session]);

  const loadKeys = useCallback(async (active: Session) => {
    try {
      const data = await call<{ plan: Plan; keys: KeyRow[] }>("/keys", { session: active });
      setPlan(data.plan);
      setKeys(data.keys);
    } catch (err) {
      if (err instanceof SignInNeeded) {
        setSession(null);
        clearDeveloperSession();
        setError("Your sign-in has expired. Sign in again to manage your keys.");
      } else {
        setError(err instanceof Error ? err.message : "Could not load your keys.");
      }
    }
  }, []);

  useEffect(() => {
    if (!isConnected || !address || !session) return;
    if (session.address.toLowerCase() === address.toLowerCase()) void loadKeys(session);
  }, [isConnected, address, session, loadKeys]);

  async function signIn() {
    if (!address) return;
    setBusy(true);
    setError("");
    try {
      const { message } = await call<{ nonce: string; message: string }>("/keys/nonce", { method: "POST", body: JSON.stringify({ address }) });
      const signature = await signMessageAsync({ message });
      const created = await call<{ token: string; expiresAt: string }>("/keys/session", { method: "POST", body: JSON.stringify({ address, message, signature }) });
      const active: Session = { token: created.token, address, expiresAt: Date.parse(created.expiresAt) };
      persistDeveloperSession(active);
      setSession(active);
    } catch (err) {
      setError(err instanceof Error && !/rejected|denied/i.test(err.message) ? err.message : "Sign-in was cancelled. Nothing was sent and no fee was charged.");
    } finally {
      setBusy(false);
    }
  }

  async function createKey() {
    if (!session) return;
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const made = await call<{ key: string }>("/keys", { method: "POST", session, body: JSON.stringify({ label: label.trim().slice(0, 60) }) });
      setNewKey(made.key);
      setLabel("");
      await loadKeys(session);
    } catch (err) {
      if (err instanceof SignInNeeded) {
        setSession(null);
        clearDeveloperSession();
        setError("Your sign-in has expired. Sign in again to manage your keys.");
      } else {
        setError(err instanceof Error ? err.message : "Could not create the key.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function revokeKey(id: string) {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      await call(`/keys/${encodeURIComponent(id)}`, { method: "DELETE", session });
      await loadKeys(session);
    } catch (err) {
      if (err instanceof SignInNeeded) {
        setSession(null);
        clearDeveloperSession();
        setError("Your sign-in has expired. Sign in again to manage your keys.");
      } else {
        setError(err instanceof Error ? err.message : "Could not revoke the key.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(newKey);
      setCopied(true);
    } catch {
      setCopied(false);
      setError("Copy did not work. Select the key above and copy it by hand.");
    }
  }

  const activeKeys = keys.filter((key) => !key.revokedAt);
  const atLimit = plan ? activeKeys.length >= plan.maxKeysPerWallet : false;

  return (
    <div className="site-section api-keys-panel">
      <h2>Your API keys</h2>
      <p>Free while Asset Oracle is on testnet. {plan ? `${plan.perMinute} requests a minute and ${plan.dailyLimit.toLocaleString()} a day per key.` : "60 requests a minute and 5,000 a day per key."}</p>

      {!isConnected ? (
        <div className="api-keys-card">
          <KeyRound size={20} aria-hidden="true" />
          <p>Connect your wallet to create a key.</p>
          <button className="primary-button" type="button" onClick={() => openConnectModal?.()}>Connect wallet</button>
        </div>
      ) : !session ? (
        <div className="api-keys-card">
          <KeyRound size={20} aria-hidden="true" />
          <p>Sign a short message to prove this wallet is yours. It costs nothing and sends no transaction.</p>
          <button className="primary-button" type="button" onClick={() => void signIn()} disabled={busy}>{busy ? "Waiting for wallet…" : "Sign in with wallet"}</button>
        </div>
      ) : (
        <>
          {newKey && (
            <div className="api-keys-new" role="status">
              <strong>Your new key</strong>
              <code>{newKey}</code>
              <p>Copy it now. It is shown only once and cannot be recovered. If you lose it, revoke it and create a new one.</p>
              <button className="secondary-button" type="button" onClick={() => void copyKey()}>{copied ? "Copied" : "Copy key"}</button>
            </div>
          )}

          <div className="api-keys-create">
            <label htmlFor="api-key-label">Name for the new key (optional)</label>
            <input id="api-key-label" type="text" maxLength={60} placeholder="For example: my app" value={label} onChange={(event) => setLabel(event.target.value)} disabled={busy || atLimit} />
            <button className="primary-button" type="button" onClick={() => void createKey()} disabled={busy || atLimit}>{busy ? "Working…" : "Create key"}</button>
            {atLimit && plan && <p className="site-note">You have {plan.maxKeysPerWallet} active keys, the most allowed. Revoke one to create another.</p>}
          </div>

          {keys.length === 0 ? (
            <p className="site-note">You have no keys yet.</p>
          ) : (
            <ul className="api-keys-list">
              {keys.map((key) => (
                <li key={key.id} className={key.revokedAt ? "is-revoked" : ""}>
                  <div className="api-keys-row-main">
                    <strong>{key.label || "Unnamed key"}</strong>
                    <code>{key.prefix}…</code>
                  </div>
                  <div className="api-keys-row-meta">
                    <span>Created {when(key.createdAt)}</span>
                    <span>{key.revokedAt ? `Revoked ${when(key.revokedAt)}` : `${key.usedToday.toLocaleString()} requests today`}</span>
                  </div>
                  {!key.revokedAt && <button className="text-action" type="button" onClick={() => void revokeKey(key.id)} disabled={busy}>Revoke</button>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {error && <p role="alert" className="api-keys-error">{error}</p>}
    </div>
  );
}
