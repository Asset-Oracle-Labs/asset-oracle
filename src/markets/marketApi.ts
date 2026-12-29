import type { MarketInfluence } from "../utils/marketInfluence";
import { canOpenSignInRequest, createSignInGateState, isUserRejection } from "../utils/signInGate";
import { getWalletChainId, signInChainIdFor } from "../config/walletChainStore";
import { API_BASE_URL } from "../config/env";
import { NETWORK, isExpectedFeePayment, type FeeTokenSymbol } from "../config/network";
import { encodeFunctionData, formatUnits, getAddress } from "viem";
import { insufficientFundsMessage } from "../utils/funds";

export type MarketProposalInput = {
  question: string;
  description: string;
  category: "Digital Assets" | "Sports" | "Economics" | "RWA" | "Regional";
  sport?: "football" | "basketball" | "tennis" | "american-football" | "hockey" | "cricket" | "mma" | "rugby" | "formula-1";
  closesAt: string;
  resolvesAt: string;
  resolutionRule: {
    sourceId: string;
    metric: string;
    comparison: "ABOVE" | "AT_LEAST" | "BELOW" | "EQUALS";
    targetValue: number;
    currency?: string;
    observationTime: string;
    description: string;
  };
};

export type ProposalStatus = "PENDING_APPROVAL" | "CHANGES_REQUESTED" | "APPROVED" | "REJECTED";

export type StoredMarketProposal = MarketProposalInput & {
  id: string;
  status: ProposalStatus;
  submittedAt: string;
  onchainMarketId?: string | null;
  onchainTxHash?: string | null;
  onchainManagerAddress?: string | null;
  onchainChainId?: number | null;
  /** Live contract status from /api/markets/public (OPEN, CLOSED, SETTLED, REFUNDABLE, …). */
  onchainLifecycleStatus?: string | null;
  origin?: "MANUAL" | "AUTOMATED";
  visibility?: "PRIVATE" | "PUBLIC";
  assetIdentity?: { name: string; logoUrl: string } | null;
  teamIdentity?: { home: { name: string; logoUrl: string | null }; away: { name: string; logoUrl: string | null } } | null;
  /** Deep audit D1: set when a player could move this market's number; stakes stay under its caps (whole tokens). */
  influence?: MarketInfluence | null;
  /** Team logo links the server found to be a provider's "image not available" picture, or gone (19 Dec 2026). */
  missingLogos?: string[] | null;
  /** The reviewer's reason when changes were requested or the proposal was rejected. Visible only to the proposer and reviewers. */
  reviewNote?: string | null;
  /** When changes were requested. The proposer has a limited time from this moment to resubmit. */
  changesRequestedAt?: string | null;
  /** BOT: a Regional creator proposal, pre-checked by the bot and approved only by the owner; OWNER: reviewed by people. */
  reviewPath?: "OWNER" | "BOT";
  /** When the bot's pre-check passed; the proposal then waits for the owner. */
  botCheckedAt?: string | null;
  /** The Support admin's pre-check, shown to reviewers only. It decides nothing. */
  supportCheck?: SupportProposalCheck | null;
};

/** How long a proposer has to resubmit after changes are requested. The server enforces this; the UI only shows a countdown. */
export const CHANGES_WINDOW_MINUTES = 60;

function isExpiredWalletSessionResponse(data: unknown): boolean {
  if (!data || typeof data !== "object" || !("error" in data) || typeof data.error !== "string") return false;
  return /wallet session expired|sign in with your wallet first/i.test(data.error);
}

function compactErrorMessage(value: unknown, fallback = "Request failed. Try again."): string {
  if (typeof value !== "string" || !value.trim()) return fallback;
  const message = value.trim();
  const lower = message.toLowerCase();
  if (lower.includes("user rejected") || lower.includes("user denied")) return "Request cancelled.";
  if (lower.includes("insufficient funds")) return "Insufficient funds.";
  if (lower.includes("wrong network") || lower.includes("chain id")) return "Switch to Asset Chain.";
  if (lower.includes("failed to fetch") || lower.includes("networkerror")) return "Network error. Try again.";
  if (lower.includes("nonce")) return "Wallet verification failed. Retry.";
  if (lower.includes("unauthorized") || lower.includes("forbidden")) return "Not authorized.";
  if (lower.includes("not found")) return "Record not found.";
  // Do not expose unknown backend/provider text in the UI.
  return fallback.length > 0 && fallback.length <= 40 ? fallback : "Request failed.";
}

/** An error that remembers the HTTP status, so a sleeping server can be told apart from a real error. */
function httpError(message: string, status: number): Error {
  return Object.assign(new Error(message), { status });
}

/**
 * True when the backend is probably still waking up (the free server sleeps when idle and takes up
 * to about a minute to start): the request never reached it, or the host answered 502/503/504.
 */
export function isServerWaking(error: unknown): boolean {
  if (error instanceof TypeError) return true; // fetch could not connect at all
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" && [502, 503, 504, 520, 521, 522, 523, 524].includes(status);
}

/**
 * Content-Type only when there is a body: a plain GET with no extra headers is a "simple" request, which the browser
 * sends straight away instead of first asking the server for permission (a second round trip on every read).
 */
