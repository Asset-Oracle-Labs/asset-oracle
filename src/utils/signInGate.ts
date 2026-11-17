/**
 * Decides when the app may open a "sign to verify your wallet" request.
 *
 * Without this, screens that load data in the background (on a timer, or once per market in a
 * list) each asked the wallet to sign whenever there was no session yet. If the user cancelled,
 * the next background load asked again, so wallets showed a queue of 4, 10 or 15 requests.
 *
 * Rules:
 * - A request may open only within TAP_WINDOW_MS of the user tapping or typing in the app.
 * - After the user cancels a request, no new request opens until they tap again.
 * - A few one-off follow-ups to an action (for example after a stake confirms) may skip the tap
 *   rule, but never the "cancelled until the next tap" rule.
 */
export const TAP_WINDOW_MS = 60_000;

export type SignInGateState = { lastTapAt: number; lastDeclineAt: number };

export function createSignInGateState(): SignInGateState {
  return { lastTapAt: 0, lastDeclineAt: 0 };
}

export function canOpenSignInRequest(
  state: SignInGateState,
  now: number,
  options: { allowWithoutTap?: boolean } = {},
): boolean {
  // A cancel blocks every request until the user taps again.
  if (state.lastDeclineAt > 0 && state.lastDeclineAt >= state.lastTapAt) return false;
  if (options.allowWithoutTap) return true;
  return state.lastTapAt > 0 && now - state.lastTapAt <= TAP_WINDOW_MS;
}

/** True when the wallet reported that the user cancelled or rejected the request. */
export function isUserRejection(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { code?: unknown; name?: unknown; message?: unknown; cause?: unknown };
  if (record.code === 4001 || record.code === "ACTION_REJECTED") return true;
  if (record.name === "UserRejectedRequestError") return true;
  const message = typeof record.message === "string" ? record.message : "";
  if (/user (rejected|denied|cancel+ed)|rejected the request|request (was )?(rejected|cancel+ed)|declined/i.test(message)) return true;
  return record.cause !== undefined && record.cause !== error ? isUserRejection(record.cause) : false;
}
