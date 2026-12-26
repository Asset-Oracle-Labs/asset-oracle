import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { encodeAbiParameters, keccak256, type Address } from "viem";
import { useReadContract, useReadContracts, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { API_BASE_URL } from "../config/env";
import { VERIFY_QUESTION_STATUS, assetOracleVerifyAbi } from "../contracts/assetOracleVerify";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { friendlyError } from "../utils/friendlyError";

/**
 * Validators' votes on match card questions (owner, 26 Dec 2026). Only questions a slip picked are asked on Verify.
 * The bot reads each game's result once and suggests an answer for every question; a validator can vote all the
 * suggestions in one transaction or choose each answer. Every validator's evidence for the same answer is the same
 * fingerprint (card, question, answer), so three matching votes agree on Verify.
 */
type Question = { index: number; text: string; suggested: "YES" | "NO" | "INVALID" | null; verifyQuestionId: string | null };
type Card = { id: string; cardId: string | null; title: string; lockTime: string; questions: Question[] };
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

export default function MatchCardVotesPanel({ verifyAddress, validator }: { verifyAddress: Address; validator: Address }) {
  const transaction = useSelectedTransactionContext();
  const cards = useQuery({
    queryKey: ["match-cards", "live-detail"],
    queryFn: async () => {
      const list = await getJson<{ enabled: boolean; cards: Array<{ id: string }> }>("/api/match-cards?status=live");
      return Promise.all(list.cards.map((card) => getJson<Card>(`/api/match-cards/${card.id}`)));
    },
    refetchInterval: 60_000,
  });
  const asked = useMemo(() => (cards.data ?? []).flatMap((card) => card.questions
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
  const [notice, setNotice] = useState("");
  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });
  useEffect(() => { if (error) setNotice(friendlyError(error, "Vote failed.")); }, [error]);
  useEffect(() => { if (receipt.isSuccess) { setNotice("Vote recorded."); void states.refetch(); } }, [receipt.isSuccess]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = asked.filter((_, i) => {
    const question = states.data?.[2 * i]?.result as { status: number } | undefined;
    const voted = states.data?.[2 * i + 1]?.result as boolean | undefined;
    return question && Number(question.status) === VERIFY_QUESTION_STATUS.VOTING && voted === false;
  });
  const busy = isPending || (Boolean(txHash) && receipt.isLoading);

  function voteOne(cardId: string, index: number, questionId: bigint, outcome: number) {
    setNotice("");
    reset();
    writeContract({ address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "vote", args: [questionId, outcome, cardEvidence(cardId, index, outcome)], chainId: transaction.chainId });
  }
  function voteSuggested(items: typeof open) {
    const ready = items.filter(({ q }) => q.suggested).slice(0, batchSize);
    if (ready.length === 0) return;
    setNotice("");
    reset();
    writeContract({
      address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "voteMany",
      args: [
        ready.map(({ questionId }) => questionId),
        ready.map(({ q }) => OUTCOME[q.suggested!]),
        ready.map(({ card, q }) => cardEvidence(card.cardId!, q.index, OUTCOME[q.suggested!])),
      ],
      chainId: transaction.chainId,
    });
  }

  if (cards.isLoading || (asked.length > 0 && states.isLoading)) return <p role="status">Loading match card questions…</p>;
  if (open.length === 0) return <div className="empty-state"><h3>No match card questions to vote on</h3><p>When a match card closes, the questions players picked appear here with the provider's result once the game is over.</p></div>;

  const byCard = new Map<string, typeof open>();
  for (const item of open) byCard.set(item.card.id, [...(byCard.get(item.card.id) ?? []), item]);
  return (
    <div className="validator-list">
      {notice && <p className="trade-message" role="status">{notice}</p>}
      {[...byCard.values()].map((items) => {
        const card = items[0]!.card;
        const suggested = items.filter(({ q }) => q.suggested).length;
        return (
          <article key={card.id} className="validator-market-card">
            <h3>{card.title}</h3>
            <p className="validator-vote-count">{items.length} question{items.length === 1 ? "" : "s"} to vote on · {suggested} with the provider's result</p>
            {batchSize > 0 && suggested > 0 && (
              <button className="primary-button" type="button" disabled={busy} onClick={() => voteSuggested(items)}>
                {busy ? "Confirm in your wallet…" : `Vote the provider's result on ${Math.min(suggested, batchSize)}`}
              </button>
            )}
            <ul className="validator-vote-all-list">
              {items.map(({ q, questionId }) => {
                const key = `${card.id}-${q.index}`;
                const chosen = choices[key] ?? (q.suggested ? OUTCOME[q.suggested] : 0);
                return (
                  <li key={key}>
                    <p>{q.text}</p>
                    <p className="disabled-note">{q.suggested ? `Provider result: ${q.suggested}` : "No provider result: check the game yourself."}</p>
                    <div className="validator-market-meta">
                      {[1, 2, 3].map((outcome) => (
                        <button key={outcome} type="button" className={chosen === outcome ? "primary-button" : "secondary-button"} disabled={busy}
                          onClick={() => { setChoices({ ...choices, [key]: outcome }); voteOne(card.cardId!, q.index, questionId, outcome); }}>
                          Vote {LABEL[outcome]}
                        </button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </article>
        );
      })}
    </div>
  );
}
