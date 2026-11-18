import { useEffect, useState } from "react";
import { BellRing, Send } from "lucide-react";
import { useSignMessage } from "wagmi";
import { createTelegramConnectLink, disconnectTelegram, ensureWalletSession, getTelegramStatus, type TelegramStatus } from "../markets/marketApi";
import { useHasWalletSession } from "../data/queries";
import { friendlyError } from "../utils/friendlyError";

/**
 * Connect Telegram: personal alerts when your markets close, settle, pay out or become refundable.
 * The bot sends them; connecting opens Telegram with a one-time code, so nobody types an ID.
 */
export default function TelegramAlertsCard({ address }: { address?: string }) {
  const { signMessageAsync } = useSignMessage();
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [waitingForTelegram, setWaitingForTelegram] = useState(false);
  const signedIn = useHasWalletSession(address);

  // Read the status only when this browser is already signed in, so the card never asks to sign on its own.
  useEffect(() => {
    if (!address || !signedIn) { setStatus(null); return; }
    let cancelled = false;
    getTelegramStatus(address).then((value) => { if (!cancelled) setStatus(value); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [address, signedIn]);

  // After opening Telegram, check every few seconds until the bot confirms the link.
  useEffect(() => {
    if (!waitingForTelegram || !address) return;
    const timer = window.setInterval(() => {
      getTelegramStatus(address).then((value) => {
        setStatus(value);
        if (value.linked) { setWaitingForTelegram(false); setMessage("Connected. Your alerts will arrive in Telegram."); }
      }).catch(() => undefined);
    }, 4000);
    const stop = window.setTimeout(() => setWaitingForTelegram(false), 3 * 60_000);
    return () => { window.clearInterval(timer); window.clearTimeout(stop); };
  }, [waitingForTelegram, address]);

  if (!address) return null;
  if (status && !status.available) return null;

  async function connect() {
    if (!address) return;
    setBusy(true); setMessage("");
    // Open the window first, inside the tap, so phone browsers do not block it.
    const popup = window.open("about:blank", "_blank");
    try {
      await ensureWalletSession(address, (text) => signMessageAsync({ message: text }));
      const { link } = await createTelegramConnectLink(address);
      if (popup) popup.location.href = link; else window.location.href = link;
      setMessage("Telegram opened. Tap Start in the bot chat to finish.");
      setWaitingForTelegram(true);
    } catch (error) {
      popup?.close();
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

  const linked = status?.linked === true;
  return (
    <section className="telegram-alerts-card" aria-labelledby="telegram-alerts-title">
      <span className="telegram-alerts-icon" aria-hidden="true">{linked ? <BellRing size={22} /> : <Send size={22} />}</span>
      <div className="telegram-alerts-body">
        <h2 id="telegram-alerts-title">{linked ? "Telegram alerts are on" : "Get alerts on Telegram"}</h2>
        <p>{linked
          ? "We'll message you when your markets close, when results are in, and when you're paid or refunded."
          : "Know the moment your market closes, the result is in, or your winnings are paid. Free, and you can stop anytime."}</p>
        {message && <p className="wallet-message" role="status">{message}</p>}
      </div>
      {linked
        ? <button type="button" className="secondary-button" disabled={busy} onClick={() => void disconnect()}>Turn off</button>
        : <button type="button" className="primary-button" disabled={busy} onClick={() => void connect()}>{busy ? "Opening Telegram…" : waitingForTelegram ? "Waiting for Start…" : "Connect Telegram"}</button>}
    </section>
  );
}
