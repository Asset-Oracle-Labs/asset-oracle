import type { MarketInfluence } from "../utils/marketInfluence";
import {
  ArrowLeft,
  CircleAlert,
  ExternalLink,
  LockKeyhole,
} from "lucide-react";

import { formatUnits } from "viem";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import OnchainMarketStatus from "./OnchainMarketStatus";
import OnchainMarketActions from "./OnchainMarketActions";
import PositionTrade from "./PositionTrade";
import { AddToParlay } from "./ParlayPanel";
import HeadlinePinButton from "./HeadlinePinButton";
import MarketInsights from "./MarketInsights";
import ShareMarketButton from "./ShareMarketButton";
import { useOpenedAt } from "../hooks/useOpenedAt";
import ReferenceOdds from "./ReferenceOdds";
import { ActivityPanel, HoldersPanel, OddsChartPanel, OrderBookPanel, StickyTradeBar } from "./MarketTabs";
import { useMarketLogs } from "../hooks/useMarketLogs";
import ResolutionPanel from "./ResolutionPanel";
import { NETWORK } from "../config/network";
import { isUploadedImage } from "../utils/proposalImage";
import { useActiveChainProfile, useActiveFeeDecimals } from "../config/activeChain";
import { useQueryTab } from "../hooks/useRouteTab";
import WatchButton from "./engagement/WatchButton";
import MarketComments from "./engagement/MarketComments";
import PracticePanel from "./engagement/PracticePanel";

// Four sections (tester feedback, 29 Dec 2026, was eight): Overview holds the rules and how it resolves, Activity holds
// the order book and holders. An old ?section=rules, resolution, book or holders link opens Overview.
const MARKET_DETAIL_SECTIONS = ["status", "chart", "activity", "discussion"] as const;

type ResolutionRule = {
  sourceId: string;
  metric: string;
  comparison: "ABOVE" | "AT_LEAST" | "BELOW" | "EQUALS";
  targetValue: number;
  currency?: string;
  observationTime: string;
  description: string;
};

type MarketDetailPageProps = {
  question: string;
  category: string;
  description: string;
  closesAt: string;
  endDate: string;
  resolutionRule?: ResolutionRule;
  onchainMarketId?: string | null;
  onchainManagerAddress?: string | null;
  onchainCloseTime?: number;
  onchainTxHash?: string | null;
  marketClosed?: boolean;
  participantCount?: number | null;
  totalStaked?: string | null;
  stakeSplit?: { hasSideStake: boolean; yesPercent: number; noPercent: number };
  backLabel?: string;
  onBack: () => void;
  /** For the owner's "Pin as headline" control. */
  proposalId?: string;
  headlineAt?: string | null;
  /** Deep audit D1: a player could move this market's number; shown as a label, and stakes stay under its caps. */
  influence?: MarketInfluence | null;
};

/** Shows an ISO timestamp as a readable UTC date and time; anything else is shown as it was written. */
function formatObservationTime(value: string): string {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return value;
  return new Date(time).toLocaleString("en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short",
  });
}

