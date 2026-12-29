import { useMemo } from "react";
import { useReadContract, useReadContracts } from "wagmi";
import type { Address } from "viem";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { NETWORK } from "../config/network";
import { matchCardsAbi } from "../contracts/matchCards";
import { VERIFY_QUESTION_STATUS, VERIFY_VOTING_PERIOD_SECONDS, assetOracleVerifyAbi } from "../contracts/assetOracleVerify";
import { shortAddress } from "../utils/ownerHandover";
import { cardReadiness, type MatchCardDetail } from "../utils/matchCardVoting";
import { useLiveMatchCards } from "./MatchCardVotesPanel";

/**
 * Admin › Verify › Match cards (owner, 29 Dec 2026; read only): every match card waiting on validators, so the owner
 * can see which validator still has to vote and call their attention. A card shows as "not open for voting yet" while
 * the game's result is not in, exactly as validators see it on their page, so the owner doesn't chase a vote that
 * can't be cast yet. Cards come from the server's live list; votes are read from Verify.
 */
const SEATS = 5;
const VOTES_TO_DECIDE = 3;
const OUTCOME = ["", "YES", "NO", "INVALID"];
const seatAbi = [
  { type: "function", name: "validators", stateMutability: "view", inputs: [{ name: "", type: "uint256" }], outputs: [{ type: "address" }] },
] as const;
const when = (ms: number) => new Date(ms).toLocaleString();

type QuestionState = { status: number; outcome: number; askedAt: bigint; proposedAt: bigint; challengePeriod: bigint };
type Stage = "not-open" | "needs-votes" | "agreed" | "decided";
const STAGE_LABEL: Record<Stage, string> = {
  "not-open": "Not open for voting yet",
  "needs-votes": "Needs validator votes",
  agreed: "Agreed · challenge window",
  decided: "Decided · waiting to pay out",
};

