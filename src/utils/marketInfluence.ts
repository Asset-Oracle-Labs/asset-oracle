/**
 * Deep audit D1 (12 Dec 2026): markets whose deciding number a player could move with their own money or traffic
 * (AfriFlux apps, AssetClaw tokens, thin Asset Chain pools, Wikipedia views). The server labels them and sets the caps;
 * the site shows the label and keeps stakes under the caps.
 */
/** A market whose deciding number a player could move with their own money or traffic (deep audit D1). */
export type MarketInfluence = {
  kind: "deposits" | "own-trading" | "thin-price" | "transfers" | "page-views";
  note: string;
  maxStakePerWallet: number;
  maxPool: number;
};

/** Pure: a well-formed influence label from the API, or null. */
export function readMarketInfluence(value: unknown): MarketInfluence | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const kinds = ["deposits", "own-trading", "thin-price", "transfers", "page-views"];
  if (typeof raw.kind !== "string" || !kinds.includes(raw.kind) || typeof raw.note !== "string") return null;
  const perWallet = Number(raw.maxStakePerWallet);
  const pool = Number(raw.maxPool);
  if (!Number.isFinite(perWallet) || perWallet <= 0 || !Number.isFinite(pool) || pool <= 0) return null;
  return { kind: raw.kind as MarketInfluence["kind"], note: raw.note.slice(0, 200), maxStakePerWallet: perWallet, maxPool: pool };
}

/**
 * Pure: how much more (whole tokens) this wallet may stake on an influenceable market, given what it already holds there
 * and what the market holds in total.
 */
export function influenceRoom(influence: Pick<MarketInfluence, "maxStakePerWallet" | "maxPool">, walletStaked: number, marketStaked: number): number {
  return Math.max(0, Math.min(influence.maxStakePerWallet - Math.max(0, walletStaked), influence.maxPool - Math.max(0, marketStaked)));
}