function MarketDetailPage({
  question,
  category,
  description,
  closesAt,
  endDate,
  resolutionRule,
  onchainMarketId,
  onchainManagerAddress,
  onchainCloseTime,
  onchainTxHash,
  marketClosed = false,
  participantCount,
  totalStaked,
  stakeSplit,
  backLabel = "Back to markets",
  onBack,
  proposalId,
  headlineAt,
  influence = null,
}: MarketDetailPageProps) {
  // Reject malformed API identifiers before converting them to BigInt.
  const validOnchainMarketId = typeof onchainMarketId === "string" && /^\d+$/.test(onchainMarketId)
    ? onchainMarketId
    : null;
  const validCloseTime = typeof onchainCloseTime === "number" && Number.isSafeInteger(onchainCloseTime) && onchainCloseTime >= 0
    ? onchainCloseTime
    : undefined;
  // Mainnet: this market's copy on the wallet's chain (Asset Chain, BNB Smart Chain or Base), its explorer and USDT units.
  const activeChain = useActiveChainProfile();
  const feeDecimals = useActiveFeeDecimals();
  const explorerTxUrl = (hash: string) => `${activeChain.explorerUrl.replace(/\/$/, "")}/tx/${hash}`;
  // The section is part of the address: /markets/12?section=activity.
  const [activeMarketDetailSection, setActiveMarketDetailSection] = useQueryTab("market-detail-section", "section", MARKET_DETAIL_SECTIONS, "status");
  const openedAt = useOpenedAt(onchainTxHash);
  // Mainnet (Markets V6): positions trade on the exchange, so the market has an order book.
  const tradable = Boolean(validOnchainMarketId && validCloseTime !== undefined && onchainManagerAddress && NETWORK.marketManagerAddress
    && onchainManagerAddress.toLowerCase() === NETWORK.marketManagerAddress.toLowerCase());
  const marketLogs = useMarketLogs(validOnchainMarketId, onchainManagerAddress, onchainTxHash,
    activeMarketDetailSection === "activity");
  const tabButton = (section: typeof MARKET_DETAIL_SECTIONS[number], label: string) => (
    <button type="button" className={activeMarketDetailSection === section ? "active" : ""} aria-pressed={activeMarketDetailSection === section} onClick={() => setActiveMarketDetailSection(section)}>{label}</button>
  );

  return (
    <section className="market-detail-page page-section">
      <button className="text-action market-detail-back" type="button" onClick={onBack}>
        <ArrowLeft size={17} />
        {backLabel}
      </button>

      {marketClosed && (
        <div className="market-detail-status market-detail-status-closed" role="status">
          <CircleAlert size={21} aria-hidden="true" />
          <div>
            <strong>Market Closed</strong>
            <p>This market is no longer open for participation. You can still review its question, schedule, and resolution rules. Staking is unavailable.</p>
          </div>
        </div>
      )}

      <header className="market-detail-hero">
        <div className="market-detail-heading">
          <span className="eyebrow">{category}</span>
          <span className={`market-detail-chain-badge${validOnchainMarketId ? " is-listed" : ""}`}>
            <span className="market-detail-chain-dot" aria-hidden="true" />
            {validOnchainMarketId ? `On-chain · ${NETWORK.shortLabel} · #${validOnchainMarketId}` : "Not listed on-chain"}
          </span>
        </div>

        {(() => {
          // The picture the proposer attached, beside the question (only a small PNG, JPEG or WebP is ever shown).
          const picture = (resolutionRule as { query?: { image?: unknown } } | undefined)?.query?.image;
          return isUploadedImage(picture)
            ? <div className="market-detail-title-row"><img className="market-detail-image" src={picture} alt="Market image" decoding="async" /><h1>{question}</h1></div>
            : <h1>{question}</h1>;
        })()}
        <p className="market-detail-description">{description}</p>
        {influence && (
          <p className="market-influence-label" role="note">
            <CircleAlert size={16} aria-hidden="true" />
            <span><strong>Can be influenced.</strong> {influence.note} This site keeps stakes small here: up to {influence.maxStakePerWallet} {NETWORK.feeToken.symbol} a wallet and {influence.maxPool} {NETWORK.feeToken.symbol} in total. The contract doesn't enforce this yet, so other apps can go past it.</span>
          </p>
        )}
      </header>

      <section className="market-activity" aria-label="Market activity">
        {stakeSplit && (
          <div className="market-sentiment" aria-label={stakeSplit.hasSideStake ? `Current stake split: YES ${stakeSplit.yesPercent.toFixed(1)}%, NO ${stakeSplit.noPercent.toFixed(1)}%` : "No stakes yet"}>
            <div className={`market-sentiment-track${stakeSplit.hasSideStake ? "" : " market-sentiment-empty"}`} role="img" aria-label={stakeSplit.hasSideStake ? `YES ${stakeSplit.yesPercent.toFixed(1)}%, NO ${stakeSplit.noPercent.toFixed(1)}%` : "No stakes yet"}>
              <div className="market-sentiment-yes" style={{ width: `${stakeSplit.yesPercent}%` }} />
              <div className="market-sentiment-no" style={{ width: `${stakeSplit.noPercent}%` }} />
            </div>
            <div className="market-sentiment-labels">
              <span className="market-sentiment-yes-label">YES {stakeSplit.hasSideStake ? `${stakeSplit.yesPercent.toFixed(1)}%` : "—"}</span>
              <span className="market-sentiment-no-label">NO {stakeSplit.hasSideStake ? `${stakeSplit.noPercent.toFixed(1)}%` : "—"}</span>
            </div>
          </div>
        )}
        <div className="market-activity-stats">
          <span><strong>{participantCount === null || participantCount === undefined ? "—" : participantCount.toLocaleString()}</strong> participants</span>
          <span>Total staked: <strong>{totalStaked === null || totalStaked === undefined ? "—" : `${formatUnits(BigInt(totalStaked), feeDecimals)} ${NETWORK.feeToken.symbol}`}</strong></span>
          {openedAt && <span>Opened <strong>{openedAt}</strong></span>}
        </div>
        {proposalId && <HeadlinePinButton proposalId={proposalId} headlineAt={headlineAt} marketClosed={marketClosed} />}
        {validOnchainMarketId && <WatchButton marketId={validOnchainMarketId} />}
        <ShareMarketButton question={question} />
      </section>

      <ResponsiveSectionTabs as="nav" className="page-section-tabs" ariaLabel="Market detail sections">
        {tabButton("status", "Overview")}
        {validOnchainMarketId && tabButton("chart", "Chart")}
        {validOnchainMarketId && tabButton("activity", "Activity")}
        {validOnchainMarketId && tabButton("discussion", "Comments")}
      </ResponsiveSectionTabs>
      {activeMarketDetailSection === "status" && <>
      <MarketInsights
        onchainMarketId={validOnchainMarketId}
        closeTimeMs={validCloseTime !== undefined ? validCloseTime * 1000 : NaN}
        rule={resolutionRule}
        marketClosed={marketClosed}
      />
      {proposalId && <ReferenceOdds proposalId={proposalId} marketClosed={marketClosed} />}
      <div className="market-detail-onchain">
        {validOnchainMarketId && validCloseTime !== undefined && (
          <OnchainMarketActions
            marketId={BigInt(validOnchainMarketId)}
            managerAddress={onchainManagerAddress}
            closeTime={validCloseTime}
            influence={influence}
          />
        )}
      </div>
      {/* Mainnet only (Markets V6): cash out early, limit orders and rolling parlays, on the V6 manager's markets. */}
      {validOnchainMarketId && validCloseTime !== undefined && onchainManagerAddress && NETWORK.marketManagerAddress
        && onchainManagerAddress.toLowerCase() === NETWORK.marketManagerAddress.toLowerCase() && <>
        <PositionTrade marketId={BigInt(validOnchainMarketId)} managerAddress={NETWORK.marketManagerAddress} closeTime={validCloseTime} />
        <AddToParlay marketId={validOnchainMarketId} question={question} closeTime={validCloseTime} />
      </>}
      {/* Free practice is mainnet only (owner, 21 Dec 2026): testnet tokens are already free. */}
      {!NETWORK.isTestnet && validOnchainMarketId && <PracticePanel marketId={validOnchainMarketId} closed={marketClosed} />}

      {!validOnchainMarketId && (
        <div className="market-detail-status market-detail-status-setup">
          <LockKeyhole size={21} aria-hidden="true" />
          <div>
            <strong>Market setup required</strong>
            <p>This market is not yet connected to a deployed market contract. Predictions, deposits, and settlement transactions are unavailable until the market is configured and verified.</p>
          </div>
        </div>
      )}

      <ResolutionPanel
        rule={resolutionRule}
        onchainMarketId={validOnchainMarketId}
        managerAddress={onchainManagerAddress}
        closesAt={closesAt}
        endDate={endDate}
        marketClosed={marketClosed}
        onchainTxHash={onchainTxHash}
        explorerUrl={activeChain.explorerUrl}
      />
      {/* The rule as the bot reads it (metric, condition, target, time), folded: the panel above says the same in
          plain words (seen on testnet, 29 Dec 2026). */}
      <details className="market-rule-details">
      <summary>Exact rule</summary>
      <section className="resolution-preview">
        <div className="market-detail-section-heading">
          <span className="eyebrow">RESOLUTION CRITERIA</span>
          <h2>What decides YES or NO?</h2>
        </div>
        <p>{resolutionRule?.description || "Resolution criteria were not provided with this market."}</p>
        {resolutionRule && (
          <dl className="resolution-rule-facts">
            <div>
              <dt>Metric</dt>
              <dd>{resolutionRule.metric}</dd>
            </div>
            <div>
              <dt>Condition</dt>
              <dd>{resolutionRule.comparison.replaceAll("_", " ")}</dd>
            </div>
            <div>
              <dt>Target value</dt>
              <dd>{resolutionRule.targetValue}{resolutionRule.currency ? ` ${resolutionRule.currency}` : ""}</dd>
            </div>
            <div>
              <dt>Observation time</dt>
              <dd>{formatObservationTime(resolutionRule.observationTime)}</dd>
            </div>
          </dl>
        )}
      </section>
      </details>
      </>}
      {activeMarketDetailSection === "discussion" && validOnchainMarketId && <MarketComments marketId={validOnchainMarketId} />}
      {activeMarketDetailSection === "chart" && validOnchainMarketId && <OddsChartPanel marketId={validOnchainMarketId} />}
      {activeMarketDetailSection === "activity" && validOnchainMarketId && <>
        {tradable && <OrderBookPanel marketId={validOnchainMarketId} logs={marketLogs} />}
        <ActivityPanel logs={marketLogs} explorerUrl={activeChain.explorerUrl} />
        <HoldersPanel logs={marketLogs} explorerUrl={activeChain.explorerUrl} />
      </>}
      {activeMarketDetailSection === "status" && validOnchainMarketId && !marketClosed && (
        <StickyTradeBar
          marketId={validOnchainMarketId}
          yesPercent={stakeSplit?.hasSideStake ? stakeSplit.yesPercent : null}
          noPercent={stakeSplit?.hasSideStake ? stakeSplit.noPercent : null}
          showTradeMenu={tradable}
        />
      )}
      {/* On-chain details in one fold at the bottom (tester feedback, 29 Dec 2026): the market ID, its creation
          transaction and the contract's status sat at the top of the page before. */}
      <details className="market-onchain-details">
        <summary>On-chain details{validOnchainMarketId ? ` · Market #${validOnchainMarketId}` : ""}</summary>
        {validOnchainMarketId && (
          <div className="market-id-panel" aria-label={`Market ID ${validOnchainMarketId}`}>
            <span>Market ID</span>
            <strong>{validOnchainMarketId}</strong>
            <p>Use this exact ID when checking the market on the blockchain.</p>
          </div>
        )}

        {onchainTxHash && /^0x[0-9a-fA-F]{64}$/.test(onchainTxHash) && (
          <p className="market-network-note">
            <span>Market creation transaction</span>
            <a href={explorerTxUrl(onchainTxHash)} target="_blank" rel="noreferrer">
              {onchainTxHash.slice(0, 12)}…{onchainTxHash.slice(-8)}
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          </p>
        )}
        <OnchainMarketStatus />
      </details>
      <p className="market-disclaimer">
        Read the resolution rules before you predict. A result is final only after its on-chain settlement is confirmed.
      </p>
    </section>
  );
}

export default MarketDetailPage;
