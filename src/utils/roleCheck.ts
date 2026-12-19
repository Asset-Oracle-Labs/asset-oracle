/**
 * Role checks (Verify validator roster, wallet role) ask the backend. While it restarts after a deploy, or when it
 * is busy or rate limits a request, the answer is an error, not "no". Only a real answer from the server may say
 * "no access"; anything else keeps the last answer, shows "checking", or offers a retry.
 */
export type VerifyCheck = { enabled: boolean; validator: boolean };

/**
 * Reads the backend's answer to /api/verify-validators/check/:address. Throws (with the HTTP status) unless the
 * server answered 200 with a proper answer, so a failed request is retried and never cached as "not a validator".
 */
export function readVerifyCheckAnswer(status: number, data: unknown): VerifyCheck {
  const body = data && typeof data === "object" ? data as { enabled?: unknown; validator?: unknown } : null;
  if (status !== 200 || !body || typeof body.validator !== "boolean") {
    throw Object.assign(new Error(`Validator check failed (${status}).`), { status });
  }
  return { enabled: body.enabled === true, validator: body.validator };
}

export type RoleCheckState = "checking" | "allowed" | "denied" | "unavailable";

/**
 * What to show for a role check. A saved answer wins over a failed refresh; with no answer yet, a failure is
 * "unavailable" (retry), never "denied".
 */
export function roleCheckState(check: {
  hasAddress: boolean;
  allowed: boolean | undefined;
  isPending: boolean;
  isError: boolean;
}): RoleCheckState {
  if (!check.hasAddress) return "denied";
  if (check.allowed === true) return "allowed";
  if (check.allowed === false) return "denied";
  if (check.isError) return "unavailable";
  return "checking";
}
