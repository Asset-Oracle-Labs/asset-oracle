import { stakeAllowedByPlaySettings } from "../markets/marketApi";
import { useViewOnlyWallet } from "../ui/viewOnlyWallet";
import { VIEW_ONLY_NOTE } from "../utils/viewOnlyWallet";
import { useScrollEdges } from "../hooks/useScrollEdges";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type TouchEvent } from "react";
import { formatUnits, parseAbiItem, parseUnits, type Address } from "viem";
import { useAccount, useChainId, usePublicClient, useReadContracts, useSwitchChain, useWriteContract } from "wagmi";
import { CONFIGURED_CHAIN_ID, EXPLORER_URL, FEE_TOKEN_ADDRESS, feeTokenAbi, feeTokenDecimals } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";
import { API_BASE_URL } from "../config/env";
import { friendlyError } from "../utils/friendlyError";
import { quickRoundsAssets, type QuickAsset } from "../config/quickRoundsAssets";
import { usePriceFeed } from "../hooks/usePriceFeed";
import { CHART_MINUTES, chartSourcesFor, contractPrice, dollars, entryLabel, parseBinanceCandles, parseCoinbaseCandles, priceMove, roundEntries, TIMEFRAMES, withRecordedCloses, type Timeframe } from "../utils/priceFeed";
import "./QuickRoundsPanel.css";
import { TestUsdcClaim } from "./TestUsdcClaim";
import type { ChartBet, ChartEntry } from "./QuickRoundsChart";
import {
  ALERTS_KEY, alertsOn, freshResults, lastBetKey, liveNet, parseLastBet, parseSeen, poolSplit, quickTotals, resultsSeenKey,
  exchangeOutcome, pastRounds, refundReason, resultTally, roundOutcome, settledNet, signedAmount, walletsPerSide, whoIsWinning, type LastBet, type PlayedRound, type RoundOutcome,
} from "../utils/quickRoundsPlay";
import { playAlert } from "../utils/quickAlert";
import { aheadSoFar, candleAtUrl, parseStartPrices, priceAt, startPricesKey, trimStartPrices, withBetPrice, yourStartPrice, type RoundBets, type SavedStartPrices } from "../utils/yourStartPrice";
import { AGENT_PREFILL_NOTE, linkAmountWarning, readAgentPrefill } from "../utils/agentLink";
import { insufficientFundsMessage, insufficientGasMessage, MIN_GAS_WEI } from "../utils/funds";

// The chart library loads only when Quick Rounds opens, so the rest of the site stays light.
const QuickRoundsChart = lazy(() => import("./QuickRoundsChart"));

/**
 * Quick Rounds: 5-minute "up or down?" rounds on Bitcoin, Ethereum, gold, Solana and BNB (one QuickRounds contract per
 * asset; the picker on top switches between them). A round is named by its lock time T: betting from T-5 min to T,
 * live from T to T+5 min. The bot records the asset's price at every 5-minute boundary.
 *
 * Three tabs, swiped sideways: Live (the round taking bets), My stakes (the wallet's rounds still running) and
 * Settled (the wallet's finished rounds, with Collect all). The wallet's rounds come from the contract's Bet events.
 * The Live tab opens with the picked coin's own live price chart; every stake card shows its start, end and current
 * prices (owner's request, 11 Dec 2026), and since 21 Dec 2026 the player's own start price: the price when their bet
 * went through, then the price now while the round runs, then the close price once it settles.
 *
 * Since 22 Dec 2026 (owner's request, after comparing with Binance and a forex app): the player's own bets on the chart
 * with live winnings, the time left beside the live price, 1-minute or 5-minute candles, the UP and DOWN split, the
 * coin's last 10 results, a pop-up when the player's round ends, "Same again", the player's totals, and alerts.
 */
const ROUND = 300;
const PAGE = 50;
const LOG_CHUNK = 20_000n;
const HISTORY_PARALLEL = 4;

/**
 * The wallet's rounds and, per round, the block and amount of each of its bets (the blocks date the bets, for the
 * player's own start price). `bets` is missing in a history saved before 21 Dec 2026; such a history is read again
 * once from the contract's first block, so every bet gets its block.
 */
type QuickHistory = { block: bigint; rounds: number[]; bets: RoundBets | null };

function readQuickHistory(key: string): QuickHistory | null {
  if (!key) return null;
  try {
    const saved = JSON.parse(window.localStorage.getItem(key) ?? "null") as { block?: string; rounds?: unknown; bets?: unknown } | null;
    if (!saved || typeof saved.block !== "string" || !/^\d+$/.test(saved.block) || !Array.isArray(saved.rounds)) return null;
    const bets = saved.bets && typeof saved.bets === "object" && !Array.isArray(saved.bets) ? saved.bets as RoundBets : null;
    return { block: BigInt(saved.block), rounds: saved.rounds.filter((round): round is number => Number.isSafeInteger(round)), bets };
  } catch {
    return null;
  }
}

function writeQuickHistory(key: string, block: bigint, rounds: number[], bets: RoundBets): void {
  const kept = rounds.slice(0, 500);
  const keptBets = Object.fromEntries(kept.flatMap((round) => bets[String(round)] ? [[String(round), bets[String(round)]!]] : []));
  try { window.localStorage.setItem(key, JSON.stringify({ block: block.toString(), rounds: kept, bets: keptBets })); } catch { /* storage full or blocked */ }
}

function readStartPrices(key: string): SavedStartPrices {
  if (!key) return {};
  try { return parseStartPrices(window.localStorage.getItem(key)); } catch { return {}; }
}

function writeStartPrices(key: string, saved: SavedStartPrices): void {
  if (!key) return;
  try { window.localStorage.setItem(key, JSON.stringify(trimStartPrices(saved))); } catch { /* storage full or blocked */ }
}

/** The Bitcoin mark (public domain), drawn in a 48×48 box. */
const BTC_PATH = "M31.2 21.1c.4-2.8-1.7-4.3-4.6-5.3l.9-3.8-2.3-.6-.9 3.7-1.9-.4.9-3.7-2.3-.6-.9 3.8-1.5-.4-3.2-.8-.6 2.5s1.7.4 1.7.4c.9.2 1.1.8 1 1.3l-2.6 10.4c-.1.3-.4.8-1.1.6 0 0-1.7-.4-1.7-.4l-1.1 2.6 3 .8 1.7.4-.9 3.8 2.3.6.9-3.8 1.9.5-.9 3.7 2.3.6.9-3.8c3.9.7 6.9.4 8.1-3.1 1-2.9 0-4.5-2.1-5.6 1.5-.3 2.7-1.4 3-3.4zm-5.3 7.4c-.7 2.9-5.6 1.3-7.2.9l1.3-5.1c1.6.4 6.7 1.2 5.9 4.2zm.7-7.5c-.7 2.6-4.7 1.3-6 1l1.1-4.6c1.3.3 5.5.9 4.9 3.6z";
/** Block the contract was deployed in (bet history is read from here). Overridable for a new deployment. */
const KNOWN_START_BLOCKS: Record<string, bigint> = {
  // Enugu testnet, Test USDC contracts (7 and 11 Dec 2026).
  "0x5e54d2a7954f6c9bca4cf6a22aeab765a75b25ef": 4_609_430n, // Bitcoin
  "0x3c69a78e214a06c17a7ef8c29edef07b711c9b8c": 4_609_437n, // Ethereum
  "0x7d786a9e308012dffa8500086f8f070170d18b2e": 4_609_439n, // Gold
  "0x3cddddedddaebd8099838d7335dae66005a7129a": 4_609_441n, // Solana
  "0x8e5d1c8b89f1e9f5ed61c788f1dce2d4903b4b6f": 4_622_909n, // BNB
  // Asset Chain mainnet (11 Dec 2026).
  "0x24cad11c309cf816981bc67ea5eb492f85291627": 2_188_134n, // Ethereum
  "0xf0cbe200de65e698b9a387cdf381fabb8a90e025": 2_188_151n, // Gold
  "0x834ce3abbe3904b4364b21af6831198b00da085e": 2_188_156n, // Solana
  "0x981083bb808eb2e777ab3f38887279b02604d94a": 2_188_172n, // BNB
};
const betEvent = parseAbiItem("event Bet(uint64 indexed round, address indexed account, bool up, uint256 amount)");

const quickAbi = [
  { type: "function", name: "getRound", stateMutability: "view", inputs: [{ name: "round", type: "uint64" }], outputs: [
    { name: "upPool", type: "uint256" }, { name: "downPool", type: "uint256" }, { name: "roundFeeBps", type: "uint256" },
    { name: "startPrice", type: "uint256" }, { name: "startSource", type: "uint8" }, { name: "endPrice", type: "uint256" },
    { name: "endSource", type: "uint8" }, { name: "state", type: "uint8" },
  ] },
  { type: "function", name: "positionOf", stateMutability: "view", inputs: [{ name: "round", type: "uint64" }, { name: "account", type: "address" }],
    outputs: [{ name: "amount", type: "uint256" }, { name: "up", type: "bool" }, { name: "claimed", type: "bool" }] },
  { type: "function", name: "claimableOf", stateMutability: "view", inputs: [{ name: "round", type: "uint64" }, { name: "account", type: "address" }],
    outputs: [{ name: "payout", type: "uint256" }, { name: "fee", type: "uint256" }, { name: "refund", type: "bool" }] },
  { type: "function", name: "bet", stateMutability: "nonpayable", inputs: [{ name: "round", type: "uint64" }, { name: "up", type: "bool" }, { name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "claim", stateMutability: "nonpayable", inputs: [{ name: "rounds", type: "uint64[]" }], outputs: [] },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "address" }] },
] as const;

/** Contract round states: 1 betting, 2 live, 3 waiting for price, 4 UP won, 5 DOWN won, 6 refund. */
const S = { BETTING: 1, LIVE: 2, AWAITING: 3, UP: 4, DOWN: 5, REFUND: 6 } as const;
type Tab = "live" | "mine" | "settled";
const TABS: Tab[] = ["live", "mine", "settled"];
type RoundView = { upPool: bigint; downPool: bigint; feeBps: bigint; startPrice: bigint; startSource: number; endPrice: bigint; endSource: number; state: number };
/** How many finished rounds the results strip and each page of past rounds show. */
const RESULTS_SHOWN = 16;
/** A getRound result as a RoundView, or null while it loads. */
function readView(result: unknown): RoundView | null {
  const r = result as readonly [bigint, bigint, bigint, bigint, number, bigint, number, number] | undefined;
  return r ? { upPool: r[0], downPool: r[1], feeBps: r[2], startPrice: r[3], startSource: r[4], endPrice: r[5], endSource: r[6], state: r[7] } : null;
}
type Stake = { round: number; amount: bigint; up: boolean; claimed: boolean; payout: bigint; view: RoundView | null };

