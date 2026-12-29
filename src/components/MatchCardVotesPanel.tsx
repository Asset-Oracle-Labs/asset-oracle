import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { encodeAbiParameters, keccak256, type Address } from "viem";
import { useReadContract, useReadContracts, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { API_BASE_URL } from "../config/env";
import { VERIFY_QUESTION_STATUS, VERIFY_VOTING_PERIOD_SECONDS, assetOracleVerifyAbi } from "../contracts/assetOracleVerify";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { friendlyError } from "../utils/friendlyError";
import { cardReadiness, confirmationsNote, voteConfirmations, type MatchCardDetail } from "../utils/matchCardVoting";

/**
 * Validators' votes on match cards (owner, 29 Dec 2026): one card per match. The card lists every option a slip
 * picked with its verified result, and the validator votes once for the whole match, like the markets' "Vote on all".
 * Each option is still its own Verify question, so the vote is one wallet confirmation through voteMany (up to 25
 * options; a bigger match asks once per 25). Until the bot has read the game's result there is nothing to vote on, so
 * the card says when voting opens instead of showing a button. Every validator's evidence for the same answer is the
 * same fingerprint (card, option, answer), so three matching votes agree on Verify.
 */
type Question = MatchCardDetail["questions"][number];
type Item = { card: MatchCardDetail; q: Question; questionId: bigint; askedAt: number };
const OUTCOME = { YES: 1, NO: 2, INVALID: 3 } as const;
const LABEL = ["", "YES", "NO", "INVALID"];

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`The server answered ${response.status}.`);
  return response.json() as Promise<T>;
}

export function cardEvidence(cardId: string, index: number, outcome: number): `0x${string}` {
  return keccak256(encodeAbiParameters([{ type: "string" }, { type: "uint256" }, { type: "uint256" }, { type: "uint8" }], ["asset-oracle-match-card", BigInt(cardId), BigInt(index), outcome]));
}

/** The live match cards with their options, shared by the validators' tab and the owner's Admin page. */
export function useLiveMatchCards() {
  return useQuery({
    queryKey: ["match-cards", "live-detail"],
    queryFn: async () => {
      const list = await getJson<{ enabled: boolean; contract?: string; cards: Array<{ id: string }> }>("/api/match-cards?status=live");
      const cards = await Promise.all(list.cards.map((card) => getJson<MatchCardDetail>(`/api/match-cards/${card.id}`)));
      return { enabled: list.enabled, contract: list.contract ?? null, cards };
    },
    refetchInterval: 60_000,
  });
}

const when = (ms: number) => new Date(ms).toLocaleString();

