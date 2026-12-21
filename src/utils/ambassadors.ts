/** Pure helpers for the Ambassador tag (owner's request, 21 Dec 2026). */

/** Lower-case set of ambassador wallets, ignoring anything that isn't a wallet address. */
export function ambassadorSet(wallets: readonly unknown[] | null | undefined): ReadonlySet<string> {
  return new Set((wallets ?? []).filter((wallet): wallet is string => typeof wallet === "string" && /^0x[0-9a-fA-F]{40}$/.test(wallet)).map((wallet) => wallet.toLowerCase()));
}

export function isAmbassadorWallet(set: ReadonlySet<string>, wallet: string | null | undefined): boolean {
  return Boolean(wallet) && set.has(String(wallet).toLowerCase());
}

/** "0x12ab34…cdef56", as on the leaderboards. */
export function shortWallet(wallet: string): string {
  return wallet.length > 14 ? `${wallet.slice(0, 8)}…${wallet.slice(-6)}` : wallet;
}

/** Pure: the boost the owner typed, as a whole number from 0 to 100, or null when it isn't one. */
export function boostInput(raw: string): number | null {
  if (!/^\d{1,3}$/.test(raw.trim())) return null;
  const value = Number(raw.trim());
  return value <= 100 ? value : null;
}