function jsonBodyHeader(options: RequestInit): Record<string, string> {
  return options.body === undefined || options.body === null ? {} : { "Content-Type": "application/json" };
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  clearSessionOnUnauthorized = true,
): Promise<T> {
  const activeSession = getStoredWalletSession();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...jsonBodyHeader(options),
      ...(activeSession && activeSession.expiresAt > Date.now() ? { Authorization: `Bearer ${activeSession.token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (response.status === 401 && activeSession && clearSessionOnUnauthorized && isExpiredWalletSessionResponse(data)) clearWalletSession();

  if (!response.ok) {
    throw httpError(
      compactErrorMessage(
        data?.error || data?.message,
        `Request failed (${response.status}).`,
      ),
      response.status,
    );
  }

  return data as T;
}

/**
 * Like request(), but keeps the server's own message. Used for the review workflow, where the
 * messages are written for the user (for example "The time to make changes has passed").
 */
async function requestWithServerMessage<T>(path: string, options: RequestInit = {}): Promise<T> {
  const activeSession = getStoredWalletSession();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...jsonBodyHeader(options),
      ...(activeSession && activeSession.expiresAt > Date.now() ? { Authorization: `Bearer ${activeSession.token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => null);
  if (response.status === 401 && activeSession && isExpiredWalletSessionResponse(data)) clearWalletSession();
  if (!response.ok) {
    const serverMessage = typeof data?.error === "string" && data.error.trim() ? data.error.trim().slice(0, 240) : "";
    throw httpError(serverMessage || `Request failed (${response.status}).`, response.status);
  }
  return data as T;
}


export type WalletSession = {
  address: string;
  token: string;
  expiresAt: number;
  role: WalletRole;
};

const WALLET_SESSION_KEY = "asset-oracle-wallet-session";

/**
 * The wallet session is kept in localStorage so users sign once per device (until the server
 * expires it: 7 idle days, 30 days at most), not once per tab or every time a mobile wallet
 * reopens the site. The token is useless without the wallet it was issued to, is revoked on
 * disconnect or account switch, and the site's Content-Security-Policy blocks injected scripts.
 */
function sessionStorageArea(): Storage | null {
  try {
    const legacy = window.sessionStorage.getItem(WALLET_SESSION_KEY);
    if (legacy && !window.localStorage.getItem(WALLET_SESSION_KEY)) {
      window.localStorage.setItem(WALLET_SESSION_KEY, legacy);
    }
    if (legacy) window.sessionStorage.removeItem(WALLET_SESSION_KEY);
    return window.localStorage;
  } catch {
    try { return window.sessionStorage; } catch { return null; }
  }
}

if (typeof window !== "undefined") {
  // Signing in or out in one tab updates every other open tab.
  window.addEventListener("storage", (event) => {
    if (event.key === WALLET_SESSION_KEY) notifyWalletSessionChanged();
  });
}

function getStoredWalletSession(): WalletSession | null {
  let raw: string | null = null;
  try { raw = sessionStorageArea()?.getItem(WALLET_SESSION_KEY) ?? null; }
  catch { return null; }
  if (!raw) return null;

  let session: WalletSession;
  try { session = JSON.parse(raw) as WalletSession; }
  catch { clearWalletSession(); return null; }
  if (!session.token || !session.address || !Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now()) {
    clearWalletSession();
    return null;
  }
  return session;
}

export function getWalletSession(address: string): WalletSession | null {
  const session = getStoredWalletSession();
  return session && session.address.toLowerCase() === address.toLowerCase() ? session : null;
}

const pendingWalletSessions = new Map<string, Promise<WalletSession>>();

// Sign-in requests open only after a recent tap, and never again after a cancel until the next
// tap (see utils/signInGate). This stops background screens from queueing many requests.
const signInGate = createSignInGateState();
if (typeof window !== "undefined") {
  const noteTap = () => { signInGate.lastTapAt = Date.now(); };
  window.addEventListener("pointerdown", noteTap, { capture: true, passive: true });
  window.addEventListener("keydown", noteTap, { capture: true, passive: true });
}

export const SIGN_IN_NEEDED_MESSAGE = "Wallet verification needed. Tap the button again to sign in.";

export async function ensureWalletSession(
  address: string,
  signMessage: (message: string) => Promise<string>,
  isConnectionActive: () => boolean = () => true,
  options: { allowWithoutTap?: boolean } = {},
): Promise<WalletSession> {
  const existing = getWalletSession(address);
  if (existing) return existing;
  const key = address.toLowerCase();
  const pending = pendingWalletSessions.get(key);
  if (pending) return pending;
  if (!canOpenSignInRequest(signInGate, Date.now(), options)) throw new Error(SIGN_IN_NEEDED_MESSAGE);

  const creation = (async (): Promise<WalletSession> => {
    const { message, chainId: signInChainId } = await requestWalletNonce(address);
    if (!isConnectionActive()) throw new Error("Wallet disconnected before verification completed.");
    let signature: string;
    try {
      signature = await signMessage(message);
    } catch (error) {
      if (isUserRejection(error)) signInGate.lastDeclineAt = Date.now();
      throw error;
    }
    if (!isConnectionActive()) throw new Error("Wallet disconnected before verification completed.");
    const created = await request<{ address: string; token: string; expiresAt: string; role: WalletRole }>("/api/markets/auth/session", {
      method: "POST",
      body: JSON.stringify({ address, message, signature, chainId: signInChainId }),
    });
    const session: WalletSession = {
      address: created.address,
      token: created.token,
      expiresAt: new Date(created.expiresAt).getTime(),
      role: created.role,
    };
    // A session request cannot be cancelled once it reaches the server. If the
    // wallet disconnected while it was in flight, immediately revoke that token.
    if (!isConnectionActive()) {
      await fetch(`${API_BASE_URL}/api/markets/auth/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ address: session.address }),
      });
      throw new Error("Wallet disconnected before session creation completed.");
    }
    try { sessionStorageArea()?.setItem(WALLET_SESSION_KEY, JSON.stringify(session)); } catch { /* storage full or blocked: the session still works for this page */ }
    notifyWalletSessionChanged();
    return session;
  })();

  pendingWalletSessions.set(key, creation);
  try {
    return await creation;
  } finally {
    if (pendingWalletSessions.get(key) === creation) pendingWalletSessions.delete(key);
  }
}

export function clearWalletSession(): void {
  try { sessionStorageArea()?.removeItem(WALLET_SESSION_KEY); } catch { /* ignore unavailable storage */ }
  notifyWalletSessionChanged();
}

// Lets pages react when a session is created or cleared, so data that needs a session can
// load (or stop loading) without another click.
const walletSessionListeners = new Set<() => void>();
let walletSessionVersion = 0;

function notifyWalletSessionChanged(): void {
  walletSessionVersion += 1;
  for (const listener of walletSessionListeners) listener();
}

export function subscribeWalletSession(listener: () => void): () => void {
  walletSessionListeners.add(listener);
  return () => { walletSessionListeners.delete(listener); };
}

export function getWalletSessionVersion(): number {
  return walletSessionVersion;
}

/** Revoke the previous wallet's browser session when the connected account changes. */
export async function revokeStoredWalletSessionForAccountChange(nextAddress: string): Promise<boolean> {
  const previous = getStoredWalletSession();
  if (!previous || previous.address.toLowerCase() === nextAddress.toLowerCase()) return true;

  let revoked = false;
  try {
    const response = await fetch(`${API_BASE_URL}/api/markets/auth/revoke`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${previous.token}`,
      },
      body: JSON.stringify({ address: previous.address }),
    });
    revoked = response.ok;
  } catch {
    revoked = false;
  } finally {
    const current = getStoredWalletSession();
    if (current?.token === previous.token) clearWalletSession();
  }
  return revoked;
}

export async function revokeWalletSession(address: string): Promise<void> {
  const session = getWalletSession(address);
  if (!session) return;
  // Use the exact token captured for this wallet. A 401 must not erase it before
  // the caller can report the failure or retry the revocation.
  await request<{ message: string; revoked: boolean }>("/api/markets/auth/revoke", {
    method: "POST",
    headers: { Authorization: `Bearer ${session.token}` },
    body: JSON.stringify({ address }),
  }, false);
  const current = getStoredWalletSession();
  if (current?.token === session.token) clearWalletSession();
}


export type WalletPositionRecord = {
  managerAddress?: string;
  marketId: number;
  question: string;
  yesStake: string;
  noStake: string;
  status: number;
  outcome: number;
  claimed: boolean;
  timestamp: string | null;
  tokenDecimals: number;
  /** Still to claim: 0 once claimed. */
  claimableAmount: string;
  /** What the position was owed at settlement, claimed or not (newer account data only). */
  payoutAmount?: string;
};

export type WalletHistoryRecord = {
  type: "Staked" | "MarketFinalized" | "Claimed" | "Refunded";
  managerAddress?: string;
  transactionHash: string;
  blockNumber: string;
  timestamp: string;
  marketId: string;
  amount: string | null;
  outcome: number | null;
};

export type WalletAccountData = {
  address: string;
  chainId: number;
  positions: WalletPositionRecord[];
  claimable: WalletPositionRecord[];
  positionsStatus: string;
  history: WalletHistoryRecord[];
  historyStatus: string;
};

/** Positions, claims and history. With a chainId (mainnet), only that chain's markets. */
export async function getWalletAccountData(address: string, chainId?: number) {
  const query = chainId === undefined ? "" : `?chainId=${encodeURIComponent(String(chainId))}`;
  return request<WalletAccountData>("/api/stats/wallet/" + encodeURIComponent(address) + query);
}

export async function validateMarketProposal(
  proposal: MarketProposalInput,
) {
  return request<{
    valid: boolean;
    message?: string;
    errors?: { field: string; message: string }[];
    proposal?: MarketProposalInput;
    status?: string;
    persisted?: boolean;
  }>("/api/markets/proposals/validate", {
    method: "POST",
    body: JSON.stringify(proposal),
  });
}

export async function getPrivateAutomatedMarkets(address: string) {
  const session = getWalletSession(address);
  if (!session) throw new Error("Wallet session is not established.");
  return request<{ proposals: StoredMarketProposal[]; count: number }>("/api/markets/automated/private/session", {
    method: "POST",
    body: JSON.stringify({ address }),
  });
}

export async function decideAutomatedMarket(
  id: string,
  address: string,
  status: "APPROVED" | "REJECTED",
) {
  return request<{ message: string; proposal: StoredMarketProposal }>(
    `/api/markets/automated/${encodeURIComponent(id)}/decision/session`,
    { method: "POST", body: JSON.stringify({ address, status }) },
  );
}

/**
 * Asks for a sign-in message. On mainnet it names the chain the wallet is on (Asset Chain, BNB Smart Chain or Base).
 * When the server does not accept that chain yet (it is not in the server's chain list), it asks again for this
 * build's own chain, so signing in never breaks because a chain has not been switched on.
 */
export async function requestWalletNonce(address: string): Promise<{ nonce: string; message: string; chainId: number }> {
  const ask = (chainId: number) => request<{ nonce: string; message: string }>(
    "/api/markets/auth/nonce",
    {
      method: "POST",
      body: JSON.stringify({ address, chainId }),
    },
  ).then((result) => ({ ...result, chainId }));
  const chainId = signInChainIdFor(getWalletChainId());
  if (chainId === NETWORK.chainId) return ask(chainId);
  try {
    return await ask(chainId);
  } catch {
    return ask(NETWORK.chainId);
  }
}

export async function createMarketProposal(
  proposal: MarketProposalInput,
  address: string,
  signMessage: (message: string) => Promise<string>,
) {
  await ensureWalletSession(address, signMessage);
  return request<{
    message: string;
    proposal: StoredMarketProposal;
  }>("/api/markets/proposals/session", {
    method: "POST",
    body: JSON.stringify({ proposal, address }),
  });
}

/** Regional creators: a free Regional proposal. The bot pre-checks it, the owner approves it, validators settle it. */
export async function createRegionalProposal(
  proposal: MarketProposalInput,
  address: string,
  signMessage: (message: string) => Promise<string>,
) {
  await ensureWalletSession(address, signMessage);
  return request<{
    message: string;
    proposal: StoredMarketProposal;
  }>("/api/markets/proposals/regional/session", {
    method: "POST",
    body: JSON.stringify({ proposal, address }),
  });
}

export type ReferenceOdds = { source: "Polymarket"; url: string; question: string | null; probabilityYes: number; fetchedAt: string };

/** A market's reference odds from Polymarket, set by the owner; null when none is linked or it can't be read now. */
export async function getReferenceOdds(proposalId: string) {
  return request<{ reference: ReferenceOdds | null }>(`/api/markets/public/${encodeURIComponent(proposalId)}/reference-odds`);
}

/** Owner only: link a market to one Polymarket Yes/No market (its polymarket.com/event/… link), or unlink with null. */
export async function setReferenceOdds(proposalId: string, url: string | null, address: string, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<{ message: string; reference: ReferenceOdds | null }>(`/api/markets/admin/proposals/${encodeURIComponent(proposalId)}/reference-odds/session`, {
    method: "POST", body: JSON.stringify({ address, url }),
  });
}

/** Owner only: pin or unpin a live market as a headline (at most five; pinning a sixth unpins the oldest). */
export async function setHeadlineMarket(proposalId: string, pinned: boolean, address: string, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<{ message: string }>(`/api/markets/admin/proposals/${encodeURIComponent(proposalId)}/headline/session`, {
    method: "POST", body: JSON.stringify({ address, pinned }),
  });
}

type InjectedWalletProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};


async function waitForConfirmedWalletTransaction(provider: InjectedWalletProvider, hash: string): Promise<void> {
  for (let attempt = 0; attempt < 150; attempt++) {
    const receipt = await provider.request({ method: "eth_getTransactionReceipt", params: [hash] }) as
      | { status?: string; blockNumber?: string }
      | null;
    if (receipt?.status) {
      if (receipt.status !== "0x1") throw new Error("Wallet transaction reverted on-chain.");
      const receiptBlock = Number.parseInt(receipt.blockNumber || "0x0", 16);
      const latestBlockValue = await provider.request({ method: "eth_blockNumber" });
      const latestBlock = typeof latestBlockValue === "string" ? Number.parseInt(latestBlockValue, 16) : 0;
      // One confirmation: the block that contains the transaction is enough.
      if (latestBlock - receiptBlock + 1 >= 1) return;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 2000));
  }
  throw new Error(`Transaction confirmation timed out. Check the transaction on the ${NETWORK.chainName} explorer before retrying.`);
}

const proposalEscrowAbi = [
  { type: "function", name: "submitProposalFee", stateMutability: "nonpayable", inputs: [{ name: "proposalId", type: "bytes32" }], outputs: [] },
  { type: "function", name: "approveAndRelease", stateMutability: "nonpayable", inputs: [{ name: "proposalId", type: "bytes32" }], outputs: [] },
  { type: "function", name: "rejectAndRefund", stateMutability: "nonpayable", inputs: [{ name: "proposalId", type: "bytes32" }], outputs: [] },
] as const;
const feeTokenBalanceAbi = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
] as const;