export default function MatchCardVotesPanel({ verifyAddress, validator }: { verifyAddress: Address; validator: Address }) {
  const transaction = useSelectedTransactionContext();
  const cards = useLiveMatchCards();
  const asked = useMemo(() => (cards.data?.cards ?? []).flatMap((card) => (card.cardId ? card.questions : [])
    .filter((q) => q.verifyQuestionId)
    .map((q) => ({ card, q, questionId: BigInt(q.verifyQuestionId!) }))), [cards.data]);
  const states = useReadContracts({
    contracts: asked.flatMap(({ questionId }) => [
      { address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "getQuestion", args: [questionId] },
      { address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "hasVoted", args: [questionId, false, validator] },
    ]),
    query: { enabled: asked.length > 0, refetchInterval: 30_000 },
  });
  const batch = useReadContract({ address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "MAX_BATCH_VOTES", query: { retry: false, staleTime: 300_000 } });
  const batchSize = batch.data ? Math.min(25, Number(batch.data)) : 0;
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [confirmChanged, setConfirmChanged] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ card: string; text: string } | null>(null);
  const [votingCard, setVotingCard] = useState<string | null>(null);
  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });
  useEffect(() => { if (error && votingCard) setNotice({ card: votingCard, text: friendlyError(error, "Vote failed.") }); }, [error]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!receipt.isSuccess || !votingCard) return;
    setNotice({ card: votingCard, text: "Vote recorded." });
    void states.refetch();
  }, [receipt.isSuccess]); // eslint-disable-line react-hooks/exhaustive-deps

  const open: Item[] = asked.flatMap((item, i) => {
    const question = states.data?.[2 * i]?.result as { status: number; askedAt: bigint } | undefined;
    const voted = states.data?.[2 * i + 1]?.result as boolean | undefined;
    return question && Number(question.status) === VERIFY_QUESTION_STATUS.VOTING && voted === false
      ? [{ ...item, askedAt: Number(question.askedAt) * 1000 }] : [];
  });
  const busy = isPending || (Boolean(txHash) && receipt.isLoading);

  function voteCard(card: MatchCardDetail, items: Item[]) {
    const answers = items.map((item) => ({ item, outcome: choices[`${card.id}-${item.q.index}`] ?? (item.q.suggested ? OUTCOME[item.q.suggested] : 0) }));
    const missing = answers.filter(({ outcome }) => !outcome).length;
    if (missing > 0) {
      setNotice({ card: card.id, text: `Choose an answer for the ${missing} option${missing === 1 ? "" : "s"} with no verified result first.` });
      return;
    }
    const changed = answers.filter(({ item, outcome }) => item.q.suggested && OUTCOME[item.q.suggested] !== outcome).length;
    if (changed > 0 && confirmChanged !== card.id) {
      setConfirmChanged(card.id);
      setNotice({ card: card.id, text: `You changed ${changed} answer${changed === 1 ? "" : "s"} from the verified result. Press vote again only if you are sure.` });
      return;
    }
    const round = voteConfirmations(answers, batchSize)[0];
    if (!round?.length || !card.cardId) return;
    setConfirmChanged(null);
    setNotice(null);
    setVotingCard(card.id);
    reset();
    writeContract({
      address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "voteMany",
      args: [
        round.map(({ item }) => item.questionId),
        round.map(({ outcome }) => outcome),
        round.map(({ item, outcome }) => cardEvidence(card.cardId!, item.q.index, outcome)),
      ],
      chainId: transaction.chainId,
    });
  }

  if (cards.isLoading || (asked.length > 0 && states.isLoading)) return <p role="status">Loading match cards…</p>;
  if (cards.isError) return <div className="empty-state" role="alert"><h3>Could not load the match cards</h3><p>The server did not answer. Try again in a moment.</p><button className="secondary-button" type="button" onClick={() => void cards.refetch()}>Retry</button></div>;
  if (open.length === 0) return <div className="empty-state"><h3>No match cards to vote on</h3><p>When a match card closes, it appears here as one card for the match, with every option players picked and the verified result once the game is over.</p></div>;

  const byCard = new Map<string, Item[]>();
  for (const item of open) byCard.set(item.card.id, [...(byCard.get(item.card.id) ?? []), item]);
  const now = Date.now();
  // Cards you can vote on first, then the ones waiting for the game's result.
  const list = [...byCard.values()]
    .map((items) => ({ items, card: items[0]!.card, ready: cardReadiness(items[0]!.card, now) }))
    .sort((a, b) => Number(a.ready.state === "waiting") - Number(b.ready.state === "waiting") || Date.parse(a.card.lockTime) - Date.parse(b.card.lockTime));

  return (
    <div className="validator-market-list">
      {list.map(({ items, card, ready }) => {
        const deadline = Math.min(...items.map((item) => item.askedAt)) + VERIFY_VOTING_PERIOD_SECONDS * 1000;
        const thisBusy = busy && votingCard === card.id;
        const rounds = voteConfirmations(items, batchSize).length;
        return (
          <article key={card.id} className="validator-market-card match-card-vote">
            <div className="validator-market-card-header">
              <span className="eyebrow">MATCH CARD{card.competition ? ` · ${card.competition.toUpperCase()}` : ""}</span>
              <span className="validator-status-pill">{ready.state === "waiting" ? "Result not in yet" : ready.state === "by-hand" ? "Check by hand" : "Ready for validation"}</span>
            </div>
            <h2>{card.title}</h2>
            <p className="market-description">Kicked off {when(Date.parse(card.lockTime))} · {items.length} option{items.length === 1 ? "" : "s"} to decide</p>
            {ready.state === "waiting" ? <div className="validator-evidence">
              <span>Status</span>
              <strong>{ready.opensAt && ready.opensAt > now ? `Voting opens after ${when(ready.opensAt)}` : "Voting opens once the game's result is read"}</strong>
              <p>The game's result is not in yet, so there is nothing to vote on. The verified result for each option appears here once the bot reads it{ready.byHandFrom ? `; if the provider has none by ${when(ready.byHandFrom)}, you check the game yourself` : ""}.</p>
            </div> : <>
              <p className={`validator-vote-count${now > deadline - 3_600_000 ? " time-slot-overdue" : ""}`}>Check the verified results, then vote once for the whole match. Vote before {when(deadline)}.</p>
              {ready.state === "by-hand" && <p className="disabled-note">The provider never showed this game's result. Check the game yourself and choose an answer for each option.</p>}
            </>}
            <ul className="match-card-vote-options" aria-label={`Options on ${card.title}`}>
              {items.map(({ q }) => {
                const key = `${card.id}-${q.index}`;
                const chosen = choices[key] ?? (q.suggested ? OUTCOME[q.suggested] : 0);
                const changed = Boolean(q.suggested && chosen && OUTCOME[q.suggested] !== chosen);
                return (
                  <li key={key}>
                    <span className="match-card-vote-option">{q.text}</span>
                    <span className="match-card-vote-result">
                      {ready.state === "waiting" ? <em>Result pending</em> : q.suggested ? <strong>{q.suggested}</strong> : <em>No verified result</em>}
                      {ready.state !== "waiting" && (
                        <select aria-label={`Your answer: ${q.text}`} value={chosen || ""} disabled={thisBusy}
                          onChange={(event) => { setConfirmChanged(null); setChoices({ ...choices, [key]: Number(event.target.value) }); }}>
                          {!chosen && <option value="">Choose</option>}
                          {[1, 2, 3].map((outcome) => <option key={outcome} value={outcome}>{LABEL[outcome]}</option>)}
                        </select>
                      )}
                    </span>
                    {changed && <span className="disabled-note">Differs from the verified result</span>}
                  </li>
                );
              })}
            </ul>
            {notice?.card === card.id && <p className="trade-message" role="status">{notice.text}</p>}
            {ready.state !== "waiting" && batchSize > 0 && <>
              <button className="primary-button" type="button" disabled={busy} onClick={() => voteCard(card, items)}>
                {thisBusy ? (isPending ? "Confirm in your wallet…" : "Recording vote…") : rounds > 1 ? `Vote on this match (${Math.min(items.length, batchSize)} of ${items.length} options)` : "Vote on this match"}
              </button>
              <p className="market-description">{confirmationsNote(items.length, batchSize)}</p>
            </>}
            {ready.state !== "waiting" && batch.isError && <p className="disabled-note">This Verify contract can't take a vote on a whole match. Ask the owner.</p>}
          </article>
        );
      })}
    </div>
  );
}
