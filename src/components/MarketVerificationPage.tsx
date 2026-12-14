import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, ShieldCheck, FileCheck2, WalletCards } from "lucide-react";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import { getValidatorSourceLinks, getMarketResolutionVerification, type ValidatorSourceLink, type MarketResolutionVerification } from "../markets/marketApi";
import { useAccount, useReadContract } from "wagmi";
import { formatUnits } from "viem";
import { assetOracleMarketManagerAbi, MARKET_OUTCOME, EXPLORER_URL as BUILD_EXPLORER_URL, CONFIGURED_CHAIN_ID, feeTokenDecimals } from "../contracts/assetOracle";
import { productionChainById } from "../config/productionChainRegistry";
import type { DisplayMarket } from "../pages/HomePage";
import { NETWORK } from "../config/network";
import { safeHttpUrl } from "../utils/safeUrl";
import { useQueryTab } from "../hooks/useRouteTab";
import { formatFigure } from "../utils/formatFigure";
import { shortTinyInText } from "../utils/tinyNumber";

const VERIFICATION_SECTIONS = ["outcome", "details", "sources", "position"] as const;

type Props = {
  market: DisplayMarket;
  outcome: number;
  resolvedAt: number;
  evidenceHash: string;
  evidenceSource: string;
  managerAddress?: string | null;
  backLabel?: string;
  onBack: () => void;
};

function shortHash(value: string) {
  return value && value !== "0x" + "0".repeat(64) ? `${value.slice(0, 12)}…${value.slice(-8)}` : "Not recorded";
}

