import { useCallback, useEffect, useMemo, useState } from "react";
import { useReadContract, useReadContracts } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { RefreshCw, ShieldCheck } from "lucide-react";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import { useRouteTab } from "../hooks/useRouteTab";
import { API_BASE_URL } from "../config/env";
import { NETWORK } from "../config/network";
import { PRODUCTION_CHAINS } from "../config/productionChainRegistry";
import { CONFIGURED_CHAIN_ID, assetOracleMarketManagerAddress, assetOracleMarketManagerAbi } from "../contracts/assetOracle";
import { VERIFY_DISPUTE_TIMEOUT_SECONDS, VERIFY_VOTING_PERIOD_SECONDS, assetOracleVerifyAbi, marketManagerV5Abi } from "../contracts/assetOracleVerify";
import { shortAddress } from "../utils/ownerHandover";
import { LATE_STAGE_LABEL, lateFor, lateMarkets, splitValidationRows, validationStage, type LateRow, type ValidationMarket, type ValidationQuestion, type ValidationRow } from "../utils/ownerValidation";
import { shortTinyInText } from "../utils/tinyNumber";
import { getMarketResolutionVerification } from "../markets/marketApi";
import { votingReadiness, type VotingReadiness } from "../utils/votingReadiness";

/**
 * Admin › Validation (owner only, read only): what the Verify validators are working on, without any vote buttons.
 * Votes and Disputes are read from the chain; Partner verify comes from the backend. Stuck or late lists every market
 * past its close or result time with no result yet: where it is stuck comes from the chain, result times from the backend.
 */
const SUB_PAGES = ["votes", "disputes", "late", "partner"] as const;
const SEATS = 5;
const VOTES_TO_DECIDE = 3;
const OUTCOME = ["", "YES", "NO", "INVALID"];

const seatAbi = [
  { type: "function", name: "validators", stateMutability: "view", inputs: [{ name: "", type: "uint256" }], outputs: [{ type: "address" }] },
] as const;

type ChainOption = { chainId: number; name: string; manager: Address };

const CHAINS: ChainOption[] = NETWORK.isTestnet
  ? [{ chainId: CONFIGURED_CHAIN_ID, name: NETWORK.chainName, manager: assetOracleMarketManagerAddress }]
  : PRODUCTION_CHAINS.map((chain) => ({ chainId: chain.chainId, name: chain.name, manager: chain.contracts.marketManager }));

type PartnerItem = {
  id: string; status: string; question: string; category: string; chainId: number; resolveAfter: string | null;
  createdAt: string | null; proposedOutcome: string | null; challengeEndsAt: string | null; round: string;
  votes: number; validators: number; voters: string[]; disputeFiledAt: string | null; statusReason: string | null;
};
type PartnerResponse = { enabled: boolean; validators: number; votesToDecide: number; count: number; requests: PartnerItem[] };

const when = (ms: number) => new Date(ms).toLocaleString();

