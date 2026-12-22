import { useEffect, useState } from "react";
import { Clock3, ShieldCheck } from "lucide-react";
import { NETWORK } from "../config/network";
import { getMarketResolutionVerification, getPublicStatus, type MarketResolutionVerification } from "../markets/marketApi";
import { providerName } from "../utils/providerName";
import { shortAddress } from "../utils/ownerHandover";
import { conditionText, type Rule } from "../utils/marketInsights";
import { botFreshness, missingReadingText, NO_RESULT_TEXT, tieRuleText, type BotFreshness } from "../utils/resolutionRules";
import "./ResolutionPanel.css";

/** Seats on Asset Oracle Verify and the matching votes that decide, when the market's own record isn't in yet. */
const SEATS = 5;
const VOTES_TO_DECIDE = 3;

type Props = {
  rule?: Rule;
  onchainMarketId: string | null;
  managerAddress?: string | null;
  closesAt: string;
  endDate: string;
  marketClosed: boolean;
  onchainTxHash?: string | null;
  explorerUrl: string;
};

function formatTime(value: string): string {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return value;
  return new Date(time).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
}

/** The market page's Resolution tab: who resolves this market, from what, and what happens in every edge case. */
export default function ResolutionPanel({ rule, onchainMarketId, managerAddress, closesAt, endDate, marketClosed, onchainTxHash, explorerUrl }: Props) {
  const explorer = explorerUrl.replace(/\/$/, "");
  const [freshness, setFreshness] = useState<BotFreshness | null>(null);
  const [record, setRecord] = useState<MarketResolutionVerification | null>(null);
  const [expectedBy, setExpectedBy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPublicStatus()
      .then((status) => { if (!cancelled) setFreshness(botFreshness(status.bot.lastActivityAt, status.bot.ok, Date.now())); })
      .catch(() => { if (!cancelled) setFreshness(botFreshness(null, null, Date.now())); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!onchainMarketId || !marketClosed) return;
    let cancelled = false;
    getMarketResolutionVerification(onchainMarketId, managerAddress ?? NETWORK.marketManagerAddress)
      .then((result) => { if (!cancelled) { setRecord(result.verification); setExpectedBy(result.expectedResultBy ?? null); } })
      .catch(() => { if (!cancelled) setRecord(null); });
    return () => { cancelled = true; };
  }, [onchainMarketId, managerAddress, marketClosed]);

  const tie = rule ? tieRuleText(rule) : null;
  const seats = record?.validatorCount || SEATS;
  const threshold = record?.validatorThreshold || VOTES_TO_DECIDE;
  const bot = NETWORK.automationWalletAddress;

  return (
    <section className="resolution-panel" aria-labelledby="resolution-panel-title">
      <div className="resolution-panel-head">
        <div className="market-detail-section-heading">
          <span className="eyebrow">RESOLUTION</span>
          <h2 id="resolution-panel-title">How this market resolves</h2>
        </div>
        {freshness && freshness.tone !== "unknown" && (
          <span className={`resolution-bot resolution-bot-${freshness.tone}`} role="status">
            <span className="resolution-bot-dot" aria-hidden="true" />{freshness.text}
          </span>
        )}
      </div>

      <dl className="resolution-facts">
        <div>
          <dt>Source</dt>
          <dd>{rule ? <>{providerName(rule.sourceId)}, read for {formatTime(rule.observationTime)}. YES if {conditionText(rule)}; otherwise NO.</> : "The source named in this market's rules."}</dd>
        </div>
        <div>
          <dt>Who resolves</dt>
          <dd>
            The Asset Oracle bot records the reading{bot ? <> from <a href={`${explorer}/address/${bot}`} target="_blank" rel="noreferrer">{shortAddress(bot)}</a></> : null}.
            {" "}{seats} validators check it on Asset Oracle Verify, and {threshold} matching votes decide. Validator wallets can't stake.
          </dd>
        </div>
        {tie && (
          <div>
            <dt>If it lands exactly on the line</dt>
            <dd>{tie}</dd>
          </div>
        )}
        <div className="resolution-fact-highlight">
          <dt>If the closing reading is missing</dt>
          <dd>{missingReadingText(rule?.sourceId ?? "")}</dd>
        </div>
        <div>
          <dt>If there's no result</dt>
          <dd>{NO_RESULT_TEXT}</dd>
        </div>
        <div>
          <dt>Times</dt>
          <dd><Clock3 size={14} aria-hidden="true" /> Closes {closesAt || "at the closing time"} · result due {endDate || "after the reading"}</dd>
        </div>
      </dl>

      {marketClosed && onchainMarketId && (
        <div className="resolution-log" aria-label="Resolution log">
          <strong><ShieldCheck size={16} aria-hidden="true" /> Resolution log</strong>
          {record ? (
            <ul>
              <li>Evidence from {providerName(record.provider || record.sourceUrl)}: {record.observedValue.toLocaleString("en-US", { maximumFractionDigits: 8 })}, read {formatTime(record.retrievedAt)}{record.sourceUrl ? <> · <a href={record.sourceUrl} target="_blank" rel="noreferrer">source</a></> : null}</li>
              <li>Bot's recommendation: {record.proposedOutcome}</li>
              <li>Votes so far: YES {record.validatorConsensus.yes} · NO {record.validatorConsensus.no} · INVALID {record.validatorConsensus.invalid} ({threshold} needed)</li>
              {record.finalizationTransaction && <li>Final on-chain: <a href={`${explorer}/tx/${record.finalizationTransaction.hash}`} target="_blank" rel="noreferrer">transaction</a></li>}
              {record.payoutTransactions.length > 0 && <li>Payouts sent: {record.payoutTransactions.length} transaction{record.payoutTransactions.length > 1 ? "s" : ""}</li>}
            </ul>
          ) : (
            <p>{expectedBy ? `The bot is due to record its evidence by ${formatTime(expectedBy)}.` : "No evidence recorded yet."}</p>
          )}
        </div>
      )}

      <details className="resolution-steps">
        <summary>The steps every market follows</summary>
        <ol className="results-explainer-steps">
          <li><strong>Market closes</strong><span>Staking stops at {closesAt || "the closing time"}. If YES or NO is short of stakes, nobody wins: everyone is refunded in full, fees included.</span></li>
          <li><strong>The bot reads the source</strong><span>It fetches the result from the source named in the rules and saves a copy as evidence.</span></li>
          <li><strong>Validators confirm</strong><span>Five validators appointed by Asset Oracle check the evidence and vote on Asset Oracle Verify: three matching votes decide.</span></li>
          <li><strong>Dispute window</strong><span>Anyone who staked can dispute with a refundable {NETWORK.isTestnet ? "test " : ""}{NETWORK.feeToken.symbol} deposit. The validators vote again; if they can't decide in 7 days, everyone gets their stake back.</span></li>
          <li><strong>Final and paid</strong><span>The result is locked on-chain. Winners are normally paid automatically, and can always claim themselves.</span></li>
        </ol>
      </details>

      {managerAddress && (
        <p className="results-explainer-links">
          Check it yourself: <a href={`${explorer}/address/${managerAddress}`} target="_blank" rel="noreferrer">market contract</a>
          {onchainTxHash ? <> · <a href={`${explorer}/tx/${onchainTxHash}`} target="_blank" rel="noreferrer">publication transaction</a></> : null}
        </p>
      )}
    </section>
  );
}