export default function OwnerMatchCardsPanel() {
  const chainId = NETWORK.chainId;
  const cards = useLiveMatchCards();
  const contract = cards.data?.contract && /^0x[0-9a-fA-F]{40}$/.test(cards.data.contract) ? (cards.data.contract as Address) : undefined;
  const verifyRead = useReadContract({ address: contract, abi: matchCardsAbi, functionName: "verify", chainId, query: { enabled: Boolean(contract), staleTime: 600_000 } });
  const verify = verifyRead.data as Address | undefined;
  const seats = useReadContracts({
    contracts: verify ? Array.from({ length: SEATS }, (_, seat) => ({ address: verify, abi: seatAbi, functionName: "validators" as const, args: [BigInt(seat)] as const, chainId })) : [],
    query: { enabled: Boolean(verify), staleTime: 600_000 },
  });
  const roster = (seats.data ?? []).flatMap((read) => (read.status === "success" ? [String(read.result) as Address] : []));

  const asked = useMemo(() => (cards.data?.cards ?? []).flatMap((card) => card.questions
    .filter((q) => q.verifyQuestionId)
    .map((q) => ({ card, index: q.index, questionId: BigInt(q.verifyQuestionId!) }))), [cards.data]);
  const questions = useReadContracts({
    contracts: verify ? asked.map(({ questionId }) => ({ address: verify, abi: assetOracleVerifyAbi, functionName: "getQuestion" as const, args: [questionId] as const, chainId })) : [],
    query: { enabled: Boolean(verify) && asked.length > 0, refetchInterval: 30_000 },
  });
  const stateOf = (i: number) => (questions.data?.[i]?.status === "success" ? (questions.data[i].result as unknown as QuestionState) : null);
  const voting = asked.map((item, i) => ({ ...item, i })).filter(({ i }) => Number(stateOf(i)?.status) === VERIFY_QUESTION_STATUS.VOTING);
  const votes = useReadContracts({
    contracts: verify && roster.length === SEATS ? voting.flatMap(({ questionId }) => roster.map((seat) => ({
      address: verify, abi: assetOracleVerifyAbi, functionName: "hasVoted" as const, args: [questionId, false, seat] as const, chainId,
    }))) : [],
    query: { enabled: Boolean(verify) && roster.length === SEATS && voting.length > 0, refetchInterval: 30_000 },
  });

  const now = Date.now();
  const summaries = (cards.data?.cards ?? []).map((card: MatchCardDetail) => {
    const mine = asked.map((item, i) => ({ ...item, i })).filter((item) => item.card.id === card.id);
    const states = mine.map(({ i }) => stateOf(i));
    const open = mine.filter(({ i }) => Number(stateOf(i)?.status) === VERIFY_QUESTION_STATUS.VOTING);
    const proposed = states.filter((q) => Number(q?.status) === VERIFY_QUESTION_STATUS.PROPOSED);
    const ready = cardReadiness(card, now);
    const stage: Stage = open.length > 0 ? (ready.state === "waiting" ? "not-open" : "needs-votes") : proposed.length > 0 ? "agreed" : "decided";
    // For each seat, how many of the card's open options it has voted on.
    const seatVotes = roster.map((seat, s) => {
      let voted = 0;
      for (const item of open) {
        const at = voting.findIndex((v) => v.i === item.i);
        const read = votes.data?.[at * SEATS + s];
        if (read?.status === "success" && read.result === true) voted++;
      }
      return { seat, number: s + 1, voted };
    });
    const askedAt = open.map(({ i }) => Number(stateOf(i)?.askedAt ?? 0n) * 1000).filter((ms) => ms > 0);
    const deadline = askedAt.length ? Math.min(...askedAt) + VERIFY_VOTING_PERIOD_SECONDS * 1000 : null;
    const challengeEnds = proposed.length ? Math.max(...proposed.map((q) => Number(q!.proposedAt + q!.challengePeriod) * 1000)) : null;
    const outcomes = states.filter((q) => q && Number(q.status) >= VERIFY_QUESTION_STATUS.PROPOSED).map((q) => OUTCOME[Number(q!.outcome)] ?? "?");
    return { card, asked: mine.length, open: open.length, stage, ready, seatVotes, deadline, challengeEnds, decided: outcomes.length };
  }).filter((summary) => summary.asked > 0);
  const order: Stage[] = ["needs-votes", "not-open", "agreed", "decided"];
  summaries.sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage) || Date.parse(a.card.lockTime) - Date.parse(b.card.lockTime));
  const count = (stage: Stage) => summaries.filter((summary) => summary.stage === stage).length;
  const loading = cards.isLoading || (Boolean(contract) && verifyRead.isLoading) || (asked.length > 0 && questions.isLoading);
  const refresh = () => { void cards.refetch(); void questions.refetch(); void votes.refetch(); };

  return <section className="page-section owner-validation">
    <div className="section-heading">
      <div>
        <span className="eyebrow"><ShieldCheck size={14} /> OWNER ONLY · READ ONLY</span>
        <h2>Match cards</h2>
        <p>Every match card waiting on validators on {NETWORK.chainName}. Each card shows which validators still have to vote, so you can call their attention. A card is not open for voting until the game's result is in; it shows when voting opens. A card leaves once it is paid out or refunded.</p>
      </div>
      <button className="secondary-button refresh-action-button" type="button" onClick={refresh}>
        <RefreshCw size={16} /> Refresh
      </button>
    </div>
    {cards.isError && <p role="alert">The match cards could not be loaded just now. Press Refresh to try again.</p>}
    {cards.data && !cards.data.enabled && <div className="empty-state"><h3>Match cards are off</h3><p>Match cards are not switched on for {NETWORK.chainName}, so there is nothing to track.</p></div>}
    {verifyRead.isError && <p role="alert">The match cards contract could not be read on {NETWORK.chainName}. Press Refresh to try again.</p>}
    {loading ? <p role="status">Reading match cards…</p>
      : cards.data?.enabled && summaries.length === 0 ? <div className="empty-state"><h3>No match cards pending</h3><p>No closed match card is waiting on validators.</p></div>
      : summaries.length > 0 && <div className="validator-market-list">
        <p className="validator-vote-count" role="status">{count("needs-votes")} need votes now · {count("not-open")} not open for voting yet · {count("agreed") + count("decided")} agreed or decided</p>
        {summaries.map(({ card, asked: total, open, stage, ready, seatVotes, deadline, challengeEnds, decided }) => (
          <article key={card.id} className="validator-market-card">
            <div className="validator-market-card-header">
              <span className="eyebrow">MATCH CARD{card.cardId ? ` #${card.cardId}` : ""}</span>
              <span className="validator-status-pill">{STAGE_LABEL[stage]}</span>
            </div>
            <h3>{card.title}</h3>
            <p className="market-description">Kicked off {when(Date.parse(card.lockTime))}{card.competition ? ` · ${card.competition}` : ""} · {total} option{total === 1 ? "" : "s"} asked on Verify · {decided} decided</p>
            {stage === "not-open" && ready.state === "waiting" && <p className="validator-vote-count">
              {ready.opensAt && ready.opensAt > now ? `Voting opens after ${when(ready.opensAt)}, once the game's result is read.` : "Voting opens once the bot reads the game's result."}
              {ready.byHandFrom ? ` If the provider has none by ${when(ready.byHandFrom)}, validators check it by hand.` : ""}
            </p>}
            {stage === "needs-votes" && <>
              <p className="validator-vote-count">{open} option{open === 1 ? "" : "s"} still voting · {VOTES_TO_DECIDE} matching votes decide each{deadline ? ` · voting ends ${when(deadline)}` : ""}</p>
              {roster.length === SEATS ? <ul className="validator-vote-all-list">
                {seatVotes.map(({ seat, number, voted }) => <li key={seat}>
                  Seat {number} ({shortAddress(seat)}): {votes.data ? (voted >= open ? "voted" : voted === 0 ? "not voted yet" : `voted on ${voted} of ${open}`) : "checking…"}
                </li>)}
              </ul> : <p className="market-description">Reading the validator seats…</p>}
            </>}
            {stage === "agreed" && challengeEnds && <p className="validator-vote-count">Validators agreed · challenge window ends {when(challengeEnds)}</p>}
            {stage === "decided" && <p className="validator-vote-count">Every option is decided · the bot pays out next</p>}
          </article>
        ))}
      </div>}
  </section>;
}
