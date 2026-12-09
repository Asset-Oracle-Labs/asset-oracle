import { useEffect, useMemo, useRef, useState } from "react";
import { useValidatorAccess } from "../hooks/useValidatorAccess";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import { useQuery } from "@tanstack/react-query";
import BrandedSelect from "./BrandedSelect";
import { encodeAbiParameters, keccak256, toBytes, type Address } from "viem";
import { useAccount, useChainId, useReadContract, useReadContracts, useWaitForTransactionReceipt, useWriteContract, useSignMessage } from "wagmi";
import { getMarketResolutionVerification, recordValidatorSourceLink, type MarketResolutionVerification } from "../markets/marketApi";
import { ArrowUpRight, RefreshCw, ShieldCheck } from "lucide-react";
import {
  CONFIGURED_CHAIN_ID,
  assetOracleMarketManagerAbi,
  assetOracleMarketManagerAddress,
  MARKET_STATUS,
} from "../contracts/assetOracle";
import { NETWORK, explorerTxUrl, feeTokenDecimals } from "../config/network";
import { votesNeeded, votesRuleText } from "../utils/validatorVotes";
import { safeHttpUrl } from "../utils/safeUrl";
import { providerName } from "../utils/providerName";
import { useRouteTab } from "../hooks/useRouteTab";
import { OverdueHeading, useTimeSlots } from "./TimeSlotBar";
import { formatLagosDeadline } from "../utils/timeSlots";
import PartnerQuestionsPanel from "./PartnerQuestionsPanel";
import VerifyValidatorDashboard from "./VerifyValidatorDashboard";
import { marketManagerV5Abi } from "../contracts/assetOracleVerify";

/** Validators should vote a little before the on-chain window closes. */
const VOTE_BUFFER_MS = 15 * 60_000;
const DISPUTE_WINDOW_MS = 7 * 24 * 60 * 60_000;
/** Latest time to vote: before the voting window ends, or, for a disputed result, before the 7-day review ends. */
function voteByMs(market: { status: number; closeTime: bigint; challengePeriod: bigint; resolvedAt: bigint }): number {
  if (market.status === MARKET_STATUS.ARBITRATION) return Number(market.resolvedAt) * 1000 + DISPUTE_WINDOW_MS - VOTE_BUFFER_MS;
  return Number(market.closeTime + market.challengePeriod) * 1000 - VOTE_BUFFER_MS;
}

type ChainMarket = {
  id: bigint;
  creator: Address;
  /** 0 = manual, 1 = automated. Votes needed: see votesNeeded (2 of 3 on mainnet for both). */
  marketType: number;
  stablecoin: number;
  question: string;
  resolutionRules: string;
  evidenceSource: string;
  closeTime: bigint;
  challengePeriod: bigint;
  resolvedAt: bigint;
  totalYes: bigint;
  totalNo: bigint;
  totalStaked: bigint;
  outcome: number;
  status: number;
  evidenceHash: `0x${string}`;
  managerAddress: Address;
};

function displayResolutionRules(value: string) {
  let parsed: unknown = value;
  // Some markets store JSON-encoded rules as a JSON string, so decode up to twice.
  for (let attempt = 0; attempt < 2 && typeof parsed === "string"; attempt += 1) {
    const candidate = parsed.trim();
    if (!candidate.startsWith("{") && !candidate.startsWith('"')) break;
    try {
      parsed = JSON.parse(candidate);
    } catch {
      break;
    }
  }

  if (parsed && typeof parsed === "object" && "description" in parsed) {
    const description = (parsed as { description?: unknown }).description;
    if (typeof description === "string" && description.trim()) return description.trim();
  }

  if (typeof parsed === "string") return parsed;
  return value;
}

function voteKey(outcome: number, evidenceHash: `0x${string}`) {
  return keccak256(encodeAbiParameters(
    [{ type: "uint8" }, { type: "bytes32" }],
    [outcome, evidenceHash],
  ));
}

function explorerTx(hash?: `0x${string}`) {
  return hash ? explorerTxUrl(hash) : undefined;
}

/** A market in its challenge window (result decided) or under dispute (validators re-reviewing). */
function isChallengeStage(status: number) {
  return status === MARKET_STATUS.DISPUTED || status === MARKET_STATUS.ARBITRATION;
}

function marketKey(market: ChainMarket) {
  return market.managerAddress.toLowerCase() + "-" + market.id.toString();
}

function recommendedOutcome(recommendation: MarketResolutionVerification): 1 | 2 {
  return recommendation.proposedOutcome === "YES" ? 1 : 2;
}

type BotStepState = "done" | "waiting" | "pending";
const BOT_MARK: Record<BotStepState, string> = { done: "✓", waiting: "…", pending: "○" };
const BOT_COLOR: Record<BotStepState, string> = { done: "#1f9d55", waiting: "#c98a00", pending: "#8a8f98" };

