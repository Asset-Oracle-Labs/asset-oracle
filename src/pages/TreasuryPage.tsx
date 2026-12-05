import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Landmark } from "lucide-react";
import { formatUnits } from "viem";
import { NETWORK, feeTokenDecimals } from "../config/network";
import { getTreasuryReport, type FeeTotals } from "../markets/marketApi";
import "./sitePages.css";
import "./milestone4Pages.css";

const explorer = (path: string) => `${NETWORK.explorerUrl.replace(/\/$/, "")}/${path}`;
const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;

function amount(raw: string): string {
  const decimals = feeTokenDecimals() ?? 6;
  const value = Number(formatUnits(BigInt(raw || "0"), decimals));
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${NETWORK.feeToken.symbol}`;
}

function Totals({ title, totals }: { title: string; totals: FeeTotals }) {
  return (
    <article className="m4-card">
      <span className="m4-label">{title}</span>
      <strong>{amount(totals.total)}</strong>
      <ul className="m4-split">
        <li><span>Trading fees → treasury</span><strong>{amount(totals.trading)}</strong></li>
        <li><span>Settlement fees → validators</span><strong>{amount(totals.settlementToValidators)}</strong></li>
        <li><span>Settlement fees → treasury</span><strong>{amount(totals.settlementToTreasury)}</strong></li>
      </ul>
      <p>From {totals.markets} market{totals.markets === 1 ? "" : "s"}</p>
    </article>
  );
}

/** Milestone 4: every fee the Markets contract has paid out, and where it went, read from its own events. */
export default function TreasuryPage() {
  const report = useQuery({ queryKey: ["treasury"], queryFn: getTreasuryReport, staleTime: 120_000 });
  const data = report.data;
  return (
    <section className="page-section terms-page m4-page">
      <div className="terms-hero">
        <div className="terms-hero-icon"><Landmark size={25} aria-hidden="true" /></div>
        <span className="eyebrow">ASSET ORACLE · TREASURY</span>
        <h1>Treasury and fees.</h1>
        <p>
          Every stake pays a {data?.tradingFeePercent ?? 1}% trading fee, and winners pay {data?.settlementFeePercent ?? 10}% of their profit when a market settles.
          The contract pays these out by itself: there is no way for anyone to withdraw other people's funds.
        </p>
      </div>

      {report.isError && <div className="empty-state" role="alert"><h3>Fees unavailable</h3><p>Try again in a minute.</p></div>}
      {report.isLoading && <p className="m4-note">Loading fees…</p>}
      {data && !data.upToDate && <p className="m4-note">Still reading older fee payments from the chain; totals will grow for a few minutes.</p>}

      {data && (
        <div className="m4-cards">
          <Totals title="All time" totals={data.allTime} />
          <Totals title="Last 30 days" totals={data.last30Days} />
        </div>
      )}

      {data && (
        <section className="m4-list" aria-label="Where fees go">
          <h2>Where fees go</h2>
          <ul>
            <li><span>Markets contract</span>{data.manager ? <a href={explorer(`address/${data.manager}`)} target="_blank" rel="noreferrer">{short(data.manager)} <ExternalLink size={12} aria-hidden="true" /></a> : <span>–</span>}</li>
            <li><span>Treasury</span>{data.treasury ? <a href={explorer(`address/${data.treasury}`)} target="_blank" rel="noreferrer">{short(data.treasury)} <ExternalLink size={12} aria-hidden="true" /></a> : <span>–</span>}</li>
            <li><span>Validator pool (results with no deciding validators)</span>{data.validatorRewardPool ? <a href={explorer(`address/${data.validatorRewardPool}`)} target="_blank" rel="noreferrer">{short(data.validatorRewardPool)} <ExternalLink size={12} aria-hidden="true" /></a> : <span>–</span>}</li>
          </ul>
          <p className="m4-note">The validators' share of a settlement fee is split equally between the validators whose votes decided that result.</p>
        </section>
      )}

      {data && data.recent.length > 0 && (
        <section className="m4-list" aria-label="Recent fee payments">
          <h2>Recent fee payments</h2>
          <ul>
            {data.recent.map((row) => (
              <li key={`${row.txHash}-${row.kind}-${row.marketId}`}>
                <span>Market #{row.marketId} · {row.kind === "TRADING" ? "trading fee" : "settlement fee"} · {new Date(row.at).toLocaleDateString()}</span>
                <a href={explorer(`tx/${row.txHash}`)} target="_blank" rel="noreferrer">
                  {row.kind === "TRADING" ? amount(row.toTreasury) : `${amount(row.toTreasury)} + ${amount(row.toValidators)}`} <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {data && data.recent.length === 0 && <div className="empty-state"><h3>No fees paid yet</h3><p>Fees appear here once markets close and settle on this contract.</p></div>}
    </section>
  );
}
