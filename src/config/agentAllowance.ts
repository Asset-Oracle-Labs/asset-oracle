import { recoverMessageAddress, type Address, type Hex } from "viem";

/**
 * Agent allowances. A person lets their own AI agent's key act for them on Asset Oracle inside limits they choose,
 * signed once in their own wallet and cancellable any time. One contract per chain; a chain without one shows that
 * allowances aren't open there yet. Asset Chain mainnet: deployed 26 Dec 2026 with the next contract set, owned by
 * the owner timelock.
 */
export const AGENT_ALLOWANCE_CONTRACTS: Readonly<Partial<Record<number, Address>>> = {
  42420: "0x7b9e7089110204F74Fe97e9202CDE12Aa0334b3B",
};

/** The owner's launch ceiling (decided 20 December 2026): the most an allowance may spend in a day, per chain. */
export const LAUNCH_DAILY_CEILING_USDT = 10_000;
export const MAX_ALLOWANCE_DAYS = 180;
/** 288 Quick Rounds a day on five assets (the cap the allowance contract was built around). */
export const MAX_ACTIONS_PER_DAY = 1_440;

export const AGENT_ACTIONS = [
  { key: "STAKE", label: "Stake on markets", spends: true, sells: false, buys: false },
  { key: "QUICK_BET", label: "Bet on Quick Rounds", spends: true, sells: false, buys: false },
  { key: "PLACE_BUY", label: "Place buy orders", spends: true, sells: false, buys: true },
  { key: "PLACE_SELL", label: "Offer positions for sale", spends: false, sells: true, buys: false },
  { key: "FILL_SELL", label: "Buy positions others are selling", spends: true, sells: false, buys: true },
  { key: "FILL_BUY", label: "Cash out positions early", spends: false, sells: true, buys: false },
  { key: "CANCEL_ORDER", label: "Cancel its own orders", spends: false, sells: false, buys: false },
  { key: "PARLAY", label: "Start parlays", spends: true, sells: false, buys: false },
] as const;
export type AgentActionKey = typeof AGENT_ACTIONS[number]["key"];

/** Pure: the contract's bit mask for a set of actions (bit i is AGENT_ACTIONS[i]). */
export function actionMask(keys: readonly AgentActionKey[]): number {
  return AGENT_ACTIONS.reduce((mask, action, i) => (keys.includes(action.key) ? mask | (1 << i) : mask), 0);
}

/** Pure: the actions in a mask. */
export function actionsIn(mask: number): AgentActionKey[] {
  return AGENT_ACTIONS.filter((_, i) => (mask & (1 << i)) !== 0).map((action) => action.key);
}

export type AllowanceForm = {
  dailyBudget: number;
  perAction: number;
  perMarket: number;
  days: number;
  maxActionsPerDay: number;
  actions: readonly AgentActionKey[];
  /** Lowest price per unit your AI may sell a position at (0 to 1), when it may sell. */
  minSellPrice: number;
  /** Highest price per unit your AI may buy a position at (0 to 1), when it may buy. */
  maxBuyPrice: number;
};

export const sellsIn = (actions: readonly AgentActionKey[]) => actions.some((key) => AGENT_ACTIONS.find((action) => action.key === key)?.sells);
export const buysIn = (actions: readonly AgentActionKey[]) => actions.some((key) => AGENT_ACTIONS.find((action) => action.key === key)?.buys);

/** A starting form, kept small: a link's suggested budget and length are only suggestions. */
export const DEFAULT_ACTIONS_PER_DAY = 50;
export const DEFAULT_MIN_SELL_PRICE = 0.8;
export const DEFAULT_MAX_BUY_PRICE = 0.95;
export function defaultAllowanceForm(budget = 100, days = 7): AllowanceForm {
  const daily = Math.max(1, Math.round(budget));
  return {
    dailyBudget: daily,
    perAction: Math.max(1, Math.round(daily / 10)),
    perMarket: Math.max(1, Math.round(daily / 4)),
    days: Math.min(MAX_ALLOWANCE_DAYS, Math.max(1, Math.round(days))),
    maxActionsPerDay: DEFAULT_ACTIONS_PER_DAY,
    // Selling and buying positions start off: they need a price limit and a deliberate choice.
    actions: ["STAKE", "QUICK_BET"],
    minSellPrice: DEFAULT_MIN_SELL_PRICE,
    maxBuyPrice: DEFAULT_MAX_BUY_PRICE,
  };
}

