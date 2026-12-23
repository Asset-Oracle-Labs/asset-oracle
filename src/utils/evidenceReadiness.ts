import type { ProviderMarketEvidence, StoredMarketProposal } from "../markets/marketApi";

/** What the bot reports for each market: stored evidence, why the last attempt failed, and when it stops trying. */
export type EvidenceStatus = {
  proposalId: string;
  hasEvidence: boolean;
  lastAttemptedAt: string | null;
  lastError: string | null;
  windowEndsAt: string;
  /** Already settled, refunded or cancelled on chain (older servers leave it out). */
  finishedOnChain?: boolean;
};

export type Readiness = "human" | "checking" | "collected" | "finished" | "ready" | "not-ready";

/** Evidence can only be collected once the market's observation time has passed, and only from a data provider. */
export function readinessOf(proposal: StoredMarketProposal, evidence: ProviderMarketEvidence[] | undefined, now: number, status?: EvidenceStatus): Readiness {
  if (proposal.resolutionRule.sourceId.trim().toLowerCase() === "human-validation") return "human";
  if (status?.hasEvidence || (evidence && evidence.length > 0)) return "collected";
  // Settled, refunded or cancelled on chain with no evidence stored (for example decided by the validators by hand):
  // there is nothing left to collect, so it is not "Needs you" (#503, 23 Dec 2026).
  if (status?.finishedOnChain) return "finished";
  if (evidence === undefined && !status) return "checking";
  const observation = Date.parse(proposal.resolutionRule.observationTime);
  if (Number.isFinite(observation) && observation > now) return "not-ready";
  if (status) {
    // The bot's time is over: the owner takes over, so it stays in "To collect".
    if (now > Date.parse(status.windowEndsAt)) return "ready";
    // The bot tried and the provider has no result yet: it waits here until the next try.
    if (status.lastError) return "not-ready";
  }
  return "ready";
}
