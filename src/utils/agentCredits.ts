/**
 * Agent credits on the Developers page: prepaid balance for the AI connector's paid tools (prices come from the
 * server's /credits).
 */
export type CreditsInfo = {
  enabled: boolean;
  paymentsOn: boolean;
  chainId: number;
  token: { symbol: string; address: `0x${string}`; decimals: number | null };
  treasury: `0x${string}` | null;
  packs: Array<{ amount: string; amountAtomic: string | null }>;
  prices: Record<string, { amount: string; tools: string[] }>;
  freeCallsPerDay: number;
  note: string;
};
export type CreditBalance = { balance: string; symbol: string; freeCallsPerDay: number; freeCallsLeftToday: number };

/** The pack an AI assistant's link chose (?credits=5), if it is one of the packs on sale. */
export function packFromSearch(search: string, packs: ReadonlyArray<{ amount: string }>): string | null {
  const wanted = new URLSearchParams(search).get("credits")?.trim();
  if (!wanted) return null;
  return packs.find((pack) => Number(pack.amount) === Number(wanted))?.amount ?? null;
}

/** "0.001 USDT a call: get_quick_rounds, …" for each paid tier, cheapest first. */
export function priceLines(prices: CreditsInfo["prices"], symbol: string): string[] {
  return Object.entries(prices)
    .filter(([, tier]) => tier.tools.length > 0)
    .sort(([, a], [, b]) => Number(a.amount) - Number(b.amount))
    .map(([, tier]) => `${tier.amount} ${symbol} a call: ${tier.tools.join(", ")}`);
}
