import { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound } from "lucide-react";
import { useAccount, useSignMessage } from "wagmi";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import "./apiKeys.css";
import { API_BASE_URL } from "../config/env";
import { ensureWalletSession, getWalletSession } from "../markets/marketApi";
import ApiPlanPanel, { type PlansInfo } from "./ApiPlanPanel";
import AgentCreditsPanel from "./AgentCreditsPanel";
import type { CreditBalance, CreditsInfo } from "../utils/agentCredits";
import { SITE } from "../config/site";
import { NETWORK } from "../config/network";

/** Must match API_TERMS_VERSION on the server (docs/api-terms.md). */
const API_TERMS_VERSION = "v1";

/**
 * Key management goes through the main backend (/api/developer), so there is no second server to
 * wake up, and the site's own sign-in is reused. VITE_DEVELOPER_API_URL still overrides it.
 */
const DEVELOPER_API_URL = (import.meta.env.VITE_DEVELOPER_API_URL as string | undefined)?.trim().replace(/\/+$/, "")
  || `${API_BASE_URL}/api/developer`;

type KeyRow = { id: string; prefix: string; label: string; plan: string; createdAt: string; revokedAt: string | null; usedToday: number };
type Plan = { name: string; label?: string; dailyLimit: number; perMinute: number; maxKeysPerWallet: number };
type Session = { token: string; address: string; expiresAt: number };
const SESSION_KEY = "asset-oracle-developer-api-session";

class SignInNeeded extends Error {}

function clearDeveloperSession() {
  try { window.sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore unavailable storage */ }
}

function persistDeveloperSession(session: Session) {
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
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
    try {
      const raw = window.sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw) as Session;
      if (!saved.token || !saved.address || !Number.isFinite(saved.expiresAt) || saved.expiresAt <= Date.now()) {
        clearDeveloperSession();
        return null;
      }
      return saved;
    } catch {
      clearDeveloperSession();
      return null;
    }
  });
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planExpiresAt, setPlanExpiresAt] = useState<string | null>(null);
  const [plansInfo, setPlansInfo] = useState<PlansInfo | null>(null);
  const [creditsInfo, setCreditsInfo] = useState<CreditsInfo | null>(null);
  const [credits, setCredits] = useState<CreditBalance | null>(null);

  // Plan list, credit packs and prices are public.
  useEffect(() => {
    let cancelled = false;
    call<PlansInfo>("/plans").then((info) => { if (!cancelled) setPlansInfo(info); }).catch(() => undefined);
    call<CreditsInfo>("/credits").then((info) => { if (!cancelled) setCreditsInfo(info); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const [label, setLabel] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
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

    // The session is the site's own sign-in; the app revokes it on a wallet change, so only forget it here.
    setSession(null);
    clearDeveloperSession();
    setKeys([]);
    setNewKey("");
    if (disconnectedAfterConnection) hasConnectedWalletRef.current = false;
  }, [address, isConnected, status, session]);

  // Already signed in on the site? Use that sign-in straight away: no button, no second signature.
  useEffect(() => {
    if (session || !isConnected || !address) return;
    const existing = getWalletSession(address);
    if (existing) setSession({ token: existing.token, address, expiresAt: existing.expiresAt });
  }, [session, isConnected, address]);

  const loadKeys = useCallback(async (active: Session) => {
    try {
      const data = await call<{ plan: Plan; planExpiresAt?: string | null; keys: KeyRow[] }>("/keys", { session: active });
      setPlan(data.plan);
      setPlanExpiresAt(data.planExpiresAt ?? null);
      setKeys(data.keys);
      // Credits are optional: an older backend without them just leaves the panel without a balance.
      call<CreditBalance>("/keys/credits", { session: active }).then(setCredits).catch(() => setCredits(null));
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
      // The site's own sign-in works here too: no second signature when you are already signed in.
      const siteSession = await ensureWalletSession(address, (text) => signMessageAsync({ message: text }));
      const active: Session = { token: siteSession.token, address, expiresAt: siteSession.expiresAt };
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
      const made = await call<{ key: string }>("/keys", { method: "POST", session, body: JSON.stringify({ label: label.trim().slice(0, 60), acceptedTerms: API_TERMS_VERSION }) });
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

  const submitPlanPayment = useCallback(async (planName: string, months: number, txHash: `0x${string}`) => {
    if (!session) throw new Error("Sign in again to finish your plan purchase.");
    const result = await call<{ planExpiresAt: string }>("/keys/plan", { method: "POST", session, body: JSON.stringify({ plan: planName, months, txHash }) });
    await loadKeys(session);
    return result.planExpiresAt;
  }, [session, loadKeys]);

  const submitCreditPayment = useCallback(async (pack: number, txHash: `0x${string}`) => {
    if (!session) throw new Error("Sign in again to finish buying credits.");
    const result = await call<{ balance: string }>("/keys/credits", { method: "POST", session, body: JSON.stringify({ pack, txHash }) });
    await loadKeys(session);
    return result.balance;
  }, [session, loadKeys]);

  const activeKeys = keys.filter((key) => !key.revokedAt);
  const atLimit = plan ? activeKeys.length >= plan.maxKeysPerWallet : false;

  return (
    <div className="site-section api-keys-panel">
      <h2>Your API keys</h2>
      <p>{plansInfo?.enabled ? "Start free, upgrade when you need more." : "Free while Asset Oracle is on testnet."} {(() => { const shown = plan ?? plansInfo?.plans.find((item) => item.name === "free"); return shown ? `${plan ? "Your plan" : "Free plan"}: ${shown.perMinute} requests a minute and ${shown.dailyLimit.toLocaleString()} a day.` : ""; })()}</p>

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
            <div className="api-keys-create-head">
              <h3>Create an API key</h3>
              <p>Your app sends this key with each request to read market data and results from the Asset Oracle API.</p>
            </div>
            <div className="api-keys-field">
              <label htmlFor="api-key-label">Key name <span>(optional)</span></label>
              <input id="api-key-label" type="text" maxLength={60} placeholder="For example: Price bot" value={label} onChange={(event) => setLabel(event.target.value)} disabled={busy || atLimit} />
            </div>
            <label className="api-terms-check">
              <input type="checkbox" checked={acceptTerms} onChange={(event) => setAcceptTerms(event.target.checked)} disabled={busy || atLimit} />
              <span>I accept the <a href={`${SITE.docsUrl}/developers/api-terms`} target="_blank" rel="noopener noreferrer">API Terms of Use</a> <small>({API_TERMS_VERSION})</small></span>
            </label>
            <div className="api-keys-create-action">
              <button className="primary-button" type="button" onClick={() => void createKey()} disabled={busy || atLimit || !acceptTerms} aria-describedby={!acceptTerms && !atLimit ? "api-terms-hint" : undefined}>{busy ? "Working…" : "Create key"}</button>
              {!acceptTerms && !atLimit && <p id="api-terms-hint" className="api-keys-hint">Tick the box to continue.</p>}
            </div>
            {atLimit && plan && <p className="site-note">You have {plan.maxKeysPerWallet} active keys, the most allowed. Revoke one to create another.</p>}
          </div>

          {/* Paid plans and agent credits are mainnet only (owner, 21 Dec 2026). */}
          {!NETWORK.isTestnet && <ApiPlanPanel info={plansInfo} currentPlan={plan?.name ?? "free"} expiresAt={planExpiresAt} submit={submitPlanPayment} />}

          {!NETWORK.isTestnet && <AgentCreditsPanel info={creditsInfo} balance={credits} submit={submitCreditPayment} />}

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