const feeTokenApprovalAbi = [
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ name: "", type: "bool" }] },
] as const;

/**
 * Submit a regular user's proposal after paying exactly 10 fee tokens (USDC on testnet, USDT on mainnet).
 * The fee is approved to and transferred into the escrow contract, never directly to Treasury.
 */

export async function createPaidMarketProposal(
  proposal: MarketProposalInput,
  address: string,
  signMessage: (message: string) => Promise<string>,
) {
  const provider = (window as Window & { ethereum?: InjectedWalletProvider }).ethereum;
  if (!provider) throw new Error(`Connect a wallet that supports ${NETWORK.chainName} payments.`);
  const chainIdValue = await provider.request({ method: "eth_chainId" });
  const chainId = typeof chainIdValue === "string" ? Number.parseInt(chainIdValue, 16) : Number.NaN;
  if (chainId !== NETWORK.chainId) throw new Error(`Switch your wallet to ${NETWORK.chainName} (chain ID ${NETWORK.chainId}) before paying.`);
  const accountsValue = await provider.request({ method: "eth_accounts" });
  if (!Array.isArray(accountsValue) || !accountsValue.some((account) => typeof account === "string" && account.toLowerCase() === address.toLowerCase())) {
    throw new Error("The connected wallet account does not match the proposal creator.");
  }

  await ensureWalletSession(address, signMessage);

  const quote = await request<{
    quoteId: string; network: "TESTNET" | "MAINNET"; token: FeeTokenSymbol; tokenAddress: string;
    tokenDecimals: number; amountAtomic: string; expiresAtMs: number;
  }>("/api/markets/paid-submissions/quote", {
    method: "POST",
    body: JSON.stringify({ token: NETWORK.feeToken.symbol, address }),
  });
  if (!isExpectedFeePayment(quote)) {
    throw new Error(`The server returned an invalid or unapproved ${NETWORK.feeToken.symbol} proposal fee quote.`);
  }

  const intent = await request<{
    submissionId: string;
    proposal: { id: string; question: string; status: "PENDING_APPROVAL"; submittedAt: string };
    payment: {
      network: "TESTNET" | "MAINNET"; token: FeeTokenSymbol; tokenAddress: string; tokenDecimals: number;
      amountAtomic: string; escrowAddress: string; proposalIdHash: string; expiresAtMs: number;
    };
  }>("/api/markets/paid-submissions/intent", {
    method: "POST",
    body: JSON.stringify({ proposal, quoteId: quote.quoteId, address }),
  });

  if (!isExpectedFeePayment(intent.payment) ||
      intent.payment.tokenAddress.toLowerCase() !== quote.tokenAddress.toLowerCase() ||
      !/^0x[0-9a-fA-F]{40}$/.test(intent.payment.escrowAddress) ||
      !/^0x[0-9a-fA-F]{64}$/.test(intent.payment.proposalIdHash)) {
    throw new Error(`The payment intent does not match the 10 ${NETWORK.feeToken.symbol} escrow policy.`);
  }
  const tokenAddress = getAddress(intent.payment.tokenAddress);
  const escrowAddress = getAddress(intent.payment.escrowAddress);
  // The wallet approves and pays this address, so it must be the escrow built into the site, not whatever the API sent.
  if (NETWORK.proposalEscrowAddress && escrowAddress.toLowerCase() !== NETWORK.proposalEscrowAddress.toLowerCase()) {
    throw new Error("The payment address from the server does not match this site's proposal escrow. Nothing was sent.");
  }
  const amount = BigInt(intent.payment.amountAtomic);

  const currentChainValue = await provider.request({ method: "eth_chainId" });
  const currentChainId = typeof currentChainValue === "string" ? Number.parseInt(currentChainValue, 16) : Number.NaN;
  const currentAccounts = await provider.request({ method: "eth_accounts" });
  if (currentChainId !== NETWORK.chainId || !Array.isArray(currentAccounts) ||
      !currentAccounts.some((account) => typeof account === "string" && account.toLowerCase() === address.toLowerCase())) {
    throw new Error(`Wallet account or network changed. Reconnect to the proposal wallet on ${NETWORK.chainName} and try again.`);
  }

  // Insufficient funds: say so plainly before the wallet opens (owner's rule, 7 Dec 2026).
  const balanceHex = await provider.request({
    method: "eth_call",
    params: [{ to: tokenAddress, data: encodeFunctionData({ abi: feeTokenBalanceAbi, functionName: "balanceOf", args: [getAddress(address)] }) }, "latest"],
  }).catch(() => null);
  if (typeof balanceHex === "string" && /^0x[0-9a-fA-F]+$/.test(balanceHex)) {
    const have = BigInt(balanceHex);
    if (have < amount) {
      const decimals = NETWORK.feeToken.decimals ?? 6;
      throw new Error(insufficientFundsMessage({ need: formatUnits(amount, decimals), have: formatUnits(have, decimals) }));
    }
  }

  const approvalData = encodeFunctionData({
    abi: feeTokenApprovalAbi, functionName: "approve", args: [escrowAddress, amount],
  });
  const approvalHash = await provider.request({
    method: "eth_sendTransaction",
    params: [{ from: address, to: tokenAddress, data: approvalData, value: "0x0" }],
  });
  if (typeof approvalHash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(approvalHash)) {
    throw new Error(`Wallet did not return a valid ${NETWORK.feeToken.symbol} approval transaction hash.`);
  }
  await waitForConfirmedWalletTransaction(provider, approvalHash);

  const escrowData = encodeFunctionData({
    abi: proposalEscrowAbi, functionName: "submitProposalFee",
    args: [intent.payment.proposalIdHash as `0x${string}`],
  });
  const escrowHash = await provider.request({
    method: "eth_sendTransaction",
    params: [{ from: address, to: escrowAddress, data: escrowData, value: "0x0" }],
  });
  if (typeof escrowHash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(escrowHash)) {
    throw new Error("Wallet did not return a valid escrow payment transaction hash.");
  }
  await waitForConfirmedWalletTransaction(provider, escrowHash);

  await request<{ status: string; message: string }>("/api/markets/paid-submissions/verify-payment", {
    method: "POST",
    body: JSON.stringify({
      submissionId: intent.submissionId, transactionHash: escrowHash, address,
    }),
  });

  return {
    message: `10 ${NETWORK.feeToken.symbol} secured in escrow. Your proposal is pending admin review; the fee will reach Treasury only if approved.`,
    proposal: {
      ...proposal, id: intent.proposal.id, status: "PENDING_APPROVAL" as const,
      submittedAt: intent.proposal.submittedAt,
    } satisfies StoredMarketProposal,
  };
}


export async function decideManualMarketProposal(
  id: string,
  address: string,
  status: "APPROVED" | "REJECTED",
  signMessage: (message: string) => Promise<string>,
) {
  await ensureWalletSession(address, signMessage);
  const context = await request<{
    requiresEscrow: boolean;
    escrowAddress?: string;
    proposalIdHash?: string;
    /** The key the decision takes: the proposal ID's hash on the live escrow, paymentKey(payer, id) on escrow V2. */
    paymentKey?: string;
  }>(`/api/markets/admin/proposals/${encodeURIComponent(id)}/escrow-context/session`, {
    method: "POST",
    body: JSON.stringify({ address }),
  });

  let transactionHash: string | undefined;
  if (context.requiresEscrow) {
    const provider = (window as Window & { ethereum?: InjectedWalletProvider }).ethereum;
    if (!provider || !context.escrowAddress || !context.proposalIdHash) {
      throw new Error("The proposal escrow context or connected wallet is unavailable.");
    }
    if (NETWORK.proposalEscrowAddress && context.escrowAddress.toLowerCase() !== NETWORK.proposalEscrowAddress.toLowerCase()) {
      throw new Error("The escrow address from the server does not match this site's proposal escrow. Nothing was sent.");
    }
    const chainValue = await provider.request({ method: "eth_chainId" });
    const chainId = typeof chainValue === "string" ? Number.parseInt(chainValue, 16) : Number.NaN;
    const accounts = await provider.request({ method: "eth_accounts" });
    if (chainId !== NETWORK.chainId || !Array.isArray(accounts) ||
        !accounts.some((account) => typeof account === "string" && account.toLowerCase() === address.toLowerCase())) {
      throw new Error(`Connect the authorised reviewer wallet on ${NETWORK.label}.`);
    }
    const data = encodeFunctionData({
      abi: proposalEscrowAbi,
      functionName: status === "APPROVED" ? "approveAndRelease" : "rejectAndRefund",
      args: [(context.paymentKey ?? context.proposalIdHash) as `0x${string}`],
    });
    const hash = await provider.request({
      method: "eth_sendTransaction",
      params: [{ from: address, to: getAddress(context.escrowAddress), data, value: "0x0" }],
    });
    if (typeof hash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(hash)) {
      throw new Error("Wallet did not return a valid escrow decision transaction hash.");
    }
    transactionHash = hash;
    await waitForConfirmedWalletTransaction(provider, hash);
  }

  return request<{ message: string; proposal: StoredMarketProposal }>(
    `/api/markets/admin/proposals/${encodeURIComponent(id)}/decision/session`,
    {
      method: "POST",
      body: JSON.stringify({ address, status, ...(transactionHash ? { transactionHash } : {}) }),
    },
  );
}

/**
 * Review workflow: a reviewer (owner or market maker) sends a pending proposal back with a written reason.
 * A paid proposal's fee stays in escrow while the proposer makes changes.
 */
export async function requestProposalChanges(
  id: string,
  address: string,
  note: string,
  signMessage: (message: string) => Promise<string>,
) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ message: string; proposal: StoredMarketProposal }>(
    `/api/proposal-review/${encodeURIComponent(id)}/request-changes`,
    { method: "POST", body: JSON.stringify({ address, note }) },
  );
}

/** Attach the reviewer's reason to a rejection so the proposer can see why. */
export async function saveProposalReviewNote(
  id: string,
  address: string,
  note: string,
  signMessage: (message: string) => Promise<string>,
) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ message: string; proposal: StoredMarketProposal }>(
    `/api/proposal-review/${encodeURIComponent(id)}/note`,
    { method: "POST", body: JSON.stringify({ address, note }) },
  );
}

