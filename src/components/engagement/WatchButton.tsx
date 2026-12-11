import "./engagement.css";
import "../../pages/milestone4Pages.css";
import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { getWalletSession, getWatchlist, setWatching } from "../../markets/marketApi";
import { serverMessageOrFriendly as friendlyError } from "../../utils/friendlyError";
import { useWalletSigner } from "./useWallet";
import { readAgentAccount } from "../../utils/agentLink";

/** Follow a market without staking: alerts on Telegram (if connected) and in the bell when odds move, it closes or settles. */
export default function WatchButton({ marketId }: { marketId: string }) {
  const { address, signMessage } = useWalletSigner();
  const [watching, setWatchingState] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(() => readAgentAccount(window.location.search).follow ? "Your AI assistant suggested following this market. Press Follow to get alerts." : "");

  useEffect(() => {
    setWatchingState(null);
    if (!address || !getWalletSession(address)) return; // never ask for a signature just to show the star
    getWatchlist(address, signMessage, { allowWithoutTap: true })
      .then((result) => setWatchingState(result.watchlist.some((item) => item.marketId === marketId)))
      .catch(() => setWatchingState(null));
  }, [address, marketId, signMessage]);

  if (!address) return null;
  async function toggle() {
    if (!address) return;
    setBusy(true);
    setMessage("");
    try {
      const next = !watching;
      await setWatching(address, marketId, next, signMessage);
      setWatchingState(next);
      setMessage(next ? "Following. Connect Telegram in Portfolio to get alerts there too." : "Stopped following.");
    } catch (error) {
      setMessage(friendlyError(error, "Couldn't update. Try again."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="watch-button-wrap">
      <button type="button" className={`watch-button${watching ? " active" : ""}`} aria-pressed={Boolean(watching)} disabled={busy} onClick={() => void toggle()}>
        <Star size={16} aria-hidden="true" fill={watching ? "currentColor" : "none"} /> {watching ? "Following" : "Follow"}
      </button>
      {message && <span className="watch-button-note" role="status">{message}</span>}
    </div>
  );
}