/** A short, plain-language view of what the bot has done and still has to do for one market. */
function BotChecklist({ steps }: { steps: Array<{ title: string; state: BotStepState; detail: string }> }) {
  return (
    <div className="validator-bot-checklist" style={{ margin: "12px 0" }}>
      <strong>Bot activity</strong>
      <ol style={{ listStyle: "none", margin: "6px 0 0", padding: 0, display: "grid", gap: 6 }}>
        {steps.map((step) => (
          <li key={step.title} style={{ display: "grid", gridTemplateColumns: "22px 1fr", gap: 8, alignItems: "start" }}>
            <span
              role="img"
              aria-label={step.state === "done" ? "Done" : step.state === "waiting" ? "In progress or waiting" : "Not started"}
              style={{ width: 20, height: 20, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "#fff", background: BOT_COLOR[step.state] }}
            >{BOT_MARK[step.state]}</span>
            <span><strong>{step.title}</strong> <span style={{ opacity: 0.85 }}>{step.detail}</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Each section has its own address: /validators/waiting, or /admin/validators/waiting.
// Validators only see what needs them: once they vote, the market leaves their list. The bot collects and approves
// provider evidence and finalizes markets after the challenge period, so those are not validator tabs.
// "partner" holds Asset Oracle Verify questions from partner apps (off-chain, voted through the backend).
const VALIDATOR_SECTIONS = ["voting", "waiting", "manual", "disputed", "partner"] as const;
/** How long after its due time a missing API result is still treated as "on its way" rather than missing. */
const RESULT_GRACE_MS = 30 * 60_000;

function ValidatorDashboardV4({ routeDepth = 1 }: { routeDepth?: number } = {}) {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { signMessageAsync } = useSignMessage();
  // Validator reads and transactions must target only the canonical 2-of-3 manager.
  const managers = useMemo(() => [assetOracleMarketManagerAddress], []);
  const access = useValidatorAccess(address, chainId === CONFIGURED_CHAIN_ID);
  const authorizedValidator = Boolean(address && access.status === "allowed");
  // Reads are spaced out: every open validator tab polls the public RPC, and polling too often
  // gets the RPC to refuse requests, which is what made the dashboard show access errors.
  const managerCountReads = useReadContracts({
    contracts: managers.map((managerAddress) => ({ address: managerAddress, abi: assetOracleMarketManagerAbi, functionName: "marketCount" as const })),
    query: { enabled: Boolean(authorizedValidator && chainId === CONFIGURED_CHAIN_ID), refetchInterval: 30_000 },
  });
  const marketContracts = useMemo(() => managers.flatMap((managerAddress, managerIndex) => {
    const count = Number(managerCountReads.data?.[managerIndex]?.status === "success" ? managerCountReads.data[managerIndex].result ?? 0n : 0n);
    return Array.from({ length: Math.min(Math.max(count, 0), 500) }, (_, index) => ({ address: managerAddress, abi: assetOracleMarketManagerAbi, functionName: "getMarket" as const, args: [BigInt(index + 1)] as const }));
  }), [managers, managerCountReads.data]);
  const marketReads = useReadContracts({
    contracts: marketContracts,
    query: { enabled: Boolean(authorizedValidator && chainId === CONFIGURED_CHAIN_ID && marketContracts.length > 0), refetchInterval: 30_000 },
  });
  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash });
  const [outcomes, setOutcomes] = useState<Record<string, 1 | 2 | 3>>({});
  const [sourceUrls, setSourceUrls] = useState<Record<string, string>>({});
  const [pendingSource, setPendingSource] = useState<{ managerAddress: Address; marketId: bigint; outcome: 1 | 2 | 3; sourceUrl: string } | null>(null);
  const [savingSource, setSavingSource] = useState(false);
  const handledEvidenceHash = useRef<string | null>(null);
  const [notice, setNotice] = useState("");
  const [activeValidatorSection, setActiveValidatorSection] = useRouteTab("validator-section", VALIDATOR_SECTIONS, "voting", routeDepth);
  const [refreshingMarkets, setRefreshingMarkets] = useState(false);
  const [actionType, setActionType] = useState<"close" | "vote" | "finalize" | null>(null);
  const [confirmedAgainstEvidence, setConfirmedAgainstEvidence] = useState<string | null>(null);
  const [pendingVote, setPendingVote] = useState<{ managerAddress: Address; marketId: bigint; outcome: 1 | 2 | 3; evidenceHash: `0x${string}` } | null>(null);
  const handledCloseHash = useRef<string | null>(null);

  const managerDiagnostics = managers.map((managerAddress, index) => {
    const read = managerCountReads.data?.[index];
    const count = read?.status === "success" ? Number(read.result ?? 0n) : null;
    const failedMarketReads = marketContracts.reduce((total, contract, readIndex) =>
      contract.address.toLowerCase() === managerAddress.toLowerCase() &&
      marketReads.data?.[readIndex]?.status === "failure" ? total + 1 : total, 0);
    return { managerAddress, count, readStatus: !read ? "pending" : read.status, failedMarketReads };
  });
  const markets = useMemo(() => (marketReads.data ?? [])
    .map((read, index) => read.status === "success"
      ? { ...(read.result as unknown as ChainMarket), managerAddress: marketContracts[index].address }
      : null)
    .filter((market): market is ChainMarket => {
      if (!market || market.id <= 0n) return false;
      const isClosed = market.status === MARKET_STATUS.CLOSED;
      const isExpiredOpen = market.status === MARKET_STATUS.OPEN &&
        market.closeTime <= BigInt(Math.floor(Date.now() / 1000));
      return isClosed || isExpiredOpen || isChallengeStage(market.status);
    })
    // Newest first: the market that closed most recently is at the top.
    .sort((a, b) => Number(b.closeTime - a.closeTime)), [marketReads.data, marketContracts]);

  // The API result for each market, kept in the shared cache so returning to this page is instant.
  const recommendationKey = markets.map((market) => market.managerAddress.toLowerCase() + "-" + market.id.toString()).join(",");
  const recommendationsQuery = useQuery({
    queryKey: ["validator-recommendations", recommendationKey],
    queryFn: async () => {
      const verifications: Record<string, MarketResolutionVerification> = {};
      const expectedBy: Record<string, number> = {};
      await Promise.all(markets.map(async (market) => {
        const key = market.managerAddress.toLowerCase() + "-" + market.id.toString();
        try {
          const result = await getMarketResolutionVerification(market.id.toString(), market.managerAddress, chainId);
          if (result.verification) verifications[key] = result.verification;
          const due = result.expectedResultBy ? Date.parse(result.expectedResultBy) : NaN;
          if (Number.isFinite(due)) expectedBy[key] = due;
        } catch { /* no API answer: treated as missing */ }
      }));
      return { verifications, expectedBy };
    },
    enabled: markets.length > 0,
    staleTime: 60_000,
  });
  const resolutionRecommendations = useMemo(() => recommendationsQuery.data?.verifications ?? {}, [recommendationsQuery.data]);
  const resultDueAt = useMemo(() => recommendationsQuery.data?.expectedBy ?? {}, [recommendationsQuery.data]);
  const recommendationsLoaded = markets.length === 0 || recommendationsQuery.isSuccess;

  /**
   * A market needs an independent manual check when the API produced no result for it, or when a
   * validator has already voted for a different outcome or source than the API's. Everything else
   * is approved with one click.
   */
  function needsManualCheck(market: ChainMarket) {
    const recommendation = resolutionRecommendations[marketKey(market)];
    // No result yet but the bot is still within its time: waiting, not a manual check.
    if (!recommendation) return !isWaitingForEvidence(market);
    const outcome = recommendedOutcome(recommendation);
    return recommendation.validators.some((vote) =>
      vote.outcome !== outcome || vote.sourceUrl.trim() !== recommendation.sourceUrl.trim());
  }

  /** No API result yet, and the bot's due time (plus a short grace) has not passed. */
  function isWaitingForEvidence(market: ChainMarket) {
    if (resolutionRecommendations[marketKey(market)]) return false;
    const due = resultDueAt[marketKey(market)];
    return due !== undefined && Date.now() < due + RESULT_GRACE_MS;
  }

  const sectionMarkets = markets.filter((market) => {
    // Disputed markets need a second vote from validators. Markets in their challenge period need nothing:
    // the bot finalizes them when it ends.
    if (activeValidatorSection === "disputed") return market.status === MARKET_STATUS.ARBITRATION;
    if (isChallengeStage(market.status)) return false;
    // Until the API results have loaded, show markets under "Review & vote" rather than hiding them.
    if (!recommendationsLoaded) return activeValidatorSection === "voting";
    if (activeValidatorSection === "waiting") return isWaitingForEvidence(market);
    if (isWaitingForEvidence(market)) return false;
    const manual = needsManualCheck(market);
    return activeValidatorSection === "manual" ? manual : !manual;
  });
  // Pre-fill each market's decision and source link from the API result, so approving is one click.
  useEffect(() => {
    const entries = Object.entries(resolutionRecommendations);
    if (!entries.length) return;
    setOutcomes((current) => {
      const next = { ...current };
      for (const [key, recommendation] of entries) if (next[key] === undefined) next[key] = recommendedOutcome(recommendation);
      return next;
    });
    setSourceUrls((current) => {
      const next = { ...current };
      for (const [key, recommendation] of entries) if (next[key] === undefined) next[key] = recommendation.sourceUrl;
      return next;
    });
  }, [resolutionRecommendations]);

  // The evidence fingerprint a vote commits on-chain. With the market's prepared evidence it is
  // the fingerprint of that data (provider, value, time, raw response); with a validator's own
  // source it is the hash of that link.
  const fingerprintFor = (key: string, sourceUrl: string): `0x${string}` => {
    const prepared = resolutionRecommendations[key];
    if (prepared && /^0x[0-9a-f]{64}$/i.test(prepared.evidenceHash) && prepared.sourceUrl.trim() === sourceUrl.trim()) {
      return prepared.evidenceHash as `0x${string}`;
    }
    return keccak256(toBytes(sourceUrl.trim()));
  };
  const evidenceHashFor = (market: ChainMarket): `0x${string}` => {
    const key = market.managerAddress.toLowerCase() + "-" + market.id.toString();
    const evidence = (sourceUrls[key] ?? "").trim() || market.evidenceSource.trim();
    return evidence ? fingerprintFor(key, evidence) : ("0x" + "00".repeat(32)) as `0x${string}`;
  };

  const votedReads = useReadContracts({
    contracts: address ? markets.map((market) => ({
      address: market.managerAddress,
      abi: assetOracleMarketManagerAbi,
      functionName: "hasVoted" as const,
      args: [market.id, address] as const,
    })) : [],
    query: { enabled: Boolean(address && authorizedValidator && markets.length > 0), refetchInterval: 20_000 },
  });
  const disputeVotedReads = useReadContracts({
    contracts: address ? markets.map((market) => ({
      address: market.managerAddress,
      abi: assetOracleMarketManagerAbi,
      functionName: "hasVotedOnDispute" as const,
      args: [market.id, address] as const,
    })) : [],
    query: { enabled: Boolean(address && authorizedValidator && markets.length > 0), refetchInterval: 20_000 },
  });
  // A market this validator has already voted on leaves their list (it is in the bot's and the owner's hands now).
  const shownMarkets = sectionMarkets.filter((market) => {
    const index = markets.indexOf(market);
    const read = (market.status === MARKET_STATUS.ARBITRATION ? disputeVotedReads : votedReads).data?.[index];
    return !(read?.status === "success" && read.result === true);
  });
  // Sorted by vote deadline and split into 4-hour windows (Lagos time), so the most pressing vote comes first.
  const voteSlots = useTimeSlots(shownMarkets, voteByMs);
  const slotMarkets = [...voteSlots.overdue, ...voteSlots.shown];
  const voteCountReads = useReadContracts({
    contracts: markets.flatMap((market) => {
      const evidenceHash = evidenceHashFor(market);
      return [1, 2, 3].map((outcome) => ({
        address: market.managerAddress,
        abi: assetOracleMarketManagerAbi,
        functionName: "voteCountByKey" as const,
        args: [market.id, voteKey(outcome, evidenceHash)] as const,
      }));
    }),
    query: { enabled: Boolean(authorizedValidator && markets.length > 0), refetchInterval: 20_000 },
  });
  const disputeVoteCountReads = useReadContracts({
    contracts: markets.flatMap((market) => {
      const evidenceHash = evidenceHashFor(market);
      return [1, 2, 3].map((outcome) => ({
        address: market.managerAddress,
        abi: assetOracleMarketManagerAbi,
        functionName: "disputeVoteCountByKey" as const,
        args: [market.id, voteKey(outcome, evidenceHash)] as const,
      }));
    }),
    query: { enabled: Boolean(authorizedValidator && markets.length > 0), refetchInterval: 20_000 },
  });

  useEffect(() => {
    if (!receipt.isSuccess || actionType !== "close" || !pendingVote || !txHash || handledCloseHash.current === txHash) return;
    handledCloseHash.current = txHash;
    reset();
    setActionType("vote");
    writeContract({
      address: pendingVote.managerAddress,
      abi: assetOracleMarketManagerAbi,
      functionName: "resolveMarket",
      args: [pendingVote.marketId, pendingVote.outcome, pendingVote.evidenceHash],
    });
    setPendingVote(null);
    setNotice("Market closed on-chain. Confirm the follow-up vote transaction in your wallet.");
  }, [receipt.isSuccess, actionType, pendingVote, txHash, reset, writeContract]);
  
  useEffect(() => {
    if (!receipt.isSuccess || actionType !== "vote" || !pendingSource || !address || !txHash || handledEvidenceHash.current === txHash) return;
    handledEvidenceHash.current = txHash;
    let cancelled = false;
    setSavingSource(true);
    void recordValidatorSourceLink({
      chainId,
      address,
      marketId: pendingSource.marketId.toString(),
      managerAddress: pendingSource.managerAddress,
      outcome: pendingSource.outcome,
      sourceUrl: pendingSource.sourceUrl,
      transactionHash: txHash,
      signMessage: async (message) => await signMessageAsync({ message }),
    }).then(() => {
      if (!cancelled) setNotice("Vote confirmed on-chain and source link saved for public verification.");
    }).catch(() => {
      if (!cancelled) setNotice("Vote confirmed on-chain, but the source link could not be saved. The on-chain vote remains unchanged.");
    }).finally(() => {
      if (!cancelled) {
        setSavingSource(false);
        setPendingSource(null);
      }
    });
    return () => { cancelled = true; };
  }, [receipt.isSuccess, actionType, pendingSource, address, txHash, signMessageAsync]);

  async function refreshMarketData() {
    if (refreshingMarkets) return;
    setRefreshingMarkets(true);
    try {
      await managerCountReads.refetch();
      await marketReads.refetch();
    } finally {
      setRefreshingMarkets(false);
    }
  }

  function finalizeMarket(market: ChainMarket) {
    if (!address || !authorizedValidator || chainId !== CONFIGURED_CHAIN_ID) return;
    if (market.status !== MARKET_STATUS.DISPUTED) return;
    const challengeEndsAt = market.resolvedAt + market.challengePeriod;
    if (BigInt(Math.floor(Date.now() / 1000)) < challengeEndsAt) {
      setNotice(`Market #${market.id.toString()} is still in its challenge period.`);
      return;
    }
    setNotice("");
    reset();
    setPendingVote(null);
    setActionType("finalize");
    writeContract({ address: market.managerAddress, abi: assetOracleMarketManagerAbi, functionName: "finalizeMarket", args: [market.id] });
  }

  function submitVote(market: ChainMarket) {
    if (!address || !authorizedValidator || chainId !== CONFIGURED_CHAIN_ID) return;
    const evidence = market.evidenceSource.trim();
    if (!evidence) {
      setNotice(`Market #${market.id.toString()} cannot be voted on because its published evidence source is missing.`);
      return;
    }
    const key = market.managerAddress.toLowerCase() + "-" + market.id.toString();
    const outcome = outcomes[key] ?? 1;
    const sourceUrl = (sourceUrls[key] ?? "").trim();
    try {
      const parsedSource = new URL(sourceUrl);
      if (!sourceUrl || (parsedSource.protocol !== "https:" && parsedSource.protocol !== "http:")) throw new Error("invalid");
    } catch {
      setNotice("A valid HTTP or HTTPS source URL is required for your vote.");
      return;
    }
    // A vote against the bot's evidence needs a second, deliberate press (and on a testnet
    // automated market, one vote alone sets the result).
    const recommendation = resolutionRecommendations[key];
    const evidenceOutcome = recommendation ? recommendedOutcome(recommendation) : null;
    const confirmKey = `${key}-${outcome}`;
    if (evidenceOutcome !== null && outcome !== evidenceOutcome && confirmedAgainstEvidence !== confirmKey) {
      setConfirmedAgainstEvidence(confirmKey);
      setNotice(`Your choice differs from the evidence (${recommendation!.proposedOutcome} from ${recommendation!.provider}). ${votesNeeded(Number(market.marketType), market.status === MARKET_STATUS.ARBITRATION, NETWORK.name) === 1 ? "On this automated market your vote alone sets the result. " : ""}Press the vote button again only if you are sure.`);
      return;
    }
    setConfirmedAgainstEvidence(null);
    // Commit the evidence fingerprint on-chain. The backend independently checks it before
    // recording the public source link.
    const evidenceHash = fingerprintFor(key, sourceUrl);
    if (market.status === MARKET_STATUS.ARBITRATION) {
      // A disputed result is re-reviewed by the validators: two must submit the same outcome and
      // evidence link for the re-review to reach consensus, on every kind of market.
      setPendingSource(null);
      setPendingVote(null);
      setNotice("");
      reset();
      setActionType("vote");
      writeContract({
        address: market.managerAddress,
        abi: assetOracleMarketManagerAbi,
        functionName: "resolveDispute",
        args: [market.id, outcome, evidenceHash],
      });
      return;
    }
    setPendingSource({ managerAddress: market.managerAddress, marketId: market.id, outcome, sourceUrl });
    setNotice("");
    reset();
    if (market.status === MARKET_STATUS.OPEN && market.closeTime <= BigInt(Math.floor(Date.now() / 1000))) {
      setPendingVote({ managerAddress: market.managerAddress, marketId: market.id, outcome, evidenceHash });
      setActionType("close");
      writeContract({
        address: market.managerAddress,
        abi: assetOracleMarketManagerAbi,
        functionName: "closeMarket",
        args: [market.id],
      });
      return;
    }
    if (market.status !== MARKET_STATUS.CLOSED) return;
    setPendingVote(null);
    setActionType("vote");
    writeContract({
      address: market.managerAddress,
      abi: assetOracleMarketManagerAbi,
      functionName: "resolveMarket",
      args: [market.id, outcome, evidenceHash],
    });
  }

  if (!isConnected) return <section className="validator-dashboard page-section"><h1>Validator settlement</h1><p>Connect an authorized validator wallet to continue.</p></section>;
  if (chainId !== CONFIGURED_CHAIN_ID) return <section className="validator-dashboard page-section"><h1>Validator settlement</h1><p>Switch to {NETWORK.chainName} (Chain ID {CONFIGURED_CHAIN_ID}).</p></section>;
  if (access.status === "checking") return <section className="validator-dashboard page-section" aria-busy="true"><h1>Validator settlement</h1><div className="skeleton-stack" role="status" aria-label="Checking validator access"><span className="skeleton skeleton-line skeleton-w60" /><span className="skeleton skeleton-card" /><span className="skeleton skeleton-card" /></div></section>;
  if (access.status === "unavailable") return <section className="validator-dashboard page-section"><h1>Unable to check validator access</h1><p>The network did not answer after several tries. Check your connection, then retry.</p><button className="secondary-button" type="button" onClick={access.retry}>Retry check</button></section>;
  if (access.status === "denied") return <section className="validator-dashboard page-section"><h1>Access restricted</h1><p>{access.backendListsWallet
    ? "This wallet is on Asset Oracle's validator list, but the on-chain market manager does not recognise it as a validator, so its votes would be rejected. Contact the owner to check the validator roster."
    : "Only the three validator wallets can use this dashboard. Connect a validator wallet to continue."}</p></section>;

  return (
    <section className="validator-dashboard page-section">
      <header className="section-heading">
        <div>
          <span className="eyebrow"><ShieldCheck size={14} /> PRIVATE VALIDATOR WORKSPACE</span>
          <h1>Validator settlement</h1>
          <p>When the API result is ready, approve it with one click. Markets whose result the bot is still preparing wait under Waiting for evidence. Only markets the bot could not settle, or where validators disagree, go to Needs manual check. Challenged results come back under Disputed for a second vote. Once you vote, the market leaves your list.</p>
        </div>
        <button className="secondary-button refresh-action-button" type="button" onClick={() => void refreshMarketData()} disabled={refreshingMarkets}>
          <RefreshCw size={16} className={refreshingMarkets ? "refresh-action-spinning" : ""} /> {refreshingMarkets ? "Refreshing..." : "Refresh"}
        </button>
      </header>
      <div className="validator-access-card">
        <span>Authorized validator</span>
        <strong>{address}</strong>
        <span>{votesRuleText(NETWORK.name)} · {NETWORK.chainName}</span>
      </div>
      <ResponsiveSectionTabs as="nav" className="page-section-tabs" ariaLabel="Validator sections">
        <button type="button" className={activeValidatorSection === "voting" ? "active" : ""} aria-pressed={activeValidatorSection === "voting"} onClick={() => setActiveValidatorSection("voting")}>Review & vote</button>
        <button type="button" className={activeValidatorSection === "waiting" ? "active" : ""} aria-pressed={activeValidatorSection === "waiting"} onClick={() => setActiveValidatorSection("waiting")}>Waiting for evidence</button>
        <button type="button" className={activeValidatorSection === "manual" ? "active" : ""} aria-pressed={activeValidatorSection === "manual"} onClick={() => setActiveValidatorSection("manual")}>Needs manual check</button>
        <button type="button" className={activeValidatorSection === "disputed" ? "active" : ""} aria-pressed={activeValidatorSection === "disputed"} onClick={() => setActiveValidatorSection("disputed")}>Disputed</button>
        <button type="button" className={activeValidatorSection === "partner" ? "active" : ""} aria-pressed={activeValidatorSection === "partner"} onClick={() => setActiveValidatorSection("partner")}>Partner questions</button>
      </ResponsiveSectionTabs>
      {activeValidatorSection === "partner" && address ? <PartnerQuestionsPanel address={address} signMessage={async (message) => await signMessageAsync({ message })} /> : <>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">Transaction was not submitted: the wallet rejected it or the contract returned an error. If the closing transaction failed, refresh the market list and try again.</p>}
      {receipt.isSuccess && txHash && <p className="wallet-message" role="status">{actionType === "close" ? "Market close transaction confirmed. Refresh the list to load it for voting." : actionType === "finalize" ? "Market finalized on-chain. Participants can now claim eligible payouts." : "Vote transaction confirmed."} <a href={explorerTx(txHash)} target="_blank" rel="noreferrer">View transaction <ArrowUpRight size={13} /></a> <button type="button" className="secondary-button refresh-action-button" onClick={() => void refreshMarketData()} disabled={refreshingMarkets}><RefreshCw size={13} className={refreshingMarkets ? "refresh-action-spinning" : ""} /> {refreshingMarkets ? "Refreshing..." : "Refresh list"}</button></p>}
      {managerCountReads.isLoading || marketReads.isLoading ? <p>Loading on-chain markets…</p>
        : managerCountReads.isError || marketReads.isError ? <p role="alert">Unable to load markets from the canonical manager.</p>
        : shownMarkets.length === 0 ? <div className="empty-state"><h3>{activeValidatorSection === "disputed" ? "No disputed markets" : activeValidatorSection === "waiting" ? "Nothing waiting for evidence" : activeValidatorSection === "manual" ? "No markets need a manual check" : "No markets awaiting validation"}</h3><p>{activeValidatorSection === "disputed" ? "A market appears here when its result is challenged and validators must vote again." : activeValidatorSection === "waiting" ? "Closed markets whose API result the bot is still preparing appear here, with the time it is due. Nothing to do yet." : activeValidatorSection === "manual" ? "A market appears here only when the bot could not produce an API result in time, or validators disagree." : "Closed markets with an API result appear here, ready to approve with one click."}</p><div className="validator-market-meta" style={{ display: "grid", gap: "8px", marginTop: "16px", textAlign: "left" }}><strong>Market loading diagnostics</strong>{managerDiagnostics.map((item) => <div key={item.managerAddress}><span>Main manager: </span><span>{item.count === null ? `marketCount read ${item.readStatus}` : `${item.count} markets returned`}</span><span>{item.failedMarketReads > 0 ? ` · ${item.failedMarketReads} market reads failed` : ""}</span></div>)}</div></div>
        : <>{voteSlots.bar}<OverdueHeading count={voteSlots.overdue.length} />
          {slotMarkets.length === 0 && <p className="time-slot-hint">Nothing due in this window. Pick another window or day above.</p>}
          <div className="validator-market-list">
          {slotMarkets.map((market) => {
            const index = markets.findIndex((entry) => entry.id === market.id && entry.managerAddress.toLowerCase() === market.managerAddress.toLowerCase());
            const id = market.id.toString();
            const isArbitration = market.status === MARKET_STATUS.ARBITRATION;
            const votedRead = (isArbitration ? disputeVotedReads : votedReads).data?.[index];
            const hasVoted = votedRead?.status === "success" && votedRead.result === true;
            const challengeEndsAt = market.resolvedAt + market.challengePeriod;
            const canFinalize = market.status === MARKET_STATUS.DISPUTED && BigInt(Math.floor(Date.now() / 1000)) >= challengeEndsAt;
            const selectedOutcome = outcomes[`${market.managerAddress.toLowerCase()}-${id}`] ?? 1;
            const voteIndex = index * 3 + (selectedOutcome === 1 ? 0 : selectedOutcome === 2 ? 1 : 2);
            const countRead = (isArbitration ? disputeVoteCountReads : voteCountReads).data?.[voteIndex];
            const matchingVotes = Number(countRead?.status === "success" ? countRead.result ?? 0n : 0n);
            const evidence = market.evidenceSource.trim();
            const marketRecommendation = resolutionRecommendations[market.managerAddress.toLowerCase() + "-" + id];
            // One-click mode: the API result is ready and nobody disagrees with it.
            const quickApprove = activeValidatorSection === "voting" && !!marketRecommendation && market.status !== MARKET_STATUS.DISPUTED && !isArbitration;
            const resultDecided = market.status === MARKET_STATUS.DISPUTED;
            // Mainnet: 2 matching votes everywhere. Testnet: automated markets resolve on one vote.
            const votesRequired = votesNeeded(Number(market.marketType), isArbitration, NETWORK.name);
            const votesTitle = votesRequired === 1 ? "Validator vote (1 needed)" : "Validator votes (2 of 3)";
            const botSteps: Array<{ title: string; state: BotStepState; detail: string }> = [
              market.status === MARKET_STATUS.OPEN
                ? { title: "Market closed", state: "waiting", detail: "The closing time has passed. The bot records the close on its next run (about every 10 minutes)." }
                : { title: "Market closed", state: "done", detail: `Closed ${new Date(Number(market.closeTime) * 1000).toLocaleString()}.` },
              marketRecommendation
                ? { title: "API result prepared", state: "done", detail: `${marketRecommendation.proposedOutcome} from ${marketRecommendation.provider}, prepared ${new Date(marketRecommendation.preparedAt).toLocaleString()}.` }
                : { title: "API result prepared", state: "waiting", detail: "The bot prepares it about every 5 minutes after close. If it stays missing, check the market manually." },
              resultDecided || isArbitration
                ? { title: votesTitle, state: "done", detail: isArbitration ? "Result was disputed and is being re-reviewed by two validators." : votesRequired === 1 ? "A validator set the result." : "Validators agreed on the result." }
                : { title: votesTitle, state: "waiting", detail: votesRequired === 1 ? "Your vote alone sets the result, so check the evidence carefully. This is the step that needs you." : `${matchingVotes} matching vote${matchingVotes === 1 ? "" : "s"} so far. This is the step that needs you.` },
              resultDecided
                ? { title: "Dispute window", state: canFinalize ? "done" : "waiting", detail: canFinalize ? "Over. The bot finalizes on its next run, or you can finalize below." : `Open until ${new Date(Number(challengeEndsAt) * 1000).toLocaleString()}. The bot finalizes after that.` }
                : { title: "Dispute window", state: "pending", detail: `Starts once validators agree. Lasts ${Number(market.challengePeriod) === 3600 ? "1 hour" : `${Number(market.challengePeriod) / 3600} hours`}.` },
              { title: "Winners paid", state: "pending", detail: "The bot pays winners after the market is finalized." },
            ];
            // Waiting for evidence: nothing for validators to do yet, so no vote form, only who the evidence comes from.
            const awaitingEvidence = activeValidatorSection === "waiting";
            return <article className="validator-market-card" key={`${market.managerAddress.toLowerCase()}-${id}`}>
              <div className="validator-market-card-header"><span className="eyebrow">MARKET ID</span><strong>#{id}</strong><span className="validator-status-pill">Main manager</span><span className="validator-status-pill">{market.status === MARKET_STATUS.DISPUTED ? (canFinalize ? "Challenge period ended · ready to finalize" : "In challenge period") : isArbitration ? "Disputed · validators re-reviewing" : awaitingEvidence ? "Awaiting evidence" : market.status === MARKET_STATUS.CLOSED ? "Ready for validation" : "Expired · ready to vote"}</span></div>
              <h2>{market.question}</h2>
              {!(market.status === MARKET_STATUS.DISPUTED) && !awaitingEvidence && <p className={`validator-vote-count${voteSlots.overdue.includes(market) ? " time-slot-overdue" : ""}`}>Vote before {formatLagosDeadline(voteByMs(market))} (Lagos time)</p>}
              <p>{displayResolutionRules(market.resolutionRules)}</p>
              <div className="validator-market-meta"><span>Closed {new Date(Number(market.closeTime) * 1000).toLocaleString()}</span><span>Pool: {(Number(market.totalStaked) / 10 ** feeTokenDecimals()).toLocaleString(undefined, { maximumFractionDigits: 2 })} {NETWORK.feeToken.symbol}</span></div>
              <BotChecklist steps={botSteps} />
              {awaitingEvidence ? <div className="validator-evidence">
                <span>Status</span>
                <strong>Market awaiting evidence from {providerName(evidence)}</strong>
                {resultDueAt[marketKey(market)] !== undefined && <p>Expected by {formatLagosDeadline(resultDueAt[marketKey(market)])} (Lagos time). Nothing to do yet.</p>}
              </div> : <>
              <div className="validator-evidence">
                <span>Published evidence</span>
                {evidence ? <a href={safeHttpUrl(evidence) ?? undefined} target="_blank" rel="noreferrer">{evidence}</a> : <strong>Missing evidence source — voting disabled</strong>}
              </div>
              {activeValidatorSection === "manual" && !marketRecommendation && <p className="disabled-note">The API has not produced a result for this market. Check it independently, then enter your decision and source link below.</p>}
              {activeValidatorSection === "manual" && marketRecommendation && <p className="disabled-note">A validator has already voted differently from the API result. Check the source yourself before voting.</p>}
              {isArbitration && <p className="disabled-note">A staker disputed this result. Their evidence link is stored on-chain only as a fingerprint, so ask them to share it with the group. Review the evidence yourself, then vote. Two validators must submit the same outcome and the same source link. If you cannot agree within 7 days, all stakes become refundable.</p>}
              {marketRecommendation && market.status !== MARKET_STATUS.DISPUTED && (() => {
                const recommendation = marketRecommendation;
                return <div className="validator-evidence">
                  <span>{quickApprove ? "API verified result" : "API recommendation · human confirmation required"}</span>
                  <strong>{recommendation.proposedOutcome} · {recommendation.provider}</strong>
                  <p>{recommendation.metric}: {recommendation.observedValue.toLocaleString()} · Rule {recommendation.comparison.replace("_", " ")} {recommendation.targetValue.toLocaleString()}</p>
                  <p>Fetched {new Date(recommendation.retrievedAt).toLocaleString()}</p>
                  <a href={safeHttpUrl(recommendation.sourceUrl) ?? undefined} target="_blank" rel="noreferrer">Verification source: {recommendation.sourceUrl} <ArrowUpRight size={13} /></a>
                  <p>Evidence reference: {recommendation.evidenceHash.slice(0, 12)}…{recommendation.evidenceHash.slice(-8)}</p>
                  {!quickApprove && <button className="secondary-button" type="button" disabled={hasVoted || isPending || receipt.isLoading} onClick={() => {
                    const key = market.managerAddress.toLowerCase() + "-" + id;
                    setOutcomes((current) => ({ ...current, [key]: recommendation.proposedOutcome === "YES" ? 1 : 2 }));
                    setSourceUrls((current) => ({ ...current, [key]: recommendation.sourceUrl }));
                    setNotice("API recommendation loaded into your vote form. Review it and submit your own validator vote.");
                  }}>Use recommendation in vote form</button>}
                </div>;
              })()}
              {!quickApprove && <>
              <label htmlFor={`validator-outcome-${id}`}>Your decision</label>
              <BrandedSelect
                className="validator-outcome-select"
                id={`validator-outcome-${id}`}
                value={selectedOutcome}
                options={[{ value: "1", label: "YES" }, { value: "2", label: "NO" }, { value: "3", label: "INVALID" }]}
                onChange={(value) => setOutcomes((current) => ({ ...current, [`${market.managerAddress.toLowerCase()}-${id}`]: Number(value) as 1 | 2 | 3 }))}
                disabled={hasVoted || isPending || receipt.isLoading}
                ariaLabel="Your decision"
              />
              {!hasVoted && market.status !== MARKET_STATUS.DISPUTED && <>
                <label htmlFor={"validator-source-" + id}>Source URL used to verify this outcome</label>
                <input
                  id={"validator-source-" + id}
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  placeholder="https://example.com/source"
                  value={sourceUrls[market.managerAddress.toLowerCase() + "-" + id] ?? ""}
                  onChange={(event) => setSourceUrls((current) => ({ ...current, [market.managerAddress.toLowerCase() + "-" + id]: event.target.value }))}
                  disabled={isPending || receipt.isLoading || savingSource}
                  required
                />
              </>}
              </>}
              <p className="validator-vote-count">{market.status === MARKET_STATUS.DISPUTED ? `Challenge period ends ${new Date(Number(challengeEndsAt) * 1000).toLocaleString()}` : `Matching votes: ${matchingVotes}/2`}</p>
              {market.status === MARKET_STATUS.DISPUTED ? <button className="primary-button" type="button" disabled={!canFinalize || isPending || receipt.isLoading} onClick={() => finalizeMarket(market)}>{isPending && actionType === "finalize" ? "Confirm finalization in wallet…" : receipt.isLoading && actionType === "finalize" ? "Finalizing market…" : canFinalize ? "Finalize market" : "Challenge period active"}</button> : hasVoted ? <p role="status">Your vote is recorded on-chain.</p> : <button className="primary-button" type="button" disabled={!evidence || !(sourceUrls[market.managerAddress.toLowerCase() + "-" + id] ?? "").trim() || isPending || receipt.isLoading || savingSource} onClick={() => submitVote(market)}>{isPending && actionType === "close" ? "Confirm closing in wallet…" : receipt.isLoading && actionType === "close" ? "Closing market…" : isPending && actionType === "vote" ? "Confirm vote in wallet…" : receipt.isLoading && actionType === "vote" ? "Recording vote…" : savingSource ? "Saving source link…" : quickApprove ? `Approve API result: ${selectedOutcome === 1 ? "YES" : "NO"}` : `${isArbitration ? "Re-review vote" : "Vote"} ${selectedOutcome === 1 ? "YES" : selectedOutcome === 2 ? "NO" : "INVALID"}`}</button>}
              </>}
            </article>;
          })}
        </div></>}
      </>}
    </section>
  );
}

/**
 * Markets V5 takes its results from Asset Oracle Verify, so its validators vote there (VerifyValidatorDashboard).
 * Older market contracts (V3 on testnet, V4) have no verify() and keep the dashboard above.
 */
export default function ValidatorDashboard({ routeDepth = 1 }: { routeDepth?: number } = {}) {
  const verifyRead = useReadContract({
    address: assetOracleMarketManagerAddress,
    abi: marketManagerV5Abi,
    functionName: "verify",
    query: { retry: false, staleTime: 10 * 60_000 },
  });
  if (verifyRead.isPending) {
    return <section className="validator-dashboard page-section" aria-busy="true"><h1>Validator settlement</h1><p role="status">Loading…</p></section>;
  }
  const verifyAddress = verifyRead.isSuccess && verifyRead.data && !/^0x0{40}$/i.test(verifyRead.data) ? verifyRead.data : null;
  return verifyAddress
    ? <VerifyValidatorDashboard routeDepth={routeDepth} verifyAddress={verifyAddress} />
    : <ValidatorDashboardV4 routeDepth={routeDepth} />;
}
