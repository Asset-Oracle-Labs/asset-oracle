import type { MarketInfluence } from "../utils/marketInfluence";
import {
  ArrowLeft,
  ShieldCheck,
  Clock3,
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
import { NETWORK } from "../config/network";
import { isUploadedImage } from "../utils/proposalImage";
import { useActiveChainProfile, useActiveFeeDecimals } from "../config/activeChain";
import { useQueryTab } from "../hooks/useRouteTab";
import WatchButton from "./engagement/WatchButton";
import MarketComments from "./engagement/MarketComments";
import PracticePanel from "./engagement/PracticePanel";

const MARKET_DETAIL_SECTIONS = ["status", "timeline", "rules", "discussion"] as const;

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
  // The section is part of the address: /markets/12?section=rules.
  const [activeMarketDetailSection, setActiveMarketDetailSection] = useQueryTab("market-detail-section", "section", MARKET_DETAIL_SECTIONS, "status");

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
        </div>
        {proposalId && <HeadlinePinButton proposalId={proposalId} headlineAt={headlineAt} marketClosed={marketClosed} />}
        {validOnchainMarketId && <WatchButton marketId={validOnchainMarketId} />}
      </section>

      <ResponsiveSectionTabs as="nav" className="page-section-tabs" ariaLabel="Market detail sections">
        <button type="button" className={activeMarketDetailSection === "status" ? "active" : ""} aria-pressed={activeMarketDetailSection === "status"} onClick={() => setActiveMarketDetailSection("status")}>Market status</button>
        <button type="button" className={activeMarketDetailSection === "timeline" ? "active" : ""} aria-pressed={activeMarketDetailSection === "timeline"} onClick={() => setActiveMarketDetailSection("timeline")}>Timeline</button>
        <button type="button" className={activeMarketDetailSection === "rules" ? "active" : ""} aria-pressed={activeMarketDetailSection === "rules"} onClick={() => setActiveMarketDetailSection("rules")}>Resolution rules</button>
        {validOnchainMarketId && <button type="button" className={activeMarketDetailSection === "discussion" ? "active" : ""} aria-pressed={activeMarketDetailSection === "discussion"} onClick={() => setActiveMarketDetailSection("discussion")}>Discussion</button>}
      </ResponsiveSectionTabs>
      {activeMarketDetailSection === "status" && <>
      <MarketInsights
        onchainMarketId={validOnchainMarketId}
        closeTimeMs={validCloseTime !== undefined ? validCloseTime * 1000 : NaN}
        rule={resolutionRule}
        marketClosed={marketClosed}
      />
      <div className="market-detail-onchain">
        {validOnchainMarketId && validCloseTime !== undefined && (
          <OnchainMarketActions
            marketId={BigInt(validOnchainMarketId)}
            managerAddress={onchainManagerAddress}
            closeTime={validCloseTime}
            influence={influence}
          />
        )}
        <OnchainMarketStatus />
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

      </>}
      {activeMarketDetailSection === "timeline" && <section className="results-explainer" aria-labelledby="results-explainer-title">
        <div className="market-detail-section-heading">
          <span className="eyebrow">TRUST</span>
          <h2 id="results-explainer-title">How the result is decided</h2>
        </div>
        <ol className="results-explainer-steps">
          <li><strong>Market closes</strong><span>Staking stops at {closesAt || "the closing time"}. If YES or NO is short of stakes, nobody wins: everyone is refunded in full, fees included.</span></li>
          <li><strong>The bot reads the source</strong><span>It fetches the result from the source named in the rules and saves a copy as evidence.</span></li>
          <li><strong>Validators confirm</strong><span>Five validators appointed by Asset Oracle check the evidence and vote on Asset Oracle Verify: three matching votes decide. Validator wallets can't stake.</span></li>
          <li><strong>Dispute window</strong><span>Anyone who staked can dispute with a refundable {NETWORK.isTestnet ? "test " : ""}{NETWORK.feeToken.symbol} deposit. The validators vote again; if they can't decide in 7 days, everyone gets their stake back.</span></li>
          <li><strong>Final and paid</strong><span>The result is locked on-chain. Winners are normally paid automatically, and can always claim themselves.</span></li>
        </ol>
        {onchainManagerAddress && <p className="results-explainer-links">
          Check it yourself: <a href={`${NETWORK.explorerUrl}/address/${onchainManagerAddress}`} target="_blank" rel="noreferrer">market contract</a>
          {onchainTxHash ? <> · <a href={explorerTxUrl(onchainTxHash)} target="_blank" rel="noreferrer">publication transaction</a></> : null}
        </p>}
      </section>}
      {activeMarketDetailSection === "timeline" && <section className="market-detail-schedule" aria-label="Market schedule and record">
        <div className="market-detail-section-heading">
          <span className="eyebrow">AT A GLANCE</span>
          <h2>Market timeline</h2>
        </div>
        <div className="market-detail-grid">
          <article className="detail-info-card">
            <span className="detail-info-icon"><Clock3 size={19} aria-hidden="true" /></span>
            <span className="detail-info-label">Market closes</span>
            <strong>{closesAt || "Not configured"}</strong>
          </article>
          <article className="detail-info-card">
            <span className="detail-info-icon"><ShieldCheck size={19} aria-hidden="true" /></span>
            <span className="detail-info-label">Resolution deadline</span>
            <strong>{endDate || "Not configured"}</strong>
          </article>
        </div>
      </section>}
      {activeMarketDetailSection === "discussion" && validOnchainMarketId && <MarketComments marketId={validOnchainMarketId} />}
      {activeMarketDetailSection === "rules" && <section className="resolution-preview">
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
      </section>}
      <p className="market-disclaimer">
        Read the resolution rules before you predict. A result is final only after its on-chain settlement is confirmed.
      </p>
    </section>
  );
}

export default MarketDetailPage;
