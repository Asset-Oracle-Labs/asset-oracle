/** The owner's fees report (POST /api/markets/admin/platform-fees/session). Wallets arrive already half hidden. */
export type FeeAmount = { symbol: string; amount: string };
export type FeeDestination = { label: string; wallet: string; allTime: FeeAmount[]; last30Days: FeeAmount[] };
export type PlatformFeeLine = {
  key: string;
  name: string;
  rule: string;
  contract: string;
  goesToNow: string;
  allTime: FeeAmount[];
  last30Days: FeeAmount[];
  count: number;
  destinations: FeeDestination[];
  note?: string;
};
export type PlatformChainFees = {
  chainId: number;
  name: string;
  upToDate: boolean;
  problems: string[];
  lines: PlatformFeeLine[];
  totals: { allTime: FeeAmount[]; last30Days: FeeAmount[] };
};
export type PlatformFeesReport = { network: "testnet" | "mainnet"; generatedAt: string; chains: PlatformChainFees[] };

/** Pure: "12.5 USDT", "3 USDT + 1 USDC", or "0" when nothing has come in. */
export function amountText(amounts: readonly FeeAmount[] | undefined, emptySymbol = ""): string {
  const shown = (amounts ?? []).filter((item) => item.amount !== "0");
  if (shown.length === 0) return emptySymbol ? `0 ${emptySymbol}` : "0";
  return shown.map((item) => `${Number(item.amount).toLocaleString("en-US", { maximumFractionDigits: 6 })} ${item.symbol}`).join(" + ");
}

/** Pure: fee lines with money first (largest all-time first), then the ones with nothing yet, in their order. */
export function sortFeeLines(lines: readonly PlatformFeeLine[]): PlatformFeeLine[] {
  const total = (line: PlatformFeeLine) => line.allTime.reduce((sum, item) => sum + Number(item.amount), 0);
  return lines.map((line, index) => ({ line, index })).sort((a, b) => {
    const diff = total(b.line) - total(a.line);
    return diff !== 0 ? diff : a.index - b.index;
  }).map(({ line }) => line);
}

/** Pure: the report is for the network this site runs on; anything else means the API is pointed elsewhere. */
export function reportMatchesSite(report: Pick<PlatformFeesReport, "network">, siteIsTestnet: boolean): boolean {
  return report.network === (siteIsTestnet ? "testnet" : "mainnet");
}
