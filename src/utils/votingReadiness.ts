/**
 * Whether validators can vote on a market yet (owner, 29 Dec 2026). The validators' page and the owner's Admin page
 * both use this, so the owner sees a market as open for voting exactly when validators do. Pure, for tests.
 *
 * - "result-not-out": the period the market measures is not over (its result time is later), so Verify shows the
 *   market with no vote button until then.
 * - "awaiting-evidence": the bot has up to 6 hours after the close (or the result time, if later) to read the provider;
 *   validators see "Nothing to do yet" until the evidence arrives or that time passes.
 * - "open": validators can vote now, with the bot's evidence or by hand.
 */
export const EVIDENCE_HANDOFF_MS = 6 * 3_600_000;

export type VotingReadiness =
  | { state: "open"; withEvidence: boolean }
  | { state: "result-not-out"; opensAt: number }
  | { state: "awaiting-evidence"; byHandFrom: number };

export function votingReadiness(input: { closeTimeMs: number; hasEvidence: boolean; resultDueMs: number | null; disputed?: boolean }, now = Date.now()): VotingReadiness {
  const { closeTimeMs, hasEvidence, resultDueMs, disputed = false } = input;
  if (disputed || hasEvidence) return { state: "open", withEvidence: hasEvidence };
  if (resultDueMs !== null && now < resultDueMs) return { state: "result-not-out", opensAt: resultDueMs };
  const evidenceFrom = Math.max(closeTimeMs, resultDueMs ?? 0);
  if (now < evidenceFrom + EVIDENCE_HANDOFF_MS) return { state: "awaiting-evidence", byHandFrom: evidenceFrom + EVIDENCE_HANDOFF_MS };
  return { state: "open", withEvidence: false };
}