// Proposals this browser loaded from "My proposals" that are waiting for the proposer's changes.
// Editing one of these goes through the time-limited resubmit route instead of the normal edit route.
const awaitingChangesIds = new Set<string>();

export async function updateMarketProposal(
  id: string,
  proposal: MarketProposalInput,
  address: string,
  signMessage: (message: string) => Promise<string>,
) {
  await ensureWalletSession(address, signMessage);
  if (awaitingChangesIds.has(id)) {
    return requestWithServerMessage<{
      message: string;
      proposal: StoredMarketProposal;
    }>(`/api/proposal-review/${encodeURIComponent(id)}/resubmit`, {
      method: "PUT",
      body: JSON.stringify({ proposal, address }),
    });
  }
  return request<{
    message: string;
    proposal: StoredMarketProposal;
  }>(`/api/markets/proposals/${encodeURIComponent(id)}/session`, {
    method: "PUT",
    body: JSON.stringify({ proposal, address }),
  });
}

export async function listPublishedMarkets(chainId?: number, options: { includeFinished?: boolean } = {}) {
  // The server leaves out finished markets a week after they close unless ?include=finished asks for all of them.
  const params = new URLSearchParams();
  if (chainId) params.set("chainId", String(chainId));
  if (options.includeFinished) params.set("include", "finished");
  const query = params.toString();
  return request<{
    markets: StoredMarketProposal[];
    count: number;
  // The server picks the chain from ?chainId= (it never read the X-Chain-ID header on this route), so BNB Smart Chain
  // and Base wallets were sent Asset Chain's list, which the site then filtered down to nothing.
  }>(query ? `/api/markets/public?${query}` : "/api/markets/public", chainId ? { headers: { "X-Chain-ID": String(chainId) } } : {});
}

/** Milestone 3: today's headline market (owner's pin today, otherwise picked by importance). */
export async function getMarketOfTheDay() {
  return request<{ market: { id: string; question: string; reason: string; seed: number } | null }>("/api/markets/market-of-the-day");
}

/** Milestone 3 market page: the crowd's YES share over the last 14 days. */
export async function getOddsHistory(onchainMarketId: string) {
  return request<{ points: Array<{ at: string; probabilityYes: number | null }> }>(
    `/api/markets/onchain/${encodeURIComponent(onchainMarketId)}/odds-history`,
  );
}

export async function getMyProposals(address: string) {
  const result = await request<{
    proposals: StoredMarketProposal[];
    count: number;
  }>("/api/markets/proposals/mine/session", {
    method: "POST",
    body: JSON.stringify({ address }),
  });
  awaitingChangesIds.clear();
  for (const proposal of result.proposals ?? []) {
    if (proposal.status === "CHANGES_REQUESTED") awaitingChangesIds.add(proposal.id);
  }
  return result;
}


export type GeneratedMarketCandidate = {
  id: string;
  templateId: string;
  category: MarketProposalInput["category"];
  proposal: MarketProposalInput;
  status: "PENDING_REVIEW" | "DISMISSED" | "PROMOTED";
  createdAt: string;
};

export async function listGeneratedMarketCandidates(address: string) {
  return request<{ candidates: GeneratedMarketCandidate[]; count: number }>(
    "/api/market-candidates/admin/list/session",
    { method: "POST", body: JSON.stringify({ address, limit: 100 }) },
  );
}

export async function decideGeneratedMarketCandidate(
  candidateId: string,
  address: string,
  decision: "DISMISSED" | "PROMOTED",
) {
  return request<{
    message: string;
    decision: "DISMISSED" | "PROMOTED";
    proposal?: StoredMarketProposal;
  }>(`/api/market-candidates/admin/${encodeURIComponent(candidateId)}/decision/session`, {
    method: "POST",
    body: JSON.stringify({ address, decision }),
  });
}

export type WalletRole =
  | "OWNER"
  | "VALIDATOR_1"
  | "VALIDATOR_2"
  | "VALIDATOR_3"
  | "VALIDATOR_4"
  | "VALIDATOR_5"
  | "MARKET_CREATOR"
  | "REGIONAL_CREATOR"
  | "USER";

export type WalletRoleResponse = {
  address: string;
  role: WalletRole;
  isOwner: boolean;
  humanValidator: boolean;
  validatorNumber: 1 | 2 | 3 | 4 | 5 | null;
  permissions: {
    createMarketProposal: boolean;
    /** Regional creators: free Regional proposals, pre-checked by the bot and approved by the owner. */
    createRegionalProposal?: boolean;
    viewOwnProposals: boolean;
    reviewAllProposals: boolean;
    approveOrRejectProposals: boolean;
    isHumanValidator: boolean;
    validatorNumber: 1 | 2 | 3 | 4 | 5 | null;
  };
};

export async function getPublicWalletRole(address: string) {
  return request<WalletRoleResponse>("/api/markets/auth/role/public", {
    method: "POST",
    body: JSON.stringify({ address }),
  });
}


export type ReferralLeaderboardEntry = {
  rank: number;
  wallet: string;
  /** Shown in place of the address once the wallet has set one. */
  username?: string | null;
  referrals: number;
  referralPoints: number;
};

export type PointsLeaderboardEntry = {
  rank: number;
  wallet: string;
  /** Shown in place of the address once the wallet has set one. */
  username?: string | null;
  points: number;
};

export type TotalLeaderboardEntry = {
  rank: number;
  wallet: string;
  /** Shown in place of the address once the wallet has set one. */
  username?: string | null;
  referrals: number;
  referralPoints: number;
  activityPoints: number;
  totalPoints: number;
};

export async function createReferralCode(address: string) {
  return request<{ code: string }>("/api/referrals/code/session", {
    method: "POST",
    body: JSON.stringify({ address }),
  });
}

export type PersonalReferralStats = {
  address: string;
  code: string | null;
  username?: string | null;
  referredBy?: { username: string | null; code: string | null; wallet: string } | null;
  canAddReferrer?: boolean;
  addReferrerUntil?: string | null;
  addReferrerClosedReason?: string | null;
  verifiedReferrals: number;
  pendingReferrals: number;
  flaggedReferrals: number;
  referralPoints: number;
  totalPoints: number;
  leaderboardRank: number | null;
  rewardsEarned: number | null;
  rewardsAvailable: boolean;
};

export async function getPersonalReferralStats(address: string) {
  return request<PersonalReferralStats>("/api/referrals/me/session?address=" + encodeURIComponent(address));
}

export async function getReferralLeaderboard() {
  return request<{
    period: "ALL_TIME";
    leaderboard: ReferralLeaderboardEntry[];
  }>("/api/referrals/referral-leaderboard");
}

export async function getPointsLeaderboard(season?: "current") {
  return request<{
    period: "ALL_TIME" | "SEASON";
    season?: string | null;
    leaderboard: PointsLeaderboardEntry[];
  }>(`/api/referrals/points-leaderboard${season ? `?season=${season}` : ""}`);
}

/** The Leaderboard page (owner, 22 Dec 2026): points this week, this season or all time, optionally on one category's markets. */
export type BoardPeriod = "week" | "season" | "all";
/** All, Referral (referral points) and On-chain (every other point), owner 22 Dec 2026. */
export type BoardCategory = "all" | "referral" | "onchain";
export type PointsBoardRow = {
  rank: number;
  wallet: string;
  username?: string | null;
  /** Points in the chosen period. */
  total: number;
  /** Points over the last 7 days. */
  lastWeek: number;
  /** Places moved since a week ago: positive is up, null when it had no points then. */
  move: number | null;
};
export type PointsBoard = { period: BoardPeriod; category: BoardCategory; weekStartsAt: string | null; leaderboard: PointsBoardRow[]; you: PointsBoardRow | null };

export async function getPointsBoard(period: BoardPeriod, category: BoardCategory, wallet?: string) {
  const params = new URLSearchParams({ period, category });
  if (wallet) params.set("wallet", wallet);
  return request<PointsBoard>(`/api/referrals/points-board?${params.toString()}`);
}

export async function getTotalLeaderboard() {
  return request<{
    period: "ALL_TIME";
    leaderboard: TotalLeaderboardEntry[];
  }>("/api/referrals/total-leaderboard");
}

/** A wallet's username and referral code, and whether it still has to pass the setup page (owner, 21 Dec 2026). */
export type WalletProfile = {
  address: string;
  needsSetup: boolean;
  username: string | null;
  referralCode: string | null;
  teamWallet: boolean;
  joinedAt: string | null;
  usernameChangeAvailableAt: string | null;
  referrerSet: boolean;
  canAddReferrer: boolean;
  addReferrerUntil: string | null;
  adultConfirmationNeeded: boolean;
};

export async function getWalletProfile(address: string) {
  return request<WalletProfile>("/api/profiles/" + encodeURIComponent(address));
}

export type NameCheck = { ok: boolean; error?: string; username?: string };

/** Live check while typing on the setup page: is the username, code or referrer's code usable? */
export async function checkProfileNames(input: { address: string; username?: string; code?: string; referrer?: string }) {
  const params = new URLSearchParams({ address: input.address });
  if (input.username !== undefined) params.set("username", input.username);
  if (input.code !== undefined) params.set("code", input.code);
  if (input.referrer !== undefined) params.set("referrer", input.referrer);
  return request<{ username?: NameCheck; code?: NameCheck; referrer?: NameCheck }>("/api/profiles/check?" + params.toString());
}

export type ProfileSetupResult =
  | { ok: true; profile: WalletProfile; referralNote: string | null }
  | { ok: false; field: "username" | "code" | "referrer" | "adult" | null; error: string; status: number };

