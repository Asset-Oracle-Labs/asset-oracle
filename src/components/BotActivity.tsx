import { useEffect, useMemo, useState } from "react";
import { useReadContract } from "wagmi";
import {
  EXPLORER_URL,
  CONFIGURED_CHAIN_ID,
  assetOracleMarketManagerAbi,
  assetOracleMarketManagerAddress,
} from "../contracts/assetOracle";
import {
  getMarketResolutionVerification,
  getWalletSession,
  listProviderEvidence,
  listPublishedMarkets,
  type MarketResolutionVerification,
  type ProviderMarketEvidence,
  type StoredMarketProposal,
} from "../markets/marketApi";

// How long validators have to vote after close, and the dispute window after a result (matches the backend).
/** New markets use 1 hour (the contract minimum). Each market's own period is read from the chain; this is the fallback. */
const CHALLENGE_SECONDS = 3600;

type StepState = "done" | "waiting" | "pending" | "problem";
type Step = { key: string; title: string; state: StepState; detail: string; link?: { href: string; label: string } };

function formatTime(ms: number): string {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(ms)).replace(",", "") + " WAT";
}

function formatIn(ms: number): string {
  const total = Math.max(0, Math.round(ms / 60000));
  if (total < 1) return "in under a minute";
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `in ${minutes} min`;
  return minutes === 0 ? `in ${hours} h` : `in ${hours} h ${minutes} min`;
}

const MARK: Record<StepState, string> = { done: "✓", waiting: "…", pending: "○", problem: "!" };
const COLOR: Record<StepState, string> = {
  done: "#1f9d55",
  waiting: "#c98a00",
  pending: "#8a8f98",
  problem: "#d64545",
};
const STATE_WORD: Record<StepState, string> = {
  done: "Done",
  waiting: "In progress or waiting",
  pending: "Not started",
  problem: "Needs attention",
};

type Props = {
  proposal: StoredMarketProposal;
  address?: string;
  /** Called when the bot's publication is detected, so the manual publish controls can stand down. */
  onPublished?: (marketId: string, txHash: string) => void;
};

/**
 * A plain-language timeline of everything the automation does for one approved market:
 * what is done, what is happening next, and when. Reads only public or already-authorised data.
 */
