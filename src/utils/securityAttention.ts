/**
 * The owner's Admin → Settings → Security page: the report the backend sends (asset-oracle-backend
 * src/services/ownerSecurityRules.ts has the same types) and the pure rules that turn it into "Needs attention now".
 * No React here, so the rules are unit-tested (tests/securityAttention.test.ts).
 */

export type Severity = "HIGH" | "MEDIUM" | "LOW" | "INFO";
export type FindingStatus = "OPEN" | "FIX_IN_REVIEW" | "FIXED" | "ACCEPTED" | "WITHDRAWN";

export type Finding = {
  id: string; severity: Severity; component: string; title: string; status: FindingStatus;
  owner?: string; note?: string; steps: { label: string; done: boolean }[];
  reproTest?: string; fixLink?: string; verifiedAt?: string;
};
export type KeyHolder = { role: string; holder: string; target: string; state: "ok" | "todo" };
export type SignOffStep = { step: string; owner: string; done: boolean };

export type ContractState = {
  key: string; name: string; address: string; hasCode: boolean;
  owner: string | null; ownerIsContract: boolean | null; pendingOwner: string | null;
  paused: boolean | null;
  /** null: no agent gateway on this contract; "": not set yet. */
  agentGateway: string | null;
  /** The chain's Agent Allowance when it is deployed and this contract should point to it. */
  expectedGateway: string | null;
};
export type PendingChange = {
  contract: string; kind: "VALIDATOR" | "OPERATOR" | "OWNERSHIP"; detail: string;
  current: string | null; next: string; effectiveAt: string | null; planned: boolean;
};
export type Dispute = { questionId: string; marketId: string; filedAt: string; targetAt: string; timeoutAt: string; votes: number };
export type QuickPrice = {
  asset: string; address: string; thinPair: boolean; lastPrice: string | null; lastRecordedAt: string | null;
  paused: boolean | null; alerts: string[];
};
export type RewardsWeek = { weekId: string; total: string; postedAt: string; cancellableUntil: string; cancelled: boolean; rootMatches: boolean | null };
export type ChainSecurity = {
  key: string; chainId: number; name: string; explorerUrl: string;
  readOk: boolean; readError: string | null;
  newReleaseDeployed: boolean; notDeployed: string[];
  contracts: ContractState[]; pending: PendingChange[];
  disputes: Dispute[]; disputeCheck: "ok" | "unsupported" | "failed" | "none"; questionsChecked: number;
  quickRounds: QuickPrice[]; rewardsWeeks: RewardsWeek[];
};
export type AttackKind = "unknown_path" | "rate_limited" | "owner_denied" | "bad_signature";
export type AttackWindow = { total: number; probes: number; addresses: number; byKind: Record<AttackKind, number> };
/** Blocked scans and attacks counted on the backend (owner, 23 Dec 2026). Addresses arrive only as a short hash. */
export type AttackSummary = {
  generatedAt: string; counted: "backend";
  last24h: AttackWindow; last7d: AttackWindow;
  hourly: { hour: string; count: number }[];
  topPaths: { path: string; kind: AttackKind; probe: boolean; count: number }[];
  busiestAddresses: { address: string; count: number }[];
};

export type SecurityReport = {
  network: string; checkedAt: string; sample?: boolean;
  findingsSource: "env" | "file" | "none"; findingsError: string | null;
  audit: { reportDate: string; commit: string; verdict: string } | null;
  findings: Finding[]; keyHolders: KeyHolder[]; signOff: SignOffStep[];
  chains: ChainSecurity[];
  /** Missing on an older backend; null when the counts couldn't be read. */
  attacks?: AttackSummary | null;
};

export const ATTACK_KIND_LABEL: Record<AttackKind, string> = {
  unknown_path: "Paths that don't exist",
  rate_limited: "Too many requests",
  owner_denied: "Refused owner sign-ins",
  bad_signature: "Bad wallet signatures",
};

