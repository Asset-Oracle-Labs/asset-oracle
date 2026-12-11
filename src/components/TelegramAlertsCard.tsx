import { useEffect, useState } from "react";
import { BellRing, Copy, Send } from "lucide-react";
import { useSignMessage } from "wagmi";
import { createTelegramConnectLink, disconnectTelegram, ensureWalletSession, getTelegramStatus, type TelegramStatus } from "../markets/marketApi";
import { useHasWalletSession } from "../data/queries";
import { friendlyError } from "../utils/friendlyError";
import { safeHttpUrl } from "../utils/safeUrl";

/**
 * Connect Telegram: personal alerts when your markets close, settle, pay out or become refundable.
 * Connecting gives a one-time link to the bot. Some wallet browsers block opening other sites, so
 * the page never navigates away by itself: it shows "Open Telegram" and, as a fallback, a code to
 * send to the bot. The pending link is remembered, so leaving the app and coming back resumes it.
 */
type Pending = { link: string; expiresAt: string };
const pendingKey = (address: string) => `asset-oracle:telegram-pending:${address.toLowerCase()}`;

function readPending(address?: string): Pending | null {
  if (!address) return null;
  try {
    const saved = JSON.parse(window.localStorage.getItem(pendingKey(address)) ?? "null") as Pending | null;
    if (saved?.link && Date.parse(saved.expiresAt) > Date.now()) return saved;
    window.localStorage.removeItem(pendingKey(address));
  } catch { /* storage unavailable */ }
  return null;
}
function savePending(address: string, pending: Pending | null) {
  try {
    if (pending) window.localStorage.setItem(pendingKey(address), JSON.stringify(pending));
    else window.localStorage.removeItem(pendingKey(address));
  } catch { /* storage unavailable */ }
}

/** "@bot" and "/start CODE" from https://t.me/bot?start=CODE, for sending by hand. */
function manualSteps(link: string): { bot: string; command: string } | null {
  try {
    const url = new URL(link);
    const code = url.searchParams.get("start");
    const bot = url.pathname.replace(/^\//, "");
    return code && bot ? { bot: `@${bot}`, command: `/start ${code}` } : null;
  } catch { return null; }
}

export default function TelegramAlertsCard({ address }: { address?: string }) {
  const { signMessageAsync } = useSignMessage();
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<Pending | null>(() => readPending(address));
  const [copied, setCopied] = useState(false);
  const signedIn = useHasWalletSession(address);

  // A different wallet has its own pending link (or none).
  useEffect(() => { setPending(readPending(address)); setMessage(""); }, [address]);

  // Read the status only when this browser is already signed in, so the card never asks to sign on its own.
  useEffect(() => {
    if (!address || !signedIn) { setStatus(null); return; }
    let cancelled = false;
    getTelegramStatus(address).then((value) => {
      if (cancelled) return;
      setStatus(value);
      if (value.linked) { savePending(address, null); setPending(null); }
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [address, signedIn]);

  // While a link is waiting, check every few seconds (and whenever the page comes back into view).
  useEffect(() => {
    if (!pending || !address || !signedIn) return;
    const check = () => {
      getTelegramStatus(address).then((value) => {
        setStatus(value);
        if (value.linked) {
          savePending(address, null);
          setPending(null);
          setMessage("Connected. Your alerts will arrive in Telegram.");
        }
      }).catch(() => undefined);
    };
    check();
    const timer = window.setInterval(check, 4000);
    const onVisible = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onVisible);
    const expiresIn = Math.max(0, Date.parse(pending.expiresAt) - Date.now());
    const expire = window.setTimeout(() => { savePending(address, null); setPending(null); }, expiresIn);
    return () => { window.clearInterval(timer); window.clearTimeout(expire); document.removeEventListener("visibilitychange", onVisible); };
  }, [pending, address, signedIn]);

  if (!address) return null;
  if (status && !status.available) return null;

  async function connect() {
    if (!address) return;
    setBusy(true); setMessage("");
    try {
      await ensureWalletSession(address, (text) => signMessageAsync({ message: text }));
      const created = await createTelegramConnectLink(address);
      savePending(address, created);
      setPending(created);
      setMessage("Tap Open Telegram, then tap Start in the bot chat. This page updates by itself.");
    } catch (error) {
      setMessage(friendlyError(error, "Telegram could not be connected right now."));
    } finally { setBusy(false); }
  }

  async function disconnect() {
    if (!address) return;
    setBusy(true); setMessage("");
    try {
      await disconnectTelegram(address);
      setStatus((current) => current ? { ...current, linked: false } : current);
      setMessage("Telegram alerts are off.");
    } catch (error) {
      setMessage(friendlyError(error, "Could not turn alerts off right now."));
    } finally { setBusy(false); }
  }

  async function copyCommand(command: string) {
    try { await navigator.clipboard.writeText(command); setCopied(true); window.setTimeout(() => setCopied(false), 2500); }
    catch { setMessage(`Copy this and send it to the bot: ${command}`); }
  }

  const linked = status?.linked === true;
  const steps = pending ? manualSteps(pending.link) : null;
  return (
    <section className="telegram-alerts-card" aria-labelledby="telegram-alerts-title">
      <span className="telegram-alerts-icon" aria-hidden="true">{linked ? <BellRing size={22} /> : <Send size={22} />}</span>
      <div className="telegram-alerts-body">
        <h2 id="telegram-alerts-title">{linked ? "Telegram alerts are on" : "Get alerts on Telegram"}</h2>
        <p>{linked
          ? "We'll message you when your markets close, when results are in, and when you're paid or refunded."
          : "Know the moment your market closes, the result is in, or your winnings are paid. Free, and you can stop anytime."}</p>
        {message && <p className="wallet-message" role="status">{message}</p>}
        {!linked && status?.botListening === false && <p className="wallet-message" role="status">The alerts bot is restarting. You can still connect: it finishes linking within a few minutes.</p>}
        {!linked && pending && steps && (
          <p className="telegram-manual">
            If your wallet blocks opening Telegram: open Telegram yourself, search <strong>{steps.bot}</strong>, and send{" "}
            <button type="button" className="text-action" onClick={() => void copyCommand(steps.command)}>
              <code>{steps.command}</code> <Copy size={13} aria-hidden="true" /> {copied ? "Copied" : "Copy"}
            </button>
            {" "}(valid for 15 minutes).
          </p>
        )}
      </div>
      {linked
        ? <button type="button" className="secondary-button" disabled={busy} onClick={() => void disconnect()}>Turn off</button>
        : pending
          ? <a className="primary-button" href={safeHttpUrl(pending.link) ?? undefined} target="_blank" rel="noopener noreferrer">Open Telegram</a>
          : <button type="button" className="primary-button" disabled={busy} onClick={() => void connect()}>{busy ? "Check your wallet…" : "Connect Telegram"}</button>}
    </section>
  );
}
