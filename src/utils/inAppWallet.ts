/**
 * Which wallet's own in-app browser the site is open in, so the wallet list can show only that wallet (as Sight does
 * inside Owllet). Pure, easy to test. Only phones count: a computer with several extensions keeps the full list.
 */

export type InAppWalletId = "owllet" | "trust" | "okx" | "bitget" | "coinbase" | "tokenpocket" | "imtoken" | "binance" | "safepal" | "metamask";

export type ProviderFlags = Record<string, unknown>;

const PHONE = /Android|iPhone|iPad|iPod|Mobile/i;

/**
 * The wallet whose browser this is, from the injected provider's flags, any wallet-specific globals and the user
 * agent; null outside a wallet browser or when the wallet can't be told apart. Many wallets also set isMetaMask, so
 * MetaMask is checked last and only with its own app's user agent.
 */
export function detectInAppWallet(provider: ProviderFlags | undefined, globals: ProviderFlags, userAgent: string, owlletDetected: boolean): InAppWalletId | null {
  if (!PHONE.test(userAgent)) return null;
  if (owlletDetected) return "owllet";
  if (!provider) return null;
  const has = (key: string) => provider[key] === true;
  if (has("isTrust") || has("isTrustWallet")) return "trust";
  if (has("isOkxWallet") || has("isOKExWallet") || Boolean(globals.okxwallet)) return "okx";
  if (has("isBitKeep") || has("isBitgetWallet") || Boolean(globals.bitkeep)) return "bitget";
  if (has("isCoinbaseWallet") || has("isCoinbaseBrowser")) return "coinbase";
  if (has("isTokenPocket")) return "tokenpocket";
  if (has("isImToken")) return "imtoken";
  if (has("isBinance") || Boolean(globals.BinanceChain)) return "binance";
  if (has("isSafePal")) return "safepal";
  if (has("isMetaMask") && /MetaMaskMobile/i.test(userAgent)) return "metamask";
  return null;
}
