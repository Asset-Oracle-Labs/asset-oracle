import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useReadContracts } from "wagmi";
import { CheckCircle2, ExternalLink, Gauge, ShieldAlert, Timer, UserCheck, XCircle } from "lucide-react";
import type { Address } from "viem";
import { NETWORK } from "../config/network";
import { quickRoundsAssets, type QuickAsset } from "../config/quickRoundsAssets";
import { CONFIGURED_CHAIN_ID } from "../contracts/assetOracle";
import { getTrackRecord, getValidatorProfiles, type TrackRecordMarket } from "../markets/marketApi";
import { durationText, monthLabel, percentText, quickRoundsScore, recentMonths, seatRow } from "../utils/trackRecord";
import BrandedSelect from "./BrandedSelect";
import "./TrackRecordPanel.css";
import { shortTinyInText } from "../utils/tinyNumber";

const CATEGORIES = ["Digital Assets", "Sports", "Economics", "Regional", "RWA"] as const;
const QUICK_ROUNDS_CHECKED = 72; // the last 6 hours of 5-minute rounds
const roundAbi = [{
  type: "function", name: "getRound", stateMutability: "view", inputs: [{ name: "round", type: "uint64" }], outputs: [
    { name: "upPool", type: "uint256" }, { name: "downPool", type: "uint256" }, { name: "roundFeeBps", type: "uint256" },
    { name: "startPrice", type: "uint256" }, { name: "startSource", type: "uint8" }, { name: "endPrice", type: "uint256" },
    { name: "endSource", type: "uint8" }, { name: "state", type: "uint8" },
  ],
}] as const;

const categoryName = (category: string) => (category === "RWA" ? "RWA" : category);
const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;
const explorer = (path: string) => `${NETWORK.explorerUrl.replace(/\/$/, "")}/${path}`;
const DECIDED: Record<string, string> = {
  VOTES: "Decided by validator votes",
  SPLIT: "Validators split: refunded",
  VOTING_DEADLINE: "Voting deadline passed",
  DISPUTE_TIMEOUT: "Decided after a dispute timeout",
};

/** Quick Rounds, kept apart from normal markets: the last 6 hours of one asset, read straight from its contract. */
function QuickRoundsCard({ asset }: { asset: QuickAsset }) {
  const address = asset.address as Address;
  const rounds = useMemo(() => {
    const now = Math.floor(Date.now() / 1000);
    const lastSettled = Math.floor(now / 300) * 300 - 600; // a round settles 5 minutes after it locks
    return Array.from({ length: QUICK_ROUNDS_CHECKED }, (_, index) => lastSettled - index * 300);
  }, []);
  const reads = useReadContracts({
    allowFailure: true,
    contracts: address ? rounds.map((round) => ({ address, abi: roundAbi, functionName: "getRound" as const, args: [BigInt(round)], chainId: CONFIGURED_CHAIN_ID })) : [],
    query: { enabled: Boolean(address), staleTime: 120_000 },
  });
  if (!address) return null;
  const views = (reads.data ?? []).flatMap((item) => (item.status === "success" ? [{ upPool: item.result[0], downPool: item.result[1], state: Number(item.result[7]) }] : []));
  const score = quickRoundsScore(views);
  return (
    <article className="track-card track-card-quick">
      <span className="track-card-label">Quick Rounds · {asset.label} · last 6 hours</span>
      {reads.isLoading ? <strong>…</strong> : <strong>{score.settled} settled</strong>}
      <p>{score.scored > 0 ? <>Crowd right {percentText(Math.round((score.right / score.scored) * 1000) / 10)} of {score.scored} rounds with both sides</> : `Settled automatically from the ${asset.name === "Gold" ? "gold (PAXG)" : asset.name} price.`}</p>
    </article>
  );
}