/** Pure: the last 24 hours as 24 hourly counts, oldest first, with hours that had none filled in as 0. */
export function hourlySeries(summary: AttackSummary, now: number): { hour: string; count: number }[] {
  const byHour = new Map(summary.hourly.map((row) => [Date.parse(row.hour), row.count]));
  const current = Math.floor(now / 3_600_000) * 3_600_000;
  return Array.from({ length: 24 }, (_, i) => {
    const at = current - (23 - i) * 3_600_000;
    return { hour: new Date(at).toISOString(), count: byHour.get(at) ?? 0 };
  });
}

/** Pure: a "Check" line when the last day is well above the week's daily average (and big enough to matter). */
export function attackAttention(summary: AttackSummary | null | undefined): Attention | null {
  if (!summary) return null;
  const day = summary.last24h.total;
  const average = summary.last7d.total / 7;
  if (day < 500 || day < 3 * Math.max(average, 1)) return null;
  return { tone: "warn", text: `${day.toLocaleString("en-US")} blocked requests on the backend in the last 24 hours, about ${Math.round(day / Math.max(average, 1))} times the week's daily average. Nothing was let through; see Blocked scans and attacks below.` };
}

export type Attention = { tone: "bad" | "warn"; chain?: string; text: string };

export const SEVERITY_ORDER: Severity[] = ["HIGH", "MEDIUM", "LOW", "INFO"];
const DISPUTE_TARGET_WARN_MS = 24 * 3_600_000;
const POT_CANCEL_WARN_MS = 6 * 3_600_000;