const usd = (price: bigint) => price === 0n ? "—" : dollars(Number(price) / 1e8);
const clock = (seconds: number) => new Date(seconds * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const sourceName = (source: number, asset?: QuickAsset["key"]) => source === 1 ? "Coinbase" : source === 2 ? "Binance"
  : source === 3 ? (asset === "pi" ? "Kraken, OKX and Bitget (middle price)" : "Coinbase, Binance and Kraken (middle price)") : "";
function countdown(seconds: number): string {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function startBlockFor(asset: QuickAsset): bigint {
  return asset.startBlock ?? KNOWN_START_BLOCKS[asset.address.toLowerCase()] ?? 0n;
}

/** The coins whose marks are their own logos, served by CoinGecko like the other coin logos in the app. */
const COIN_LOGO_URLS: Partial<Record<QuickAsset["key"], string>> = {
  zec: "https://assets.coingecko.com/coins/images/486/standard/Brandmark-Yellow_%281%29.png?1785810558",
  hype: "https://assets.coingecko.com/coins/images/50882/standard/hyperliquid.jpg?1729431300",
  xrp: "https://assets.coingecko.com/coins/images/44/standard/xrp-symbol-white-128.png?1696501442",
};

/** Each asset's mark, drawn in a 48×48 box (Bitcoin and Ethereum marks are public domain; the others are simple drawings). */
function Coin({ size, inverse = false, asset }: { size: number; inverse?: boolean; asset: QuickAsset["key"] }) {
  const label = asset === "btc" ? "Bitcoin" : asset === "eth" ? "Ethereum" : asset === "gold" ? "Gold" : asset === "bnb" ? "BNB"
    : asset === "zec" ? "Zcash" : asset === "hype" ? "Hyperliquid" : asset === "xrp" ? "XRP" : asset === "pi" ? "Pi Network" : "Solana";
  const a11y = inverse ? { role: "img", "aria-label": label } : { "aria-hidden": true as const, style: { flexShrink: 0 } };
  // Zcash, Hyperliquid and XRP use each coin's own logo, as CoinGecko shows it.
  const logoUrl = COIN_LOGO_URLS[asset];
  if (logoUrl) {
    const pad = inverse ? Math.round(size * 0.14) : 0;
    return (
      <span
        className={`qr-coin-logo${inverse ? " is-inverse" : ""}`}
        style={{ width: size, height: size, padding: pad }}
        {...(inverse ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      >
        <img src={logoUrl} alt="" width={size - pad * 2} height={size - pad * 2} loading="lazy" decoding="async" />
      </span>
    );
  }
  if (asset === "bnb") {
    // A simple drawing: a diamond in the middle and four small diamonds around it.
    const mark = inverse ? "#F3BA2F" : "#FFFFFF";
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" {...a11y}>
        <circle cx="24" cy="24" r={inverse ? 23 : 24} fill={inverse ? "#FFFFFF" : "#F3BA2F"} stroke={inverse ? "#1B0E00" : "none"} strokeWidth="2" />
        <path d="M24 18.5 29.5 24 24 29.5 18.5 24Z" fill={mark} />
        <path d="M24 9 28.5 13.5 24 18 19.5 13.5Z M24 30 28.5 34.5 24 39 19.5 34.5Z M13.5 19.5 18 24 13.5 28.5 9 24Z M34.5 19.5 39 24 34.5 28.5 30 24Z" fill={mark} />
      </svg>
    );
  }
  if (asset === "pi") return (
    // A simple drawing: the letter pi in a purple circle.
    <svg width={size} height={size} viewBox="0 0 48 48" {...a11y}>
      <circle cx="24" cy="24" r={inverse ? 23 : 24} fill={inverse ? "#FFFFFF" : "#5B2A86"} stroke={inverse ? "#1B0E00" : "none"} strokeWidth="2" />
      <path d="M13 17h22v3.5h-4.2v10.2c0 1.4.5 2 1.7 2 .7 0 1.3-.1 1.9-.3v3.3c-.9.3-2 .5-3.1.5-3.1 0-4.5-1.6-4.5-4.9V20.5h-5.4c-.4 6.4-1.6 11.4-3.6 15.2h-4.1c2.1-3.9 3.4-8.8 3.8-15.2H13Z" fill={inverse ? "#5B2A86" : "#F5B900"} />
    </svg>
  );
  if (asset === "eth") return (
    <svg width={size} height={size} viewBox="0 0 48 48" {...a11y}>
      <circle cx="24" cy="24" r={inverse ? 23 : 24} fill={inverse ? "#FFFFFF" : "#627EEA"} stroke={inverse ? "#1B0E00" : "none"} strokeWidth="2" />
      <path d="M24 8 L14.5 24.3 24 30 33.5 24.3Z" fill={inverse ? "#627EEA" : "#FFFFFF"} />
      <path d="M24 32 L14.5 26.4 24 40 33.5 26.4Z" fill={inverse ? "#627EEA" : "#FFFFFF"} opacity=".8" />
    </svg>
  );
  if (asset === "sol") return (
    <svg width={size} height={size} viewBox="0 0 48 48" {...a11y}>
      <circle cx="24" cy="24" r={inverse ? 23 : 24} fill={inverse ? "#FFFFFF" : "#121212"} stroke={inverse ? "#1B0E00" : "none"} strokeWidth="2" />
      <path d="M16 15h19l-3 4H13Z" fill="#14F195" /><path d="M13 22h19l3 4H16Z" fill="#9EA9F0" /><path d="M16 29h19l-3 4H13Z" fill="#9945FF" />
    </svg>
  );
  if (asset === "gold") return (
    <svg width={size} height={size} viewBox="0 0 48 48" {...a11y}>
      <circle cx="24" cy="24" r={inverse ? 23 : 24} fill={inverse ? "#FFFFFF" : "#D4A017"} stroke={inverse ? "#1B0E00" : "none"} strokeWidth="2" />
      <circle cx="24" cy="24" r="15" fill={inverse ? "#D4A017" : "#F5D36B"} />
      <text x="24" y="29.5" textAnchor="middle" fontSize="15" fontWeight="700" fill={inverse ? "#FFFFFF" : "#7A5600"} fontFamily="Arial, sans-serif">Au</text>
    </svg>
  );
  return inverse
    ? <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Bitcoin"><circle cx="24" cy="24" r="23" fill="#FFFFFF" stroke="#1B0E00" strokeWidth="2" /><path d={BTC_PATH} fill="#F7931A" /></svg>
    : <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}><circle cx="24" cy="24" r="24" fill="#F7931A" /><path d={BTC_PATH} fill="#FFFFFF" /></svg>;
}

const PICKED_KEY = "ao-quick-asset";
/** The chart's candle length, kept in this browser: 1 minute unless the player picked 5. */
const TIMEFRAME_KEY = "ao-quick-timeframe";
function readTimeframe(): Timeframe {
  try { return window.localStorage.getItem(TIMEFRAME_KEY) === "300" ? 300 : 60; } catch { return 60; }
}
function readStored<T>(key: string, parse: (text: string | null) => T, fallback: T): T {
  if (!key) return fallback;
  try { return parse(window.localStorage.getItem(key)); } catch { return fallback; }
}
function writeStored(key: string, value: string): void {
  if (!key) return;
  try { window.localStorage.setItem(key, value); } catch { /* storage full or blocked */ }
}
/** Under the stake cards: how the player's own start price and the round's result price differ. */
const START_PRICE_NOTE = "Your start price is the price when your bet went through. The result is judged from the round's own price when betting closes (\"Judged from\"), the same for every bet in the round, so it can be a little away from your start price.";

/** How many coins a phone shows before More. */
const PHONE_COINS = 4;

/** The asset picker (when more than one asset is on) and the rounds for the picked asset. */
export default function QuickRoundsPanel() {
  const assets = useMemo(() => quickRoundsAssets(import.meta.env as Record<string, unknown>, NETWORK.isTestnet, NETWORK.quickRoundsAddress), []);
  const [picked, setPicked] = useState<string>(() => {
    try { return new URLSearchParams(window.location.search).get("asset") ?? window.localStorage.getItem(PICKED_KEY) ?? "btc"; } catch { return "btc"; }
  });
  const comingSoon = NETWORK.customChain ? [] : COMING_SOON;
  const soonPicked = comingSoon.find((item) => item.key === picked) ?? null;
  const asset = assets.find((item) => item.key === picked) ?? assets[0];
  const [moreCoins, setMoreCoins] = useState(false);
  if (!asset) return null;
  const pick = (key: string) => { setPicked(key); try { window.localStorage.setItem(PICKED_KEY, key); } catch { /* storage blocked */ } };
  const tiles = assets.length + comingSoon.length;
  // Phones (owner, 29 Dec 2026, as in the preview): the first four coins and More, which opens the rest in place.
  // The picked coin always shows. Computers keep the full grid.
  const pickedIndex = soonPicked ? assets.length + comingSoon.indexOf(soonPicked) : assets.indexOf(asset);
  const extra = (index: number) => tiles > PHONE_COINS + 1 && index >= PHONE_COINS - (pickedIndex >= PHONE_COINS ? 1 : 0) && index !== pickedIndex;
  return (<>
    {tiles > 1 && (
      // Owner's rule (25 Dec 2026): ten coins in a fixed grid, five a row, so the picker never swipes left and right
      // (replaces the 23 Dec swiping row).
      <div className={`qr-assets${moreCoins ? " is-open" : ""}`} role="tablist" aria-label="Choose an asset" style={{ "--qr-count": tiles } as CSSProperties}>
        {assets.map((item, index) => {
          const active = !soonPicked && item.key === asset.key;
          return (
            <button key={item.key} type="button" role="tab" aria-selected={active} className={`${active ? "is-active" : ""}${extra(index) ? " qr-asset-extra" : ""}`} onClick={() => pick(item.key)}>
              <Coin size={20} asset={item.key} /><span className="qr-asset-label">{item.label}</span>
            </button>
          );
        })}
        {comingSoon.map((item, index) => (
          <button key={item.key} type="button" role="tab" aria-selected={soonPicked?.key === item.key} className={`qr-asset-soon${soonPicked?.key === item.key ? " is-active" : ""}${extra(assets.length + index) ? " qr-asset-extra" : ""}`} onClick={() => pick(item.key)}>
            <img src={item.logo} alt="" width={20} height={20} className="qr-asset-soon-logo" /><span className="qr-asset-label">{item.label}</span>
            <span className="qr-soon-badge">Soon</span>
          </button>
        ))}
        {tiles > PHONE_COINS + 1 && (
          <button type="button" className="qr-assets-more" aria-expanded={moreCoins} onClick={() => setMoreCoins(!moreCoins)}>
            <span className="qr-asset-label">{moreCoins ? "Less" : "More"}</span>
          </button>
        )}
      </div>
    )}
    {soonPicked ? <QuickRoundsComingSoon item={soonPicked} /> : <QuickRoundsAssetPanel key={asset.key} asset={asset} />}
  </>);
}

/**
 * Owner, 25 Dec 2026: Asset Chain's own RWA token is the tenth Quick Rounds coin. It isn't live yet (Zenith Finance's
 * RWA is a different token), so its place shows as "Coming soon" on testnet and, since the 26 Dec 2026 mainnet set
 * (its contract is deployed there but paused), on mainnet too. Rounds open once the token trades.
 */
const COMING_SOON: Array<{ key: string; label: string; name: string; logo: string }> = [
  { key: "rwa", label: "RWA", name: "Asset Chain RWA", logo: "/rwa-logo.png" },
];

function QuickRoundsComingSoon({ item }: { item: (typeof COMING_SOON)[number] }) {
  return (
    <section className="quick-rounds" data-asset={item.key} aria-label={`Quick Rounds: ${item.name}, coming soon`}>
      <article className="qr-ticket qr-ticket-soon">
        <div className="qr-ticket-top">
          <span className="qr-coin-logo is-inverse qr-soon-logo"><img src={item.logo} alt="" width={72} height={72} /></span>
          <strong className="qr-ticket-title">{item.name}</strong>
          <span className="qr-ticket-sub">Quick Rounds</span>
          <strong className="qr-ticket-countdown qr-soon-title">Coming soon</strong>
        </div>
        <p className="qr-soon-note">
          Five-minute UP or DOWN rounds on Asset Chain's own RWA token open as soon as the token goes live. Until then,
          pick another coin above to play.
        </p>
      </article>
    </section>
  );
}

/** How much one "allow" covers: 100, the most a round takes. */
const ALLOW_AT_A_GO = (decimals: number) => parseUnits("100", decimals);

function QuickRoundsAssetPanel({ asset }: { asset: QuickAsset }) {
  const contract = asset.address as Address;
  const decimals = feeTokenDecimals();
  const symbol = NETWORK.feeToken.symbol;
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const onChain = isConnected && chainId === CONFIGURED_CHAIN_ID;
  const publicClient = usePublicClient({ chainId: CONFIGURED_CHAIN_ID });
  const { writeContractAsync } = useWriteContract();
  const { switchChain, isPending: switching } = useSwitchChain();
  const fmt = (value: bigint) => formatUnits(value, decimals);

  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const betting = Math.floor(now / ROUND) * ROUND + ROUND; // lock time of the round taking bets
  const [step, setStep] = useState<Timeframe>(readTimeframe);
  const pickStep = (next: Timeframe) => { setStep(next); writeStored(TIMEFRAME_KEY, String(next)); };

  // ------------------------------------------------------------ the wallet's rounds (from Bet events)
  // The search through past Bet events is saved in the browser per wallet and contract, so My stakes shows at once
  // when the page is opened again and only new blocks are read (owner's report, 12 Dec 2026: it was slow to appear,
  // because every visit read the chain again from the contract's first block, one piece at a time).
  const historyKey = address ? `ao-quick-history:${CONFIGURED_CHAIN_ID}:${contract.toLowerCase()}:${address.toLowerCase()}` : "";
  const [myRounds, setMyRounds] = useState<number[]>(() => readQuickHistory(historyKey)?.rounds ?? []);
  const [myBets, setMyBets] = useState<RoundBets>(() => readQuickHistory(historyKey)?.bets ?? {});
  const scanned = useRef<{ key: string; block: bigint } | null>(null);
  const loadHistory = useCallback(async () => {
    if (!publicClient || !address || !historyKey) return;
    if (scanned.current?.key !== historyKey) {
      const saved = readQuickHistory(historyKey);
      // A history saved before bets had blocks is read again from the start (once), keeping its rounds on screen.
      scanned.current = { key: historyKey, block: saved?.bets ? saved.block : startBlockFor(asset) - 1n };
      setMyRounds(saved?.rounds ?? []);
      setMyBets(saved?.bets ?? {});
    }
    const latest = await publicClient.getBlockNumber();
    const ranges: Array<[bigint, bigint]> = [];
    for (let from = scanned.current.block + 1n; from <= latest; from += LOG_CHUNK) {
      ranges.push([from, from + LOG_CHUNK - 1n > latest ? latest : from + LOG_CHUNK - 1n]);
    }
    const savedHistory = readQuickHistory(historyKey);
    const found = new Set<number>(savedHistory?.rounds ?? []);
    const bets: RoundBets = { ...(savedHistory?.bets ?? {}) };
    // A few pieces at a time instead of one after another.
    for (let i = 0; i < ranges.length; i += HISTORY_PARALLEL) {
      const batch = ranges.slice(i, i + HISTORY_PARALLEL);
      const results = await Promise.all(batch.map(([fromBlock, toBlock]) =>
        publicClient.getLogs({ address: contract, event: betEvent, args: { account: address }, fromBlock, toBlock })));
      for (const logs of results) for (const log of logs) {
        if (log.args.round === undefined) continue;
        const round = Number(log.args.round);
        found.add(round);
        if (log.blockNumber !== null && log.args.amount !== undefined) {
          const key = String(round);
          const blockKey = log.blockNumber.toString();
          // Two bets in one block (rare) are added together.
          const before = BigInt(bets[key]?.[blockKey] ?? "0");
          bets[key] = { ...bets[key], [blockKey]: (before + log.args.amount).toString() };
        }
      }
      if (scanned.current?.key !== historyKey) return; // the wallet or coin changed meanwhile
      const block = batch[batch.length - 1][1];
      scanned.current = { key: historyKey, block };
      const rounds = [...found].sort((a, b) => b - a);
      writeQuickHistory(historyKey, block, rounds, bets);
      setMyRounds((previous) => previous.length === rounds.length && previous.every((round, index) => round === rounds[index]) ? previous : rounds);
      setMyBets({ ...bets });
    }
  }, [publicClient, address, contract, asset, historyKey]);
  useEffect(() => {
    void loadHistory().catch(() => undefined);
    const timer = window.setInterval(() => void loadHistory().catch(() => undefined), 20_000);
    return () => window.clearInterval(timer);
  }, [loadHistory]);

  // ------------------------------------------------------------ on-chain reads
  // The round taking bets, the last 30 minutes of rounds (so running bets show even if the event lookup fails) and
  // every round in the wallet's history.
  // Owner, 28 Dec 2026: results are recorded a few seconds after a round ends, so for the first 30 seconds after each
  // round's end the rounds are read every 2 seconds and the result shows at once; otherwise at the usual pace.
  const sinceRoundEnd = now - (betting - ROUND);
  const resultWatch = (usual: number) => (sinceRoundEnd < 30 ? 2_000 : usual);
  const watched = useMemo(() => {
    const recent = Array.from({ length: 7 }, (_, i) => betting - ROUND * i);
    return [...new Set([...recent, ...myRounds])];
  }, [betting, myRounds]);
  const roundReads = useReadContracts({
    contracts: watched.map((round) => ({ address: contract, abi: quickAbi, functionName: "getRound" as const, args: [BigInt(round)], chainId: CONFIGURED_CHAIN_ID })),
    query: { refetchInterval: resultWatch(10_000) },
  });
  // The owner wallet runs the contract, so it does not bet.
  const ownerRead = useReadContracts({
    contracts: [{ address: contract, abi: quickAbi, functionName: "owner" as const, chainId: CONFIGURED_CHAIN_ID }],
    query: { staleTime: 300_000, retry: false },
  });
  const ownerAddress = ownerRead.data?.[0]?.status === "success" ? (ownerRead.data[0].result as string) : null;
  const isOwnerWallet = Boolean(address && ownerAddress && ownerAddress.toLowerCase() === address.toLowerCase());
  // The Support admin wallet watches the rounds but doesn't bet.
  const viewOnly = useViewOnlyWallet();
  const mineReads = useReadContracts({
    contracts: address ? watched.flatMap((round) => [
      { address: contract, abi: quickAbi, functionName: "positionOf" as const, args: [BigInt(round), address], chainId: CONFIGURED_CHAIN_ID },
      { address: contract, abi: quickAbi, functionName: "claimableOf" as const, args: [BigInt(round), address], chainId: CONFIGURED_CHAIN_ID },
    ]) : [],
    query: { enabled: Boolean(address), refetchInterval: resultWatch(10_000) },
  });
  const viewAt = (index: number): RoundView | null => {
    const r = roundReads.data?.[index]?.result as readonly [bigint, bigint, bigint, bigint, number, bigint, number, number] | undefined;
    return r ? { upPool: r[0], downPool: r[1], feeBps: r[2], startPrice: r[3], startSource: r[4], endPrice: r[5], endSource: r[6], state: r[7] } : null;
  };
  const stakes: Stake[] = watched.map((round, index) => {
    const position = mineReads.data?.[index * 2]?.result as readonly [bigint, boolean, boolean] | undefined;
    const claimable = mineReads.data?.[index * 2 + 1]?.result as readonly [bigint, bigint, boolean] | undefined;
    return { round, amount: position?.[0] ?? 0n, up: position?.[1] ?? false, claimed: position?.[2] ?? false,
      payout: claimable?.[0] ?? 0n, view: viewAt(index) };
  }).filter((stake) => stake.amount > 0n);
  const settledState = (state?: number) => state === S.UP || state === S.DOWN || state === S.REFUND;
  // Still running: by the contract's state, or by the clock while the state is loading.
  const running = stakes.filter((stake) => stake.view ? !settledState(stake.view.state) : now < stake.round + ROUND + 120).sort((a, b) => b.round - a.round);
  const settled = stakes.filter((stake) => stake.view && settledState(stake.view.state)).sort((a, b) => b.round - a.round);
  const toCollect = settled.filter((stake) => stake.payout > 0n);
  const collectTotal = toCollect.reduce((sum, stake) => sum + stake.payout, 0n);

  const bettingView = viewAt(0);
  // The round that is live now started when the previous betting closed; its start price is the chart's dashed line.
  const liveStart = contractPrice(viewAt(1)?.startPrice ?? 0n);
  const feed = usePriceFeed(asset.key, step);
  const priceNow = feed.price;
  const latestPrice = useRef<number | null>(null);
  latestPrice.current = priceNow;

  // ------------------------------------------------------------ the player's own start price
  // Owner's request (21 Dec 2026): after staking, the player sees the price they entered at ("Your start price"),
  // then the price now while the round runs, then the close price, so they can follow their bet from start to close.
  // The contract keeps no price per bet (see utils/yourStartPrice.ts), so it is kept in this browser.
  const startKey = address ? startPricesKey(CONFIGURED_CHAIN_ID, contract, address) : "";
  const [startPrices, setStartPrices] = useState<SavedStartPrices>(() => readStartPrices(startKey));
  useEffect(() => { setStartPrices(readStartPrices(startKey)); }, [startKey]);
  const saveStartPrice = useCallback((round: number, block: bigint, bet: { amount: bigint; price: number; from: "live" | "chart" }) => {
    if (!startKey) return;
    // Read storage again first: another tab may have saved a price meanwhile.
    const next = withBetPrice(readStartPrices(startKey), round, block, { amount: bet.amount.toString(), price: bet.price, from: bet.from });
    writeStartPrices(startKey, next);
    setStartPrices(next);
  }, [startKey]);
  // Bets made on another device, or before this change: the exchange's price for the minute the bet was recorded.
  const tried = useRef(new Set<string>());
  const findStartPrices = useCallback(async (rounds: number[]) => {
    if (!publicClient || !startKey) return;
    let looked = 0;
    for (const round of rounds) {
      const missing = yourStartPrice(readStartPrices(startKey), round, myBets[String(round)])?.missing
        ?? Object.keys(myBets[String(round)] ?? {});
      for (const blockKey of missing) {
        const id = `${startKey}:${round}:${blockKey}`;
        if (tried.current.has(id) || looked >= 6) continue; // a few at a time; the rest on the next pass
        tried.current.add(id);
        looked += 1;
        try {
          const block = await publicClient.getBlock({ blockNumber: BigInt(blockKey) });
          const time = Number(block.timestamp);
          let price: number | null = null;
          for (const source of chartSourcesFor(asset.key)) {
            try {
              const response = await fetch(candleAtUrl(source, asset.key, time, API_BASE_URL), { cache: "force-cache" });
              if (!response.ok) continue;
              const body: unknown = await response.json();
              price = priceAt(source === "Coinbase" ? parseCoinbaseCandles(body) : parseBinanceCandles(body), time);
              if (price !== null) break;
            } catch { /* try the other exchange */ }
          }
          if (price !== null) saveStartPrice(round, BigInt(blockKey), { amount: BigInt(myBets[String(round)]![blockKey]!), price, from: "chart" });
        } catch { /* the chain or the exchange can't be reached now; tried again when the page opens next */ }
      }
    }
  }, [publicClient, startKey, myBets, asset.key, saveStartPrice]);

  // ------------------------------------------------------------ entry prices on the chart
  // Owner's request (19 Dec 2026): every predictor's entry price on the chart, accurate. The contract records one entry
  // price per round, its start price (the price when betting closes), and every bet in that round is judged from it.
  // So each round on the chart that has bets gets its recorded start price, with how many wallets bet each way.
  const chartRounds = useMemo(() => {
    const live = betting - ROUND;
    const count = Math.ceil((CHART_MINUTES * 60) / ROUND) + 1;
    return Array.from({ length: count }, (_, i) => live - ROUND * i);
  }, [betting]);
  const chartRoundReads = useReadContracts({
    contracts: chartRounds.map((round) => ({ address: contract, abi: quickAbi, functionName: "getRound" as const, args: [BigInt(round)], chainId: CONFIGURED_CHAIN_ID })),
    query: { refetchInterval: resultWatch(15_000) },
  });
  // Bet events are read for the chart's rounds, the round taking bets (wallets per side) and the last 16 finished rounds.
  const logRounds = useMemo(() => [...new Set([betting, ...chartRounds, ...pastRounds(betting, ROUND, RESULTS_SHOWN)])], [betting, chartRounds]);
  const [roundBets, setRoundBets] = useState<Array<{ round: number; account: string; up: boolean }>>([]);
  const loadRoundBets = useCallback(async () => {
    if (!publicClient) return;
    const latest = await publicClient.getBlockNumber();
    // The last LOG_CHUNK blocks reach back well over an hour, and only the chart's rounds are asked for.
    const logs = await publicClient.getLogs({
      address: contract, event: betEvent, args: { round: logRounds.map((round) => BigInt(round)) },
      fromBlock: latest > LOG_CHUNK ? latest - LOG_CHUNK + 1n : 0n, toBlock: latest,
    });
    const bets = logs.flatMap((log) => log.args.round !== undefined && log.args.account && log.args.up !== undefined
      ? [{ round: Number(log.args.round), account: log.args.account, up: log.args.up }] : []);
    setRoundBets((previous) => previous.length === bets.length && previous.every((bet, i) => bet.round === bets[i]!.round && bet.account === bets[i]!.account) ? previous : bets);
  }, [publicClient, contract, logRounds]);
  useEffect(() => {
    void loadRoundBets().catch(() => undefined);
    const timer = window.setInterval(() => void loadRoundBets().catch(() => undefined), 15_000);
    return () => window.clearInterval(timer);
  }, [loadRoundBets]);
  const chartStates = useMemo(() => {
    const prices = new Map<number, number>();
    const states = new Map<number, number>();
    const outcomes = new Map<number, RoundOutcome>();
    // Every price the contract recorded, by the 5-minute boundary it was taken at (a round's start and its close).
    const recorded = new Map<number, number>();
    chartRounds.forEach((round, index) => {
      const r = chartRoundReads.data?.[index]?.result as readonly [bigint, bigint, bigint, bigint, number, bigint, number, number] | undefined;
      if (!r) return;
      prices.set(round, contractPrice(r[3]));
      if (r[3] > 0n) recorded.set(round, contractPrice(r[3]));
      if (r[5] > 0n) recorded.set(round + ROUND, contractPrice(r[5]));
      states.set(round, r[7]);
      const outcome = roundOutcome(r[3], r[4], r[5], r[6]);
      if (outcome) outcomes.set(round, outcome);
    });
    return { prices, states, outcomes, recorded };
  }, [chartRounds, chartRoundReads.data]);
  // The chart's candles, with each round's recorded price as the close of the candle that ends when it was taken, so a
  // settled round's close on the chart is exactly the price that decided it.
  const chartCandles = useMemo(() => withRecordedCloses(feed.candles, step, chartStates.recorded), [feed.candles, step, chartStates.recorded]);
  const entries = useMemo(() => roundEntries(roundBets, chartStates.prices, address), [roundBets, chartStates, address]);
  const chartEntries = useMemo<ChartEntry[]>(() => entries.map((entry) => {
    const state = chartStates.states.get(entry.round);
    return { round: entry.round, price: entry.price, label: entryLabel(entry, clock(entry.round)), running: state === S.LIVE || state === S.AWAITING };
  }), [entries, chartStates]);
  const liveEntry = entries.find((entry) => entry.round === betting - ROUND) ?? null;
  const myBet = stakes.find((stake) => stake.round === betting);
  const upPool = bettingView?.upPool ?? 0n;
  const downPool = bettingView?.downPool ?? 0n;
  // The coin's last 16 finished rounds, oldest first, with a count of each result (owner's request, 22 Dec 2026; was 10):
  // how each one ended, from its recorded prices, or, for a round with none recorded, from the chart's exchange prices.
  const resultRounds = useMemo(() => pastRounds(betting, ROUND, RESULTS_SHOWN), [betting]);
  const resultReads = useReadContracts({
    contracts: resultRounds.map((round) => ({ address: contract, abi: quickAbi, functionName: "getRound" as const, args: [BigInt(round)], chainId: CONFIGURED_CHAIN_ID })),
    query: { refetchInterval: resultWatch(30_000) },
  });
  const resultViews = useMemo(() => new Map(resultRounds.map((round, index) => [round, readView(resultReads.data?.[index]?.result)] as const)), [resultRounds, resultReads.data]);
  const recentResults = resultRounds.flatMap((round) => {
    const view = resultViews.get(round);
    const recorded = view ? roundOutcome(view.startPrice, view.startSource, view.endPrice, view.endSource) : null;
    if (recorded) return [{ round, outcome: recorded, fromChart: false }];
    const moved = exchangeOutcome(chartCandles, step, round);
    return moved ? [{ round, outcome: moved, fromChart: true }] : [];
  }).reverse();
  const tally = resultTally(recentResults.map(({ outcome }) => outcome));

  // Past rounds (owner's request, 22 Dec 2026): any earlier round, 16 to a page, with its price to beat, close price,
  // result and pools. The first page is the same 16 rounds as the results strip.
  const [pastPage, setPastPage] = useState(0);
  const [pastOpen, setPastOpen] = useState<number | null>(null);
  const pastList = useMemo(() => pastRounds(betting, ROUND, RESULTS_SHOWN, pastPage), [betting, pastPage]);
  const pastReads = useReadContracts({
    contracts: pastList.map((round) => ({ address: contract, abi: quickAbi, functionName: "getRound" as const, args: [BigInt(round)], chainId: CONFIGURED_CHAIN_ID })),
    query: { enabled: pastPage > 0 },
  });
  const pastView = (round: number, index: number) => pastPage === 0 ? resultViews.get(round) ?? null : readView(pastReads.data?.[index]?.result);

  // The round strip (owner's request, 22 Dec 2026): the round running now, the one taking bets, the two after it, and
  // past rounds. The contract takes bets on one round at a time, so later rounds show when they open.
  const [roundPick, setRoundPick] = useState<"live" | "next" | "later1" | "later2" | "past">("live");
  const [chartOpen, setChartOpen] = useState(false);
  const winning = whoIsWinning(liveStart, priceNow);
  const bettingWallets = walletsPerSide(roundBets, betting);

  // ------------------------------------------------------------ the player's own bets on the chart
  // When each bet went in (from its block), for its UP or DOWN mark on the chart. Only bets within the chart's time.
  const [betTimes, setBetTimes] = useState<Record<string, number>>({});
  const timesTried = useRef(new Set<string>());
  const chartFrom = now - CHART_MINUTES * step - ROUND;
  const blocksToTime = stakes.filter((stake) => stake.round >= chartFrom)
    .flatMap((stake) => Object.keys(myBets[String(stake.round)] ?? {}))
    .filter((block) => betTimes[block] === undefined && !timesTried.current.has(block))
    .slice(0, 6).join(",");
  useEffect(() => {
    if (!publicClient || !blocksToTime) return;
    void (async () => {
      const found: Record<string, number> = {};
      for (const block of blocksToTime.split(",")) {
        timesTried.current.add(block);
        try { found[block] = Number((await publicClient.getBlock({ blockNumber: BigInt(block) })).timestamp); } catch { /* left without a mark */ }
      }
      if (Object.keys(found).length > 0) setBetTimes((previous) => ({ ...previous, ...found }));
    })();
  }, [publicClient, blocksToTime]);
  // Each running bet as a line at the player's start price, labelled with its side, stake and what it would win or lose
  // if the round ended now. Winnings follow the round's own start price, which decides the result (and the contract's
  // pools and fee), so the label never says "winning" when the round says otherwise.
  const chartBets: ChartBet[] = stakes.filter((stake) => stake.round >= chartFrom).map((stake) => {
    const blocks = Object.keys(myBets[String(stake.round)] ?? {}).sort((a, b) => Number(a) - Number(b));
    const time = blocks.map((block) => betTimes[block]).find((value): value is number => value !== undefined) ?? null;
    const state = stake.view?.state ?? (now < stake.round ? S.BETTING : now < stake.round + ROUND ? S.LIVE : S.AWAITING);
    if (state !== S.BETTING && state !== S.LIVE && state !== S.AWAITING) return { round: stake.round, up: stake.up, time, line: null };
    const judged = contractPrice(stake.view?.startPrice ?? 0n);
    const price = yourStartPrice(startPrices, stake.round, myBets[String(stake.round)])?.price ?? (judged > 0 ? judged : null);
    let tail = "result soon";
    if (state === S.BETTING) tail = `starts ${clock(stake.round)}`;
    else if (state === S.LIVE) {
      const ahead = priceNow !== null ? aheadSoFar(stake.up, judged, priceNow) : null;
      const net = stake.view ? liveNet(stake.amount, stake.up, stake.view.upPool, stake.view.downPool, stake.view.feeBps, ahead) : null;
      tail = net === null ? "live" : `${signedAmount(net, decimals)} ${symbol}`;
    }
    const title = `${stake.up ? "UP" : "DOWN"} ${fmt(stake.amount)} · ${tail}`;
    return { round: stake.round, up: stake.up, time, line: price !== null ? { price, title } : null };
  });

  // ------------------------------------------------------------ tabs and swiping
  // A link an AI assistant prepared fills in this asset's direction, amount or tab; the person still checks and confirms.
  const [agentPrefill] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const prefill = readAgentPrefill(window.location.search);
    return (params.get("asset") ?? "").toLowerCase() === asset.key ? prefill : readAgentPrefill("");
  });
  const [tab, setTab] = useState<Tab>(() => agentPrefill.tab ?? "live");
  const [roundsRowRef, roundsEdges] = useScrollEdges<HTMLElement>(tab);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (event: TouchEvent) => { const t = event.touches[0]; if (t) touch.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (event: TouchEvent) => {
    const start = touch.current; const t = event.changedTouches[0];
    touch.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x; const dy = t.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return; // sideways swipes only
    const index = TABS.indexOf(tab);
    setTab(TABS[Math.max(0, Math.min(TABS.length - 1, index + (dx < 0 ? 1 : -1)))]!);
  };
  const [shown, setShown] = useState(PAGE);
  // Finished rounds with no recorded start or close price (they are refunded): the exchange's price at those moments,
  // so the card still shows where the price closed and how it moved (owner's report, 22 Dec 2026).
  const [boundaryPrices, setBoundaryPrices] = useState<Record<string, number>>({});
  const boundaryTried = useRef(new Set<number>());
  const boundariesNeeded = settled.slice(0, shown)
    .filter((stake) => stake.view && (stake.view.startPrice === 0n || stake.view.endPrice === 0n))
    .flatMap((stake) => [stake.round, stake.round + ROUND])
    .filter((boundary) => boundaryPrices[String(boundary)] === undefined && !boundaryTried.current.has(boundary))
    .slice(0, 6).join(",");
  useEffect(() => {
    if (!boundariesNeeded) return;
    void (async () => {
      const found: Record<string, number> = {};
      for (const boundary of boundariesNeeded.split(",").map(Number)) {
        boundaryTried.current.add(boundary);
        for (const source of chartSourcesFor(asset.key)) {
          try {
            // The price at a boundary: the close of the minute that ends there.
            const response = await fetch(candleAtUrl(source, asset.key, boundary - 60, API_BASE_URL), { cache: "force-cache" });
            if (!response.ok) continue;
            const body: unknown = await response.json();
            const price = priceAt(source === "Coinbase" ? parseCoinbaseCandles(body) : parseBinanceCandles(body), boundary - 1);
            if (price !== null) { found[String(boundary)] = price; break; }
          } catch { /* try the other exchange */ }
        }
      }
      if (Object.keys(found).length > 0) setBoundaryPrices((previous) => ({ ...previous, ...found }));
    })();
  }, [boundariesNeeded, asset.key]);
  const roundsNeedingStart = [...running, ...settled.slice(0, shown)]
    .filter((stake) => yourStartPrice(startPrices, stake.round, myBets[String(stake.round)])?.missing.length !== 0)
    .map((stake) => stake.round).join(",");
  useEffect(() => {
    if (!roundsNeedingStart) return;
    void findStartPrices(roundsNeedingStart.split(",").map(Number)).catch(() => undefined);
  }, [roundsNeedingStart, findStartPrices]);

  // ------------------------------------------------------------ betting
  const [open, setOpen] = useState(() => agentPrefill.direction !== null);
  const [side, setSide] = useState<"up" | "down" | null>(() => agentPrefill.direction);
  const [amount, setAmount] = useState(() => agentPrefill.amount ?? "10");
  const [busy, setBusy] = useState<"" | "bet" | "claim">("");
  const [message, setMessage] = useState("");
  const [placed, setPlaced] = useState("");
  const toUnits = (text: string) => { try { return parseUnits(text.trim() || "0", decimals); } catch { return 0n; } };
  const stakeUnits = toUnits(amount);
  // "Same again": the wallet's last side and stake on this coin, kept in this browser.
  const lastKey = address ? lastBetKey(CONFIGURED_CHAIN_ID, contract, address) : "";
  const [lastBet, setLastBet] = useState<LastBet | null>(() => readStored(lastKey, parseLastBet, null));
  useEffect(() => { setLastBet(readStored(lastKey, parseLastBet, null)); }, [lastKey]);
  const winIf = (up: boolean) => {
    if (stakeUnits === 0n) return 0n;
    const mine = (up ? upPool : downPool) + stakeUnits;
    const profit = (stakeUnits * (up ? downPool : upPool)) / mine;
    return stakeUnits + profit - profit / 10n;
  };
  const multiplier = (up: boolean) => {
    const mine = up ? upPool : downPool; const other = up ? downPool : upPool;
    return mine === 0n || other === 0n ? "—" : `${(1 + (Number(other) / Number(mine)) * 0.9).toFixed(1)}×`;
  };
  const choose = (pick: "up" | "down") => { setSide(myBet ? (myBet.up ? "up" : "down") : pick); setOpen(true); setMessage(""); };
  // A round takes one side per wallet: a prefilled direction gives way to the side this wallet already bet on.
  useEffect(() => {
    if (myBet && side !== null && (side === "up") !== myBet.up) setSide(myBet.up ? "up" : "down");
  }, [myBet, side]);
  const remaining = parseUnits("100", decimals) - (myBet?.amount ?? 0n);

  async function placeBet(again?: LastBet) {
    // "Same again" passes the last bet; otherwise the side and stake picked in the panel.
    const pickedSide = again ? (again.up ? "up" : "down") : side;
    const amountText = again?.amount ?? amount;
    const stakeUnits = toUnits(amountText);
    if (!address || !publicClient || !pickedSide || isOwnerWallet || viewOnly) return;
    setMessage("");
    const up = pickedSide === "up";
    if (myBet && myBet.up !== up) {
      setMessage(`You already bet ${myBet.up ? "UP" : "DOWN"} in this round, and a round takes one side per wallet.`);
      return;
    }
    if (stakeUnits < parseUnits("1", decimals) || stakeUnits > remaining) {
      setMessage(`Stake from 1 to 100 ${symbol} per round${myBet ? " (including what you already staked)" : ""}.`);
      return;
    }
    if (!await stakeAllowedByPlaySettings(address, Number(amountText))) {
      setMessage("This wallet has a daily limit or a break in place, so this bet can't be placed now. See Portfolio → Responsible play.");
      return;
    }
    // Insufficient funds: say so plainly before the wallet opens (owner's rule, 7 Dec 2026).
    const [tokenBalance, gasBalance] = await Promise.all([
      publicClient.readContract({ address: FEE_TOKEN_ADDRESS, abi: feeTokenAbi, functionName: "balanceOf", args: [address] }).catch(() => null) as Promise<bigint | null>,
      publicClient.getBalance({ address }).catch(() => null),
    ]);
    if (tokenBalance !== null && tokenBalance < stakeUnits) {
      setMessage(insufficientFundsMessage({ need: fmt(stakeUnits), have: fmt(tokenBalance) }));
      return;
    }
    if (gasBalance !== null && gasBalance < MIN_GAS_WEI) {
      setMessage(insufficientGasMessage());
      return;
    }
    const round = betting;
    setBusy("bet");
    try {
      const allowance = await publicClient.readContract({ address: FEE_TOKEN_ADDRESS, abi: feeTokenAbi, functionName: "allowance", args: [address, contract] }) as bigint;
      if (allowance < stakeUnits) {
        // Allow 100 at a go (the most one round takes), so the next bets need one tap each (owner's rule, 7 Dec 2026).
        const allowUnits = stakeUnits > ALLOW_AT_A_GO(decimals) ? stakeUnits : ALLOW_AT_A_GO(decimals);
        setMessage(`Step 1 of 2: allow ${fmt(allowUnits)} ${symbol} once, so your next bets need one tap. Nothing is spent until you bet.`);
        const approval = await writeContractAsync({ address: FEE_TOKEN_ADDRESS, abi: feeTokenAbi, functionName: "approve", args: [contract, allowUnits], chainId: CONFIGURED_CHAIN_ID });
        await publicClient.waitForTransactionReceipt({ hash: approval });
      }
      if (Math.floor(Date.now() / 1000) >= round) { setMessage("Betting for that round just closed. Try the next one."); return; }
      setMessage(allowance < stakeUnits ? "Step 2 of 2: confirm your bet." : "Confirm your bet in your wallet.");
      const hash = await writeContractAsync({ address: contract, abi: quickAbi, functionName: "bet", args: [BigInt(round), up, stakeUnits], chainId: CONFIGURED_CHAIN_ID });
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      setBetTimes((previous) => ({ ...previous, [receipt.blockNumber.toString()]: Math.floor(Date.now() / 1000) }));
      const saved: LastBet = { up, amount: amountText.trim() };
      writeStored(lastKey, JSON.stringify(saved));
      setLastBet(parseLastBet(JSON.stringify(saved)));
      // The player's start price: the live price at the moment the bet went through.
      const entryPrice = latestPrice.current;
      if (entryPrice !== null) saveStartPrice(round, receipt.blockNumber, { amount: stakeUnits, price: entryPrice, from: "live" });
      setMyRounds((previous) => previous.includes(round) ? previous : [round, ...previous]);
      setMyBets((previous) => ({ ...previous, [String(round)]: { ...previous[String(round)], [receipt.blockNumber.toString()]: stakeUnits.toString() } }));
      setPlaced(`Bet placed: ${amountText.trim()} ${symbol} on ${asset.label} ${up ? "UP" : "DOWN"}, round ${clock(round)}${entryPrice !== null ? `. Your start price: ${dollars(entryPrice)}` : ""}`);
      setMessage(""); setOpen(false); setTab("mine");
      void mineReads.refetch(); void roundReads.refetch();
    } catch (error) {
      setMessage(friendlyError(error, "The bet did not go through."));
    } finally { setBusy(""); }
  }

  const sameAgain = () => {
    if (!lastBet) return;
    setSide(lastBet.up ? "up" : "down"); setAmount(lastBet.amount); setOpen(true);
    void placeBet(lastBet);
  };

  async function collectRounds(list: Stake[]): Promise<boolean> {
    if (!publicClient || list.length === 0) return false;
    const batch = list.slice(0, 50);
    setBusy("claim"); setMessage("");
    try {
      const hash = await writeContractAsync({ address: contract, abi: quickAbi, functionName: "claim", args: [batch.map((stake) => BigInt(stake.round))], chainId: CONFIGURED_CHAIN_ID });
      await publicClient.waitForTransactionReceipt({ hash });
      setMessage(`${fmt(batch.reduce((sum, stake) => sum + stake.payout, 0n))} ${symbol} sent to your wallet.`);
      void mineReads.refetch();
      return true;
    } catch (error) {
      setMessage(friendlyError(error, "Collecting did not go through."));
      return false;
    } finally { setBusy(""); }
  }
  const collectAll = () => collectRounds(toCollect);

  // ------------------------------------------------------------ result pop-up, totals and alerts
  // A pop-up when one of the wallet's rounds ends (once per round, for rounds that ended in the last half hour).
  const seenKey = address ? resultsSeenKey(CONFIGURED_CHAIN_ID, contract, address) : "";
  const [seen, setSeen] = useState<number[]>(() => readStored(seenKey, parseSeen, []));
  useEffect(() => { setSeen(readStored(seenKey, parseSeen, [])); }, [seenKey]);
  const fresh = seenKey ? freshResults(settled.map((stake) => stake.round), seen, now) : [];
  const resultStake = fresh.length > 0 ? settled.find((stake) => stake.round === fresh[0]) ?? null : null;
  const resultNet = resultStake?.view
    ? settledNet(resultStake.view.state, resultStake.amount, resultStake.up, resultStake.view.upPool, resultStake.view.downPool, resultStake.view.feeBps)
    : null;
  const closeResults = () => {
    const next = [...new Set([...fresh, ...seen])].sort((a, b) => b - a).slice(0, 300);
    writeStored(seenKey, JSON.stringify(next));
    setSeen(next);
  };

  // The wallet's results on this coin: today (rounds that ended today) and since it started playing.
  const played: PlayedRound[] = settled.flatMap((stake) => {
    const view = stake.view!;
    const net = settledNet(view.state, stake.amount, stake.up, view.upPool, view.downPool, view.feeBps);
    return net === null ? [] : [{ round: stake.round, net }];
  });
  const midnight = (() => { const day = new Date(now * 1000); day.setHours(0, 0, 0, 0); return Math.floor(day.getTime() / 1000); })();
  const today = quickTotals(played, midnight - ROUND);
  const allTime = quickTotals(played);

  // Alerts: a tone and a short vibration 10 seconds before betting closes (while the stake panel is open or the wallet
  // has a bet in that round), and when a round of the wallet's ends. On unless turned off.
  const [alerts, setAlerts] = useState(() => readStored(ALERTS_KEY, alertsOn, true));
  const toggleAlerts = () => {
    const next = !alerts;
    setAlerts(next);
    writeStored(ALERTS_KEY, next ? "on" : "off");
    if (next) playAlert("close");
  };
  const closeAlerted = useRef(0);
  const secondsLeft = betting - now;
  const wantsCloseAlert = open || Boolean(myBet);
  useEffect(() => {
    if (!alerts || !wantsCloseAlert || secondsLeft > 10 || secondsLeft <= 0 || closeAlerted.current === betting) return;
    if (document.visibilityState !== "visible") return;
    closeAlerted.current = betting;
    playAlert("close");
  }, [alerts, wantsCloseAlert, secondsLeft, betting]);
  const resultAlerted = useRef(0);
  const resultRound = resultStake?.round ?? 0;
  const resultSign = resultNet === null ? 0 : resultNet > 0n ? 1 : resultNet < 0n ? -1 : 0;
  useEffect(() => {
    if (!alerts || resultRound === 0 || resultAlerted.current === resultRound) return;
    resultAlerted.current = resultRound;
    playAlert(resultSign > 0 ? "win" : resultSign < 0 ? "lose" : "close");
  }, [alerts, resultRound, resultSign]);

  // ------------------------------------------------------------ rows
  // Owner's request (11 Dec 2026): every stake card shows its prices plainly, so people know what decided it.
  const moveText = (from: number, to: number) => {
    const move = priceMove(from, to);
    if (!move) return null;
    return <span className={move.direction === "up" ? "qr-green" : move.direction === "down" ? "qr-red" : "qr-muted"}>{move.text}</span>;
  };
  const priceRows = (rows: [string, ReactNode][]) => (
    <dl className="qr-facts qr-card-prices">
      {rows.map(([name, value]) => <div key={name} className="qr-card-price"><dt>{name}</dt><dd>{value}</dd></div>)}
    </dl>
  );
  const runningRow = (stake: Stake) => {
    const state = stake.view?.state ?? (now < stake.round ? S.BETTING : now < stake.round + ROUND ? S.LIVE : S.AWAITING);
    const badge = state === S.BETTING ? { text: "Taking bets", cls: "is-betting" } : state === S.LIVE ? { text: "LIVE", cls: "is-live" } : { text: "Waiting for price", cls: "is-waiting" };
    const detail = state === S.BETTING ? `Betting closes in ${countdown(stake.round - now)}`
      : state === S.LIVE ? `Result in ${countdown(stake.round + ROUND - now)}`
      : "Live time is over · the end price comes in a few seconds";
    // The player's own start price, the price now (moving), and the round's price that decides the result.
    const yours = yourStartPrice(startPrices, stake.round, myBets[String(stake.round)])?.price ?? null;
    const judged = contractPrice(stake.view?.startPrice ?? 0n);
    const sourceTitle = stake.view?.startSource ? `From ${sourceName(stake.view.startSource, asset.key)}` : undefined;
    const rows: [string, ReactNode][] = [["Your start price", yours !== null ? dollars(yours) : <span className="qr-muted">{feed.status === "error" ? "Not available" : "Finding it…"}</span>]];
    if (state === S.AWAITING) rows.push(["Close price", <span className="qr-muted">Coming in a few seconds</span>]);
    else if (priceNow !== null) rows.push(["Price now", <>{dollars(priceNow)}{yours !== null ? <span className="qr-card-move">{moveText(yours, priceNow)}</span> : null}</>]);
    rows.push(["Judged from", state === S.BETTING || judged === 0
      ? <span className="qr-muted">Set at {clock(stake.round)}</span>
      : <span title={sourceTitle}>{dollars(judged)}</span>]);
    const ahead = state === S.LIVE && priceNow !== null ? aheadSoFar(stake.up, judged, priceNow) : null;
    const right = state === S.BETTING ? countdown(stake.round - now) : state === S.LIVE ? countdown(stake.round + ROUND - now) : "…";
    return (
      <article key={stake.round} className="qr-stake-card">
        <Coin size={32} asset={asset.key} />
        <div className="qr-stake-main">
          <div className="qr-stake-top"><strong>Round {clock(stake.round)}</strong><span className={`qr-badge ${badge.cls}`}>{badge.text}</span></div>
          <span><strong className={stake.up ? "qr-green" : "qr-red"}>{stake.up ? "▲ UP" : "▼ DOWN"}</strong> <span className="qr-muted">· {fmt(stake.amount)} {symbol}</span></span>
          <span className="qr-muted qr-small">{detail}</span>
          {priceRows(rows)}
          {ahead && <span className={`qr-small ${ahead === "ahead" ? "qr-green" : ahead === "behind" ? "qr-red" : "qr-muted"}`} role="status">
            {ahead === "ahead" ? "Winning so far" : ahead === "behind" ? "Losing so far" : "Level so far"}
          </span>}
        </div>
        <strong className="qr-stake-right">{right}</strong>
      </article>
    );
  };
  const settledRow = (stake: Stake) => {
    const view = stake.view!;
    const won = (view.state === S.UP && stake.up) || (view.state === S.DOWN && !stake.up);
    const badge = view.state === S.REFUND ? { text: "Refund", cls: "is-waiting" } : view.state === S.UP ? { text: "UP won", cls: "is-up" } : { text: "DOWN won", cls: "is-down" };
    const right = stake.payout > 0n ? `+${Number(fmt(stake.payout)).toFixed(2)}` : stake.claimed ? "✓" : won ? "…" : "Lost";
    const rightCls = stake.payout > 0n ? (view.state === S.REFUND ? "" : "qr-green") : "qr-muted";
    const same = view.startPrice !== 0n && view.startPrice === view.endPrice;
    const yours = yourStartPrice(startPrices, stake.round, myBets[String(stake.round)])?.price ?? null;
    // A refunded round may have no recorded prices: the exchange's prices fill in the close and the move.
    const startShown = view.startPrice !== 0n ? contractPrice(view.startPrice) : boundaryPrices[String(stake.round)] ?? null;
    const endShown = view.endPrice !== 0n ? contractPrice(view.endPrice) : boundaryPrices[String(stake.round + ROUND)] ?? null;
    const exchangeNote = <span className="qr-muted qr-small"> exchange</span>;
    const notRecorded = <span className="qr-muted">Not recorded</span>;
    return (
      <article key={stake.round} className="qr-stake-card">
        <Coin size={32} asset={asset.key} />
        <div className="qr-stake-main">
          <div className="qr-stake-top"><strong>Round {clock(stake.round)}</strong><span className={`qr-badge ${badge.cls}`}>{badge.text}</span></div>
          <span><strong className={stake.up ? "qr-green" : "qr-red"}>{stake.up ? "▲ UP" : "▼ DOWN"}</strong> <span className="qr-muted">· {fmt(stake.amount)} {symbol}</span></span>
          {priceRows([
            ["Your start price", yours !== null ? dollars(yours) : <span className="qr-muted">—</span>],
            ["Close price", endShown === null ? notRecorded : <>{dollars(endShown)}{view.endPrice === 0n ? exchangeNote : null}{yours !== null ? <span className="qr-card-move">{moveText(yours, endShown)}</span> : null}</>],
            ["Judged from", view.startPrice === 0n ? <span className="qr-muted">Not judged</span> : usd(view.startPrice)],
            ["Round move", same ? <span className="qr-muted">Same price, refunded</span>
              : startShown !== null && endShown !== null ? <>{moveText(startShown, endShown)}{view.startPrice === 0n || view.endPrice === 0n ? exchangeNote : null}</> : notRecorded],
          ])}
          {view.state === S.REFUND && <span className="qr-muted qr-small">Refunded because {refundReason(view)}.</span>}
          {stake.claimed && <span className="qr-muted qr-small">Collected</span>}
        </div>
        <strong className={`qr-stake-right ${rightCls}`}>{right}</strong>
      </article>
    );
  };

  const connectNote = !isConnected ? "Connect your wallet to see your stakes." : "";
  // Wrong network: one tap switches it, right where the action is.
  const switchButton = isConnected && !onChain ? (
    <button type="button" className="qr-bet" disabled={switching} onClick={() => switchChain({ chainId: CONFIGURED_CHAIN_ID })}>
      {switching ? "Confirm in your wallet…" : `Switch to ${NETWORK.chainName}`}
    </button>
  ) : null;

  return (
    <section className="quick-rounds" data-asset={asset.key} aria-label={`Quick Rounds: ${asset.name}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div role="tablist" aria-label="Quick Rounds" className="qr-tabs">
        {TABS.map((key) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "is-active" : ""} onClick={() => setTab(key)}>
            {key === "live" ? "Live" : key === "mine" ? "My stakes" : "Settled"}
            {key === "mine" && running.length > 0 && <span className="qr-count">{running.length}</span>}
            {key === "settled" && toCollect.length > 0 && <span className="qr-count is-green">{toCollect.length}</span>}
          </button>
        ))}
      </div>
      <div className="qr-dots" aria-hidden="true">{TABS.map((key) => <span key={key} className={tab === key ? "is-active" : ""} />)}</div>

      {tab === "live" && <div className={`qr-live${chartOpen ? " is-chart-open" : ""}`}>
        {/* Computers: rounds and chart on the left, the ticket beside them (owner, 23 Dec 2026). Phones: one column, with
            the ticket's UP and DOWN right under the round's price and the chart after them (tester feedback, 29 Dec 2026). */}
        <div className="qr-main">
        <nav ref={roundsRowRef} className={`qr-rounds ${roundsEdges}`} aria-label="Rounds">
          {([
            ["live", "Live", clock(betting - ROUND)],
            ["next", "Taking bets", clock(betting)],
            ["later1", "Opens", clock(betting + ROUND)],
            ["later2", "Opens", clock(betting + 2 * ROUND)],
            ["past", "Earlier", "Past rounds"],
          ] as const).map(([key, top, label]) => (
            <button key={key} type="button" aria-pressed={roundPick === key} className={roundPick === key ? "is-active" : ""} onClick={() => { setRoundPick(key); setPastOpen(null); }}>
              <span className="qr-rounds-top">{top}</span>{label}
            </button>
          ))}
        </nav>
        {roundPick === "live" && (
          <section className="qr-details qr-beat" aria-label={`Round ${clock(betting - ROUND)}, running now`}>
            <dl className="qr-beat-grid">
              <div><dt>Price to beat</dt><dd>{liveStart > 0 ? dollars(liveStart) : <span className="qr-muted">Coming in a few seconds</span>}</dd></div>
              <div><dt>Price now</dt><dd className={winning?.side === "up" ? "qr-green" : winning?.side === "down" ? "qr-red" : ""}>{priceNow !== null ? dollars(priceNow) : "—"}</dd></div>
              <div><dt>Ends in</dt><dd>{countdown(betting - now)}</dd></div>
            </dl>
            {winning && (
              <p className={`qr-winning ${winning.side === "up" ? "is-up" : winning.side === "down" ? "is-down" : ""}`} role="status">
                {winning.side === "level" ? "Level so far. If it ends at the same price, everyone is refunded."
                  : `${winning.side === "up" ? "▲ UP" : "▼ DOWN"} is winning by ${dollars(winning.by, liveStart)} so far`}
              </p>
            )}
          </section>
        )}
        {roundPick === "next" && (
          <section className="qr-details qr-beat" aria-label={`Round ${clock(betting)}, taking bets`}>
            <strong>Round {clock(betting)} is taking bets</strong>
            <p className="qr-muted qr-small">Betting closes in {countdown(betting - now)}. The round starts then, and its price to beat is the price at that moment.</p>
          </section>
        )}
        {(roundPick === "later1" || roundPick === "later2") && (() => {
          const round = betting + (roundPick === "later1" ? ROUND : 2 * ROUND);
          return (
            <section className="qr-details qr-beat" aria-label={`Round ${clock(round)}`}>
              <strong>Round {clock(round)} opens for bets at {clock(round - ROUND)}</strong>
              <p className="qr-muted qr-small">Bets are taken on one round at a time: the round after the one running now.</p>
            </section>
          );
        })()}
        {roundPick === "past" && (
          <section className="qr-details qr-past" aria-label="Past rounds">
            <div className="qr-past-head">
              <strong>Past rounds</strong>
              <span className="qr-past-pages">
                <button type="button" className="qr-more" disabled={pastPage === 0} onClick={() => { setPastPage(pastPage - 1); setPastOpen(null); }}>Newer</button>
                <button type="button" className="qr-more" onClick={() => { setPastPage(pastPage + 1); setPastOpen(null); }}>Earlier</button>
              </span>
            </div>
            <ul className="qr-past-list">
              {pastList.map((round, index) => {
                const view = pastView(round, index);
                const outcome = view ? roundOutcome(view.startPrice, view.startSource, view.endPrice, view.endSource) : null;
                const wallets = walletsPerSide(roundBets, round);
                const result = !view ? "…" : outcome === "up" ? "▲ UP won" : outcome === "down" ? "▼ DOWN won"
                  : outcome === "same" ? "Same price, refunded" : view.state === S.REFUND ? "Refunded" : "Waiting for the close price";
                return (
                  <li key={round}>
                    <button type="button" aria-expanded={pastOpen === round} onClick={() => setPastOpen(pastOpen === round ? null : round)}>
                      <span>Round {clock(round)}</span>
                      <span className={outcome === "up" ? "qr-green" : outcome === "down" ? "qr-red" : "qr-muted"}>{result}</span>
                    </button>
                    {pastOpen === round && view && (
                      <dl className="qr-facts">
                        <dt>Price to beat</dt><dd>{usd(view.startPrice)}</dd>
                        <dt>Close price</dt><dd>{usd(view.endPrice)}</dd>
                        <dt>UP pool</dt><dd>{fmt(view.upPool)} {symbol}{wallets.up > 0 ? ` · ${wallets.up} ${wallets.up === 1 ? "wallet" : "wallets"}` : ""}</dd>
                        <dt>DOWN pool</dt><dd>{fmt(view.downPool)} {symbol}{wallets.down > 0 ? ` · ${wallets.down} ${wallets.down === 1 ? "wallet" : "wallets"}` : ""}</dd>
                      </dl>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="quick-round-note">Times are when betting closed and the round started. A same price or a missing price is refunded in full, with no fee.</p>
          </section>
        )}
        <section className="qr-details qr-chart" aria-label={`${asset.name} live price chart`}>
          <div className="qr-chart-head">
            <div className="qr-chart-now">
              <span className="qr-muted qr-small">{asset.name} · live price</span>
              <strong className="qr-chart-price">{priceNow !== null ? dollars(priceNow) : "—"}</strong>
            </div>
          </div>
          {recentResults.length > 0 && (
            <div className="qr-results" role="img" aria-label={`Last ${recentResults.length} rounds: ${recentResults.map(({ outcome }) => outcome === "up" ? "UP" : outcome === "down" ? "DOWN" : "same").join(", ")}`}>
              <span className="qr-muted qr-small">Last {recentResults.length} rounds · UP {tally.up} · DOWN {tally.down}{tally.same > 0 ? ` · same ${tally.same}` : ""}</span>
              <span className="qr-results-dots">
                {recentResults.map(({ round, outcome, fromChart }) => (
                  <span key={round} className={`qr-badge ${outcome === "up" ? "is-up" : outcome === "down" ? "is-down" : "is-waiting"}`}
                    title={fromChart
                      ? `Round ${clock(round)}: the price went ${outcome === "up" ? "up" : outcome === "down" ? "down" : "nowhere"} (exchange price; no round price was recorded)`
                      : `Round ${clock(round)}: ${outcome === "up" ? "UP won" : outcome === "down" ? "DOWN won" : "same price, refunded"}`}>
                    {outcome === "up" ? "▲" : outcome === "down" ? "▼" : "="}
                  </span>
                ))}
              </span>
            </div>
          )}
          <div className="qr-chart-tools">
            <div className="qr-timeframes" role="group" aria-label="Candle length">
              {TIMEFRAMES.map((length) => (
                <button key={length} type="button" className="qr-more" aria-pressed={step === length} onClick={() => pickStep(length)}>
                  <span className={step === length ? "qr-green" : "qr-muted"}>{length === 60 ? "1m" : "5m"}</span>
                </button>
              ))}
            </div>
            <button type="button" className="qr-more" aria-pressed={alerts} onClick={toggleAlerts}
              title="A tone and a short vibration 10 seconds before betting closes, and when your round ends">
              <span className={alerts ? "qr-green" : "qr-muted"}>{alerts ? "Alerts on" : "Alerts off"}</span>
            </button>
          </div>
          {liveEntry && (
            <p className="qr-small qr-chart-entry">
              <span className="qr-entry-dot" aria-hidden="true" />
              <span className="qr-muted">Entry price, round {clock(liveEntry.round)}</span> <strong>{dollars(liveEntry.price)}</strong>
              <span className="qr-muted"> · {[liveEntry.up > 0 ? `${liveEntry.up} UP` : "", liveEntry.down > 0 ? `${liveEntry.down} DOWN` : ""].filter(Boolean).join(" · ")}{liveEntry.mine ? " · you" : ""}</span>
            </p>
          )}
          {feed.status === "error" && feed.candles.length === 0
            ? <p className="quick-round-note" role="status">The live price can't load right now. Betting still works.</p>
            : <Suspense fallback={<div className="qr-chart-canvas" />}>
                <QuickRoundsChart candles={chartCandles} startPrice={liveStart > 0 && !liveEntry ? liveStart : null} entries={chartEntries}
                  label={`${asset.name} price, ${step === 300 ? "last 5 hours, 5-minute" : "last hour, 1-minute"} candles`}
                  step={step} bets={chartBets} closesIn={countdown(betting - now)} />
              </Suspense>}
          {(() => {
            const split = poolSplit(upPool, downPool);
            const pool = (value: bigint) => `${Number(fmt(value)).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${symbol}`;
            return (
              <div className="qr-pool" role="img" aria-label={split ? `Round ${clock(betting)}: ${split.up}% staked on UP, ${split.down}% on DOWN` : `Round ${clock(betting)}: no stakes yet`}>
                <div className="qr-pool-head qr-small">
                  <span className="qr-green">▲ UP {split ? `${split.up}%` : ""} · {pool(upPool)}</span>
                  <span className="qr-red">{pool(downPool)} · {split ? `${split.down}%` : ""} DOWN ▼</span>
                </div>
                <div className="qr-pool-head qr-small qr-muted">
                  <span>{bettingWallets.up} {bettingWallets.up === 1 ? "wallet" : "wallets"} · pays {multiplier(true)}</span>
                  <span>pays {multiplier(false)} · {bettingWallets.down} {bettingWallets.down === 1 ? "wallet" : "wallets"}</span>
                </div>
                {split
                  ? <div className="qr-pool-bar"><span className="quick-up" style={{ width: `${split.up}%` }} /><span className="quick-down" style={{ width: `${split.down}%` }} /></div>
                  : <p className="qr-muted qr-small qr-pool-empty">No stakes yet in round {clock(betting)}.</p>}
              </div>
            );
          })()}
          {/* Folded (tester feedback, 29 Dec 2026): the long explanation pushed UP and DOWN down the page. */}
          <details className="qr-chart-help">
            <summary>How to read this chart</summary>
            <p className="quick-round-note">
              {step === 300 ? "5-minute" : "1-minute"} candles{feed.source === "Result price" ? " of the price that settles the rounds" : feed.source ? ` from ${feed.source}` : ""}, green when the price rose and red when it fell, with the highest and lowest price marked. Amber lines: each round's entry price as recorded on chain, the price every bet in that round is judged from, with how many wallets bet each way (dashed while the round runs).{step === 60 ? " Ticks along the bottom: the minutes whose close sets each round's price." : ""} Your own running bets: a green (UP) or red (DOWN) line at your start price, with what you'd win or lose if the round ended now, worked out from the round's own price, and a mark where each bet went in. The time beside the live price is when betting closes and the live round ends. The bar under the chart: how much is staked on UP and DOWN in the round taking bets.
              {feed.source === "Result price"
                ? (asset.key === "pi" || !NETWORK.isTestnet
                  ? ` That is the middle price of ${asset.key === "pi" ? "Kraken, OKX and Bitget" : "Coinbase, Binance and Kraken"}, worked out the same way as each round's result, and a finished round's candle closes on its recorded price.`
                  : " That is Coinbase's price (Binance's for a minute Coinbase has none), the same as each round's result, and a finished round's candle closes on its recorded price.")
                : asset.key === "pi"
                ? " Results use the middle price of Kraken, OKX and Bitget, so this chart can differ from it slightly."
                : !NETWORK.isTestnet
                ? " Results use the middle price of Coinbase, Binance and Kraken, so this chart can differ from it by a few cents."
                : feed.source === "Binance" ? " Results use Coinbase's price, so this chart can differ from it by a few cents." : ""}
            </p>
          </details>
        </section>
        </div>
        {/* Phones (owner, 29 Dec 2026, as in the preview): the rounds row and the chart wait behind one button, so the
            price, the countdown and UP / DOWN are all a phone shows at first. Computers keep the chart beside the ticket. */}
        <div className="qr-chart-toggle">
          <button type="button" className="qr-more" aria-expanded={chartOpen} onClick={() => { if (chartOpen) setRoundPick("live"); setChartOpen(!chartOpen); }}>
            {chartOpen ? "Hide live chart" : "Show live chart"}
          </button>
        </div>
        <div className="qr-side">
        <article className="qr-ticket">
          <button type="button" className="qr-ticket-top" onClick={() => { setOpen(true); setMessage(""); }} aria-expanded={open} aria-controls="qr-details">
            <Coin size={72} inverse asset={asset.key} />
            <strong className="qr-ticket-title">Up or down in 5 minutes?</strong>
            <span className="qr-ticket-sub">{asset.name} · Round {clock(betting)} · betting closes in</span>
            <strong className="qr-ticket-countdown">{countdown(betting - now)}</strong>
          </button>
          <div className="qr-ticket-actions">
            <button type="button" className="quick-up" onClick={() => choose("up")}>▲ UP{multiplier(true) !== "—" ? ` · ${multiplier(true)}` : ""}</button>
            <button type="button" className="quick-down" onClick={() => choose("down")}>▼ DOWN{multiplier(false) !== "—" ? ` · ${multiplier(false)}` : ""}</button>
          </div>
          {lastBet && onChain && !isOwnerWallet && !viewOnly && (
            <div className="qr-again">
              <button type="button" className="qr-more" disabled={busy !== "" || (Boolean(myBet) && myBet?.up !== lastBet.up)} onClick={sameAgain}>
                ↻ Same again · {lastBet.up ? "UP" : "DOWN"} {lastBet.amount} {symbol}
              </button>
            </div>
          )}
        </article>

        {open && (
          <div className="qr-details" id="qr-details">
            <div className="qr-details-head">
              <Coin size={32} asset={asset.key} />
              <div><strong>{asset.label} · Round {clock(betting)}</strong><span>Betting closes in {countdown(betting - now)}</span></div>
              <button type="button" className="qr-close" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
            </div>
            {agentPrefill.fromAgent && agentPrefill.direction && <p className="quick-round-note" role="note">{AGENT_PREFILL_NOTE}</p>}
            {linkAmountWarning(agentPrefill.amount, amount) && <p className="quick-round-note" role="alert">{linkAmountWarning(agentPrefill.amount, amount)}</p>}
            {myBet && <p className="quick-round-mine">Your bet in this round: {fmt(myBet.amount)} {symbol} on {myBet.up ? "UP" : "DOWN"} (you can add to the same side)</p>}
            <div className="qr-sides">
              <button type="button" className={side === "up" ? "is-picked-up" : ""} aria-pressed={side === "up"} disabled={Boolean(myBet) && !myBet?.up} onClick={() => setSide("up")}>▲ UP · {multiplier(true)}</button>
              <button type="button" className={side === "down" ? "is-picked-down" : ""} aria-pressed={side === "down"} disabled={Boolean(myBet?.up)} onClick={() => setSide("down")}>▼ DOWN · {multiplier(false)}</button>
            </div>
            <dl className="qr-facts">
              <dt>{asset.label} price now</dt><dd>{priceNow !== null ? dollars(priceNow) : "—"}</dd>
              <dt>UP pool</dt><dd>{fmt(upPool)} {symbol}</dd>
              <dt>DOWN pool</dt><dd>{fmt(downPool)} {symbol}</dd>
            </dl>
            {connectNote ? <p className="quick-round-note">{connectNote}</p> : switchButton ?? (isOwnerWallet ? <p className="quick-round-note" role="status">This is the owner wallet. Use a personal wallet to play.</p> : viewOnly ? <p className="quick-round-note" role="status">{VIEW_ONLY_NOTE}</p> : <>
              <label className="qr-stake" htmlFor="qr-stake-input">
                <span>Stake (1–100 {symbol})</span>
                <span className="qr-stake-row">
                  <input id="qr-stake-input" type="number" inputMode="decimal" min={1} max={100} step="1" value={amount} onChange={(event) => setAmount(event.target.value)} />
                  <button type="button" onClick={() => setAmount("5")}>5</button>
                  <button type="button" onClick={() => setAmount("25")}>25</button>
                  <button type="button" onClick={() => setAmount(fmt(remaining))}>Max</button>
                </span>
              </label>
              {side && <p className="quick-round-note">If {side === "up" ? "UP" : "DOWN"} wins you get about {Number(fmt(winIf(side === "up"))).toFixed(2)} {symbol} (10% fee on winnings only).</p>}
              <button type="button" className="qr-bet" disabled={!side || busy !== ""} onClick={() => void placeBet()}>
                {busy === "bet" ? "Check wallet…" : side ? `Bet ${amount || 0} ${symbol} on ${side === "up" ? "UP" : "DOWN"}` : "Pick UP or DOWN"}
              </button>
              <TestUsdcClaim compact />
            </>)}
            {message && <p className="wallet-message" role="status">{message}</p>}
            <p className="quick-round-note">Higher after 5 minutes: UP wins. Lower: DOWN wins. Same price: everyone is refunded. Prices are {asset.priceNote}. <a href={`${EXPLORER_URL}/address/${contract}`} target="_blank" rel="noopener noreferrer">View the contract</a></p>
          </div>
        )}
        </div>
      </div>}

      {tab === "mine" && <div className="qr-list">
        {placed && <p className="qr-placed" role="status">✓ {placed}</p>}
        {!connectNote && allTime.played > 0 && (
          <section className="qr-details qr-totals" aria-label={`Your ${asset.name} results`}>
            <strong className="qr-small">Your {asset.name} results</strong>
            <dl className="qr-facts qr-card-prices">
              {([["Today", today], ["All time", allTime]] as const).map(([name, totals]) => (
                <div key={name} className="qr-card-price">
                  <dt>{name}</dt>
                  <dd>{totals.played} played · {totals.won} won · <span className={totals.net > 0n ? "qr-green" : totals.net < 0n ? "qr-red" : "qr-muted"}>{signedAmount(totals.net, decimals)} {symbol}</span></dd>
                </div>
              ))}
              <div className="qr-card-price"><dt>Win rate</dt><dd>{allTime.winRate === null ? "—" : `${allTime.winRate}%`}{allTime.refunded > 0 ? <span className="qr-muted"> · {allTime.refunded} refunded</span> : null}</dd></div>
            </dl>
          </section>
        )}
        {connectNote ? <p className="quick-round-note">{connectNote}</p>
          : running.length === 0 ? <p className="qr-empty">No bets running. Pick UP or DOWN on the Live tab.</p>
          : <>{running.map(runningRow)}<p className="quick-round-note">{START_PRICE_NOTE}</p></>}
      </div>}

      {tab === "settled" && <div className="qr-list">
        {collectTotal > 0n && (
          <div className="qr-collect-bar">
            <span><strong className="qr-green">{Number(fmt(collectTotal)).toFixed(2)} {symbol}</strong> <span className="qr-muted">to collect from {toCollect.length} {toCollect.length === 1 ? "round" : "rounds"}</span></span>
            {switchButton ? <button type="button" disabled={switching} onClick={() => switchChain({ chainId: CONFIGURED_CHAIN_ID })}>{switching ? "Confirm in wallet…" : "Switch network"}</button>
              : <button type="button" disabled={busy !== ""} onClick={() => void collectAll()}>{busy === "claim" ? "Check wallet…" : "Collect all"}</button>}
          </div>
        )}
        {message && <p className="wallet-message" role="status">{message}</p>}
        {connectNote ? <p className="quick-round-note">{connectNote}</p>
          : settled.length === 0 ? <p className="qr-empty">Your finished rounds will appear here.</p>
          : <>{settled.slice(0, shown).map(settledRow)}<p className="quick-round-note">{START_PRICE_NOTE}</p></>}
        {settled.length > shown && <button type="button" className="qr-more" onClick={() => setShown(shown + PAGE)}>Show more</button>}
      </div>}

      {resultStake?.view && (
        <div className="qr-result" role="dialog" aria-modal="false" aria-labelledby="qr-result-title">
          <div className="qr-details qr-result-card">
            <p id="qr-result-title" className={`qr-result-title ${resultNet !== null && resultNet > 0n ? "qr-green" : resultNet !== null && resultNet < 0n ? "qr-red" : ""}`}>
              {resultStake.view.state === S.REFUND ? `Refunded ${fmt(resultStake.amount)} ${symbol}`
                : resultNet !== null && resultNet > 0n ? `You won ${signedAmount(resultNet, decimals)} ${symbol}`
                : `You lost ${fmt(resultStake.amount)} ${symbol}`}
            </p>
            <span className="qr-small">
              {asset.name} · Round {clock(resultStake.round)} · <strong className={resultStake.up ? "qr-green" : "qr-red"}>{resultStake.up ? "▲ UP" : "▼ DOWN"}</strong> {fmt(resultStake.amount)} {symbol}
            </span>
            <span className="qr-muted qr-small">
              {resultStake.view.state === S.REFUND
                ? `Refunded because ${refundReason(resultStake.view)}, so your stake comes back.`
                : `Price went from ${usd(resultStake.view.startPrice)} to ${usd(resultStake.view.endPrice)}.`}
              {fresh.length > 1 ? ` ${fresh.length - 1} more ${fresh.length === 2 ? "result is" : "results are"} in Settled.` : ""}
            </span>
            {message && busy === "" && resultStake.payout > 0n && <p className="wallet-message" role="status">{message}</p>}
            <div className="qr-result-actions">
              {resultStake.payout > 0n && !resultStake.claimed && !viewOnly && (switchButton
                ? <button type="button" className="qr-bet" disabled={switching} onClick={() => switchChain({ chainId: CONFIGURED_CHAIN_ID })}>{switching ? "Confirm in wallet…" : "Switch network"}</button>
                : <button type="button" className="qr-bet" disabled={busy !== ""} onClick={() => void collectRounds([resultStake]).then((done) => { if (done) closeResults(); })}>
                    {busy === "claim" ? "Check wallet…" : `Collect ${Number(fmt(resultStake.payout)).toFixed(2)} ${symbol}`}
                  </button>)}
              <button type="button" className="qr-more" onClick={() => { closeResults(); if (fresh.length > 1) setTab("settled"); }}>
                {fresh.length > 1 ? "See all results" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Quick Rounds run on Asset Chain only. On mainnet, while the wallet is on BNB Smart Chain or Base, the panel is
 * replaced by a short note and a button that switches the wallet to Asset Chain.
 */
export function QuickRoundsOnAssetChain() {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending: switching } = useSwitchChain();
  const offAssetChain = !NETWORK.isTestnet && !NETWORK.customChain && isConnected && chainId !== undefined && chainId !== CONFIGURED_CHAIN_ID;
  if (!offAssetChain) return <QuickRoundsPanel />;
  return (
    <div className="qr-empty" role="status">
      <p>Quick Rounds run on Asset Chain only. Switch your wallet to Asset Chain to play.</p>
      <button type="button" className="primary-button" disabled={switching} onClick={() => switchChain({ chainId: CONFIGURED_CHAIN_ID })}>
        {switching ? "Confirm in wallet…" : "Switch to Asset Chain"}
      </button>
    </div>
  );
}