function VoteChips({ market }: { market: TrackRecordMarket }) {
  if (market.votes.length === 0) return <span className="track-votes-none">{market.decidedBy ? DECIDED[market.decidedBy] ?? "Decided" : "Votes not recorded"}</span>;
  const agreed = market.votes.filter((vote) => vote.outcome === market.outcome).length;
  return (
    <div className="track-votes">
      <span className="track-votes-count">{agreed} of 5 agreed</span>
      <div className="track-votes-seats">
        {seatRow(market.votes).map(({ seat, vote }) => vote ? (
          <a key={seat} className={`track-seat ${vote.outcome === market.outcome ? "agree" : "differ"}`} href={explorer(`tx/${vote.txHash}`)} target="_blank" rel="noreferrer" title={`V${seat} ${short(vote.wallet)} voted ${vote.outcome}`}>
            V{seat} {vote.outcome === market.outcome ? "✓" : vote.outcome}
          </a>
        ) : (
          <span key={seat} className="track-seat missing" title={`V${seat} did not vote`}>V{seat} –</span>
        ))}
      </div>
    </div>
  );
}

/** Milestone 4: each Verify seat's record, so anyone can see who is voting, how fast, and how often they agree. */
function ValidatorProfiles() {
  const profiles = useQuery({ queryKey: ["validator-profiles"], queryFn: getValidatorProfiles, staleTime: 120_000 });
  const list = profiles.data?.validators ?? [];
  if (profiles.isError || (!profiles.isLoading && list.length === 0)) return null;
  return (
    <section className="track-validators" aria-labelledby="track-validators-title">
      <h3 id="track-validators-title"><UserCheck size={17} aria-hidden="true" /> Validators</h3>
      {profiles.isLoading && <p className="track-note">Loading validators…</p>}
      <div className="track-validator-grid">
        {list.map((validator) => (
          <article className="track-validator" key={validator.seat} id={`validator-${validator.seat}`}>
            <div className="track-validator-head">
              <strong>V{validator.seat}</strong>
              <a href={explorer(`address/${validator.wallet}`)} target="_blank" rel="noreferrer">{short(validator.wallet)} <ExternalLink size={12} aria-hidden="true" /></a>
            </div>
            <dl>
              <div><dt>Votes</dt><dd>{validator.votes}</dd></div>
              <div><dt>Voted on</dt><dd>{percentText(validator.participationPercent)}</dd></div>
              <div><dt>Agreed with result</dt><dd>{percentText(validator.agreementPercent)}</dd></div>
              <div><dt>Typical speed</dt><dd>{validator.medianMinutesToVote === null ? "–" : durationText(validator.medianMinutesToVote * 60)}</dd></div>
            </dl>
            <p className="track-validator-last">{validator.lastVoteAt ? `Last vote ${new Date(validator.lastVoteAt).toLocaleString()}` : "No votes yet"}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

/** Milestone 4: every settled market, how often the crowd was right, the validators' votes and proof links. */
export default function TrackRecordPanel({ onOpenVerification }: { onOpenVerification: (marketId: string) => void }) {
  const [category, setCategory] = useState("");
  const [month, setMonth] = useState("");
  // ?disputes=1 (the link on every market's dispute window) opens the list on disputed markets only.
  const [disputedOnly, setDisputedOnly] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("disputes") === "1");
  const record = useQuery({
    queryKey: ["track-record", category, month, disputedOnly],
    queryFn: () => getTrackRecord({ category: category || undefined, month: month || undefined, disputedOnly }),
    staleTime: 60_000,
  });
  const summary = record.data?.summary;
  const markets = record.data?.markets ?? [];
  const months = useMemo(() => recentMonths(new Date(), 12), []);
  const currentManager = NETWORK.marketManagerAddress?.toLowerCase() ?? "";
  const quickAssets = useMemo(() => quickRoundsAssets(import.meta.env as Record<string, unknown>, NETWORK.isTestnet, NETWORK.quickRoundsAddress), []);

  return (
    <section className="track-record" aria-labelledby="track-record-title">
      <header className="track-record-head">
        <h2 id="track-record-title">Track record</h2>
        <p>Every settled market, its result, the validators' votes and the on-chain proof. The crowd's pick is the side with more money when the market closed.</p>
      </header>

      {record.isError && <div className="empty-state" role="alert"><h3>Track record unavailable</h3><p>Try again in a minute.</p></div>}

      <div className="track-cards">
        <article className="track-card">
          <span className="track-card-label"><CheckCircle2 size={15} aria-hidden="true" /> Markets settled</span>
          <strong>{summary ? summary.settled.toLocaleString() : "…"}</strong>
        </article>
        <article className="track-card">
          <span className="track-card-label"><Gauge size={15} aria-hidden="true" /> Crowd was right</span>
          <strong>{summary ? percentText(summary.crowdRightPercent) : "…"}</strong>
          {summary && <p>{summary.crowdRight} of {summary.scored} markets with a clear favourite</p>}
          {summary && summary.byCategory.length > 0 && (
            <ul className="track-card-categories">
              {summary.byCategory.map((item) => <li key={item.category}><span>{categoryName(item.category)}</span><strong>{percentText(item.percent)}</strong></li>)}
            </ul>
          )}
        </article>
        <article className="track-card">
          <span className="track-card-label"><ShieldAlert size={15} aria-hidden="true" /> Disputes</span>
          <strong>{summary ? summary.disputes.toLocaleString() : "…"}</strong>
          {summary && <p>{summary.disputesChanged} changed the result</p>}
        </article>
        <article className="track-card">
          <span className="track-card-label"><Timer size={15} aria-hidden="true" /> Average time to settle</span>
          <strong>{summary ? durationText(summary.averageSettleSeconds) : "…"}</strong>
          <p>From market close to final result</p>
        </article>
        {quickAssets.map((asset) => <QuickRoundsCard key={asset.key} asset={asset} />)}
      </div>

      <ValidatorProfiles />

      <p className="track-links"><a href="/treasury">How fees work</a> · <a href="/status">System status</a></p>

      <div className="track-filters">
        <div>
          <label htmlFor="track-category">Category</label>
          <BrandedSelect id="track-category" ariaLabel="Filter by category" value={category} onChange={setCategory}
            options={[{ value: "", label: "All categories" }, ...CATEGORIES.map((value) => ({ value, label: categoryName(value) }))]} />
        </div>
        <div>
          <label htmlFor="track-month">Month</label>
          <BrandedSelect id="track-month" ariaLabel="Filter by month" value={month} onChange={setMonth}
            options={[{ value: "", label: "All months" }, ...months.map((value) => ({ value, label: monthLabel(value) }))]} />
        </div>
        <label className="track-toggle">
          <input type="checkbox" checked={disputedOnly} onChange={(event) => setDisputedOnly(event.target.checked)} />
          Disputed markets only
        </label>
      </div>

      {record.isLoading && <p className="track-note">Loading settled markets…</p>}
      {record.data && markets.length === 0 && <div className="empty-state"><h3>{disputedOnly ? "No disputed markets" : "No settled markets here yet"}</h3><p>{disputedOnly ? "When someone disputes a result, it appears here with how it ended." : "Settled markets appear here with their result and proof."}</p></div>}

      <ol className="track-list">
        {markets.map((market) => {
          const openable = market.managerAddress === currentManager;
          return (
            <li className="track-row" key={`${market.managerAddress}:${market.marketId}`}>
              <div className="track-row-top">
                <span className="track-row-meta">{categoryName(market.category)} · {new Date(market.settledAt).toLocaleDateString()}</span>
                <span className={`track-outcome outcome-${market.outcome.toLowerCase()}`}>{market.outcome === "INVALID" ? "REFUND" : market.outcome}</span>
              </div>
              {openable
                ? <button type="button" className="track-row-question" onClick={() => onOpenVerification(market.marketId)}>{shortTinyInText(market.question)}</button>
                : <p className="track-row-question">{shortTinyInText(market.question)}</p>}
              <div className="track-row-facts">
                <span>Crowd pick: <strong>{market.favourite ?? "none"}</strong>{market.crowdRight === true ? <CheckCircle2 size={15} className="track-right" aria-label="right" /> : market.crowdRight === false ? <XCircle size={15} className="track-wrong" aria-label="wrong" /> : null}</span>
                <span>{market.wallets} {market.wallets === 1 ? "person" : "people"}</span>
                {market.disputed && <span className="track-disputed">Disputed · {market.disputeChangedResult ? "result changed" : "result upheld"}</span>}
              </div>
              <VoteChips market={market} />
              <div className="track-row-links">
                <a href={explorer(`tx/${market.txHash}`)} target="_blank" rel="noreferrer">Settlement transaction {short(market.txHash)} <ExternalLink size={13} aria-hidden="true" /></a>
                {openable && <button type="button" className="text-action" onClick={() => onOpenVerification(market.marketId)}>Evidence and details</button>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
