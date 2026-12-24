/**
 * Quick Rounds assets (owner's go-ahead, 5 Dec 2026; BNB added 11 Dec 2026; Zcash, HYPE and XRP 22 Dec 2026; Pi Network on
 * testnet 24 Dec 2026): Bitcoin, Ethereum, gold, Solana, BNB, Zcash, Hyperliquid (HYPE), XRP and Pi.
 * Each asset has its own Quick Rounds contract (the same contract, deployed once per asset). An asset shows only once
 * its address is set: BTC uses the existing Quick Rounds address; the others
 * VITE_[TESTNET_]QUICK_ROUNDS_<ETH|GOLD|SOL|BNB|ZEC|HYPE|XRP|PI>_ADDRESS, with an
 * optional matching _START_BLOCK for the bet history.
 */
export type QuickAssetKey = "btc" | "eth" | "gold" | "sol" | "bnb" | "zec" | "hype" | "xrp" | "pi";
export type QuickAsset = {
  key: QuickAssetKey;
  /** Short label for the picker: BTC, ETH, Gold, SOL, BNB, Zcash, HYPE, XRP, Pi. */
  label: string;
  name: string;
  /** Where its price comes from, for the rules note. */
  priceNote: string;
  address: `0x${string}`;
  startBlock: bigint | null;
};

const DETAILS: Record<QuickAssetKey, Omit<QuickAsset, "address" | "startBlock" | "key">> = {
  btc: { label: "BTC", name: "Bitcoin", priceNote: "the BTC/USD close of the minute ending at each 5-minute mark, from Coinbase (Binance if Coinbase is down)" },
  eth: { label: "ETH", name: "Ethereum", priceNote: "the ETH/USD close of the minute ending at each 5-minute mark, from Coinbase (Binance if Coinbase is down)" },
  gold: { label: "Gold", name: "Gold", priceNote: "the price of PAX Gold (PAXG, one token = one troy ounce of gold) at the close of the minute ending at each 5-minute mark, from Coinbase (Binance if Coinbase is down)" },
  sol: { label: "SOL", name: "Solana", priceNote: "the SOL/USD close of the minute ending at each 5-minute mark, from Coinbase (Binance if Coinbase is down)" },
  bnb: { label: "BNB", name: "BNB", priceNote: "the BNB/USD close of the minute ending at each 5-minute mark, from Coinbase (Binance if Coinbase is down)" },
  zec: { label: "Zcash", name: "Zcash", priceNote: "the Zcash (ZEC/USD) close of the minute ending at each 5-minute mark, from Coinbase (Binance if Coinbase is down)" },
  hype: { label: "HYPE", name: "Hyperliquid", priceNote: "the HYPE/USD close of the minute ending at each 5-minute mark, from Coinbase (Binance if Coinbase is down)" },
  xrp: { label: "XRP", name: "XRP", priceNote: "the XRP/USD close of the minute ending at each 5-minute mark, from Coinbase (Binance if Coinbase is down)" },
  // Coinbase and Binance don't list Pi, so its price is always the middle of the exchanges that do.
  pi: { label: "Pi", name: "Pi Network", priceNote: "the middle of the Pi Network closes on Kraken (PI/USD), OKX and Bitget (PI/USDT) for the minute ending at each 5-minute mark; at least two must agree within 0.5%" },
};

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/** Mainnet (security review, 7 Dec 2026): the middle price of three exchanges, so no single exchange decides. */
const MAINNET_SOURCE = "the middle price of Coinbase, Binance and Kraken";
const mainnetNote = (note: string) => note.replace("from Coinbase (Binance if Coinbase is down)", `from ${MAINNET_SOURCE}`);

/** Pure: the assets switched on, Bitcoin first. */
export function quickRoundsAssets(env: Record<string, unknown>, isTestnet: boolean, btcAddress: string | null): QuickAsset[] {
  const prefix = isTestnet ? "VITE_TESTNET_" : "VITE_";
  const read = (key: string) => (typeof env[key] === "string" ? (env[key] as string).trim() : "");
  const block = (key: string) => (/^\d+$/.test(read(key)) ? BigInt(read(key)) : null);
  const list: QuickAsset[] = [];
  if (btcAddress && ADDRESS.test(btcAddress)) {
    list.push({ key: "btc", ...DETAILS.btc, priceNote: isTestnet ? DETAILS.btc.priceNote : mainnetNote(DETAILS.btc.priceNote), address: btcAddress as `0x${string}`, startBlock: block(`${prefix}QUICK_ROUNDS_START_BLOCK`) });
  }
  for (const key of ["eth", "gold", "sol", "bnb", "zec", "hype", "xrp", "pi"] as const) {
    const upper = key.toUpperCase();
    const address = read(`${prefix}QUICK_ROUNDS_${upper}_ADDRESS`);
    if (ADDRESS.test(address)) list.push({ key, ...DETAILS[key], priceNote: isTestnet ? DETAILS[key].priceNote : mainnetNote(DETAILS[key].priceNote), address: address as `0x${string}`, startBlock: block(`${prefix}QUICK_ROUNDS_${upper}_START_BLOCK`) });
  }
  return list;
}