export function shortAddress(address: string | null | undefined): string {
  if (!address) return "none";
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** "in 5 h", "3 days ago": how far a time is from now. */
export function relativeTime(iso: string, now: number): string {
  const ms = Date.parse(iso) - now;
  const abs = Math.abs(ms);
  const hours = Math.round(abs / 3_600_000);
  const text = abs < 3_600_000 ? `${Math.max(1, Math.round(abs / 60_000))} min` : hours < 48 ? `${hours} h` : `${Math.round(hours / 24)} days`;
  return ms >= 0 ? `in ${text}` : `${text} ago`;
}

export function isResolved(status: FindingStatus): boolean {
  return status === "FIXED" || status === "ACCEPTED" || status === "WITHDRAWN";
}

/** Fix steps done out of all of them; a fixed or withdrawn finding counts as complete. */
export function findingProgress(finding: Finding): { done: number; total: number } {
  if (finding.status === "FIXED" || finding.status === "WITHDRAWN") return { done: 1, total: 1 };
  const total = finding.steps.length || 1;
  return { done: finding.steps.filter((step) => step.done).length, total };
}

/** What a contract's agent gateway reading means. null: not applicable here. */
export function gatewayState(contract: ContractState): "ok" | "unset" | "wrong" | null {
  if (contract.agentGateway === null || !contract.expectedGateway) return null;
  if (contract.agentGateway === "") return "unset";
  return contract.agentGateway.toLowerCase() === contract.expectedGateway.toLowerCase() ? "ok" : "wrong";
}

/** Counts per severity, and findings and fix steps closed overall. Withdrawn findings aren't counted. */
export function findingTotals(findings: readonly Finding[]) {
  const bySeverity = Object.fromEntries(SEVERITY_ORDER.map((level) => [level, { open: 0, resolved: 0 }])) as Record<Severity, { open: number; resolved: number }>;
  let resolved = 0; let total = 0; let stepsDone = 0; let stepsTotal = 0;
  for (const finding of findings) {
    if (finding.status === "WITHDRAWN") continue;
    total += 1;
    const closed = isResolved(finding.status);
    if (closed) resolved += 1;
    bySeverity[finding.severity][closed ? "resolved" : "open"] += 1;
    const progress = findingProgress(finding);
    stepsDone += progress.done; stepsTotal += progress.total;
  }
  return { bySeverity, resolved, total, stepsDone, stepsTotal };
}

/** Everything on the page that needs a person, "Act now" first. */
export function attentionItems(report: SecurityReport, now: number = Date.now()): Attention[] {
  const items: Attention[] = [];
  if (report.findingsError) items.push({ tone: "warn", text: report.findingsError });
  const attacks = attackAttention(report.attacks);
  if (attacks) items.push(attacks);
  for (const finding of report.findings) {
    if (finding.severity === "HIGH" && finding.status === "OPEN") {
      items.push({ tone: "bad", text: `${finding.id} is open: ${finding.title}. Mainnet sign-off waits on it.` });
    }
  }
  for (const chain of report.chains) {
    const at = chain.name;
    if (!chain.readOk) { items.push({ tone: "warn", chain: at, text: chain.readError ?? "Could not read the chain." }); continue; }
    const singleKey = chain.contracts.filter((contract) => contract.ownerIsContract === false).length;
    if (singleKey > 0) items.push({ tone: "warn", chain: at, text: `${singleKey} contract${singleKey > 1 ? "s are" : " is"} owned by a single key, not a multisig or timelock (AUD-M4).` });
    for (const contract of chain.contracts) {
      if (!contract.hasCode) { items.push({ tone: "bad", chain: at, text: `${contract.name}: no contract at ${shortAddress(contract.address)}. Check the address in EVM_CHAINS_JSON.` }); continue; }
      // A paused Quick Rounds contract is already named under its price alerts.
      if (contract.paused && !contract.key.startsWith("quickRounds")) items.push({ tone: "warn", chain: at, text: `${contract.name} is paused.` });
      const gateway = gatewayState(contract);
      if (gateway === "unset") items.push({ tone: "bad", chain: at, text: `${contract.name}: agent gateway not set. Keep the site from asking for exchange approval on this chain (AUD-M3).` });
      if (gateway === "wrong") items.push({ tone: "bad", chain: at, text: `${contract.name}: agent gateway is ${shortAddress(contract.agentGateway)}, not the Agent Allowance. It can't be changed (AUD-M3).` });
    }
    for (const change of chain.pending) {
      if (change.kind === "OWNERSHIP") {
        items.push({ tone: change.planned ? "warn" : "bad", chain: at, text: `${change.contract}: ownership offered to ${shortAddress(change.next)}${change.planned ? ", as planned. It takes effect once accepted" : ". Nobody listed this change; check it is the timelock or multisig you meant"}.` });
      } else if (!change.planned) {
        const when = change.effectiveAt ? `, can take effect ${relativeTime(change.effectiveAt, now)}` : "";
        items.push({ tone: "bad", chain: at, text: `${change.contract}: ${change.detail.toLowerCase()} change to ${shortAddress(change.next)} that nobody listed${when}. Cancel it from the owner if nobody planned it.` });
      }
    }
    for (const dispute of chain.disputes) {
      const toTarget = Date.parse(dispute.targetAt) - now;
      if (Date.parse(dispute.timeoutAt) <= now) items.push({ tone: "bad", chain: at, text: `Market #${dispute.marketId}: the dispute passed its 7-day timeout, so the proposed result stands once anyone calls timeoutDispute.` });
      else if (toTarget <= 0) items.push({ tone: "bad", chain: at, text: `Market #${dispute.marketId}: the dispute is past the 48-hour target with ${dispute.votes} of 3 votes. Timeout ${relativeTime(dispute.timeoutAt, now)}.` });
      else if (toTarget <= DISPUTE_TARGET_WARN_MS) items.push({ tone: "warn", chain: at, text: `Market #${dispute.marketId}: the dispute's 48-hour target is ${relativeTime(dispute.targetAt, now)}, with ${dispute.votes} of 3 votes so far.` });
    }
    for (const week of chain.rewardsWeeks) {
      const open = !week.cancelled && Date.parse(week.cancellableUntil) > now;
      if (week.rootMatches === false && open) items.push({ tone: "bad", chain: at, text: `Rewards week ${week.weekId}: the posted root doesn't match our records. Cancel it with the guardian key before the window closes ${relativeTime(week.cancellableUntil, now)} (AUD-M7).` });
      else if (week.rootMatches === null && open && Date.parse(week.cancellableUntil) - now < POT_CANCEL_WARN_MS) items.push({ tone: "warn", chain: at, text: `Rewards week ${week.weekId} has no record to check against, and its cancel window closes ${relativeTime(week.cancellableUntil, now)}.` });
    }
    for (const price of chain.quickRounds) for (const alert of price.alerts) items.push({ tone: "warn", chain: at, text: `Quick Rounds ${price.asset}: ${alert}` });
  }
  return items.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === "bad" ? -1 : 1));
}