/** Saves the setup page. Errors come back with the field they belong to, so the page can show them in place. */
export async function saveProfileSetup(input: {
  address: string; username: string; referralCode: string | null; referrerCode: string | null; adultConfirmed: boolean;
}): Promise<ProfileSetupResult> {
  const activeSession = getStoredWalletSession();
  const options: RequestInit = { method: "POST", body: JSON.stringify(input) };
  const response = await fetch(`${API_BASE_URL}/api/profiles/setup/session`, {
    ...options,
    headers: {
      ...jsonBodyHeader(options),
      ...(activeSession && activeSession.expiresAt > Date.now() ? { Authorization: `Bearer ${activeSession.token}` } : {}),
    },
  });
  const data = await response.json().catch(() => null) as
    { profile?: WalletProfile; referralNote?: string | null; field?: string; error?: string } | null;
  if (response.status === 401 && activeSession && isExpiredWalletSessionResponse(data)) clearWalletSession();
  if (response.ok && data?.profile) return { ok: true, profile: data.profile, referralNote: data.referralNote ?? null };
  // Already set up (another tab, or a double tap): treat as saved.
  if (response.status === 409 && data?.profile) return { ok: true, profile: data.profile, referralNote: null };
  const field = data?.field === "username" || data?.field === "code" || data?.field === "referrer" || data?.field === "adult" ? data.field : null;
  return { ok: false, field, error: compactErrorMessage(data?.error, `Saving failed (${response.status}). Try again.`), status: response.status };
}

/** Change the username (once every 30 days). */
export async function changeWalletUsername(address: string, username: string) {
  return request<{ profile: WalletProfile }>("/api/profiles/username/session", {
    method: "POST",
    body: JSON.stringify({ address, username }),
  });
}

export async function attributeReferral(address: string, referralCode: string) {
  return request<{
    status: string;
    message: string;
    reviewFlagged?: boolean;
  }>("/api/referrals/attribute", {
    method: "POST",
    body: JSON.stringify({ address, referralCode }),
  });
}



export type ValidatorSourceLink = {
  marketId: string;
  managerAddress: string;
  validatorAddress: string;
  outcome: number;
  sourceUrl: string;
  transactionHash: string;
  recordedAt: string;
};

export async function recordValidatorSourceLink(input: {
  chainId: number;
  address: string;
  marketId: string;
  managerAddress: string;
  outcome: number;
  sourceUrl: string;
  transactionHash: string;
  /** Official-figure markets: the number read on the publisher's page (Verified African Indicators). */
  figure?: number;
  signMessage: (message: string) => Promise<string>;
}) {
  await ensureWalletSession(input.address, input.signMessage);
  return request<{ link: ValidatorSourceLink }>("/api/validator-evidence", {
    method: "POST",
    body: JSON.stringify({
      chainId: input.chainId,
      address: input.address,
      marketId: input.marketId,
      managerAddress: input.managerAddress,
      outcome: input.outcome,
      sourceUrl: input.sourceUrl,
      transactionHash: input.transactionHash,
      ...(input.figure !== undefined && Number.isFinite(input.figure) ? { figure: input.figure } : {}),
    }),
  });
}

export async function getValidatorSourceLinks(marketId: string, managerAddress: string, chainId: number) {
  return request<{ links: ValidatorSourceLink[] }>(
    `/api/validator-evidence/${encodeURIComponent(marketId)}?managerAddress=${encodeURIComponent(managerAddress)}&chainId=${chainId}`,
  );
}



export type MarketResolutionVerification = {
  provider: string;
  sourceUrl: string;
  retrievedAt: string;
  metric: string;
  observedValue: number;
  comparison: "ABOVE" | "AT_LEAST" | "BELOW" | "EQUALS";
  targetValue: number;
  proposedOutcome: "YES" | "NO";
  evidenceHash: string;
  contentHash: string;
  /** The exact text the evidence fingerprint is the hash of (empty for older records). */
  evidencePayload?: string;
  recommendationStatus: string;
  preparedAt: string;
  validatorCount: number;
  validatorThreshold: number;
  validatorConsensus: { yes: number; no: number; invalid: number };
  validators: Array<{
    validatorAddress: string;
    outcome: number;
    sourceUrl: string;
    transactionHash: string;
    recordedAt: string;
  }>;
  finalizationTransaction: { hash: string; recordedAt: string } | null;
  payoutTransactions: Array<{ hash: string; recordedAt: string }>;
  settlementStatus: string;
  explorerBaseUrl: string;
};

/**
 * The API result for one market. Market numbers restart at 1 on every new market contract, so the contract the app
 * reads is sent too; otherwise an old contract's market with the same number could be returned.
 */

export async function getMarketResolutionVerification(marketId: string, managerAddress: string | null = NETWORK.marketManagerAddress, chainId = NETWORK.chainId) {
  const params = new URLSearchParams();
  if (managerAddress && /^0x[0-9a-fA-F]{40}$/.test(managerAddress)) params.set("manager", managerAddress);
  params.set("chainId", String(chainId));
  const query = `?${params.toString()}`;
  // expectedResultBy: when the bot is due to prepare the API result (only sent while there is none yet).
  return request<{ verification: MarketResolutionVerification | null; expectedResultBy?: string | null }>(
    `/api/markets/public/${encodeURIComponent(marketId)}/verification${query}`,
  );
}

export type ProviderEvidenceReview = {
  validatorAddress: string;
  decision: "ACCEPTED" | "REJECTED";
  note: string | null;
  reviewedAt: string;
};

export type ProviderMarketEvidence = {
  id: string;
  proposalId: string;
  question?: string;
  category?: string;
  provider: string;
  sourceUrl: string;
  retrievedAt: string;
  contentHash: string;
  rawData: unknown;
  metric: string;
  normalizedValue: unknown;
  verificationStatus: "UNREVIEWED" | "ACCEPTED" | "REJECTED" | "STALE";
  acceptedReviews: number;
  rejectedReviews: number;
  myDecision?: "ACCEPTED" | "REJECTED" | null;
  reviews: ProviderEvidenceReview[];
};

export async function collectProviderEvidence(proposalId: string, address: string, signMessage: (message: string) => Promise<string>, confirmRefresh = false) {
  await ensureWalletSession(address, signMessage);
  return request<{ message: string; evidence: ProviderMarketEvidence; inserted: boolean }>(
    `/api/market-evidence/${encodeURIComponent(proposalId)}/collect`,
    { method: "POST", body: JSON.stringify({ address, confirmRefresh }) },
  );
}

export async function listProviderEvidence(proposalId: string, address: string, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<{ evidence: ProviderMarketEvidence[]; count: number }>(
    `/api/market-evidence/${encodeURIComponent(proposalId)}/list`,
    { method: "POST", body: JSON.stringify({ address }) },
  );
}

export async function getProviderEvidenceReviewQueue(address: string, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<{ evidence: ProviderMarketEvidence[]; count: number }>(
    "/api/market-evidence/review-queue",
    { method: "POST", body: JSON.stringify({ address }) },
  );
}

export async function reviewProviderEvidence(input: {
  proposalId: string;
  evidenceId: string;
  address: string;
  decision: "ACCEPTED" | "REJECTED";
  note?: string;
  signMessage: (message: string) => Promise<string>;
}) {
  await ensureWalletSession(input.address, input.signMessage);
  return request<{
    message: string;
    verificationStatus: "UNREVIEWED" | "ACCEPTED" | "REJECTED";
    acceptedReviews: number;
    rejectedReviews: number;
    reviews: ProviderEvidenceReview[];
  }>(
    `/api/market-evidence/${encodeURIComponent(input.proposalId)}/${encodeURIComponent(input.evidenceId)}/review`,
    {
      method: "POST",
      body: JSON.stringify({
        address: input.address,
        decision: input.decision,
        ...(input.note ? { note: input.note } : {}),
      }),
    },
  );
}

// ------------------------------------------------------------- Telegram alerts

/** botListening: the bot read Start messages in the last 2 minutes (missing on older servers). */
export type TelegramStatus = { available: boolean; linked: boolean; botListening?: boolean };

export async function getTelegramStatus(address: string) {
  return request<TelegramStatus>("/api/telegram/status/session", { method: "POST", body: JSON.stringify({ address }) });
}

export async function createTelegramConnectLink(address: string) {
  return requestWithServerMessage<{ link: string; expiresAt: string }>("/api/telegram/link/session", { method: "POST", body: JSON.stringify({ address }) });
}

export async function disconnectTelegram(address: string) {
  return request<{ linked: false }>("/api/telegram/unlink/session", { method: "POST", body: JSON.stringify({ address }) });
}

/**
 * Stores a share card on the server (signed-in wallets only) and returns its own page: a link that downloads or
 * shares the picture, and that shows the card as its preview when posted. Cards are deleted after 10 days.
 */
export async function uploadShareCard(
  image: Blob,
  input: { marketId: string; kind: "prediction" | "win"; address: string },
  signMessage: (message: string) => Promise<string>,
): Promise<{ id: string; url: string; expiresAt: string }> {
  const session = await ensureWalletSession(input.address, signMessage);
  const query = new URLSearchParams({ marketId: input.marketId, kind: input.kind });
  const response = await fetch(`${API_BASE_URL}/api/share-cards?${query}`, {
    method: "POST",
    headers: { "Content-Type": "image/png", Authorization: `Bearer ${session.token}`, "X-Wallet-Address": input.address },
    body: image,
  });
  const body = await response.json().catch(() => ({})) as { id?: string; url?: string; expiresAt?: string; error?: string };
  if (!response.ok || !body.url || !body.id) throw new Error(body.error || "The card could not be prepared. Try again.");
  return { id: body.id, url: body.url, expiresAt: body.expiresAt ?? "" };
}

// ------------------------------------------------------------------ Responsible play and country check

export type PlaySettings = {
  dailyLimit: number | null;
  pendingLimit: { value: number | null; from: string } | null;
  coolOffUntil: string | null;
  excludedUntil: string | null;
};
export type PlayStatus = {
  settings: PlaySettings;
  stakedToday: number | null;
  check: { ok: boolean; remaining?: number | null; reason?: string; until?: string };
  coolOffDays: number[];
  exclusionDays: number[];
  message?: string;
};

export async function getPlayStatus(address: string, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<PlayStatus>("/api/responsible-play/session", { method: "POST", body: JSON.stringify({ address }) });
}

export async function setPlayLimit(address: string, limit: number | null, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<PlayStatus>("/api/responsible-play/limit/session", { method: "POST", body: JSON.stringify({ address, limit }) });
}

