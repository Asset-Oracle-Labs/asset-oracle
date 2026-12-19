import { API_BASE_URL } from "../config/env";
import { clearWalletSession, getWalletSession } from "../markets/marketApi";
import { readVerifyCheckAnswer, type VerifyCheck } from "../utils/roleCheck";

/**
 * Asset Oracle Verify: the validators' side of partner questions. Uses the same wallet session as the rest of the
 * validator dashboard (Authorization: Bearer, plus X-Wallet-Address).
 */
export type PartnerOutcome = "YES" | "NO" | "INVALID";

export type PartnerQuestion = {
  id: string;
  externalId: string;
  status: "ACCEPTED" | "AWAITING_EVIDENCE" | "VOTING" | "PROPOSED" | "DISPUTED" | "FINAL" | "CANCELLED";
  question: string;
  rules: string;
  category: string;
  resolveAfter: string;
  challengeWindowHours: number;
  outcome: PartnerOutcome | null;
  evidenceHash: string | null;
  statusReason: string | null;
  proposedAt: string | null;
  finalizedAt: string | null;
  evidence: {
    provider: string;
    sourceUrl: string;
    retrievedAt: string;
    metric: string;
    observedValue: number;
    comparison: string;
    targetValue: number;
    proposedOutcome: "YES" | "NO";
    evidenceHash: string;
    payload: string;
  } | null;
  votes: Array<{ validator: string; round: "resolution" | "dispute"; outcome: PartnerOutcome; sourceUrl: string | null; recordedAt: string }>;
  dispute: { reason: string; evidenceUrl: string | null; filedAt: string; decidedAt: string | null; decision: PartnerOutcome | null } | null;
  youVoted: boolean;
};

export class VerifyApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function call<T>(address: string, path: string, init: RequestInit = {}): Promise<T> {
  const session = getWalletSession(address);
  if (!session) throw new VerifyApiError("Sign in with your validator wallet first.", 401, "SIGN_IN");
  const response = await fetch(`${API_BASE_URL}/api/verify-validators${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.token}`,
      "X-Wallet-Address": address,
    },
  });
  const data = await response.json().catch(() => null) as { error?: unknown; code?: unknown } | null;
  if (!response.ok) {
    if (response.status === 401) clearWalletSession();
    const message = typeof data?.error === "string" && data.error.trim() ? data.error.trim().slice(0, 240) : `Request failed (${response.status}).`;
    throw new VerifyApiError(message, response.status, typeof data?.code === "string" ? data.code : "");
  }
  return data as T;
}

export function listPartnerQuestions(address: string) {
  return call<{ validators?: number; votesToDecide?: number; count: number; requests: PartnerQuestion[] }>(address, "/requests?limit=100");
}

/** Public check: is this address one of Verify's validators (and is Verify switched on)? Needs no wallet session. */
export async function checkVerifyValidator(address: string): Promise<VerifyCheck> {
  const response = await fetch(`${API_BASE_URL}/api/verify-validators/check/${encodeURIComponent(address)}`);
  const data = await response.json().catch(() => null);
  // A failed answer (server restarting after a deploy, busy, rate limited) throws, so it is retried and never
  // cached as "not a validator".
  return readVerifyCheckAnswer(response.status, data);
}

export function votePartnerQuestion(address: string, id: string, outcome: PartnerOutcome, sourceUrl: string) {
  return call<{ decided: boolean }>(address, `/requests/${encodeURIComponent(id)}/votes`, {
    method: "POST",
    body: JSON.stringify({ outcome, sourceUrl }),
  });
}