export default function OwnerValidationPanel({ address, authenticate }: {
  address?: string;
  authenticate: () => Promise<{ address: string; token: string }>;
}) {
  const [page, setPage] = useRouteTab("owner-validation", SUB_PAGES, "votes", 2);
  const [chainId, setChainId] = useState(CHAINS[0]?.chainId ?? CONFIGURED_CHAIN_ID);
  const chain = CHAINS.find((option) => option.chainId === chainId) ?? CHAINS[0];
  const live = { refetchInterval: 30_000 };

  const verifyRead = useReadContract({ address: chain.manager, abi: marketManagerV5Abi, functionName: "verify", chainId: chain.chainId, query: { staleTime: 600_000 } });
  const verifyAddress = verifyRead.data && !/^0x0{40}$/i.test(verifyRead.data) ? (verifyRead.data as Address) : undefined;

  const seats = useReadContracts({
    contracts: verifyAddress ? Array.from({ length: SEATS }, (_, seat) => ({ address: verifyAddress, abi: seatAbi, functionName: "validators" as const, args: [BigInt(seat)] as const, chainId: chain.chainId })) : [],
    query: { enabled: Boolean(verifyAddress), staleTime: 600_000 },
  });
  const roster = (seats.data ?? []).flatMap((read) => (read.status === "success" ? [String(read.result).toLowerCase() as Address] : []));

  const marketCount = useReadContract({ address: chain.manager, abi: assetOracleMarketManagerAbi, functionName: "marketCount", chainId: chain.chainId, query: live });
  const ids = useMemo(() => {
    const count = typeof marketCount.data === "bigint" ? Number(marketCount.data) : 0;
    return Array.from({ length: count }, (_, index) => BigInt(index + 1));
  }, [marketCount.data]);
  const marketReads = useReadContracts({
    contracts: ids.map((id) => ({ address: chain.manager, abi: assetOracleMarketManagerAbi, functionName: "getMarket" as const, args: [id] as const, chainId: chain.chainId })),
    query: { enabled: ids.length > 0, ...live },
  });
  const allMarkets = useMemo(() => (marketReads.data ?? [])
    .flatMap((read) => (read.status === "success" ? [read.result as unknown as ValidationMarket] : [])), [marketReads.data]);
  // Only markets not settled yet: CLOSED, DISPUTED or ARBITRATION on the market contract.
  const pending = useMemo(() => allMarkets.filter((market) => market.status === 1 || market.status === 2 || market.status === 6), [allMarkets]);
  // Still OPEN on the market contract: the Stuck or late page lists those past their close time.
  const stillOpen = useMemo(() => allMarkets.filter((market) => market.status === 0), [allMarkets]);

  const idReads = useReadContracts({
    contracts: pending.map((market) => ({ address: chain.manager, abi: marketManagerV5Abi, functionName: "verifyQuestionId" as const, args: [market.id] as const, chainId: chain.chainId })),
    query: { enabled: pending.length > 0, ...live },
  });
  const questionIds = pending.map((_, index) => (idReads.data?.[index]?.status === "success" ? (idReads.data[index].result as bigint) : 0n));
  const questionReads = useReadContracts({
    contracts: verifyAddress ? questionIds.map((id) => ({ address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "getQuestion" as const, args: [id] as const, chainId: chain.chainId })) : [],
    query: { enabled: Boolean(verifyAddress) && questionIds.some((id) => id > 0n), ...live },
  });

  const rows: ValidationRow[] = pending.map((market, index) => {
    const read = questionReads.data?.[index];
    const question = questionIds[index] > 0n && read?.status === "success" ? (read.result as unknown as ValidationQuestion) : null;
    return { market, questionId: question ? questionIds[index] : 0n, question, stage: validationStage(market, question) };
  });
  const { votes, disputes } = splitValidationRows(rows);

  // Result times (each market's resolution time) for the Stuck or late page, from the backend, per chain.
  const [resultTimes, setResultTimes] = useState<{ chainId: number; times: Record<string, string> } | null>(null);
  const [resultTimesError, setResultTimesError] = useState("");
  const [resultTimesBusy, setResultTimesBusy] = useState(false);
  const loadResultTimes = useCallback(async () => {
    if (!address) { setResultTimesError("Connect the owner wallet to load result times."); return; }
    setResultTimesBusy(true); setResultTimesError("");
    try {
      const session = await authenticate();
      const query = new URLSearchParams({ chainId: String(chain.chainId), manager: chain.manager });
      const response = await fetch(`${API_BASE_URL}/api/owner/validation/result-times?${query}`, {
        headers: { Authorization: `Bearer ${session.token}`, "X-Wallet-Address": session.address },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Result times could not be loaded.");
      setResultTimes({ chainId: chain.chainId, times: (data.resultTimes ?? {}) as Record<string, string> });
    } catch (err) {
      setResultTimesError(err instanceof Error ? err.message : "Result times could not be loaded.");
    } finally { setResultTimesBusy(false); }
  }, [address, authenticate, chain.chainId, chain.manager]);
  const timesForChain = resultTimes?.chainId === chain.chainId ? resultTimes.times : null;
  useEffect(() => {
    if (page === "late" && !timesForChain && !resultTimesBusy && !resultTimesError) void loadResultTimes();
  }, [page, timesForChain, resultTimesBusy, resultTimesError, loadResultTimes]);
  useEffect(() => { setResultTimesError(""); }, [chain.chainId]);
  const late: LateRow[] = useMemo(() => lateMarkets(stillOpen, rows, timesForChain ?? {}), [stillOpen, rows, timesForChain]);

  const shownRows = page === "disputes" ? disputes : page === "late" ? late.flatMap((item) => (item.row ? [item.row] : [])) : votes;

  // Owner, 29 Dec 2026: whether validators can vote on each market yet, worked out exactly as their own page does, so a
  // market that shows here as waiting for votes but is not open to them says so, with when it opens.
  const votingRows = votes.filter((row) => row.stage === "voting");
  const evidence = useQuery({
    queryKey: ["owner-validation-readiness", chain.chainId, votingRows.map((row) => row.market.id.toString()).join(",")],
    queryFn: async () => {
      const found: Record<string, { hasEvidence: boolean; dueMs: number | null }> = {};
      await Promise.all(votingRows.map(async (row) => {
        const id = row.market.id.toString();
        try {
          const result = await getMarketResolutionVerification(id, chain.manager, chain.chainId);
          const due = result.expectedResultBy ? Date.parse(result.expectedResultBy) : NaN;
          found[id] = { hasEvidence: Boolean(result.verification), dueMs: Number.isFinite(due) ? due : null };
        } catch { /* unknown: shown without a readiness line */ }
      }));
      return found;
    },
    enabled: page === "votes" && votingRows.length > 0,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
  const readinessOf = (row: ValidationRow): VotingReadiness | null => {
    if (row.stage !== "voting") return null;
    const found = evidence.data?.[row.market.id.toString()];
    return found ? votingReadiness({ closeTimeMs: Number(row.market.closeTime) * 1000, hasEvidence: found.hasEvidence, resultDueMs: found.dueMs }) : null;
  };
  const readinessCounts = votingRows.reduce((counts, row) => {
    const ready = readinessOf(row);
    if (ready?.state === "open") counts.open++;
    else if (ready) counts.notYet++;
    return counts;
  }, { open: 0, notYet: 0 });

  // Which seats have voted in the round now running (the dispute round for a disputed market).
  const asked = shownRows.filter((row) => row.question && (row.stage === "voting" || row.stage === "disputed"));
  const votedReads = useReadContracts({
    contracts: verifyAddress && roster.length === SEATS ? asked.flatMap((row) => roster.map((seat) => ({
      address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "hasVoted" as const,
      args: [row.questionId, row.stage === "disputed", seat] as const, chainId: chain.chainId,
    }))) : [],
    query: { enabled: Boolean(verifyAddress) && roster.length === SEATS && asked.length > 0, ...live },
  });
  const votersOf = (row: ValidationRow): Address[] | null => {
    const at = asked.indexOf(row);
    if (at < 0 || !votedReads.data) return null;
    return roster.filter((_, seat) => {
      const read = votedReads.data[at * SEATS + seat];
      return read?.status === "success" && read.result === true;
    });
  };

  const [partner, setPartner] = useState<PartnerResponse | null>(null);
  const [partnerError, setPartnerError] = useState("");
  const [partnerBusy, setPartnerBusy] = useState(false);
  const loadPartner = useCallback(async () => {
    if (!address) { setPartnerError("Connect the owner wallet to see partner questions."); return; }
    setPartnerBusy(true); setPartnerError("");
    try {
      const session = await authenticate();
      const response = await fetch(`${API_BASE_URL}/api/owner/validation/partner`, {
        headers: { Authorization: `Bearer ${session.token}`, "X-Wallet-Address": session.address },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Partner questions could not be loaded.");
      setPartner(data as PartnerResponse);
    } catch (err) {
      setPartnerError(err instanceof Error ? err.message : "Partner questions could not be loaded.");
    } finally { setPartnerBusy(false); }
  }, [address, authenticate]);
  useEffect(() => { if (page === "partner" && !partner && !partnerBusy && !partnerError) void loadPartner(); }, [page, partner, partnerBusy, partnerError, loadPartner]);

  const loadingChain = verifyRead.isPending || marketCount.isPending || (ids.length > 0 && marketReads.isPending);
  const chainError = verifyRead.isError || marketCount.isError || marketReads.isError;
  const refresh = () => {
    if (page === "partner") { void loadPartner(); return; }
    if (page === "late") void loadResultTimes();
    void marketCount.refetch(); void marketReads.refetch(); void idReads.refetch(); void questionReads.refetch(); void votedReads.refetch();
  };

  function statusLine(row: ValidationRow): string {
    const q = row.question;
    const voters = votersOf(row);
    const count = voters ? `${voters.length} of ${SEATS} voted` : "Counting votes…";
    if (row.stage === "not-asked") return "Not sent to Verify yet: the bot sends it after close.";
    if (!q) return count;
    if (row.stage === "voting") {
      const ready = readinessOf(row);
      if (ready?.state === "result-not-out") return `Not open for voting yet · the result is due ${when(ready.opensAt)}, and validators can vote from then`;
      if (ready?.state === "awaiting-evidence") return `Not open for voting yet · waiting for the bot's evidence; validators check it by hand from ${when(ready.byHandFrom)} if none arrives`;
      return `${ready ? "Open for voting · " : ""}${count} · ${VOTES_TO_DECIDE} matching votes decide · voting ends ${when((Number(q.askedAt) + VERIFY_VOTING_PERIOD_SECONDS) * 1000)}`;
    }
    if (row.stage === "proposed") return `${VOTES_TO_DECIDE} of ${SEATS} agreed on ${OUTCOME[q.outcome] ?? "?"} · challenge window ends ${when(Number(q.proposedAt + q.challengePeriod) * 1000)}`;
    if (row.stage === "decided") return `Decided ${OUTCOME[q.outcome] ?? "?"} · waiting to be settled`;
    if (q.status === 4) return `Dispute decided ${OUTCOME[q.outcome] ?? "?"} · waiting to be settled`;
    if (q.disputeFiledAt === 0n) return `${count} · disputed on the market contract`;
    return `${count} on the dispute · was ${OUTCOME[q.challengedOutcome] ?? "?"} · decide by ${when((Number(q.disputeFiledAt) + VERIFY_DISPUTE_TIMEOUT_SECONDS) * 1000)}`;
  }

  const partnerItems = partner?.requests ?? [];

  return <section className="page-section owner-validation">
    <div className="section-heading">
      <div>
        <span className="eyebrow"><ShieldCheck size={14} /> OWNER ONLY · READ ONLY</span>
        <h2>Validation</h2>
        <p>What the five Verify validators are working on. A market leaves once it is settled or refunded. Votes shows markets that closed in the last 7 days; Disputes shows every open dispute; Stuck or late shows every market past its close or result time with no result yet.</p>
      </div>
      <button className="secondary-button refresh-action-button" type="button" onClick={refresh} disabled={partnerBusy}>
        <RefreshCw size={16} /> Refresh
      </button>
    </div>
    <ResponsiveSectionTabs as="nav" className="page-section-tabs" ariaLabel="Validation pages">
      <button type="button" className={page === "votes" ? "active" : ""} aria-pressed={page === "votes"} onClick={() => setPage("votes")}>Votes{loadingChain ? "" : ` (${votes.length})`}</button>
      <button type="button" className={page === "disputes" ? "active" : ""} aria-pressed={page === "disputes"} onClick={() => setPage("disputes")}>Disputes{loadingChain ? "" : ` (${disputes.length})`}</button>
      <button type="button" className={page === "late" ? "active" : ""} aria-pressed={page === "late"} onClick={() => setPage("late")}>Stuck or late{loadingChain ? "" : ` (${late.length})`}</button>
      <button type="button" className={page === "partner" ? "active" : ""} aria-pressed={page === "partner"} onClick={() => setPage("partner")}>Partner verify{partner ? ` (${partnerItems.length})` : ""}</button>
    </ResponsiveSectionTabs>

    {page !== "partner" && page !== "late" && <>
      {CHAINS.length > 1 && <ResponsiveSectionTabs as="div" className="page-section-tabs" ariaLabel="Chain">
        {CHAINS.map((option) => <button key={option.chainId} type="button" className={option.chainId === chain.chainId ? "active" : ""} aria-pressed={option.chainId === chain.chainId} onClick={() => setChainId(option.chainId)}>{option.name}</button>)}
      </ResponsiveSectionTabs>}
      {chainError && <p role="alert">{chain.name} could not be read just now. Press Refresh to try again.</p>}
      {!chainError && verifyRead.isSuccess && !verifyAddress && <p role="status">This {chain.name} market contract is not connected to Asset Oracle Verify.</p>}
      {loadingChain && !chainError ? <p role="status">Reading {chain.name}…</p>
        : shownRows.length === 0 && !chainError ? <div className="empty-state">
          <h3>{page === "disputes" ? "No open disputes" : "Nothing waiting for votes"}</h3>
          <p>{page === "disputes" ? `No market on ${chain.name} is waiting for a dispute to be decided.` : `No market on ${chain.name} that closed in the last 7 days is waiting for its result.`}</p>
        </div>
        : <div className="validator-market-list">
          {page === "votes" && votingRows.length > 0 && evidence.data && <p className="validator-vote-count" role="status">
            {readinessCounts.open} open for voting now · {readinessCounts.notYet} not open for voting yet
          </p>}
          {shownRows.map((row) => {
            const voters = votersOf(row);
            const ready = readinessOf(row);
            return <article key={row.market.id.toString()} className="validator-market-card">
              <div className="validator-market-card-header"><span className="eyebrow">MARKET ID</span><strong>#{row.market.id.toString()}</strong>
                {ready && <span className="validator-status-pill">{ready.state === "open" ? "Open for voting" : "Not open for voting yet"}</span>}</div>
              <h3>{shortTinyInText(row.market.question)}</h3>
              <p className="market-description">Closed {when(Number(row.market.closeTime) * 1000)}</p>
              <p className="validator-vote-count">{statusLine(row)}</p>
              {voters && voters.length > 0 && <p className="market-description">Voted: {voters.map((seat) => `Seat ${roster.indexOf(seat) + 1} (${shortAddress(seat)})`).join(", ")}</p>}
            </article>;
          })}
        </div>}
    </>}

    {page === "late" && <>
      {CHAINS.length > 1 && <ResponsiveSectionTabs as="div" className="page-section-tabs" ariaLabel="Chain">
        {CHAINS.map((option) => <button key={option.chainId} type="button" className={option.chainId === chain.chainId ? "active" : ""} aria-pressed={option.chainId === chain.chainId} onClick={() => setChainId(option.chainId)}>{option.name}</button>)}
      </ResponsiveSectionTabs>}
      {chainError && <p role="alert">{chain.name} could not be read just now. Press Refresh to try again.</p>}
      {resultTimesError && <p role="alert">{resultTimesError} Close times are used until result times load.</p>}
      {resultTimesBusy && !timesForChain && <p role="status">Loading result times…</p>}
      {loadingChain && !chainError ? <p role="status">Reading {chain.name}…</p>
        : late.length === 0 && !chainError ? <div className="empty-state">
          <h3>Nothing stuck or late</h3>
          <p>Every market on {chain.name} past its close or result time has its result.</p>
        </div>
        : <div className="validator-market-list">
          {late.map((item) => {
            const voters = item.row ? votersOf(item.row) : null;
            return <article key={item.market.id.toString()} className="validator-market-card">
              <div className="validator-market-card-header"><span className="eyebrow">MARKET ID</span><strong>#{item.market.id.toString()}</strong></div>
              <h3>{shortTinyInText(item.market.question)}</h3>
              <p className="validator-vote-count"><strong>{LATE_STAGE_LABEL[item.stage]}</strong> · {lateFor(item.lateMs)} late</p>
              <p className="market-description">{item.dueFrom === "result" ? "Result was due" : "Closed"} {when(item.dueMs)}</p>
              <p className="market-description">{item.row ? statusLine(item.row) : "Still open on the market contract: the bot has not closed it yet. Check the bot's logs on Render."}</p>
              {voters && voters.length > 0 && <p className="market-description">Voted: {voters.map((seat) => `Seat ${roster.indexOf(seat) + 1} (${shortAddress(seat)})`).join(", ")}</p>}
            </article>;
          })}
        </div>}
    </>}

    {page === "partner" && <>
      {partnerError && <p role="alert">{partnerError}</p>}
      {partnerBusy && !partner && <p role="status">Loading partner questions…</p>}
      {partner && !partner.enabled && <div className="empty-state"><h3>Partner verification is off</h3><p>Asset Oracle Verify is not switched on for partners on this network, so there is nothing to track.</p></div>}
      {partner?.enabled && partnerItems.length === 0 && <div className="empty-state"><h3>No partner questions waiting</h3><p>Every partner question is settled or refunded.</p></div>}
      {partner?.enabled && partnerItems.length > 0 && <div className="validator-market-list">
        {partnerItems.map((item) => <article key={item.id} className="validator-market-card">
          <div className="validator-market-card-header"><span className="eyebrow">{item.category.toUpperCase()}</span><strong>{item.status.replace(/_/g, " ")}</strong></div>
          <h3>{item.question}</h3>
          <p className="market-description">Asked {item.createdAt ? when(Date.parse(item.createdAt)) : "—"}{item.resolveAfter ? ` · resolves after ${when(Date.parse(item.resolveAfter))}` : ""}</p>
          <p className="validator-vote-count">{
            item.status === "ACCEPTED" ? "Waiting for its resolve time."
              : item.status === "AWAITING_EVIDENCE" ? "Waiting for the provider's evidence."
                : item.status === "PROPOSED" ? `${partner.votesToDecide} of ${item.validators} agreed on ${item.proposedOutcome ?? "?"}${item.challengeEndsAt ? ` · challenge window ends ${when(Date.parse(item.challengeEndsAt))}` : ""}`
                  : `${item.votes} of ${item.validators} voted${item.round === "dispute" ? " on the dispute" : ""} · ${partner.votesToDecide} matching votes decide`
          }</p>
          {item.voters.length > 0 && <p className="market-description">Voted: {item.voters.map((voter) => shortAddress(voter)).join(", ")}</p>}
          {item.statusReason && <p className="market-description">{item.statusReason}</p>}
        </article>)}
      </div>}
    </>}
  </section>;
}