export async function startPlayBreak(address: string, kind: "cool-off" | "exclusion", days: number, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<PlayStatus>("/api/responsible-play/break/session", { method: "POST", body: JSON.stringify({ address, kind, days }) });
}

/**
 * Before a stake: may this wallet stake this amount (whole tokens)? Answers yes when the check cannot be made, so a
 * backend hiccup never blocks staking.
 */
export async function stakeAllowedByPlaySettings(address: string, amount: number): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/responsible-play/check`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address, amount }),
    });
    if (!response.ok) return true;
    const data = await response.json().catch(() => null) as { allowed?: boolean } | null;
    return data?.allowed !== false;
  } catch {
    return true;
  }
}

/** Whether the site is offered in the visitor's country. Unknown means yes. */
export async function siteBlockedHere(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/geo`, { headers: { Accept: "application/json" } });
    if (!response.ok) return false;
    const data = await response.json().catch(() => null) as { blocked?: boolean } | null;
    return data?.blocked === true;
  } catch {
    return false;
  }
}

/** Points v2: one wallet's points (all-time, this season, tier, booster, by activity). */
export type PointsSummary = {
  wallet: string; allTime: number; season: string; seasonPoints: number;
  tier: string | null; nextTier: string | null; pointsToNext: number | null;
  byType: Record<string, number>; boosted: boolean | null; dailyCap: number;
  /** Owner, validator, market creator or Support admin wallet: never earns points. */
  teamWallet?: boolean;
  tiers: Array<{ name: string; min: number }>;
};

export async function getPointsSummary(address: string) {
  return request<PointsSummary>(`/api/referrals/points/${address}`);
}

/** Owner only: add or remove points for a wallet, with a reason. */
export async function adjustWalletPoints(address: string, signMessage: (message: string) => Promise<string>, input: { wallet: string; points: number; reason: string }) {
  await ensureWalletSession(address, signMessage);
  return request<{ ok: true; summary: Omit<PointsSummary, "dailyCap" | "tiers"> }>("/api/referrals/points/adjust/session", {
    method: "POST", body: JSON.stringify({ address, ...input }),
  });
}

/** Public: wallets the owner made ambassadors, for the Ambassador tag on the leaderboards. */
export async function getAmbassadorWallets() {
  return request<{ wallets: string[] }>("/api/ambassadors");
}

export type AmbassadorRow = {
  wallet: string; label: string; addedAt: string;
  verifiedReferrals: number; verifiedThisMonth: number; pendingReferrals: number; flaggedReferrals: number;
  activeReferred: number; referralPoints: number; seasonPoints: number; boostPoints: number;
};
export type ReferredUser = { wallet: string; status: string; joinedAt: string; verifiedAt: string | null; lastPredictionAt: string | null; active: boolean };

/** Owner: every ambassador with their referrals, and the points boost (0 = off). */
export async function getAmbassadorAdmin(address: string, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<{ ambassadors: AmbassadorRow[]; boostPercent: number; boostSetAt: string | null }>("/api/ambassadors/admin/session", {
    method: "POST", body: JSON.stringify({ address }),
  });
}

/** Owner: the wallets one ambassador brought. */
export async function getAmbassadorReferred(address: string, signMessage: (message: string) => Promise<string>, wallet: string) {
  await ensureWalletSession(address, signMessage);
  return request<{ wallet: string; referred: ReferredUser[] }>("/api/ambassadors/admin/referred/session", {
    method: "POST", body: JSON.stringify({ address, wallet }),
  });
}

export async function addAmbassador(address: string, signMessage: (message: string) => Promise<string>, input: { wallet: string; label: string }) {
  await ensureWalletSession(address, signMessage);
  return request<{ ok: true }>("/api/ambassadors/admin/add/session", { method: "POST", body: JSON.stringify({ address, ...input }) });
}

export async function removeAmbassador(address: string, signMessage: (message: string) => Promise<string>, wallet: string) {
  await ensureWalletSession(address, signMessage);
  return request<{ ok: true }>("/api/ambassadors/admin/remove/session", { method: "POST", body: JSON.stringify({ address, wallet }) });
}

export async function setAmbassadorBoost(address: string, signMessage: (message: string) => Promise<string>, percent: number) {
  await ensureWalletSession(address, signMessage);
  return request<{ boostPercent: number }>("/api/ambassadors/admin/boost/session", { method: "POST", body: JSON.stringify({ address, percent }) });
}

/** Milestone 4 track record: one validator's latest vote on a settled market. */
export type TrackRecordVote = { seat: number | null; wallet: string; outcome: "YES" | "NO" | "INVALID" | "UNRESOLVED"; txHash: string };
export type TrackRecordMarket = {
  managerAddress: string; marketId: string; question: string; category: string;
  outcome: "YES" | "NO" | "INVALID" | "UNRESOLVED"; settledAt: string; closesAt: string | null; txHash: string;
  yesStake: string; noStake: string; wallets: number; favourite: "YES" | "NO" | null; crowdRight: boolean | null;
  votes: TrackRecordVote[]; decidedBy: string | null; disputed: boolean; disputeChangedResult: boolean | null;
};
export type TrackRecord = {
  summary: {
    settled: number; scored: number; crowdRight: number; crowdRightPercent: number | null;
    byCategory: Array<{ category: string; scored: number; crowdRight: number; percent: number | null }>;
    disputes: number; disputesChanged: number; averageSettleSeconds: number | null;
  };
  markets: TrackRecordMarket[];
};

/** Every settled market, the crowd's score, votes and disputes (public). */
export async function getTrackRecord(filter: { category?: string; month?: string; disputedOnly?: boolean } = {}) {
  const params = new URLSearchParams();
  if (filter.category) params.set("category", filter.category);
  if (filter.month) params.set("month", filter.month);
  if (filter.disputedOnly) params.set("disputes", "1");
  const query = params.toString();
  return request<TrackRecord>(`/api/markets/track-record${query ? `?${query}` : ""}`);
}

/** Milestone 4 public status page. */
export type PublicStatus = {
  network: string; checkedAt: string;
  server: { ok: boolean; upSince?: string; uptimeSeconds?: number; database: boolean };
  bot: { ok: boolean | null; lastActivityAt?: string | null; jobs: Array<{ job: string; ok: boolean; lastSuccessAt: string | null; late: boolean }> };
  chain: { indexerUpdatedAt?: string | null; lastSettledAt?: string | null; lastSettledTx?: string | null; lastVoteAt?: string | null; lastVoteTx?: string | null };
};
export async function getPublicStatus() {
  return request<PublicStatus>("/api/health/status");
}

/** Milestone 4 validator profiles. */
export type ValidatorProfile = {
  seat: number; wallet: string; votes: number; decidedSinceJoined: number; participationPercent: number | null;
  agreed: number; agreementPercent: number | null; medianMinutesToVote: number | null; lastVoteAt: string | null;
};
export async function getValidatorProfiles() {
  return request<{ validators: ValidatorProfile[]; updatedAt: string }>("/api/markets/validator-profiles");
}

/** Milestone 4 treasury and fees. Amounts are in the fee token's smallest unit. */
export type FeeTotals = { trading: string; settlementToValidators: string; settlementToTreasury: string; toTreasury: string; total: string; markets: number };
export type TreasuryReport = {
  manager: string | null; treasury: string | null; validatorRewardPool: string | null;
  tradingFeePercent: number; settlementFeePercent: number | null;
  allTime: FeeTotals; last30Days: FeeTotals;
  recent: Array<{ marketId: string; kind: "TRADING" | "SETTLEMENT"; toTreasury: string; toValidators: string; at: string; txHash: string }>;
  scannedToBlock: string | null; upToDate: boolean;
};
/** Public: the fee rules and the contract, treasury and pool addresses (no amounts). */
export type FeeRules = Pick<TreasuryReport, "manager" | "treasury" | "validatorRewardPool" | "tradingFeePercent" | "settlementFeePercent">;
export async function getFeeRules() {
  return request<FeeRules>("/api/markets/treasury");
}

// ---------------------------------------------------------------- Milestone 5 (engagement)

export type WatchItem = { marketId: string; question: string; closesAt: string; yesPercent: number; followedAtYesPercent: number | null; people: number; outcome: number | null };
export type MarketComment = { id: string; wallet: string; body: string; createdAt: string; team: boolean };
export type ModerationComment = { id: string; marketId: string; question: string; wallet: string; body: string; createdAt: string; hidden: boolean; hiddenBy: string | null; reports: number };
export type WalletStats = {
  wallet: string; predictions: number; settled: number; wins: number; winRate: number | null; currentStreak: number; bestStreak: number;
  bestCalls: Array<{ marketId: string; question: string; side: "YES" | "NO"; crowdWithYou: number }>;
  categories: Array<{ category: string; settled: number; wins: number }>;
  /** Each settled result with its market, so My stats can use the Home categories (newer API only). */
  results?: Array<{ marketId: string; won: boolean; market: StatsResultMarket | null }>;
  badges: Array<{ id: string; label: string; detail: string }>;
  practice: { balance: number; picks: number; settled: number; wins: number };
};
export type StatsResultMarket = {
  question: string; description: string | null; category: string; closesAt: string | null; sport: string | null; origin: string | null;
  resolutionRule: { sourceId?: string | null; metric?: string | null; query?: Record<string, unknown> | null; refundIfUnchanged?: boolean | null } | null;
  /** Counted as Community on the site: proposed by people, with a picture or decided by validators. */
  community: boolean;
};
export type PredictorRow = { rank: number; wallet: string; wins: number; settled: number; winRate: number; username?: string | null };
export type PredictorBoard = { period: "week" | "all"; week: string; weekEndsAt: string; category: string | null; minimumSettled: number; leaderboard: PredictorRow[] };
export type Competition = {
  week: string; endsAt: string; prizes: string | null; sponsor: string | null; top: PredictorRow[];
  /** Deep audit D3: ranked by win rate with a minimum number of settled predictions; the owner approves winners. */
  rankedBy?: "win rate"; minimumSettled?: number; ownerApproves?: boolean;
};
export type CompetitionFlag = { other: string; opposite: number; shared: number };
export type CompetitionReview = {
  week: string; minimumSettled: number; prizes: string | null;
  top: Array<PredictorRow & { flags: CompetitionFlag[] }>;
  approval: { winners: string[]; approvedBy: string | null; approvedAt: string | null } | null;
};
export type PracticeSummary = {
  balance: number; picks: number; settled: number; wins: number; canTopUp: boolean;
  recent: Array<{ marketId: string; question: string; side: "YES" | "NO"; amount: number; oddsPercent: number; outcome: number | null; payout: number | null; createdAt: string }>;
};
type Sign = (message: string) => Promise<string>;

