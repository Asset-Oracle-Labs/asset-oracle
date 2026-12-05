import { useCallback, useEffect, useState } from "react";
import { getModerationQueue, hideMarketComment, type ModerationComment } from "../../markets/marketApi";
import { serverMessageOrFriendly as friendlyError } from "../../utils/friendlyError";
import { useWalletSigner } from "./useWallet";
import "./engagement.css";
import "../../pages/milestone4Pages.css";

/** Owner and Support admin: reported comments first; hide or show any comment. */
export default function CommentModeration() {
  const { address, signMessage } = useWalletSigner();
  const [comments, setComments] = useState<ModerationComment[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!address) return;
    setError("");
    try { setComments((await getModerationQueue(address, signMessage)).comments); } catch (err) { setError(friendlyError(err, "Couldn't load comments.")); }
  }, [address, signMessage]);
  useEffect(() => { void load(); }, [load]);
  async function toggle(comment: ModerationComment) {
    if (!address) return;
    try { await hideMarketComment(address, comment.id, !comment.hidden, signMessage); await load(); } catch (err) { setError(friendlyError(err, "Couldn't update.")); }
  }
  return (
    <section className="moderation" aria-label="Comment moderation">
      <h2>Comments</h2>
      <p className="m4-note">Reported comments come first. A comment with 5 reports is hidden automatically until you check it.</p>
      {error && <p role="alert">{error} <button type="button" className="text-action" onClick={() => void load()}>Retry</button></p>}
      {comments && comments.length === 0 && <p className="m4-note">No comments yet.</p>}
      <ul className="moderation-list">
        {comments?.map((comment) => (
          <li key={comment.id} className={comment.hidden ? "hidden" : ""}>
            <div className="moderation-meta">
              <span>#{comment.marketId} · {comment.question}</span>
              <span>{comment.wallet.slice(0, 6)}…{comment.wallet.slice(-4)} · {new Date(comment.createdAt).toLocaleString()}</span>
              {comment.reports > 0 && <span className="moderation-reports">{comment.reports} report{comment.reports === 1 ? "" : "s"}</span>}
              {comment.hidden && <span className="moderation-reports">Hidden{comment.hiddenBy === "reports" ? " by reports" : ""}</span>}
            </div>
            <p>{comment.body}</p>
            <button type="button" className="secondary-button" onClick={() => void toggle(comment)}>{comment.hidden ? "Show again" : "Hide"}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
