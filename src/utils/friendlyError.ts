const RULES: Array<[RegExp, string]> = [
  // The owner's fingerprint check (the server refuses owner tools until it is done). Before "forbidden" below.
  [/fingerprint or face/i, "Confirm with your fingerprint first."],
  [/user rejected|user denied|user cancelled|request rejected/i, "Request cancelled."],
  // The wallet's own servers refused (e.g. Zerion on Asset Chain testnet): say which wallets work.
  [/request failed with status code \d{3}|status code 40[0-9]|unsupported (network|chain) by wallet/i, "Wallet unsupported. Try MetaMask."],
  [/insufficient funds|not enough funds/i, "Not enough funds."],
  [/wrong network|chain.?id|unsupported chain|network mismatch/i, "Switch network."],
  [/not found|does not exist|unknown market|unknown proposal/i, "Not found."],
  [/unauthori[sz]ed|forbidden|not an admin|not a validator|access denied/i, "Access denied."],
  [/already (voted|claimed|settled|exists|submitted)|duplicate/i, "Already done."],
  [/deadline|expired|challenge period|too late/i, "Time has passed."],
  [/invalid address|bad address/i, "Check wallet address."],
  [/wallet.*(connect|available)|connect.*wallet|no wallet/i, "Connect wallet."],
  [/timeout|timed out|network error|failed to fetch|fetch failed|rpc|gateway/i, "Connection issue."],
  [/revert|execution reverted|contract error|call exception/i, "Action failed."],
  [/rate limit|too many requests/i, "Try again soon."],
  [/required|missing|must provide|cannot be empty/i, "Missing information."],
];

const MAX_ERROR_LENGTH = 40;
const DEFAULT_ERROR = "Action failed.";

export function friendlyError(error: unknown, fallback = DEFAULT_ERROR): string {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  for (const [pattern, friendly] of RULES) {
    if (pattern.test(message)) return friendly.slice(0, MAX_ERROR_LENGTH);
  }

  // Never show raw provider, RPC, or backend error text in the UI.
  // Unknown errors use a short safe fallback, regardless of input length.
  const safeFallback = fallback.trim();
  if (safeFallback.length > 0 && safeFallback.length <= MAX_ERROR_LENGTH) {
    return safeFallback;
  }
  return DEFAULT_ERROR;
}

/**
 * For our own server's plain-language answers (Milestone 5: "Links aren't allowed in comments", "You already made a
 * practice pick…"): show a short 4xx message from the server as written; anything else goes through friendlyError.
 */
export function serverMessageOrFriendly(error: unknown, fallback = DEFAULT_ERROR): string {
  const status = typeof error === "object" && error !== null ? (error as { status?: unknown }).status : undefined;
  const message = error instanceof Error ? error.message.trim() : "";
  if (typeof status === "number" && status >= 400 && status < 500 && status !== 401 && message && message.length <= 160 && !/request failed/i.test(message)) return message;
  return friendlyError(error, fallback);
}