export async function getWatchlist(address: string, signMessage: Sign, options: { allowWithoutTap?: boolean } = {}) {
  await ensureWalletSession(address, signMessage, () => true, options);
  return request<{ watchlist: WatchItem[] }>("/api/engagement/watchlist/session", { method: "POST", body: JSON.stringify({ address }) });
}
export async function setWatching(address: string, marketId: string, watch: boolean, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return request<{ ok: true }>("/api/engagement/watchlist/toggle/session", { method: "POST", body: JSON.stringify({ address, marketId, watch }) });
}
export async function getComments(marketId: string) {
  return request<{ comments: MarketComment[] }>(`/api/engagement/comments/${encodeURIComponent(marketId)}`);
}
export async function postComment(address: string, marketId: string, body: string, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ id: string }>("/api/engagement/comments/session", { method: "POST", body: JSON.stringify({ address, marketId, body }) });
}
/** Match cards (owner, 26 Dec 2026): each card has its own comments, under its on-chain card number. */
export async function getCardComments(cardId: string) {
  return request<{ comments: MarketComment[] }>(`/api/engagement/comments/card/${encodeURIComponent(cardId)}`);
}
export async function postCardComment(address: string, cardId: string, body: string, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ id: string }>("/api/engagement/comments/session", { method: "POST", body: JSON.stringify({ address, cardId, body }) });
}
export async function reportMarketComment(address: string, commentId: string, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return request<{ ok: true }>(`/api/engagement/comments/${commentId}/report/session`, { method: "POST", body: JSON.stringify({ address }) });
}
export async function hideMarketComment(address: string, commentId: string, hidden: boolean, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return request<{ ok: true }>(`/api/engagement/comments/${commentId}/hide/session`, { method: "POST", body: JSON.stringify({ address, hidden }) });
}
export async function getModerationQueue(address: string, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return request<{ comments: ModerationComment[] }>("/api/engagement/moderation/session", { method: "POST", body: JSON.stringify({ address }) });
}
export type WalletNotification = {
  key: string; kind: "paid" | "refunded" | "result" | "points"; at: string; chainId: number;
  marketId: string | null; question: string | null; amount: string | null; outcome: "YES" | "NO" | null;
  points: number | null; pointsFor: string | null;
  /** Refunds only: why the market was refunded (absent from older servers, null when unknown). */
  refundReason?: "one_sided" | "invalid" | "cancelled" | "timed_out" | null;
};
/** The bell: results, winnings and refunds paid into the wallet, and points earned (public data, no signature). */
/** The owner's announcements, newest first: the notification bell's Announcements tab (22 Dec 2026). */
export type SiteAnnouncement = { id: number; title: string; body: string; createdAt: string };
export async function getAnnouncements() {
  return request<{ announcements: SiteAnnouncement[] }>("/api/markets/public/announcements");
}
export async function postAnnouncement(address: string, title: string, body: string, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ announcement: SiteAnnouncement }>("/api/markets/admin/announcements/session", { method: "POST", body: JSON.stringify({ address, title, body }) });
}
export async function removeAnnouncement(address: string, removeId: number, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ ok: true }>("/api/markets/admin/announcements/session", { method: "POST", body: JSON.stringify({ address, removeId }) });
}
/** What the wallet has already seen in the bell, kept by the server (29 Dec 2026; absent from older servers). */
export type WalletNotificationReads = { at: string | null; keys: string[] };
export async function getWalletNotifications(address: string) {
  return request<{ items: WalletNotification[]; seen?: WalletNotificationReads | null }>(`/api/engagement/notifications/${address}`);
}
/** The bell was opened with these items in it. No sign-in, like reading the bell. */
export async function markWalletNotificationsSeen(address: string, keys: string[]) {
  return request<{ seen: WalletNotificationReads }>(`/api/engagement/notifications/${address}/seen`, { method: "POST", body: JSON.stringify({ keys: keys.slice(0, 100) }) });
}
export async function getWalletStats(address: string) {
  return request<WalletStats>(`/api/engagement/stats/${address}`);
}
export async function getPredictorBoard(period: "week" | "all", category?: string) {
  const params = new URLSearchParams({ period });
  if (category) params.set("category", category);
  return request<PredictorBoard>(`/api/engagement/leaderboard?${params.toString()}`);
}
export async function getCompetition() {
  return request<Competition>("/api/engagement/competition");
}
export async function getCompetitionReview(address: string, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<CompetitionReview>("/api/engagement/competition/review/session", { method: "POST", body: JSON.stringify({ address }) });
}
export async function approveCompetitionWinners(address: string, winners: string[], signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ ok: true; week: string; winners: string[]; posted: boolean }>("/api/engagement/competition/approve/session", { method: "POST", body: JSON.stringify({ address, winners }) });
}
export async function setCompetitionPrizes(address: string, input: { prizes: string; sponsor: string; nextWeek: boolean }, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ ok: true }>("/api/engagement/competition/session", { method: "POST", body: JSON.stringify({ address, ...input }) });
}
export async function getPractice(address: string) {
  return request<PracticeSummary>(`/api/engagement/practice/${address}`);
}
export async function placePractice(address: string, marketId: string, yes: boolean, amount: number, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ odds: number; potentialPayout: number }>("/api/engagement/practice/pick/session", { method: "POST", body: JSON.stringify({ address, marketId, yes, amount }) });
}
export async function topUpPractice(address: string, signMessage: Sign) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ balance: number }>("/api/engagement/practice/top-up/session", { method: "POST", body: JSON.stringify({ address }) });
}

/** Regional cards: the latest reading for each Regional market (display only). */
export type RegionalReading = {
  value: number | null; line: number; comparison: string; chance?: number | null; endDate?: string;
  article?: string; versusArticle?: string; versusValue?: number | null; readAt: string;
};
export async function getRegionalReadings(ids: string[]) {
  return request<{ readings: Record<string, RegionalReading> }>(`/api/markets/public/regional-readings?ids=${ids.map(encodeURIComponent).join(",")}`);
}

// ---------------------------------------------------------------- Support Admin page (owner's request, 12 Dec 2026)
// Every call is checked on the server: the Support admin wallet or the owner; closing flags and cases is the owner's.

type Signer = (message: string) => Promise<string>;
export type SupportFlagReason = "BAD_SOURCE" | "UNCLEAR_QUESTION" | "WRONG_DATE" | "WRONG_RESULT" | "OTHER";
export type SupportVerdict = "LOOKS_GOOD" | "NEEDS_WORK";
export type SupportChain = { chainId: number; name: string; default: boolean };
export type SupportAccess = { network: string; owner: boolean; chains: SupportChain[]; flagReasons: SupportFlagReason[]; verdicts: SupportVerdict[] };
export type SupportPosition = { marketId: string; question: string; yes: string; no: string; claimed: boolean; status: string; result: string; canClaimOrRefund: boolean; url: string };
export type SupportWalletLookup = {
  chainId: number; chainName: string; wallet: string; token: string; count: number; positions: SupportPosition[]; note?: string;
  history: Array<{ kind: "Staked" | "Claimed" | "Refunded"; marketId: string; rawAmount: string | null; at: string; txHash: string }> | null;
  historyNote?: string;
};
export type SupportMarketFlag = {
  id: string; chainId: number; marketId: string; question: string | null; reason: SupportFlagReason; note: string;
  flaggedBy: string; status: "OPEN" | "DONE"; ownerNote: string | null; createdAt: string; closedAt: string | null;
};
export type SupportMarketLookup = {
  chainId: number; chainName: string; marketId: string; question: string; closesAt: string; resolvedAt: string | null; evidenceSource: string;
  state: string; summary: string; userCan: string; market: Record<string, unknown> | null; flags: SupportMarketFlag[];
};
export type SupportQuickBet = {
  asset: string; round: string; roundStartsAt: string; side: "UP" | "DOWN"; amount: string | null; state: string;
  claimed: boolean | null; claimable: string | null; refund: boolean; note: string;
};
export type SupportQuickLookup = { network: string; chainId: number; token: string; bets: SupportQuickBet[]; note?: string };
export type SupportPointsLookup = {
  wallet: string;
  points: { allTime: number; seasonPoints: number; season: string; tier: string | null; byType: Record<string, number>; teamWallet: boolean; dailyCap: number };
  referralLink: { link: string | null; code?: string; reason?: string };
  referredBy: { referrer: string; status: string; attributedAt: string; qualifiedAt: string | null } | null;
  referrals: Record<string, number>;
};
export type SupportProposalCheck = { proposalId: string; verdict: SupportVerdict; note: string; checkedBy: string; checkedAt: string };
export type SupportProposal = {
  id: string; question: string; description: string; category: string; closesAt: string; resolvesAt: string;
  resolutionRule: unknown; status: string; submittedAt: string; proposer: string | null; check: SupportProposalCheck | null;
};
export type SupportCase = {
  id: string; userWallet: string; chainId: number | null; marketId: string | null; summary: string; openedBy: string;
  status: "OPEN" | "DONE"; ownerNote: string | null; createdAt: string; closedAt: string | null;
};

async function supportCall<T>(path: string, address: string, signMessage: Signer, body: Record<string, unknown> = {}) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<T>(`/api/support${path}`, { method: "POST", body: JSON.stringify({ address, ...body }) });
}

export const getSupportAccess = (address: string, signMessage: Signer) => supportCall<SupportAccess>("/access/session", address, signMessage);
export const supportLookupWallet = (address: string, signMessage: Signer, wallet: string, chainId?: number) =>
  supportCall<SupportWalletLookup>("/wallet/session", address, signMessage, { wallet, ...(chainId ? { chainId } : {}) });
