import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Landmark } from "lucide-react";
import { NETWORK } from "../config/network";
import { getFeeRules } from "../markets/marketApi";
import "./sitePages.css";
import "./milestone4Pages.css";

const explorer = (path: string) => `${NETWORK.explorerUrl.replace(/\/$/, "")}/${path}`;
const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;

/** Milestone 4 (owner's choice B): how fees work and where they go, with no amounts. Amounts are on the Admin page. */
export default function TreasuryPage() {
  const rules = useQuery({ queryKey: ["fee-rules"], queryFn: getFeeRules, staleTime: 300_000 });
  const data = rules.data;
  const trading = data?.tradingFeePercent ?? 1;
  const settlement = data?.settlementFeePercent ?? 10;
  const link = (address: string | null | undefined) => address
    ? <a href={explorer(`address/${address}`)} target="_blank" rel="noreferrer">{short(address)} <ExternalLink size={12} aria-hidden="true" /></a>
    : <span>–</span>;
  return (
    <section className="page-section terms-page m4-page">
      <div className="terms-hero">
        <div className="terms-hero-icon"><Landmark size={25} aria-hidden="true" /></div>
        <span className="eyebrow">ASSET ORACLE · FEES</span>
        <h1>How fees work.</h1>
        <p>Fees are set in the Markets contract under hard caps it enforces, and each market keeps the fee it was created with. The contract pays them out by itself, and the owner wallet can't withdraw people's stakes or winnings.</p>
      </div>

      <div className="m4-cards">
        <article className="m4-card">
          <span className="m4-label">Trading fee</span>
          <strong>{trading}%</strong>
          <p>{NETWORK.isTestnet
            ? "Added on top of every stake. It goes to the treasury once the market closes with people on both sides. If the market is cancelled, or closes without enough on both sides, you get it back."
            : "Added on top of every stake. Once the market closes with people on both sides, 20% of it goes to the market's fee creator and the rest to the treasury. If the market is cancelled, or closes without enough on both sides, you get it back."}</p>
        </article>
        <article className="m4-card">
          <span className="m4-label">Settlement fee</span>
          <strong>{settlement}% of profit</strong>
          <p>Taken only from winners' profit, never from their stake. It is split between the validators whose votes decided the result and the treasury.</p>
        </article>
        {!NETWORK.isTestnet && (
          <article className="m4-card">
            <span className="m4-label">Selling a position early</span>
            <strong>1% of the sale</strong>
            <p>When you sell a position to another player before the result, 1% is taken from what the seller receives. Buyers pay no fee.</p>
          </article>
        )}
        <article className="m4-card">
          <span className="m4-label">Losers and refunds</span>
          <strong>No extra fee</strong>
          <p>If you lose, you pay nothing more. If a market is cancelled or closes without enough on both sides, you get your stake and the trading fee back. If its result is INVALID, you get your stake back.</p>
        </article>
      </div>

      <section className="m4-list" aria-label="Where fees go">
        <h2>Where fees go</h2>
        <ul>
          <li><span>Markets contract</span>{link(data?.manager)}</li>
          <li><span>Treasury</span>{link(data?.treasury)}</li>
          <li><span>Validator pool (results with no deciding validators)</span>{link(data?.validatorRewardPool)}</li>
        </ul>
        <p className="m4-note">{NETWORK.isTestnet
          ? `Every fee payment is a public transaction on ${NETWORK.chainName}.`
          : `These are the ${NETWORK.chainName} addresses. BNB Smart Chain and Base have their own, listed under Verified Contracts in the docs. Every fee payment is a public transaction on the chain where the market runs.`}</p>
      </section>
    </section>
  );
}