export default function BotActivity({ proposal, address, onPublished }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [published, setPublished] = useState<{ id: string; tx: string } | null>(
    proposal.onchainMarketId && proposal.onchainTxHash ? { id: proposal.onchainMarketId, tx: proposal.onchainTxHash } : null,
  );
  const [evidence, setEvidence] = useState<ProviderMarketEvidence[] | null>(null);
  const [verification, setVerification] = useState<MarketResolutionVerification | null>(null);

  const closeMs = Date.parse(proposal.closesAt);
  const closePassed = now >= closeMs;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Detect publication by the bot without a page reload.
  useEffect(() => {
    if (published) return;
    let cancelled = false;
    async function check() {
      try {
        const result = await listPublishedMarkets();
        const match = result.markets.find((item) => item.id === proposal.id);
        if (!cancelled && match?.onchainMarketId && match.onchainTxHash) {
          setPublished({ id: match.onchainMarketId, tx: match.onchainTxHash });
          onPublished?.(match.onchainMarketId, match.onchainTxHash);
        }
      } catch {
        // A failed check is retried on the next interval.
      }
    }
    void check();
    const timer = window.setInterval(() => void check(), 30_000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [published, proposal.id, onPublished]);

  // Evidence collected by the bot. Only read when a verified session already exists, so this never prompts a signature.
  useEffect(() => {
    if (!address || !getWalletSession(address)) return;
    let cancelled = false;
    async function load() {
      try {
        const result = await listProviderEvidence(proposal.id, address as string, async () => { throw new Error("No signature requested."); });
        if (!cancelled) setEvidence(result.evidence ?? []);
      } catch {
        // Not authorised or unavailable: the step stays "not checked".
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [address, proposal.id]);

  const managerAddress = (proposal.onchainManagerAddress ?? assetOracleMarketManagerAddress) as `0x${string}`;
  // The proposal's own record is its Asset Chain publication (the same contract address exists on BNB Smart Chain),
  // so read Asset Chain whichever network the wallet is on.
  const marketRead = useReadContract({
    chainId: CONFIGURED_CHAIN_ID,
    address: managerAddress,
    abi: assetOracleMarketManagerAbi,
    functionName: "getMarket",
    args: [published ? BigInt(published.id) : 0n],
    query: { enabled: Boolean(published && managerAddress), refetchInterval: 15_000 },
  });

  const chain = useMemo(() => {
    if (marketRead.status !== "success" || !marketRead.data) return null;
    const m = marketRead.data as unknown as {
      status?: bigint; closeTime?: bigint; challengePeriod?: bigint; resolvedAt?: bigint; 7?: bigint; 8?: bigint; 9?: bigint; 14?: bigint;
    };
    const status = m.status ?? m[14];
    if (status === undefined) return null;
    return {
      status: Number(status),
      closeTime: Number(m.closeTime ?? m[7] ?? 0n),
      challengeSeconds: Number(m.challengePeriod ?? m[8] ?? 0n) || CHALLENGE_SECONDS,
      resolvedAt: Number(m.resolvedAt ?? m[9] ?? 0n),
    };
  }, [marketRead.status, marketRead.data]);

  // Resolution details (recommendation, votes, payouts) only exist after close.
  useEffect(() => {
    if (!published || !closePassed) return;
    let cancelled = false;
    async function load() {
      try {
        const result = await getMarketResolutionVerification(published!.id, assetOracleMarketManagerAddress, CONFIGURED_CHAIN_ID);
        if (!cancelled) setVerification(result.verification);
      } catch {
        // Retried on the next interval.
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [published, closePassed]);

  const steps = useMemo<Step[]>(() => {
    const list: Step[] = [];
    const status = chain?.status;
    const closeTimeMs = (chain?.closeTime ? chain.closeTime * 1000 : closeMs);
    const closed = status !== undefined && status >= 1;
    const afterClose = now >= closeTimeMs;

    list.push({ key: "approved", title: "Approved", state: "done", detail: "A reviewer approved this market." });

    if (published) {
      list.push({
        key: "published", title: "Published on-chain", state: "done",
        detail: `Published as market #${published.id}. The bot does this automatically.`,
        link: { href: `${EXPLORER_URL}/tx/${published.tx}`, label: "View transaction" },
      });
    } else if (Number.isFinite(closeMs) && closeMs <= now) {
      list.push({
        key: "published", title: "Published on-chain", state: "problem",
        detail: "This market's closing time passed before it was published, so it can no longer be published. Create a new market instead.",
      });
    } else {
      list.push({
        key: "published", title: "Published on-chain", state: "waiting",
        detail: "Waiting for the bot. It publishes approved markets by itself, checking about every 10 minutes. You do not need to publish.",
      });
    }

    if (evidence && evidence.length > 0) {
      const latest = Math.max(...evidence.map((item) => Date.parse(item.retrievedAt)));
      list.push({
        key: "evidence", title: "Evidence collected", state: "done",
        detail: `The bot collected ${evidence.length} record${evidence.length === 1 ? "" : "s"}; latest ${formatTime(latest)}. Validators can see it under their evidence tab.`,
      });
    } else if (evidence) {
      list.push({
        key: "evidence", title: "Evidence collected", state: "waiting",
        detail: "Waiting for the bot. It collects evidence about every 15 minutes (crypto prices every 3 hours).",
      });
    } else {
      list.push({
        key: "evidence", title: "Evidence collected", state: "pending",
        detail: "Connect the owner wallet to see whether evidence has been collected.",
      });
    }

    if (!published) {
      list.push({ key: "close", title: "Market closes", state: "pending", detail: Number.isFinite(closeMs) ? `Closes ${formatTime(closeMs)}.` : "Closing time unavailable." });
    } else if (closed) {
      list.push({ key: "close", title: "Market closes", state: "done", detail: `Closed ${formatTime(closeTimeMs)}. Staking is no longer possible.` });
    } else if (afterClose) {
      list.push({ key: "close", title: "Market closes", state: "waiting", detail: "The closing time has passed. The bot records the close on its next run (about every 10 minutes). Staking is already blocked." });
    } else {
      list.push({ key: "close", title: "Market closes", state: "waiting", detail: `Open for staking until ${formatTime(closeTimeMs)} (${formatIn(closeTimeMs - now)}).` });
    }

    const challengeSeconds = chain?.challengeSeconds ?? CHALLENGE_SECONDS;
    const voteDeadlineMs = closeTimeMs + challengeSeconds * 1000;
    if (verification?.preparedAt) {
      list.push({
        key: "recommendation", title: "Result recommendation prepared", state: "done",
        detail: `Prepared ${formatTime(Date.parse(verification.preparedAt))}: proposed outcome ${verification.proposedOutcome} (observed ${verification.observedValue}). Validators can now vote.`,
      });
    } else if (afterClose && published) {
      list.push({ key: "recommendation", title: "Result recommendation prepared", state: "waiting", detail: "Waiting for the bot. It fetches the final data and prepares the recommendation about every 5 minutes after close." });
    } else {
      list.push({ key: "recommendation", title: "Result recommendation prepared", state: "pending", detail: "Happens after the market closes." });
    }

    if (status !== undefined && status >= 2 && status !== 5) {
      list.push({ key: "votes", title: "Validator votes (1 for automated, 2 for manual)", state: "done", detail: "The validators set the result." });
    } else if (status === 1) {
      const counts = verification?.validatorConsensus;
      const best = counts ? Math.max(counts.yes, counts.no, counts.invalid) : 0;
      list.push({
        key: "votes", title: "Validator votes (1 for automated, 2 for manual)",
        state: now > voteDeadlineMs ? "problem" : "waiting",
        detail: now > voteDeadlineMs
          ? "The voting deadline has passed without agreement. The bot will mark the market refundable."
          : `${best} matching vote${best === 1 ? "" : "s"} so far. Validators must agree by ${formatTime(voteDeadlineMs)} (${formatIn(voteDeadlineMs - now)}).`,
      });
    } else {
      list.push({ key: "votes", title: "Validator votes (1 for automated, 2 for manual)", state: "pending", detail: "Opens after the market closes." });
    }

    if (status === 3) {
      list.push({ key: "finalize", title: "Dispute window and finalize", state: "done", detail: "Finalized. The result is settled." });
    } else if (status === 2) {
      const finalizeAtMs = (chain?.resolvedAt ?? 0) * 1000 + challengeSeconds * 1000;
      list.push({
        key: "finalize", title: "Dispute window and finalize", state: "waiting",
        detail: now >= finalizeAtMs
          ? "The dispute window is over. The bot finalizes on its next run (about every 10 minutes)."
          : `Dispute window open until ${formatTime(finalizeAtMs)} (${formatIn(finalizeAtMs - now)}). The bot finalizes automatically after that.`,
      });
    } else if (status === 6) {
      list.push({ key: "finalize", title: "Dispute window and finalize", state: "problem", detail: "A dispute is in arbitration. A person must resolve it." });
    } else if (status === 4) {
      list.push({ key: "finalize", title: "Dispute window and finalize", state: "problem", detail: "No result was reached in time. Stakes are refundable." });
    } else {
      list.push({ key: "finalize", title: "Dispute window and finalize", state: "pending", detail: `Starts after validators agree. Lasts ${challengeSeconds === 3600 ? "1 hour" : `${challengeSeconds / 3600} hours`}.` });
    }

    if (status === 3) {
      const payouts = verification?.payoutTransactions.length ?? 0;
      list.push({
        key: "payout", title: "Winners paid", state: payouts > 0 ? "done" : "waiting",
        detail: payouts > 0
          ? `The bot has sent ${payouts} payout transaction${payouts === 1 ? "" : "s"}.`
          : "Waiting for the bot to pay winners on its next run. If nobody took part, there is nothing to pay.",
      });
    } else {
      list.push({ key: "payout", title: "Winners paid", state: "pending", detail: "Happens after the market is finalized." });
    }
    return list;
  }, [chain, closeMs, evidence, now, published, verification]);

  return (
    <div className="bot-activity" style={{ margin: "12px 0" }}>
      <h4>Bot activity</h4>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {steps.map((step) => (
          <li key={step.key} style={{ display: "grid", gridTemplateColumns: "24px 1fr", gap: 8, alignItems: "start" }}>
            <span
              role="img"
              aria-label={STATE_WORD[step.state]}
              style={{
                width: 22, height: 22, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center",
                fontSize: 13, fontWeight: 700, color: "#fff", background: COLOR[step.state],
              }}
            >{MARK[step.state]}</span>
            <div>
              <strong>{step.title}</strong>
              <div style={{ fontSize: "0.9em", opacity: 0.85 }}>
                {step.detail}
                {step.link && <> <a href={step.link.href} target="_blank" rel="noreferrer">{step.link.label}</a></>}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