export const supportLookupMarket = (address: string, signMessage: Signer, marketId: string, chainId?: number) =>
  supportCall<SupportMarketLookup>("/market/session", address, signMessage, { marketId, ...(chainId ? { chainId } : {}) });
export const supportLookupQuickRounds = (address: string, signMessage: Signer, wallet: string) =>
  supportCall<SupportQuickLookup>("/quick-rounds/session", address, signMessage, { wallet });
export const supportLookupPoints = (address: string, signMessage: Signer, wallet: string) =>
  supportCall<SupportPointsLookup>("/points/session", address, signMessage, { wallet });
export const supportFlagMarket = (address: string, signMessage: Signer, input: { marketId: string; chainId?: number; reason: SupportFlagReason; note: string }) =>
  supportCall<{ message: string; flag: SupportMarketFlag }>("/flags/session", address, signMessage, input);
export const supportListFlags = (address: string, signMessage: Signer) => supportCall<{ flags: SupportMarketFlag[] }>("/flags/list/session", address, signMessage);
export const supportCloseFlag = (address: string, signMessage: Signer, id: string, note?: string) =>
  supportCall<{ message: string }>(`/flags/${encodeURIComponent(id)}/close/session`, address, signMessage, note ? { note } : {});
export const supportListProposals = (address: string, signMessage: Signer) => supportCall<{ proposals: SupportProposal[] }>("/proposals/session", address, signMessage);
export const supportPrecheckProposal = (address: string, signMessage: Signer, id: string, verdict: SupportVerdict, note: string) =>
  supportCall<{ message: string; check: SupportProposalCheck }>(`/proposals/${encodeURIComponent(id)}/precheck/session`, address, signMessage, { verdict, note });
export const supportOpenCase = (address: string, signMessage: Signer, input: { wallet: string; marketId?: string; chainId?: number; summary: string }) =>
  supportCall<{ message: string; case: SupportCase }>("/cases/session", address, signMessage, input);
export const supportListCases = (address: string, signMessage: Signer) => supportCall<{ cases: SupportCase[] }>("/cases/list/session", address, signMessage);

/** RWA > Wealth (owner, 22 Dec 2026): each person's net-worth line, in billions of US dollars, for the coming week. */
// group (International, Africa, Crypto) and forbesUrl (the person's Forbes profile) came with the 25-person list (26 Dec 2026).
export type SupportWealthLine = { personKey: string; name: string; group?: string; forbesUrl?: string; lineBillions: number | null; setBy: string | null; setAt: string | null };
/** locked: the week's lines are saved, so Save stays off until that week's markets are made on Monday. */
export type SupportWealthWeek = { week: string; forbesUrl: string; lines: SupportWealthLine[]; locked?: boolean; savedAt?: string | null };
export const supportListWealthLines = (address: string, signMessage: Signer) => supportCall<SupportWealthWeek>("/wealth-lines/list/session", address, signMessage);
export const supportSaveWealthLines = (address: string, signMessage: Signer, week: string, lines: Array<{ personKey: string; lineBillions: string | null }>) =>
  supportCall<SupportWealthWeek & { message: string }>("/wealth-lines/session", address, signMessage, { week, lines });
export const supportCloseCase = (address: string, signMessage: Signer, id: string, note?: string) =>
  supportCall<{ message: string }>(`/cases/${encodeURIComponent(id)}/close/session`, address, signMessage, note ? { note } : {});

/** Owllet Pay Add money and Cash out: whether it's available, and on which chains (BNB Smart Chain and Base). */
export type OwlletPayConfig = { enabled: false } | { enabled: true; chains: { chainId: number; name: string }[] };

export async function getOwlletPayConfig(): Promise<OwlletPayConfig> {
  const response = await fetch(`${API_BASE_URL}/api/owllet/config`, { headers: { Accept: "application/json" } });
  if (!response.ok) return { enabled: false };
  const data = await response.json().catch(() => null) as OwlletPayConfig | null;
  return data && data.enabled === true && Array.isArray(data.chains) ? data : { enabled: false };
}

/** Opens an Owllet session for the signed-in wallet. Add money always pays out to this wallet. */
export async function startOwlletPaySession(
  address: string, chainId: number, direction: "add" | "cashout", signMessage: (message: string) => Promise<string>, amountNaira: number | null = null,
) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ sessionId: string; widgetUrl: string; expiresAt: number | null }>("/api/owllet/sessions/session", {
    method: "POST", body: JSON.stringify({ address, chainId, direction, amountNaira }),
  });
}

export async function checkOwlletPaySession(address: string, sessionId: string) {
  return request<{ sessionId: string; status: string; fiatAmount: string | null; cryptoAmount: string | null; txHash: string | null }>(
    `/api/owllet/sessions/${encodeURIComponent(sessionId)}/session`, { method: "POST", body: JSON.stringify({ address }) },
  );
}

// ----- Rewards programme (agreed by the founder on 21 Dec 2026) -----

export type ApplicationQuestion = {
  id: string; label: string; kind: "text" | "email" | "choice" | "multi" | "long" | "confirm";
  required: boolean; max?: number; options?: readonly string[];
};
export type ApplicationStatus =
  | { state: "NONE" }
  | { state: "PENDING"; submittedAt: string }
  | { state: "DECLINED"; decidedAt: string; canApplyAgainAt: string }
  | { state: "AMBASSADOR" };
export type AmbassadorReferral = {
  wallet: string; username: string | null; state: "flagged" | "waiting" | "active" | "quiet";
  lastActiveAt: string | null; predictions: number;
  /** Per chain id, in that chain's USDT smallest unit. */
  earnedThisWeek: Record<string, string>;
};
export type AmbassadorDashboard = {
  status: "TRIAL" | "ACTIVE";
  trialEndsAt: string | null; trialDaysLeft: number | null; trialRealUsers: number | null; trialTarget: number;
  month: string; realUsersThisMonth: number; monthlyTarget: number; missedMonths: number;
  level: string | null; levelShareBps: number; nextLevel: { level: string; needed: number } | null;
  points: { earned: number; held: number; cancelled: number };
  content: Array<{ id: string; url: string; note: string; status: string; points: number; submittedAt: string }>;
  earnings: { thisWeek: Record<string, string>; weeks: Array<{ chainId: number; weekId: string; weekStart: string; amount: string; status: string }> };
  referrals: AmbassadorReferral[];
};
export type RewardWeek = { chainId: number; weekId: string; weekStart: string; amount: string; status: string; claimableFrom: string | null; proof: string[] };

export async function getApplicationQuestions() {
  return request<{ questions: ApplicationQuestion[] }>("/api/ambassadors/application-questions");
}

export async function getMyAmbassador(address: string, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<{ application: ApplicationStatus; dashboard: AmbassadorDashboard | null }>("/api/ambassadors/me/session", {
    method: "POST", body: JSON.stringify({ address }),
  });
}

export async function applyAmbassador(address: string, signMessage: (message: string) => Promise<string>, answers: Record<string, unknown>) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ status: ApplicationStatus }>("/api/ambassadors/apply/session", {
    method: "POST", body: JSON.stringify({ address, answers }),
  });
}

export async function submitAmbassadorContent(address: string, signMessage: (message: string) => Promise<string>, input: { url: string; note: string }) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ ok: true }>("/api/ambassadors/content/session", { method: "POST", body: JSON.stringify({ address, ...input }) });
}

export async function getRewardClaims(address: string) {
  return request<{ wallet: string; weeks: RewardWeek[] }>(`/api/rewards/claims/${address}`);
}

export async function getMonthlyReferralBoard(month?: string) {
  return request<{ month: string | null; leaderboard: Array<{ rank: number; wallet: string; username: string | null; realUsers: number; ambassador: boolean }> }>(
    `/api/rewards/referral-leaderboard/monthly${month ? `?month=${encodeURIComponent(month)}` : ""}`,
  );
}

export type AmbassadorApplication = {
  wallet: string; username: string | null; status: string; submittedAt: string; decidedAt: string | null;
  answers: Record<string, string | string[] | boolean>;
  activity: { predictions: number; firstPredictionAt: string | null; lastPredictionAt: string | null; points: number; verifiedReferrals: number };
};

export async function getAmbassadorApplications(address: string, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<{ applications: AmbassadorApplication[] }>("/api/ambassadors/admin/applications/session", { method: "POST", body: JSON.stringify({ address }) });
}

export async function decideAmbassadorApplication(address: string, signMessage: (message: string) => Promise<string>, wallet: string, decision: "APPROVE" | "DECLINE") {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ ok: true }>("/api/ambassadors/admin/applications/decide/session", {
    method: "POST", body: JSON.stringify({ address, wallet, decision }),
  });
}

export type AmbassadorContentItem = { id: string; wallet: string; username: string | null; url: string; note: string; status: string; points: number; submittedAt: string };

export async function getAmbassadorContentQueue(address: string, signMessage: (message: string) => Promise<string>) {
  await ensureWalletSession(address, signMessage);
  return request<{ content: AmbassadorContentItem[] }>("/api/ambassadors/admin/content/session", { method: "POST", body: JSON.stringify({ address }) });
}

export async function decideAmbassadorContent(address: string, signMessage: (message: string) => Promise<string>, input: { id: string; decision: "APPROVE" | "DECLINE"; points?: number }) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ ok: true }>("/api/ambassadors/admin/content/decide/session", { method: "POST", body: JSON.stringify({ address, ...input }) });
}

export async function flagAmbassadorReferral(address: string, signMessage: (message: string) => Promise<string>, input: { invitedWallet: string; reason: string }) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ ok: true }>("/api/ambassadors/admin/flag/session", { method: "POST", body: JSON.stringify({ address, ...input }) });
}

export async function removeAmbassadorForAbuse(address: string, signMessage: (message: string) => Promise<string>, input: { wallet: string; reason: string }) {
  await ensureWalletSession(address, signMessage);
  return requestWithServerMessage<{ ok: true; pointsWiped: number }>("/api/ambassadors/admin/remove-abuse/session", { method: "POST", body: JSON.stringify({ address, ...input }) });
}
