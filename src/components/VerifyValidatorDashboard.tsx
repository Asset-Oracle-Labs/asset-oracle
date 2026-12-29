import { useEffect, useMemo, useRef, useState } from "react";
import { isLargeMarket, LARGE_MARKET_POOL_TOKENS } from "../utils/largeMarket";
import { useQuery } from "@tanstack/react-query";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import { encodeAbiParameters, keccak256, type Address } from "viem";
import { sharedVoteFingerprint } from "../utils/voteFingerprint";
import { useAccount, useChainId, useReadContract, useReadContracts, useSignMessage, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { ArrowUpRight, RefreshCw, ShieldCheck } from "lucide-react";
import BrandedSelect from "./BrandedSelect";
import PartnerQuestionsPanel from "./PartnerQuestionsPanel";
import MatchCardVotesPanel from "./MatchCardVotesPanel";
import { useRouteTab } from "../hooks/useRouteTab";
import { getMarketResolutionVerification, recordValidatorSourceLink, type MarketResolutionVerification } from "../markets/marketApi";
import { MARKET_STATUS, assetOracleMarketManagerAbi } from "../contracts/assetOracle";
import {
  VERIFY_QUESTION_STATUS, VERIFY_DISPUTE_TIMEOUT_SECONDS, VERIFY_VOTING_PERIOD_SECONDS, assetOracleVerifyAbi, marketManagerV5Abi,
} from "../contracts/assetOracleVerify";
import { NETWORK, explorerTxUrl } from "../config/network";
import { providerName } from "../utils/providerName";
import { safeHttpUrl } from "../utils/safeUrl";
import { useVerifyValidatorCheck } from "../hooks/useValidatorAccess";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { formatFigure } from "../utils/formatFigure";
import { shortTinyInText } from "../utils/tinyNumber";
import { votingReadiness } from "../utils/votingReadiness";

/**
 * Validator dashboard: results are decided on Asset Oracle Verify (5 validators, 3 matching votes), so votes go to
 * the Verify contract.
 */
const SECTIONS = ["voting", "disputed", "partner", "cards"] as const;

type ChainMarket = {
  id: bigint; question: string; resolutionRules: string; evidenceSource: string; closeTime: bigint;
  totalStaked: bigint; status: number;
};
type Question = {
  askedAt: bigint; proposedAt: bigint; disputeFiledAt: bigint; challengePeriod: bigint; status: number; outcome: number;
  disputed: boolean; challengedOutcome: number; evidenceHash: `0x${string}`;
};
type Row = { market: ChainMarket; questionId: bigint; question: Question };

const OUTCOME_LABEL = ["", "YES", "NO", "INVALID"];


function voteKey(outcome: number, evidenceHash: `0x${string}`) {
  return keccak256(encodeAbiParameters([{ type: "uint8" }, { type: "bytes32" }], [outcome, evidenceHash]));
}

function rulesText(value: string) {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (parsed && typeof parsed === "object" && "description" in parsed && typeof (parsed as { description?: unknown }).description === "string") {
      return (parsed as { description: string }).description;
    }
  } catch { /* plain text */ }
  return value;
}