/** Pure: a price limit (0 to 1) as the contract's basis points. */
export const priceBps = (price: number) => Math.round(price * 10_000);

/**
 * Pairing (final audit AUD-M2). A link can carry anyone's agent key, so a key that came in a link counts only once
 * that key has signed the pairing message the page shows: the person's wallet, the key, the chain and a one-time code
 * made on this page, so a signature made for another person, chain or visit doesn't work. Signing moves no money.
 * A key the person typed or pasted themselves needs no pairing.
 */
export function newPairingCode(random: (bytes: Uint8Array) => Uint8Array = (bytes) => crypto.getRandomValues(bytes)): string {
  return Array.from(random(new Uint8Array(5)), (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** Pure: the exact text the agent key signs (EIP-191 personal_sign). */
export function pairingMessage(input: { wallet: string; agent: string; chainId: number; code: string }): string {
  return [
    "Asset Oracle: pair this agent key",
    `Wallet: ${input.wallet.toLowerCase()}`,
    `Agent key: ${input.agent.toLowerCase()}`,
    `Chain: ${input.chainId}`,
    `Code: ${input.code}`,
    "Signing this only shows that this AI holds the agent key. It moves no money.",
  ].join("\n");
}

/** True when `signature` is the agent key's own signature over this page's pairing message. */
export async function pairingSigned(input: { wallet: string; agent: string; chainId: number; code: string; signature: string }): Promise<boolean> {
  const signature = input.signature.trim();
  if (!/^0x[0-9a-fA-F]{130}$/.test(signature)) return false;
  try {
    const signer = await recoverMessageAddress({ message: pairingMessage(input), signature: signature as Hex });
    return signer.toLowerCase() === input.agent.trim().toLowerCase();
  } catch {
    return false;
  }
}

/** Pure: whether an agent key may be used: one that came in a link needs a valid pairing signature. */
export function agentKeyChecked(agent: string, fromLink: string | null, paired: boolean): boolean {
  if (!fromLink || fromLink.trim().toLowerCase() !== agent.trim().toLowerCase()) return true;
  return paired;
}

/**
 * Pure (final audit AUD-M3): whether the site may ask for the exchange approval (setPositionOperator). On the next
 * contract version the exchange's one-time agent gateway can move approved positions, so the approval waits until the
 * exchange answers agentGateway() with this chain's own Agent Allowance contract. With no allowance contract set for
 * the chain, today's exchange (which has no agentGateway) is fine, and an exchange that does answer waits.
 */
export function exchangeApprovalReady(configuredGateway: string | undefined, read: { status: "pending" | "error" | "success"; data?: unknown }): boolean {
  if (read.status === "pending") return false;
  if (configuredGateway) {
    return read.status === "success" && typeof read.data === "string" && read.data.toLowerCase() === configuredGateway.toLowerCase();
  }
  return read.status === "error";
}

export const agentGatewayAbi = [
  { type: "function", name: "agentGateway", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "address" }] },
] as const;

/** Pure: allowances big or long enough to ask for a second, separate confirmation. */
export function needsExtraConfirm(form: AllowanceForm, ceiling: number): boolean {
  return form.dailyBudget >= ceiling / 2 || form.days > 30;
}

/** Pure: what's wrong with a form, in plain words, or null. `ceiling` is the chain's daily ceiling in whole USDT. */
export function allowanceProblem(form: AllowanceForm, ceiling: number): string | null {
  const whole = (n: number) => Number.isFinite(n) && n > 0;
  if (!whole(form.dailyBudget)) return "Choose a daily budget above 0.";
  if (form.dailyBudget > ceiling) return `The most a day on this chain is ${ceiling.toLocaleString("en-US")} USDT for now.`;
  if (!whole(form.perAction) || form.perAction > form.dailyBudget) return "The largest single action must be above 0 and no more than the daily budget.";
  if (!whole(form.perMarket)) return "The most per market must be above 0.";
  if (!Number.isInteger(form.days) || form.days < 1 || form.days > MAX_ALLOWANCE_DAYS) return `Choose 1 to ${MAX_ALLOWANCE_DAYS} days.`;
  if (!Number.isInteger(form.maxActionsPerDay) || form.maxActionsPerDay < 1 || form.maxActionsPerDay > MAX_ACTIONS_PER_DAY) return `Choose 1 to ${MAX_ACTIONS_PER_DAY.toLocaleString("en-US")} actions a day.`;
  if (form.actions.length === 0) return "Choose at least one thing your AI may do.";
  const price = (n: number) => Number.isFinite(n) && n > 0 && n <= 1;
  if (sellsIn(form.actions) && !price(form.minSellPrice)) return "Choose the lowest price your AI may sell at, above 0 and at most 1.";
  if (buysIn(form.actions) && !price(form.maxBuyPrice)) return "Choose the highest price your AI may buy at, above 0 and at most 1.";
  return null;
}

/** Pure: the read-back the person sees before confirming, in plain words. */
export function allowanceSummary(form: AllowanceForm, chainName: string, endsAt: Date): string {
  const labels = AGENT_ACTIONS.filter((action) => form.actions.includes(action.key)).map((action) => action.label.toLowerCase());
  const list = labels.length > 1 ? `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}` : labels[0] ?? "";
  const date = endsAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const prices = [
    sellsIn(form.actions) ? ` It may sell only at ${form.minSellPrice} or more per unit.` : "",
    buysIn(form.actions) ? ` It may buy only at ${form.maxBuyPrice} or less per unit.` : "",
  ].join("");
  return `Your AI may ${list} on ${chainName}: up to ${form.dailyBudget.toLocaleString("en-US")} USDT a day, ${form.perAction.toLocaleString("en-US")} USDT at most in one action and ${form.perMarket.toLocaleString("en-US")} USDT at most in one market, until ${date}.${prices} You can cancel it any time on this page.`;
}

/** Pure: warnings worth a second look before confirming. */
export function allowanceWarnings(form: AllowanceForm, ceiling: number): string[] {
  const warnings: string[] = [];
  if (form.dailyBudget >= ceiling / 2) warnings.push("This is a large daily budget. Your AI could spend it all in a day.");
  if (form.days > 90) {
    warnings.push("This lasts more than 90 days. A shorter allowance limits what a lost or stolen agent key could do.");
  } else if (form.days > 30) {
    warnings.push("This lasts more than 30 days. You'll be asked to confirm a second time.");
  }
  if (sellsIn(form.actions)) {
    warnings.push(`You're letting your AI sell positions. The contract refuses any sale below ${form.minSellPrice} per unit, but a sale can't be undone.`);
  }
  if (buysIn(form.actions)) {
    warnings.push(`You're letting your AI buy positions from others. The contract refuses any price above ${form.maxBuyPrice} per unit.`);
  }
  return warnings;
}

export const agentAllowanceAbi = [
  { type: "function", name: "allowanceOf", stateMutability: "view", inputs: [{ name: "user", type: "address" }, { name: "agent", type: "address" }], outputs: [
    { name: "limits", type: "tuple", components: [
      { name: "dailyBudget", type: "uint128" }, { name: "perAction", type: "uint128" }, { name: "perMarket", type: "uint128" },
      { name: "actions", type: "uint32" }, { name: "maxActionsPerDay", type: "uint32" }, { name: "validUntil", type: "uint64" },
      { name: "minSellPriceBps", type: "uint16" }, { name: "maxBuyPriceBps", type: "uint16" },
    ] },
    { name: "usable", type: "bool" }, { name: "grantId", type: "uint64" }, { name: "spentToday", type: "uint256" }, { name: "actionsToday", type: "uint256" },
    { name: "epoch", type: "uint64" },
  ] },
  { type: "function", name: "ceiling", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "grant", stateMutability: "nonpayable", inputs: [
    { name: "agent", type: "address" },
    { name: "limits", type: "tuple", components: [
      { name: "dailyBudget", type: "uint128" }, { name: "perAction", type: "uint128" }, { name: "perMarket", type: "uint128" },
      { name: "actions", type: "uint32" }, { name: "maxActionsPerDay", type: "uint32" }, { name: "validUntil", type: "uint64" },
      { name: "minSellPriceBps", type: "uint16" }, { name: "maxBuyPriceBps", type: "uint16" },
    ] },
  ], outputs: [] },
  { type: "function", name: "revoke", stateMutability: "nonpayable", inputs: [{ name: "agent", type: "address" }], outputs: [] },
  { type: "function", name: "revokeAll", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;

export const erc20AllowanceAbi = [
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ name: "", type: "bool" }] },
] as const;
