import "./engagement.css";
import "../../pages/milestone4Pages.css";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Flag, MessageCircle } from "lucide-react";
import { getCardComments, getComments, postCardComment, postComment, reportMarketComment } from "../../markets/marketApi";
import { serverMessageOrFriendly as friendlyError } from "../../utils/friendlyError";
import { useWalletSigner } from "./useWallet";
import { LINK_COMMENT_WARNING, readAgentAccount } from "../../utils/agentLink";

const MAX = 280;
const short = (wallet: string) => `${wallet.slice(0, 6)}…${wallet.slice(-4)}`;
function ago(iso: string): string {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} h ago` : new Date(iso).toLocaleDateString();
}

/** Milestone 5: a short discussion under each market. No links; 5 reports hide a comment until a moderator looks. */
export default function MarketComments({ marketId, cardId }: { marketId?: string; cardId?: string }) {
  // A match card's comments live under its card number; a market's under its market id.
  const key = cardId ? `card-${cardId}` : marketId ?? "";
  const { address, signMessage } = useWalletSigner();
  const queryClient = useQueryClient();
  // Live chat (22 Dec 2026): while on, new comments arrive every 5 seconds and Enter sends.
  const [live, setLive] = useState(true);
  const comments = useQuery({ queryKey: ["comments", key], queryFn: () => cardId ? getCardComments(cardId) : getComments(marketId ?? ""), refetchInterval: live ? 5_000 : 30_000 });
  // A comment from a link stays a separate draft until the person chooses to use it (full audit N9).
  const [linkDraft, setLinkDraft] = useState(() => readAgentAccount(window.location.search).comment);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reported, setReported] = useState<Set<string>>(new Set());

  async function send() {
    if (!address || !text.trim()) return;
    setBusy(true);
    setMessage("");
    try {
      if (cardId) await postCardComment(address, cardId, text, signMessage);
      else await postComment(address, marketId ?? "", text, signMessage);
      setText("");
      await queryClient.invalidateQueries({ queryKey: ["comments", key] });
    } catch (error) {
      setMessage(friendlyError(error, "Couldn't post your comment."));
    } finally {
      setBusy(false);
    }
  }
  async function report(id: string) {
    if (!address) return;
    try {
      await reportMarketComment(address, id, signMessage);
      setReported((current) => new Set(current).add(id));
    } catch (error) {
      setMessage(friendlyError(error, "Couldn't report this comment."));
    }
  }

  const list = comments.data?.comments ?? [];
  return (
    <section className="market-comments" aria-labelledby="market-comments-title">
      <div className="market-comments-head">
        <h2 id="market-comments-title"><MessageCircle size={18} aria-hidden="true" /> Comments</h2>
        <button type="button" className={`market-comments-live${live ? " is-on" : ""}`} aria-pressed={live} onClick={() => setLive(!live)}>
          <span className="market-comments-live-dot" aria-hidden="true" />{live ? "Live chat on" : "Live chat off"}
        </button>
      </div>
      <p className="market-comments-note">{cardId ? "Talk about the match and your picks." : "Say why you think YES or NO."} Be respectful: no links, no spam. Comments aren't advice.</p>
      {linkDraft && (
        <div className="market-comments-draft" role="group" aria-labelledby="market-comments-draft-title">
          <p id="market-comments-draft-title" className="stake-disabled-note" role="note"><strong>Draft from a link.</strong> {LINK_COMMENT_WARNING}</p>
          <blockquote>{linkDraft}</blockquote>
          <div className="market-comments-form-row">
            {address && <button type="button" className="secondary-button" disabled={busy} onClick={() => { setText(linkDraft); setLinkDraft(null); }}>Use this text</button>}
            <button type="button" className="secondary-button" onClick={() => setLinkDraft(null)}>Discard</button>
          </div>
        </div>
      )}
      {address ? (
        <div className="market-comments-form">
          <textarea value={text} maxLength={MAX} rows={3} placeholder="Your view…" onChange={(event) => setText(event.target.value)} disabled={busy} aria-label="Your comment"
            onKeyDown={(event) => { if (live && event.key === "Enter" && !event.shiftKey) { event.preventDefault(); if (text.trim().length >= 2) void send(); } }} />
          <div className="market-comments-form-row">
            <span>{text.length}/{MAX}{live ? " · Enter sends, Shift+Enter for a new line" : ""}</span>
            <button type="button" className="primary-button" disabled={busy || text.trim().length < 2} onClick={() => void send()}>{busy ? "Posting…" : "Post"}</button>
          </div>
        </div>
      ) : <p className="market-comments-note">Connect your wallet to join the discussion.</p>}
      {message && <p className="wallet-message" role="status">{message}</p>}
      {comments.isLoading && <p className="market-comments-note">Loading comments…</p>}
      {comments.data && list.length === 0 && <p className="market-comments-note">No comments yet. Be the first.</p>}
      <ul className="market-comments-list">
        {list.map((comment) => (
          <li key={comment.id}>
            <div className="market-comments-meta">
              <a href={`/stats?wallet=${comment.wallet}`}>{short(comment.wallet)}</a>
              {comment.team && <span className="market-comments-team">Team</span>}
              <span>{ago(comment.createdAt)}</span>
              {address && address.toLowerCase() !== comment.wallet && (
                reported.has(comment.id)
                  ? <span className="market-comments-reported">Reported</span>
                  : <button type="button" className="market-comments-report" onClick={() => void report(comment.id)} aria-label="Report this comment"><Flag size={13} aria-hidden="true" /> Report</button>
              )}
            </div>
            <p>{comment.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
