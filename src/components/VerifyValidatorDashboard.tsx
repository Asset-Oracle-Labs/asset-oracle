import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import { encodeAbiParameters, keccak256, toBytes, type Address } from "viem";
import { useAccount, useChainId, useReadContract, useReadContracts, useSignMessage, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { ArrowUpRight, RefreshCw, ShieldCheck } from "lucide-react";
import BrandedSelect from "./BrandedSelect";
import PartnerQuestionsPanel from "./PartnerQuestionsPanel";
import { useValidatorAccess } from "../hooks/useValidatorAccess";
import { useRouteTab } from "../hooks/useRouteTab";
import { getMarketResolutionVerification, getMarketsAwaitingResult, recordValidatorSourceLink, type MarketResolutionVerification } from "../markets/marketApi";
import { CONFIGURED_CHAIN_ID, MARKET_STATUS, assetOracleMarketManagerAbi, assetOracleMarketManagerAddress } from "../contracts/assetOracle";
import {
  VERIFY_QUESTION_STATUS, VERIFY_DISPUTE_TIMEOUT_SECONDS, VERIFY_VOTING_PERIOD_SECONDS, assetOracleVerifyAbi, marketManagerV5Abi,
} from "../contracts/assetOracleVerify";
import { NETWORK, explorerTxUrl, feeTokenDecimals } from "../config/network";
import { providerName } from "../utils/providerName";
import { safeHttpUrl } from "../utils/safeUrl";
import { checkVerifyValidator } from "../verify/verifyValidatorApi";

/**
 * Validator dashboard for Markets V5: results are decided on Asset Oracle Verify (5 validators, 3 matching votes),
 * so votes go to the Verify contract. Shown instead of the V3/V4 dashboard when the market contract has verify().
 */
const SECTIONS = ["voting", "disputed", "partner"] as const;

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

/** The bot has this long after close to collect evidence before validators check by hand. */
const EVIDENCE_HANDOFF_MS = 6 * 3_600_000;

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
  const { signMessageAsync } = useSignMessage();
  const access = useValidatorAccess(address, chainId === CONFIGURED_CHAIN_ID);
  const allowed = Boolean(address && access.status === "allowed" && chainId === CONFIGURED_CHAIN_ID);
  const manager = assetOracleMarketManagerAddress;
  const [routeSection, setSection] = useRouteTab("validator-section", SECTIONS, "voting", routeDepth);
  // Partner questions only exist once the Asset Oracle Verify pilot is switched on; until then the tab is hidden.
  const verifyPilot = useQuery({
    queryKey: ["verify-validator-check", address?.toLowerCase()],
    queryFn: () => checkVerifyValidator(address!),
    enabled: Boolean(address),
    staleTime: 5 * 60_000,
  });
  const partnerTab = verifyPilot.data?.enabled === true;
  const section = routeSection === "partner" && !partnerTab ? "voting" : routeSection;

  // The server lists closed markets with no result yet; only those are read from the chain.
  const awaiting = useQuery({
    queryKey: ["markets-awaiting-result", chainId, manager.toLowerCase()],
    queryFn: () => getMarketsAwaitingResult(manager, chainId),
    enabled: allowed,
    refetchInterval: 30_000,
    retry: 1,
  });
  // An older server ignores ?manager= and answers for its own contract; its numbers would not match this site's.
  const wrongContract = Boolean(awaiting.data?.manager && awaiting.data.manager.toLowerCase() !== manager.toLowerCase());
  const awaitingIds = useMemo(() => wrongContract ? [] : (awaiting.data?.markets ?? [])
    .map((item) => item.marketId)
    .filter((id) => /^[1-9][0-9]*$/.test(id)), [awaiting.data, wrongContract]);
  const marketReads = useReadContracts({
    contracts: awaitingIds.map((id) => ({
      address: manager, abi: assetOracleMarketManagerAbi, functionName: "getMarket" as const, args: [BigInt(id)] as const,
    })),
    query: { enabled: allowed && awaitingIds.length > 0, refetchInterval: 30_000 },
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
      await Promise.all(rows.map(async (row) => {
        try {
          const result = await getMarketResolutionVerification(row.market.id.toString(), manager, chainId);
          if (result.verification) found[row.market.id.toString()] = result.verification;
        } catch { /* none yet */ }
      }));
      return found;
    },
    enabled: rows.length > 0,
    staleTime: 60_000,
  });
  const recommendationFor = (row: Row) => recommendations.data?.[row.market.id.toString()];

  const [outcomes, setOutcomes] = useState<Record<string, 1 | 2 | 3>>({});
  const [sources, setSources] = useState<Record<string, string>>({});
  // Official-figure markets: the number the validator read on the publisher's page (optional).
  const [figures, setFigures] = useState<Record<string, string>>({});
  const [confirmAgainst, setConfirmAgainst] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [pendingSource, setPendingSource] = useState<{ marketId: bigint; outcome: number; sourceUrl: string; figure?: number } | null>(null);
  const handledHash = useRef<string | null>(null);
  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    const entries = Object.entries(recommendations.data ?? {});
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

  // The fingerprint a vote commits: the prepared evidence's when its source is used, else a hash of the link.
  const fingerprint = (row: Row, sourceUrl: string): `0x${string}` => {
    const rec = recommendationFor(row);
    if (rec && /^0x[0-9a-f]{64}$/i.test(rec.evidenceHash) && rec.sourceUrl.trim() === sourceUrl.trim()) return rec.evidenceHash as `0x${string}`;
    return keccak256(toBytes(sourceUrl.trim()));
  };

  const countReads = useReadContracts({
    contracts: rows.map((row) => {
      const id = row.market.id.toString();
      const outcome = outcomes[id] ?? 1;
      const source = (sources[id] ?? "").trim() || row.market.evidenceSource.trim() || "-";
      return {
        address: verifyAddress, abi: assetOracleVerifyAbi, functionName: "voteCount" as const,
        args: [row.questionId, row.question.status === VERIFY_QUESTION_STATUS.DISPUTED ? 1 : 0, voteKey(outcome, fingerprint(row, source))] as const,
      };
    }),
    query: { enabled: allowed && rows.length > 0, refetchInterval: 20_000 },
  });

  function submit(row: Row, index: number) {
    if (!allowed || hasVoted(index)) return;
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
      args: [row.questionId, outcome, fingerprint(row, sourceUrl)],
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
    return row.question.status === VERIFY_QUESTION_STATUS.VOTING && !hasVoted(index) && rec
      && (rec.proposedOutcome === "YES" || rec.proposedOutcome === "NO") && /^0x[0-9a-f]{64}$/i.test(rec.evidenceHash);
  }).slice(0, batchSize) : [];
  const voteAllChosen = voteAllRows.filter(({ row }) => !excluded.has(row.market.id.toString()));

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
    });
  }

  async function refresh() {
    setRefreshing(true);
    try {
      await awaiting.refetch();
      if (awaitingIds.length > 0) await marketReads.refetch();
      await questionReads.refetch();
    } finally {
      setRefreshing(false);
    }
  }

  if (!isConnected) return <section className="validator-dashboard page-section"><h1>Validator settlement</h1><p>Connect an authorized validator wallet to continue.</p></section>;
  if (chainId !== CONFIGURED_CHAIN_ID) return <section className="validator-dashboard page-section"><h1>Validator settlement</h1><p>Switch to {NETWORK.chainName} (Chain ID {CONFIGURED_CHAIN_ID}).</p></section>;
  if (access.status === "checking") return <section className="validator-dashboard page-section" aria-busy="true"><h1>Validator settlement</h1><p role="status">Checking validator access…</p></section>;
  if (access.status === "unavailable") return <section className="validator-dashboard page-section"><h1>Unable to check validator access</h1><p>The network did not answer. Check your connection, then retry.</p><button className="secondary-button" type="button" onClick={access.retry}>Retry check</button></section>;
  if (access.status === "denied") return <section className="validator-dashboard page-section"><h1>Access restricted</h1><p>Only Asset Oracle Verify's validator wallets can use this dashboard.</p></section>;

  const now = Date.now();
  const shown = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row, index }) => {
      if (hasVoted(index)) return false;
      if (section === "voting") return row.question.status === VERIFY_QUESTION_STATUS.VOTING;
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
      </ResponsiveSectionTabs>
      {section === "partner" && address ? <PartnerQuestionsPanel address={address} signMessage={async (message) => await signMessageAsync({ message })} /> : <>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">The vote was not submitted: the wallet rejected it or Verify refused it. Refresh and try again.</p>}
        {receipt.isSuccess && txHash && <p className="wallet-message" role="status">Vote confirmed. <a href={explorerTxUrl(txHash)} target="_blank" rel="noreferrer">View transaction <ArrowUpRight size={13} /></a></p>}
        {awaiting.isError || wrongContract || (marketReads.isError && !marketReads.data) ? <div className="empty-state" role="alert">
            <h3>Could not load the markets</h3>
            <p>{wrongContract ? "The server is still updating. Retry in a few minutes." : "The server or the network did not answer. Check your connection, then retry."}</p>
            <button className="secondary-button" type="button" onClick={() => void refresh()} disabled={refreshing}>{refreshing ? "Retrying…" : "Retry"}</button>
          </div>
          : awaiting.isLoading || marketReads.isLoading || idReads.isLoading || questionReads.isLoading ? <p role="status">Loading markets…</p>
          : shown.length === 0 ? <div className="empty-state"><h3>{section === "disputed" ? "No disputed markets" : "Nothing to vote on"}</h3><p>{section === "disputed" ? "A market appears here when a participant disputes its proposed result and validators must vote again." : "Closed markets waiting for your vote appear here, with the bot's prepared result."}</p></div>
          : <div className="validator-market-list">
            {section === "voting" && voteAllRows.length > 0 && <article className="validator-market-card validator-vote-all">
              <div className="validator-market-card-header"><span className="eyebrow">VOTE ON ALL</span><strong>{voteAllChosen.length} of {voteAllRows.length}</strong><span className="validator-status-pill">One confirmation</span></div>
              <h2>Agree with the evidence on these markets</h2>
              <p>Each vote is the bot's evidence-backed answer, cast from your own wallet. Untick any you want to check yourself; they stay in the list below.</p>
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
                      <span><strong>{rec.proposedOutcome}</strong> · #{id} {row.market.question} <a href={safeHttpUrl(rec.sourceUrl) ?? undefined} target="_blank" rel="noreferrer">{rec.provider} <ArrowUpRight size={12} /></a></span>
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
              const awaitingEvidence = !dispute && !rec && now < Number(row.market.closeTime) * 1000 + EVIDENCE_HANDOFF_MS;
              if (awaitingEvidence) return <article className="validator-market-card" key={id}>
                <div className="validator-market-card-header"><span className="eyebrow">MARKET ID</span><strong>#{id}</strong><span className="validator-status-pill">Awaiting evidence</span></div>
                <h2>{row.market.question}</h2>
                <p>{rulesText(row.market.resolutionRules)}</p>
                <div className="validator-evidence">
                  <span>Status</span>
                  <strong>Market awaiting evidence from {providerName(row.market.evidenceSource)}</strong>
                  <p>If none arrives by {new Date(Number(row.market.closeTime) * 1000 + EVIDENCE_HANDOFF_MS).toLocaleString()}, validators check it by hand. Nothing to do yet.</p>
                </div>
              </article>;
              return <article className="validator-market-card" key={id}>
                <div className="validator-market-card-header"><span className="eyebrow">MARKET ID</span><strong>#{id}</strong><span className="validator-status-pill">{dispute ? `Disputed · was ${OUTCOME_LABEL[row.question.challengedOutcome] ?? "?"}` : "Ready for validation"}</span></div>
                <h2>{row.market.question}</h2>
                <p className={`validator-vote-count${now > deadlineMs - 3_600_000 ? " time-slot-overdue" : ""}`}>Vote before {new Date(deadlineMs).toLocaleString()}{dispute ? " (after that the result is INVALID)" : " (after that the result is proposed as INVALID)"}</p>
                <p>{rulesText(row.market.resolutionRules)}</p>
                <div className="validator-market-meta"><span>Closed {new Date(Number(row.market.closeTime) * 1000).toLocaleString()}</span><span>Pool: {(Number(row.market.totalStaked) / 10 ** feeTokenDecimals()).toLocaleString(undefined, { maximumFractionDigits: 2 })} {NETWORK.feeToken.symbol}</span></div>
                {rec ? <div className="validator-evidence">
                  <span>API result</span>
                  <strong>{rec.proposedOutcome} · {rec.provider}</strong>
                  <p>{rec.metric}: {rec.observedValue.toLocaleString()} · Rule {rec.comparison.replace("_", " ")} {rec.targetValue.toLocaleString()}</p>
                  <a href={safeHttpUrl(rec.sourceUrl) ?? undefined} target="_blank" rel="noreferrer">Source: {rec.sourceUrl} <ArrowUpRight size={13} /></a>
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
                <button className="primary-button" type="button" disabled={busy || !(sources[id] ?? "").trim()} onClick={() => submit(row, index)}>
                  {isPending ? "Confirm vote in wallet…" : receipt.isLoading ? "Recording vote…" : `${dispute ? "Re-review vote" : "Vote"} ${OUTCOME_LABEL[selected]}`}
                </button>
              </article>;
            })}
          </div>}
      </>}
    </section>
  );
}