export default function MarketVerificationPage({ market, outcome, resolvedAt, evidenceHash, evidenceSource, managerAddress, backLabel = "Back to markets", onBack }: Props) {
  const { address } = useAccount();
  const marketId = market.onchainMarketId ? BigInt(market.onchainMarketId) : undefined;
  // Mainnet markets live on Asset Chain, BNB Smart Chain or Base: read, link and count units on the market's own chain.
  const marketChainId = market.onchainChainId ?? CONFIGURED_CHAIN_ID;
  const marketChain = NETWORK.isTestnet ? undefined : productionChainById(marketChainId);
  const EXPLORER_URL = marketChain?.explorerUrl ?? BUILD_EXPLORER_URL;
  const marketDecimals = marketChain?.feeToken.decimals ?? feeTokenDecimals();
  const position = useReadContract({
    chainId: marketChainId,
    address: managerAddress as `0x${string}` | undefined,
    abi: assetOracleMarketManagerAbi,
    functionName: "positions",
    args: marketId !== undefined && address ? [marketId, address] : undefined,
    query: { enabled: Boolean(managerAddress && marketId !== undefined && address) },
  });
  const yesStake = position.data ? (position.data as readonly [bigint, bigint, boolean])[0] : 0n;
  const noStake = position.data ? (position.data as readonly [bigint, bigint, boolean])[1] : 0n;
  const claimed = position.data ? (position.data as readonly [bigint, bigint, boolean])[2] : false;
  const totalPosition = yesStake + noStake;
  const userPrediction = yesStake > noStake ? "YES" : noStake > yesStake ? "NO" : null;
  const userResult = !userPrediction ? "NO POSITION" : outcome === MARKET_OUTCOME.INVALID ? "REFUNDED" : (outcome === MARKET_OUTCOME.YES ? userPrediction === "YES" : userPrediction === "NO") ? "WON" : "LOST";
  const outcomeLabel = outcome === MARKET_OUTCOME.YES ? "YES" : outcome === MARKET_OUTCOME.NO ? "NO" : outcome === MARKET_OUTCOME.INVALID ? "INVALID" : "UNAVAILABLE";
  const sourceLink = safeHttpUrl(evidenceSource);
  const hasEvidenceHash = Boolean(evidenceHash && evidenceHash !== "0x" + "0".repeat(64));
  const [validatorLinks, setValidatorLinks] = useState<ValidatorSourceLink[]>([]);
  const [resolutionVerification, setResolutionVerification] = useState<MarketResolutionVerification | null>(null);
  const [resolutionVerificationLoading, setResolutionVerificationLoading] = useState(false);
  const [validatorLinksLoading, setValidatorLinksLoading] = useState(false);
  // The section is part of the address: /verify/12?section=sources.
  const [activeVerificationSection, setActiveVerificationSection] = useQueryTab("verification-section", "section", VERIFICATION_SECTIONS, "outcome");

  useEffect(() => {
    if (marketId === undefined || !managerAddress) return;
    let cancelled = false;
    setValidatorLinksLoading(true);
    setResolutionVerificationLoading(true);
    void getMarketResolutionVerification(marketId.toString(), managerAddress, market.onchainChainId ?? CONFIGURED_CHAIN_ID).then((result) => { if (!cancelled) setResolutionVerification(result.verification); }).catch(() => { if (!cancelled) setResolutionVerification(null); }).finally(() => { if (!cancelled) setResolutionVerificationLoading(false); });
    void getValidatorSourceLinks(marketId.toString(), managerAddress, market.onchainChainId ?? CONFIGURED_CHAIN_ID)
      .then((result) => { if (!cancelled) setValidatorLinks(result.links); })
      .catch(() => { if (!cancelled) setValidatorLinks([]); })
      .finally(() => { if (!cancelled) setValidatorLinksLoading(false); });
    return () => { cancelled = true; };
  }, [market.onchainMarketId, managerAddress]);

  return (
    <section className="verification-details-page page-section">
      <button className="text-action" type="button" onClick={onBack}><ArrowLeft size={17} /> {backLabel}</button>
      <header className="verification-details-heading">
        <span className="eyebrow">ASSET ORACLE · MARKET RECORD</span>
        <span className="market-status market-status-settled">SETTLED</span>
        <h1>{shortTinyInText(market.question)}</h1>
        <p>{market.label} · Market #{market.onchainMarketId ?? market.id}</p>
      </header>

      <ResponsiveSectionTabs as="nav" className="page-section-tabs" ariaLabel="Market verification sections">
        <button type="button" className={activeVerificationSection === "outcome" ? "active" : ""} aria-pressed={activeVerificationSection === "outcome"} onClick={() => setActiveVerificationSection("outcome")}>Outcome</button>
        <button type="button" className={activeVerificationSection === "details" ? "active" : ""} aria-pressed={activeVerificationSection === "details"} onClick={() => setActiveVerificationSection("details")}>Verification details</button>
        <button type="button" className={activeVerificationSection === "sources" ? "active" : ""} aria-pressed={activeVerificationSection === "sources"} onClick={() => setActiveVerificationSection("sources")}>Validator sources</button>
        <button type="button" className={activeVerificationSection === "position" ? "active" : ""} aria-pressed={activeVerificationSection === "position"} onClick={() => setActiveVerificationSection("position")}>Your position</button>
      </ResponsiveSectionTabs>
      {activeVerificationSection === "outcome" && <section className="verification-section outcome-section">
        <div className="verification-section-title"><span className="verification-section-icon"><ShieldCheck size={19} /></span><div><span className="eyebrow">01</span><h2>Market Outcome</h2></div></div>
        <div className="verification-outcome-panel">
          <span>Final verified outcome</span>
          <strong className={outcomeLabel === "YES" ? "outcome-yes" : outcomeLabel === "NO" ? "outcome-no" : ""}>{outcomeLabel}</strong>
          <p>{resolvedAt > 0 ? `Resolved ${new Date(resolvedAt * 1000).toLocaleString()}` : "Resolution timestamp not recorded in the market record."}</p>
        </div>
      </section>}
      {activeVerificationSection === "details" && <section className="verification-section">
        <div className="verification-section-title"><span className="verification-section-icon"><FileCheck2 size={19} /></span><div><span className="eyebrow">02</span><h2>Verification Details</h2></div></div>
        <div className="verification-detail-grid">
          <article className="verification-detail-card">
            <span className="verification-detail-label">Verified by</span>
            <strong>{evidenceSource || "Verification source not recorded"}</strong>
            {sourceLink && <a href={sourceLink} target="_blank" rel="noreferrer">Open source <ExternalLink size={14} /></a>}
            {!sourceLink && <p>Source links appear here when a direct URL is recorded on-chain.</p>}
          </article>
          <article className="verification-detail-card">
            <span className="verification-detail-label">Verification method</span>
            <strong>On-chain resolution record</strong>
            <p>The market contract records the outcome and evidence reference. This page does not infer an off-chain method that was not recorded.</p>
          </article>
          <article className="verification-detail-card verification-evidence-card">
            <span className="verification-detail-label">Evidence reference</span>
            <strong className="verification-hash">{shortHash(evidenceHash)}</strong>
            <p>{hasEvidenceHash ? "Evidence hash recorded by the market contract." : "No evidence hash is recorded for this market."}</p>
          </article>
          {resolutionVerificationLoading && <article className="verification-detail-card"><p>Loading provider verification record…</p></article>}
          {resolutionVerification && <>
            <article className="verification-detail-card"><span className="verification-detail-label">Resolution-time provider</span><strong>{resolutionVerification.provider}</strong><a href={safeHttpUrl(resolutionVerification.sourceUrl) ?? undefined} target="_blank" rel="noreferrer">Open exact source used <ExternalLink size={14} /></a><p>Fetched {new Date(resolutionVerification.retrievedAt).toLocaleString()}</p></article>
            <article className="verification-detail-card"><span className="verification-detail-label">Observed result</span><strong>{resolutionVerification.metric}: {formatFigure(resolutionVerification.observedValue)}</strong><p>Rule: {resolutionVerification.comparison.replace("_", " ")} {formatFigure(resolutionVerification.targetValue)}</p><p>API recommendation: {resolutionVerification.proposedOutcome}. Prepared {new Date(resolutionVerification.preparedAt).toLocaleString()}</p></article>
            <article className="verification-detail-card"><span className="verification-detail-label">Validator consensus</span><strong>{resolutionVerification.validatorCount} / 3 recorded</strong><p>YES: {resolutionVerification.validatorConsensus.yes} · NO: {resolutionVerification.validatorConsensus.no} · INVALID: {resolutionVerification.validatorConsensus.invalid}</p><p>Minimum agreement: {resolutionVerification.validatorThreshold} of 3</p></article>
            <article className="verification-detail-card"><span className="verification-detail-label">Automated settlement status</span><strong>{resolutionVerification.settlementStatus.replaceAll("_", " ")}</strong>{resolutionVerification.finalizationTransaction ? <a href={resolutionVerification.explorerBaseUrl + "/tx/" + resolutionVerification.finalizationTransaction.hash} target="_blank" rel="noreferrer">Finalization transaction {shortHash(resolutionVerification.finalizationTransaction.hash)} <ExternalLink size={14} /></a> : <p>Finalization transaction not yet recorded.</p>}<p>{resolutionVerification.payoutTransactions.length} payout transaction(s) recorded</p>{resolutionVerification.payoutTransactions.map((tx) => <p key={tx.hash}><a href={resolutionVerification.explorerBaseUrl + "/tx/" + tx.hash} target="_blank" rel="noreferrer">Payout {shortHash(tx.hash)} <ExternalLink size={13} /></a></p>)}</article>
            <article className="verification-detail-card verification-evidence-card"><span className="verification-detail-label">Resolution evidence integrity</span><strong className="verification-hash">{shortHash(resolutionVerification.evidenceHash)}</strong>{resolutionVerification.evidencePayload ? <><p>Fingerprint of the exact data the result used: provider, value, time and the raw response's hash. Anyone can hash the text below (keccak-256) and compare.</p><details><summary>Show the evidence text</summary><code className="verification-payload">{resolutionVerification.evidencePayload}</code></details></> : <p>Evidence record hash prepared for validator review.</p>}</article>
            <article className="verification-detail-card verification-evidence-card"><span className="verification-detail-label">Provider payload SHA-256</span><strong className="verification-hash">{shortHash(resolutionVerification.contentHash)}</strong><p>Hash of the fetched provider payload stored with the evidence record.</p></article>
          </>}
          <article className="verification-detail-card">
            <span className="verification-detail-label">On-chain proof</span>
            <strong>{NETWORK.isTestnet ? "Asset Chain testnet" : NETWORK.label}</strong>
            {managerAddress && <a href={`${EXPLORER_URL}/address/${managerAddress}`} target="_blank" rel="noreferrer">View market contract <ExternalLink size={14} /></a>}
            <p>Market creation transaction: {market.onchainTxHash ? <a href={`${EXPLORER_URL}/tx/${market.onchainTxHash}`} target="_blank" rel="noreferrer">{shortHash(market.onchainTxHash)} <ExternalLink size={13} /></a> : "Not recorded"}</p>
          </article>
        </div>
      </section>}
      {activeVerificationSection === "sources" && <section className="verification-section">
        <div className="verification-section-title"><span className="verification-section-icon"><FileCheck2 size={19} /></span><div><span className="eyebrow">03</span><h2>Validator Source Links</h2></div></div>
        <div className="verification-detail-grid">
          {validatorLinksLoading ? <article className="verification-detail-card"><p>Loading validator source links…</p></article>
            : validatorLinks.length === 0 ? <article className="verification-detail-card"><strong>No validator source links recorded</strong><p>Older votes remain valid; source links are available for votes recorded after this feature is enabled.</p></article>
            : validatorLinks.map((link) => (
              <article className="verification-detail-card" key={link.validatorAddress}>
                <span className="verification-detail-label">Validator {link.validatorAddress.slice(0, 6)}…{link.validatorAddress.slice(-4)}</span>
                <strong>{link.outcome === 1 ? "YES" : link.outcome === 2 ? "NO" : "INVALID"} vote evidence</strong>
                <a href={safeHttpUrl(link.sourceUrl) ?? undefined} target="_blank" rel="noreferrer">{link.sourceUrl} <ExternalLink size={14} /></a>
                <p>Vote transaction: <a href={EXPLORER_URL + "/tx/" + link.transactionHash} target="_blank" rel="noreferrer">{shortHash(link.transactionHash)} <ExternalLink size={13} /></a></p>
                <p>Recorded {new Date(link.recordedAt).toLocaleString()}</p>
              </article>
            ))}
        </div>
      </section>}
      {activeVerificationSection === "position" && <section className="verification-section">
        <div className="verification-section-title"><span className="verification-section-icon"><WalletCards size={19} /></span><div><span className="eyebrow">04</span><h2>Your Position</h2></div></div>
        {!address ? <div className="verification-empty-position"><p>Connect your wallet to view your position in this market.</p></div> : position.isLoading ? <div className="verification-empty-position"><p>Loading your on-chain position…</p></div> : position.isError ? <div className="verification-empty-position"><p>Your position could not be loaded. Try again later.</p></div> : totalPosition === 0n ? <div className="verification-empty-position"><p>You did not stake in this market with the connected wallet.</p></div> : (
          <div className="verification-position-grid">
            <article className="verification-detail-card"><span className="verification-detail-label">Your prediction</span><strong>{userPrediction}</strong></article>
            <article className="verification-detail-card"><span className="verification-detail-label">Your stake</span><strong>{formatUnits(totalPosition, marketDecimals)} {NETWORK.feeToken.symbol}</strong></article>
            <article className="verification-detail-card"><span className="verification-detail-label">Your result</span><strong className={userResult === "WON" ? "outcome-yes" : userResult === "LOST" ? "outcome-no" : ""}>{userResult}</strong></article>
            <article className="verification-detail-card"><span className="verification-detail-label">Payout status</span><strong>{claimed ? "Claimed" : userResult === "WON" || userResult === "REFUNDED" ? "Available to claim, if contract rules permit" : "No winning payout"}</strong></article>
          </div>
        )}
      </section>}
      <p className="verification-disclaimer">The provider result is a recommendation, not a validator vote. Final outcomes are determined by the market contract after human-validator consensus. Transaction and evidence details are shown only when recorded by the platform.</p>
    </section>
  );
}
