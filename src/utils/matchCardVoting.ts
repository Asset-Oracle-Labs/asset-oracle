/**
 * Match card voting (owner, 29 Dec 2026): validators see one card per match, with every option and its verified result,
 * and vote once for the whole card. Each option is still its own question on Verify, so "once" is one wallet
 * confirmation through Verify's voteMany, which takes up to 25 answers at a time. A match with more open options asks
 * the wallet once per 25. Pure, so it can be tested without a wallet or a chain.
 */

export type MatchCardResultCheck = "waiting" | "read" | "by-hand";

/** A card from GET /api/match-cards/:id. resultCheck, resolveAfter and byHandFrom come from servers since 29 Dec 2026. */
export type MatchCardDetail = {
  id: string;
  cardId: string | null;
  title: string;
  competition?: string | null;
  lockTime: string;
  resultRead?: boolean;
  resultCheck?: MatchCardResultCheck;
  resolveAfter?: string;
  byHandFrom?: string;
  questions: { index: number; text: string; suggested: "YES" | "NO" | "INVALID" | null; verifyQuestionId: string | null }[];
};

/** Before the server said when it gives up on the provider, validators checked by hand this long after kickoff. */
const OLD_SERVER_BY_HAND_MS = 15 * 3_600_000;

export type CardReadiness =
  | { state: "waiting"; opensAt: number | null; byHandFrom: number | null }
  | { state: "read" }
  | { state: "by-hand" };

/**
 * Pure: whether validators can vote on a card now. "waiting": the game's result is not read yet, so there is nothing
 * to vote on (Verify says when it opens). "read": the provider's result is in. "by-hand": the provider never showed a
 * result, so validators check the game themselves.
 */
export function cardReadiness(card: Pick<MatchCardDetail, "lockTime" | "resultRead" | "resultCheck" | "resolveAfter" | "byHandFrom">, now = Date.now()): CardReadiness {
  const time = (value?: string) => {
    const ms = value ? Date.parse(value) : NaN;
    return Number.isFinite(ms) ? ms : null;
  };
  if (card.resultCheck === "read" || card.resultRead) return { state: "read" };
  if (card.resultCheck === "by-hand") return { state: "by-hand" };
  const byHandFrom = time(card.byHandFrom) ?? ((time(card.lockTime) ?? NaN) + OLD_SERVER_BY_HAND_MS);
  if (Number.isFinite(byHandFrom) && now >= byHandFrom) return { state: "by-hand" };
  return { state: "waiting", opensAt: time(card.resolveAfter), byHandFrom: Number.isFinite(byHandFrom) ? byHandFrom : null };
}

/** Pure: the answers of one card split into wallet confirmations of at most `size` (Verify's batch size, 25). */
export function voteConfirmations<T>(items: readonly T[], size: number): T[][] {
  if (size <= 0) return items.length ? [items.slice()] : [];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Pure: the line under a card's vote button that says how many wallet confirmations it takes. */
export function confirmationsNote(options: number, size: number): string {
  if (options <= 0) return "";
  const rounds = size > 0 ? Math.ceil(options / size) : 1;
  if (rounds <= 1) return `One wallet confirmation covers all ${options} option${options === 1 ? "" : "s"}.`;
  return `This match has ${options} options, so your wallet asks ${rounds} times (${size} at a time).`;
}