export default function VerifyValidatorDashboard({ routeDepth = 1, verifyAddress }: { routeDepth?: number; verifyAddress: Address }) {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const transaction = useSelectedTransactionContext();
  const { signMessageAsync } = useSignMessage();
  // Verify's five-wallet roster is the dashboard access list; the contract remains authoritative for each vote.
  const verifyPilot = useVerifyValidatorCheck(address, true);
  const allowed = Boolean(address && verifyPilot.data?.validator === true && transaction.isReady && chainId === transaction.chainId);
  const manager = transaction.managerAddress as Address;
  const [routeSection, setSection] = useRouteTab("validator-section", SECTIONS, "voting", routeDepth);
  const partnerTab = verifyPilot.data?.enabled === true;
  const section = routeSection === "partner" && !partnerTab ? "voting" : routeSection;

  // Discover markets from the configured on-chain manager, not the generic backend settlement queue.
  // That queue applies unrelated visibility, age and lifecycle filters and can hide live Verify questions.
  const marketCount = useReadContract({
    address: manager, abi: assetOracleMarketManagerAbi, functionName: "marketCount",
    query: { enabled: allowed, refetchInterval: 30_000, retry: 2 },
  });
  const marketIds = useMemo(() => {
    const count = marketCount.data;
    if (typeof count !== "bigint" || count <= 0n) return [];
    return Array.from({ length: Number(count) }, (_, index) => BigInt(index + 1));
  }, [marketCount.data]);
  const marketReads = useReadContracts({
    contracts: marketIds.map((id) => ({
      address: manager, abi: assetOracleMarketManagerAbi, functionName: "getMarket" as const, args: [id] as const,
    })),
    query: { enabled: allowed && marketIds.length > 0, refetchInterval: 30_000 },
  });
  const closed = useMemo(() => (marketReads.data ?? [])
    .map((read) => (read.status === "success" ? (read.result as unknown as ChainMarket) : null))
    .filter((market): market is ChainMarket => Boolean(market && market.status === MARKET_STATUS.CLOSED)), [marketReads.data]);
  const idReads = useReadContracts({
    contracts: closed.map((market) => ({ address: manager, abi: marketManagerV5Abi, functionName: "verifyQuestionId" as const, args: [market.id] as const })),
    query: { enabled: allowed && closed.length > 0, refetchInterval: 30_000 },
  });
  const questionIds = closed.map((_, index) => (idReads.data?.[index]?.status === "success" ? (idReads.data[index].result as bigint) : 0n));
  const questionReads = useReadContracts({
    contracts: questionIds.map((id) => ({ address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "getQuestion" as const, args: [id] as const })),
    query: { enabled: allowed && questionIds.some((id) => id > 0n), refetchInterval: 20_000 },
  });
  const rows: Row[] = useMemo(() => closed.flatMap((market, index) => {
    const read = questionReads.data?.[index];
    if (!questionIds[index] || read?.status !== "success") return [];
    return [{ market, questionId: questionIds[index], question: read.result as unknown as Question }];
  }), [closed, questionIds, questionReads.data]);

  const votedReads = useReadContracts({
    contracts: address ? rows.map((row) => ({
      address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "hasVoted" as const,
      args: [row.questionId, row.question.status === VERIFY_QUESTION_STATUS.DISPUTED, address] as const,
    })) : [],
    query: { enabled: allowed && rows.length > 0, refetchInterval: 20_000 },
  });
  const hasVoted = (index: number) => votedReads.data?.[index]?.status === "success" && votedReads.data[index].result === true;

  // The bot's prepared result for each market, so agreeing with it is one click.
  const recommendations = useQuery({
    queryKey: ["v5-validator-recommendations", rows.map((row) => row.market.id.toString()).join(",")],
    queryFn: async () => {
      const found: Record<string, MarketResolutionVerification> = {};
      const due: Record<string, number> = {};
      await Promise.all(rows.map(async (row) => {
        try {
          const result = await getMarketResolutionVerification(row.market.id.toString(), manager, chainId);
          if (result.verification) found[row.market.id.toString()] = result.verification;
          const dueAt = result.expectedResultBy ? Date.parse(result.expectedResultBy) : NaN;
          if (Number.isFinite(dueAt)) due[row.market.id.toString()] = dueAt;
        } catch { /* none yet */ }
      }));
      return { found, due };
    },
    enabled: rows.length > 0,
    staleTime: 15_000,
    refetchInterval: 30_000,
    retry: 2,
  });
  const recommendationFor = (row: Row) => recommendations.data?.found[row.market.id.toString()];
  // Some markets close before the period they measure (tomorrow's weather, air or app flows): the result exists only
  // after the market's result time. Until then validators see the market but cannot vote on it (owner, 13 Dec 2026).
  const resultDueFor = (row: Row) => recommendations.data?.due[row.market.id.toString()] ?? null;
  // The same check the owner's Admin › Validation page uses, so both say the same about when voting opens.
  const readiness = (row: Row, at = Date.now()) => votingReadiness({
    closeTimeMs: Number(row.market.closeTime) * 1000, hasEvidence: Boolean(recommendationFor(row)), resultDueMs: resultDueFor(row),
    disputed: row.question.status === VERIFY_QUESTION_STATUS.DISPUTED,
  }, at);
  const tooEarly = (row: Row, at = Date.now()) => row.question.status === VERIFY_QUESTION_STATUS.VOTING && readiness(row, at).state === "result-not-out";

  const [outcomes, setOutcomes] = useState<Record<string, 1 | 2 | 3>>({});
  const [sources, setSources] = useState<Record<string, string>>({});
  // Official-figure markets: the number the validator read on the publisher's page (optional).
  const [figures, setFigures] = useState<Record<string, string>>({});
  const [confirmAgainst, setConfirmAgainst] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [pendingSource, setPendingSource] = useState<{ marketId: bigint; outcome: number; sourceUrl: string; figure?: number } | null>(null);
  // Deep audit D4: the markets whose bot source this validator has opened in this visit.
  const [openedSource, setOpenedSource] = useState<Set<string>>(new Set());
  const markOpened = (id: string) => setOpenedSource((current) => (current.has(id) ? current : new Set(current).add(id)));
  const largeMarket = (row: Row) => isLargeMarket(row.market.totalStaked, transaction.feeTokenDecimals);
  const handledHash = useRef<string | null>(null);
  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    const entries = Object.entries(recommendations.data?.found ?? {});
    if (!entries.length) return;
    setOutcomes((current) => {
      const next = { ...current };
      for (const [id, rec] of entries) if (next[id] === undefined) next[id] = rec.proposedOutcome === "YES" ? 1 : 2;
      return next;
    });
    setSources((current) => {
      const next = { ...current };
      for (const [id, rec] of entries) if (next[id] === undefined) next[id] = rec.sourceUrl;
      return next;
    });
  }, [recommendations.data]);

  // After a confirmed vote, save the source link for the public verification page.
  useEffect(() => {
    if (!receipt.isSuccess || !pendingSource || !address || !txHash || handledHash.current === txHash) return;
    handledHash.current = txHash;
    void recordValidatorSourceLink({
      chainId,
      address, marketId: pendingSource.marketId.toString(), managerAddress: manager, outcome: pendingSource.outcome,
      sourceUrl: pendingSource.sourceUrl, transactionHash: txHash, figure: pendingSource.figure, signMessage: async (message) => await signMessageAsync({ message }),
    }).then(() => setNotice("Vote confirmed on Verify and source link saved."))
      .catch(() => setNotice("Vote confirmed on Verify. The source link could not be saved; the vote itself stands."))
      .finally(() => setPendingSource(null));
  }, [receipt.isSuccess, pendingSource, address, txHash, manager, signMessageAsync]);

  // The fingerprint a vote commits. Verify only counts votes as matching when the answer AND the fingerprint are the
  // same, so every validator must commit the same one for a market: the bot's prepared evidence when there is one,
  // else one fingerprint for the market itself. Each validator's own source link is still saved, off-chain.
  const fingerprint = (row: Row): `0x${string}` =>
    sharedVoteFingerprint(chainId, manager, row.market.id, recommendationFor(row)?.evidenceHash);

  const countReads = useReadContracts({
    contracts: rows.map((row) => {
      const id = row.market.id.toString();
      const outcome = outcomes[id] ?? 1;
      return {
        address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "voteCount" as const,
        args: [row.questionId, row.question.status === VERIFY_QUESTION_STATUS.DISPUTED ? 1 : 0, voteKey(outcome, fingerprint(row))] as const,
      };
    }),
    query: { enabled: allowed && rows.length > 0, refetchInterval: 20_000 },
  });

  function submit(row: Row, index: number) {
    if (!allowed || hasVoted(index)) return;
    if (tooEarly(row)) {
      setNotice("This market's result is not out yet. Voting opens at its result time.");
      return;
    }
    const id = row.market.id.toString();
    const outcome = outcomes[id] ?? 1;
    const sourceUrl = (sources[id] ?? "").trim();
    try {
      const url = new URL(sourceUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("bad");
    } catch {
      setNotice("Add the http or https link to the source you checked.");
      return;
    }
    const rec = recommendationFor(row);
    if (rec && largeMarket(row) && !openedSource.has(id)) {
      setNotice(`Market #${id} is a large market: open the source and check the number before you vote.`);
      return;
    }
    const recOutcome = rec ? (rec.proposedOutcome === "YES" ? 1 : 2) : null;
    const key = `${id}-${outcome}`;
    if (recOutcome !== null && outcome !== recOutcome && confirmAgainst !== key) {
      setConfirmAgainst(key);
      setNotice(`Your choice differs from the evidence (${rec!.proposedOutcome} from ${rec!.provider}). Press vote again only if you are sure.`);
      return;
    }
    setConfirmAgainst(null);
    setNotice("");
    reset();
    const dispute = row.question.status === VERIFY_QUESTION_STATUS.DISPUTED;
    const figureText = (figures[id] ?? "").replace(/[,\s]/g, "");
    const figure = figureText ? Number(figureText) : undefined;
    if (figure !== undefined && !Number.isFinite(figure)) {
      setNotice("The official figure must be a number, such as 45.21 or 105432.7.");
      return;
    }
    setPendingSource(dispute ? null : { marketId: row.market.id, outcome, sourceUrl, ...(figure !== undefined ? { figure } : {}) });
    writeContract({
      address: verifyAddress, abi: assetOracleVerifyAbi, functionName: dispute ? "voteOnDispute" : "vote",
      args: [row.questionId, outcome, fingerprint(row)],
      chainId: transaction.chainId,
    });
  }

  // Option C, "Vote on all": every market still voting, not yet voted by this validator, with the bot's complete
  // evidence (a YES or NO answer and its fingerprint). One transaction, at most the contract's batch size. Markets
  // without evidence, or where the sources disagreed (no evidence is recorded then), never appear here.
  const batchSupport = useReadContract({
    address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "MAX_BATCH_VOTES",
    query: { enabled: allowed, retry: false, staleTime: 300_000 },
  });
  const batchSize = batchSupport.data ? Math.min(25, Number(batchSupport.data)) : 0;
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const voteAllRows = batchSize > 0 ? rows.map((row, index) => ({ row, index })).filter(({ row, index }) => {
    const rec = recommendationFor(row);
    return row.question.status === VERIFY_QUESTION_STATUS.VOTING && !hasVoted(index) && rec && !largeMarket(row)
      && (rec.proposedOutcome === "YES" || rec.proposedOutcome === "NO") && /^0x[0-9a-f]{64}$/i.test(rec.evidenceHash);
  }).slice(0, batchSize) : [];
  const voteAllChosen = voteAllRows.filter(({ row }) => !excluded.has(row.market.id.toString()));
  // A market ticked in the "Vote on all" card is shown only there. Unticking it brings back its own card below.
  const inVoteAll = new Set(voteAllChosen.map(({ row }) => row.market.id.toString()));

  function voteOnAll() {
    if (!allowed || voteAllChosen.length === 0) return;
    setNotice("");
    reset();
    setPendingSource(null); // the batch uses the bot's sources; no per-market link to save
    writeContract({
      address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "voteMany",
      args: [
        voteAllChosen.map(({ row }) => row.questionId),
        voteAllChosen.map(({ row }) => (recommendationFor(row)!.proposedOutcome === "YES" ? 1 : 2)),
        voteAllChosen.map(({ row }) => recommendationFor(row)!.evidenceHash as `0x${string}`),
      ],
      chainId: transaction.chainId,
    });
  }

  async function refresh() {
    setRefreshing(true);
    try {
      await marketCount.refetch();
      if (marketIds.length > 0) await marketReads.refetch();
      await idReads.refetch();
      await questionReads.refetch();
    } finally {
      setRefreshing(false);
    }
  }

  if (!isConnected) return <section className="validator-dashboard page-section"><h1>Validator settlement</h1><p>Connect an authorized validator wallet to continue.</p></section>;
  if (chainId !== transaction.chainId || !transaction.isReady) return <section className="validator-dashboard page-section"><h1>Validator settlement</h1><p>Switch to {NETWORK.chainName} (Chain ID {transaction.chainId}).</p></section>;
  // Only the server's own "no" closes the dashboard. While it is checking, or a check failed (the server restarting
  // after a deploy, a slow network), say so and offer a retry instead.
  if (verifyPilot.data === undefined && !verifyPilot.isError) return <section className="validator-dashboard page-section" aria-busy="true"><h1>Validator settlement</h1><p role="status">Checking Verify validator access…</p></section>;
  if (verifyPilot.data === undefined) return <section className="validator-dashboard page-section"><h1>Unable to check validator access</h1><p>The server did not answer. It may be restarting after an update; retry in a moment.</p><button className="secondary-button" type="button" onClick={() => void verifyPilot.refetch()}>Retry check</button></section>;
  if (!allowed) return <section className="validator-dashboard page-section"><h1>Access restricted</h1><p>This wallet is not on Asset Oracle Verify's configured five-validator roster.</p></section>;

  const now = Date.now();
  const shown = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row, index }) => {
      if (hasVoted(index)) return false;
      if (section === "voting") return row.question.status === VERIFY_QUESTION_STATUS.VOTING && !inVoteAll.has(row.market.id.toString());
      if (section === "disputed") return row.question.status === VERIFY_QUESTION_STATUS.DISPUTED;
      return false;
    })
    .sort((a, b) => Number(a.row.question.askedAt - b.row.question.askedAt));

  return (
    <section className="validator-dashboard page-section">
      <header className="section-heading">
        <div>
          <span className="eyebrow"><ShieldCheck size={14} /> PRIVATE VALIDATOR WORKSPACE · ASSET ORACLE VERIFY</span>
          <h1>Validator settlement</h1>
          <p>Results are decided on Asset Oracle Verify: 3 matching votes out of 5 propose a result, then the challenge window runs. If validators split with no possible majority, or no majority is reached within 48 hours, the result is INVALID and stakes are refunded. Once you vote, the market leaves your list.</p>
        </div>
        <button className="secondary-button refresh-action-button" type="button" onClick={() => void refresh()} disabled={refreshing}>
          <RefreshCw size={16} className={refreshing ? "refresh-action-spinning" : ""} /> {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </header>
      <div className="validator-access-card">
        <span>Authorized validator</span>
        <strong>{address}</strong>
        <span>3 of 5 on Asset Oracle Verify · {NETWORK.chainName}</span>
      </div>
      <ResponsiveSectionTabs as="nav" className="page-section-tabs" ariaLabel="Validator sections">
        <button type="button" className={section === "voting" ? "active" : ""} aria-pressed={section === "voting"} onClick={() => setSection("voting")}>Review & vote</button>
        <button type="button" className={section === "disputed" ? "active" : ""} aria-pressed={section === "disputed"} onClick={() => setSection("disputed")}>Disputed</button>
        {partnerTab && <button type="button" className={section === "partner" ? "active" : ""} aria-pressed={section === "partner"} onClick={() => setSection("partner")}>Partner questions</button>}
        <button type="button" className={section === "cards" ? "active" : ""} aria-pressed={section === "cards"} onClick={() => setSection("cards")}>Match cards</button>
      </ResponsiveSectionTabs>
      {section === "cards" && address ? <MatchCardVotesPanel verifyAddress={verifyAddress} validator={address} /> : section === "partner" && address ? <PartnerQuestionsPanel address={address} signMessage={async (message) => await signMessageAsync({ message })} /> : <>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">The vote was not submitted: the wallet rejected it or Verify refused it. Refresh and try again.</p>}
        {receipt.isSuccess && txHash && <p className="wallet-message" role="status">Vote confirmed. <a href={explorerTxUrl(txHash)} target="_blank" rel="noreferrer">View transaction <ArrowUpRight size={13} /></a></p>}
        {marketCount.isError || (marketReads.isError && !marketReads.data) ? <div className="empty-state" role="alert">
            <h3>Could not load the markets</h3>
            <p>The configured market contract or network did not answer. Check the connection, then retry.</p>
            <button className="secondary-button" type="button" onClick={() => void refresh()} disabled={refreshing}>{refreshing ? "Retrying…" : "Retry"}</button>
          </div>
          : marketCount.isLoading || marketReads.isLoading || idReads.isLoading || questionReads.isLoading ? <p role="status">Loading markets directly from Asset Chain…</p>
          : shown.length === 0 && !(section === "voting" && voteAllRows.length > 0) ? <div className="empty-state"><h3>{section === "disputed" ? "No disputed markets" : "Nothing to vote on"}</h3><p>{section === "disputed" ? "A market appears here when a participant disputes its proposed result and validators must vote again." : "Closed markets waiting for your vote appear here, with the bot's prepared result."}</p></div>
          : <div className="validator-market-list">
            {section === "voting" && voteAllRows.length > 0 && <article className="validator-market-card validator-vote-all">
              <div className="validator-market-card-header"><span className="eyebrow">VOTE ON ALL</span><strong>{voteAllChosen.length} of {voteAllRows.length}</strong><span className="validator-status-pill">One confirmation</span></div>
              <h2>Agree with the evidence on these markets</h2>
              <p>Each vote is the bot's evidence-backed answer, cast from your own wallet. Untick any you want to check yourself; it then gets its own card below. Markets with a pool of {LARGE_MARKET_POOL_TOKENS} {NETWORK.feeToken.symbol} or more are never here: open their source on their own card.</p>
              <ul className="validator-vote-all-list">
                {voteAllRows.map(({ row }) => {
                  const id = row.market.id.toString();
                  const rec = recommendationFor(row)!;
                  return <li key={id}>
                    <label>
                      <input type="checkbox" checked={!excluded.has(id)} onChange={() => setExcluded((current) => {
                        const next = new Set(current);
                        if (next.has(id)) next.delete(id); else next.add(id);
                        return next;
                      })} />
                      <span><strong>{rec.proposedOutcome}</strong> · #{id} {shortTinyInText(row.market.question)} <a href={safeHttpUrl(rec.sourceUrl) ?? undefined} target="_blank" rel="noreferrer">{rec.provider} <ArrowUpRight size={12} /></a></span>
                    </label>
                  </li>;
                })}
              </ul>
              <button className="primary-button" type="button" disabled={isPending || receipt.isLoading || voteAllChosen.length === 0} onClick={voteOnAll}>
                {isPending ? "Confirm in your wallet…" : receipt.isLoading ? "Voting…" : `Vote on ${voteAllChosen.length} ${voteAllChosen.length === 1 ? "market" : "markets"}`}
              </button>
            </article>}
            {shown.map(({ row, index }) => {
              const id = row.market.id.toString();
              const dispute = row.question.status === VERIFY_QUESTION_STATUS.DISPUTED;
              const deadlineMs = dispute
                ? Number(row.question.disputeFiledAt) * 1000 + VERIFY_DISPUTE_TIMEOUT_SECONDS * 1000
                : Number(row.question.askedAt) * 1000 + VERIFY_VOTING_PERIOD_SECONDS * 1000;
              const rec = recommendationFor(row);
              const selected = outcomes[id] ?? 1;
              const countReadForRow = countReads.data?.[index];
              const matching = Number(countReadForRow?.status === "success" ? countReadForRow.result ?? 0 : 0);
              const busy = isPending || receipt.isLoading;
              // No API result yet and the bot is still within its 6 hours: nothing to vote on, only who the evidence comes from.
              const dueAt = resultDueFor(row);
              if (tooEarly(row, now) && dueAt !== null) return <article className="validator-market-card" key={id}>
                <div className="validator-market-card-header"><span className="eyebrow">MARKET ID</span><strong>#{id}</strong><span className="validator-status-pill">Result not out yet</span></div>
                <h2>{shortTinyInText(row.market.question)}</h2>
                <p>{rulesText(row.market.resolutionRules)}</p>
                <div className="validator-evidence">
                  <span>Status</span>
                  <strong>Result due {new Date(dueAt).toLocaleString()}</strong>
                  <p>The period this market measures is not over, so there is nothing to vote on yet. Voting opens here at the result time, with the bot's evidence from {providerName(row.market.evidenceSource)}.</p>
                </div>
              </article>;
              const ready = readiness(row, now);
              if (ready.state === "awaiting-evidence") return <article className="validator-market-card" key={id}>
                <div className="validator-market-card-header"><span className="eyebrow">MARKET ID</span><strong>#{id}</strong><span className="validator-status-pill">Awaiting evidence</span></div>
                <h2>{shortTinyInText(row.market.question)}</h2>
                <p>{rulesText(row.market.resolutionRules)}</p>
                <div className="validator-evidence">
                  <span>Status</span>
                  <strong>Market awaiting evidence from {providerName(row.market.evidenceSource)}</strong>
                  <p>If none arrives by {new Date(ready.byHandFrom).toLocaleString()}, validators check it by hand. Nothing to do yet.</p>
                </div>
              </article>;
              return <article className="validator-market-card" key={id}>
                <div className="validator-market-card-header"><span className="eyebrow">MARKET ID</span><strong>#{id}</strong><span className="validator-status-pill">{dispute ? `Disputed · was ${OUTCOME_LABEL[row.question.challengedOutcome] ?? "?"}` : "Ready for validation"}</span></div>
                <h2>{shortTinyInText(row.market.question)}</h2>
                <p className={`validator-vote-count${now > deadlineMs - 3_600_000 ? " time-slot-overdue" : ""}`}>Vote before {new Date(deadlineMs).toLocaleString()}{dispute ? " (after that the result is INVALID)" : " (after that the result is proposed as INVALID)"}</p>
                <p>{rulesText(row.market.resolutionRules)}</p>
                <div className="validator-market-meta"><span>Closed {new Date(Number(row.market.closeTime) * 1000).toLocaleString()}</span><span>Pool: {(Number(row.market.totalStaked) / 10 ** transaction.feeTokenDecimals).toLocaleString(undefined, { maximumFractionDigits: 2 })} {NETWORK.feeToken.symbol}</span></div>
                {rec ? <div className="validator-evidence">
                  <span>API result</span>
                  <strong>{rec.proposedOutcome} · {rec.provider}</strong>
                  <p>{rec.metric}: {formatFigure(rec.observedValue)} · Rule {rec.comparison.replace("_", " ")} {formatFigure(rec.targetValue)}</p>
                  <a href={safeHttpUrl(rec.sourceUrl) ?? undefined} target="_blank" rel="noreferrer" onClick={() => markOpened(id)} onAuxClick={() => markOpened(id)}>Source: {rec.sourceUrl} <ArrowUpRight size={13} /></a>
                  {largeMarket(row) && <p className="disabled-note" role="note">{openedSource.has(id) ? "Source opened. Check the number there matches before you vote." : `Large market (pool of ${LARGE_MARKET_POOL_TOKENS} ${NETWORK.feeToken.symbol} or more): open the source and check the number before you vote.`}</p>}
                </div> : <p className="disabled-note">No API result for this market yet. Check it yourself and vote with the source you used.</p>}
                <label htmlFor={`v5-outcome-${id}`}>Your decision</label>
                <BrandedSelect
                  className="validator-outcome-select"
                  id={`v5-outcome-${id}`}
                  value={selected}
                  options={[{ value: "1", label: "YES" }, { value: "2", label: "NO" }, { value: "3", label: "INVALID" }]}
                  onChange={(value) => setOutcomes((current) => ({ ...current, [id]: Number(value) as 1 | 2 | 3 }))}
                  disabled={busy}
                  ariaLabel="Your decision"
                />
                <label htmlFor={`v5-source-${id}`}>Source URL used to verify this outcome</label>
                <input id={`v5-source-${id}`} type="url" inputMode="url" autoComplete="url" placeholder="https://example.com/source"
                  value={sources[id] ?? ""} onChange={(event) => setSources((current) => ({ ...current, [id]: event.target.value }))} disabled={busy} required />
                {row.market.evidenceSource.trim().toLowerCase() === "official-release" && !dispute && <>
                  <label htmlFor={`v5-figure-${id}`}>Official figure you read (number only, optional)</label>
                  <input id={`v5-figure-${id}`} inputMode="decimal" placeholder="e.g. 45.21"
                    value={figures[id] ?? ""} onChange={(event) => setFigures((current) => ({ ...current, [id]: event.target.value }))} disabled={busy} />
                  <p className="disabled-note">Type the number exactly as the publisher shows it (reserves in billions of dollars, rates and inflation in percent, the index or the price as printed). When three validators enter the same number, it joins Verified African Indicators.</p>
                </>}
                <p className="validator-vote-count">Matching votes for this choice: {matching}/3</p>
                <button className="primary-button" type="button" disabled={busy || !(sources[id] ?? "").trim() || Boolean(rec && largeMarket(row) && !openedSource.has(id))} onClick={() => submit(row, index)}>
                  {isPending ? "Confirm vote in wallet…" : receipt.isLoading ? "Recording vote…" : `${dispute ? "Re-review vote" : "Vote"} ${OUTCOME_LABEL[selected]}`}
                </button>
              </article>;
            })}
          </div>}
      </>}
    </section>
  );
}
