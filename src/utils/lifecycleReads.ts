/**
 * Which markets the site reads from the chain, and in what order (testnet, 29 Dec 2026).
 *
 * The site used to read every published market from the chain (about 2,800 on testnet, two calls each) before Home
 * showed any card, so a phone with no saved statuses sat on grey loading cards. The server's market list already
 * says each market's on-chain state, and a settled, refunded or cancelled market never changes again. So the site
 * now reads first only the markets that can still change, shows the cards as soon as those arrive, and reads the
 * final ones it has never seen once, afterwards.
 */

export const LIFECYCLE_NAMES = ["OPEN", "CLOSED", "DISPUTED", "SETTLED", "REFUNDABLE", "CANCELLED", "ARBITRATION"] as const;

/** Settled, refunded and cancelled: a market in one of these states never changes again. */
export function isFinalLifecycle(status: number | null | undefined): boolean {
  return status === 3 || status === 4 || status === 5;
}

/** The status number for a state name from the server ("OPEN" is 0), or null when the name is missing or unknown. */
export function lifecycleStatusFromName(name: string | null | undefined): number | null {
  const index = LIFECYCLE_NAMES.indexOf((name ?? "").toUpperCase() as (typeof LIFECYCLE_NAMES)[number]);
  return index >= 0 ? index : null;
}

type ChainMarket = { id: string; onchainLifecycleStatus?: string | null };

/**
 * Splits the markets to read from the chain. `changing` can still change and is read first, and again every 30
 * seconds. `finalUnread` are final by the server's list but have no saved final record here, so they are read once,
 * after `changing`. Final markets with a saved final record are not read at all.
 */
export function splitChainReads<T extends ChainMarket>(markets: T[], savedStatus: (id: string) => number | undefined): { changing: T[]; finalUnread: T[] } {
  const changing: T[] = [];
  const finalUnread: T[] = [];
  for (const market of markets) {
    if (isFinalLifecycle(savedStatus(market.id))) continue;
    if (isFinalLifecycle(lifecycleStatusFromName(market.onchainLifecycleStatus))) finalUnread.push(market);
    else changing.push(market);
  }
  return { changing, finalUnread };
}
