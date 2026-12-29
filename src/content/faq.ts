/**
 * The FAQ: the FAQ page shows every question by section. The same text is
 * given to search engines (FAQPage structured data, added to index.html at build time), so the two always match.
 */
import { PRODUCTION_CHAINS } from "../config/productionChainRegistry";
import { MAINNET_CHAIN_RELEASE, chainNameList, releasedChainNames } from "../config/chainRelease";

export const FAQ_SECTIONS = ["Getting started", "Markets and predicting", "Results and data", "Wallets and Asset Chain", "For developers"] as const;
export type FaqSection = typeof FAQ_SECTIONS[number];
export type FaqItem = { question: string; answer: string; section?: FaqSection };

/** Pure: items whose question or answer contains every word of the search (case and accents ignored). */
export function searchFaq(items: readonly FaqItem[], query: string): FaqItem[] {
  const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [...items];
  return items.filter((item) => { const text = fold(`${item.question} ${item.answer}`); return words.every((word) => text.includes(word)); });
}

export function faqItems(network: { isTestnet: boolean; feeTokenSymbol: string }, release = MAINNET_CHAIN_RELEASE): FaqItem[] {
  // Mainnet chains: the released ones, and the ones still "coming soon" (owner, 24 Dec 2026; see config/chainRelease.ts).
  const live = PRODUCTION_CHAINS.filter((chain) => release[chain.key]);
  const soon = PRODUCTION_CHAINS.filter((chain) => !release[chain.key]);
  const liveOr = releasedChainNames("or", release);
  const liveAnd = releasedChainNames("and", release);
  const otherLive = live.filter((chain) => chain.key !== "asset").map((chain) => chain.name);
  const soonAnd = chainNameList(soon.map((chain) => chain.name), "and");
  const soonLine = soon.length ? ` ${soonAnd} ${soon.length > 1 ? "are" : "is"} coming soon: a wallet on ${soon.length > 1 ? "either" : "it"} sees a coming soon screen until ${soon.length > 1 ? "each one opens" : "it opens"}.` : "";
  const baseLive = Boolean(release.base);
  return [
    {
      question: "What is Asset Oracle?",
      section: "Getting started",
      answer: `Asset Oracle is a prediction-market platform for real-world events in crypto, sports, economics, RWA and regional news. Every market states its question, its data source and its rules up front, so you know how it is meant to be decided. Every result is settled on-chain${network.isTestnet ? " on the Asset Chain testnet" : `, on ${liveOr}`}.`,
    },
    {
      question: "How do I make a prediction?",
      section: "Getting started",
      answer: "Open a live market, read the question and its rules, then connect your wallet and stake on Yes or No before the market closes. After it closes you can follow its result, and a winning stake can be claimed from your Portfolio or Claims page.",
    },
    {
      question: "What are Quick Rounds?",
      section: "Markets and predicting",
      answer: "Quick Rounds are 5-minute rounds on whether Bitcoin, Ethereum, Gold, Solana, BNB, Zcash, HYPE, XRP or Pi Network goes up or down. Pick a coin to see its live price chart, then pick UP or DOWN before the round locks; 5 minutes later the price decides. Winners share the losing side's stakes, less 10% of their profit, and a round where the price doesn't move, or only one side was picked, is refunded in full. Collect wins from the Quick Rounds card.",
    },
    {
      question: "How is a result decided?",
      section: "Results and data",
      answer: "When a market closes, the result is read from the data source named in its rules, such as CoinGecko or DefiLlama. Five validators appointed by Asset Oracle review that evidence on Asset Oracle Verify, three matching votes decide the result, and there is a short challenge period before it is final. The evidence and the on-chain record stay public, so anyone can check them. A market whose result cannot be determined fairly can be marked refundable.",
    },
    {
      question: "Can I set limits on my predictions?",
      section: "Markets and predicting",
      answer: "Yes. In Portfolio, under Responsible play, you can set a daily stake limit, take a break for 24 hours, 7 days or 30 days, or exclude yourself for 6 months, 1 year or 5 years. Lowering a limit or taking a break works at once; raising or removing a limit waits 24 hours, and a break can't be ended early. Open predictions still settle and pay out as normal. Limits apply on this website, including to actions an AI assistant prepares for you here; the contracts don't know about them, so another app sending to a contract directly isn't stopped.",
    },
    {
      question: "How long do settled markets stay on the site?",
      section: "Markets and predicting",
      answer: "A settled or refunded market leaves the market lists 7 days after it closes; each card shows the date. Its own page and validator proof stay open for 30 days after it is decided, then it leaves the site. Winnings and refunds are normally sent automatically (you can also claim them yourself), and your positions stay in your Portfolio, read from the chain. The on-chain record stays on the blockchain for good.",
    },
    {
      question: "What is Asset Chain?",
      section: "Wallets and Asset Chain",
      answer: network.isTestnet
        ? "Asset Chain is a blockchain built for RWA. Asset Oracle's testnet runs on its Enugu testnet, so every stake, result and payout is recorded on-chain where anyone can verify it."
        : `Asset Chain is a blockchain built for RWA. Asset Oracle runs on it${otherLive.length ? `, as well as on ${chainNameList(otherLive, "and")}` : ""}, so every stake, result and payout is recorded on-chain where anyone can verify it.`,
    },
    {
      question: "Which wallets can I use?",
      section: "Wallets and Asset Chain",
      answer: "Most popular wallets work, including MetaMask, Trust Wallet, OKX Wallet, Bitget Wallet, Binance Wallet and Owllet. Connect through WalletConnect from your browser, or open Asset Oracle inside your wallet's own browser.",
    },
    {
      question: "What are Range markets?",
      section: "Markets and predicting",
      answer: "Range markets ask where a price or exchange rate will be on a set day, with several levels to pick from, for example Bitcoin, Ethereum, Solana, BNB, XRP, PAX Gold or the dollar against the naira. Find them on Home under Crypto → Range, and the exchange-rate ones under Economics → FX rate: open ones are in one row you swipe from left to right, soonest to close first, and settled ones are in a row below that shows where the price ended.",
    },
    {
      question: "What does \"Can be influenced\" mean?",
      section: "Markets and predicting",
      answer: "Some markets ask about a number that people could move themselves, such as a token's trading volume or a page's views. They carry a Can be influenced label, only the owner can approve them, and this site keeps stakes small, usually up to 25 a wallet and 250 for the whole market. The market page shows its exact limits. The contract doesn't enforce these caps yet, so stakes sent from other apps can go past them.",
    },
    {
      question: "Can I suggest a market?",
      section: "Markets and predicting",
      answer: "Yes. Go to Markets and choose Propose a market, then submit a question with a clear rule and a reliable data source. Every proposal is reviewed before it is published. After you submit, open My Proposals to see whether it was approved or sent back to you for changes.",
    },
    {
      question: "Is this real money?",
      section: "Getting started",
      answer: network.isTestnet
        ? "Not yet. Asset Oracle is running on the Asset Chain testnet, a test environment where tokens have no real-world value. Use it to learn how the platform works. Mainnet, with real USDT, runs separately at assetoracleapp.xyz."
        : `Yes. On mainnet Asset Oracle runs on ${liveAnd}, and stakes and fees use real ${network.feeTokenSymbol}. Only stake what you can afford to lose, and always confirm the network and contract before signing.`,
    },
    {
      question: "Has Asset Oracle been audited?",
      section: "Getting started",
      answer: network.isTestnet
        ? "An independent security reviewer checked the code of the site, the server and the smart contracts on 21 December 2026 and found no new critical or high-risk issues. Its fixes are in the contracts that went live on Asset Chain mainnet on 26 December 2026, which were reviewed again before they were deployed. The testnet keeps its earlier contracts. Smart contracts always carry risk, so only stake what you can afford to lose."
        : "An independent security reviewer checked the code of the site, the server and the smart contracts on 21 December 2026 and found no new critical or high-risk issues. Its fixes, and a fix for an earlier known issue in how a dispute ends if the validators don't decide it within 7 days, are in the contracts that went live on Asset Chain on 26 December 2026, which were reviewed again before they were deployed. They are owned by a timelock, so any owner change waits 48 hours. Smart contracts always carry risk, so only stake what you can afford to lose.",
    },
    {
      question: "Why do I pick a username and a referral code?",
      section: "Getting started",
      answer: "The first time you connect a wallet, you pick a username (3 to 15 letters, numbers or underscores) and your own referral code (5 to 8 letters or numbers, such as CHIDI). Your username shows on the leaderboards in place of your wallet address, and you can change it once every 30 days. Your code can't be changed. Share it, or your link, and anyone who uses it when they join counts as your referral. If someone invited you, type their code on the same page, or later on the Referrals page, until your first prediction or 7 days after joining. Saving asks your wallet to sign a short message once. There's no transaction and no fee.",
    },
    {
      question: "How many markets open each day?",
      section: "Markets and predicting",
      answer: "Up to 7 new daily markets in each of Crypto, RWA, Economics and Regional, taking turns so every market type comes back within a few days. Asset Chain token markets from AssetClaw open one at a time: when one closes, the next one opens. Sports follow the match calendar with no limit, and weekly, monthly and yearly markets open on their own schedule. Use the Today, This week, This month and This year filters to find them.",
    },
    {
      question: "Where does the data come from?",
      section: "Results and data",
      answer: "Every market names a source with history, and the bot reads it automatically where it can: CoinGecko and AssetClaw for crypto and tokenised stocks, RWA Pipe and DeFiLlama for tokenised funds, ExchangeRate-API (with the European Central Bank's rates as a second check for euro, pound and rand) for exchange rates, FRED and the US Bureau of Labor Statistics for US data, Open-Meteo for weather, air quality, waves and rivers, USGS for earthquakes, Wikipedia for page views, and football-data.org and API-Sports for sports. Lines such as 'above 31°C' or 'over 2.5 goals' are set from recent data, not fixed numbers.",
    },
    {
      question: "Why do some tabs say Not available yet?",
      section: "Markets and predicting",
      answer: "Tennis, Nigerian Exchange shares and fuel prices are built and waiting for their paid data plans, which haven't been added yet. Their tabs stay visible so you know they are coming.",
    },
    {
      question: "Can I use the data in my own app?",
      section: "For developers",
      answer: `Yes. The Asset Oracle API gives apps the published markets, their results and the evidence behind each result. Connect your wallet on the Developers page to create a key${network.isTestnet ? "; it is free while we are on testnet" : ""}.`,
    },
    {
      question: "How often is the crowd right?",
      section: "Results and data",
      answer: "See Markets → Track record. It lists every settled market with its result, the side that had more money when it closed, how each validator voted, any dispute, and the on-chain transaction, plus how often the crowd's pick won overall and in each category.",
    },
    {
      question: "Which networks does Asset Oracle run on?",
      section: "Wallets and Asset Chain",
      answer: network.isTestnet
        ? `The testnet runs on the Asset Chain testnet (Enugu, chain ID 42421) only.${otherLive.length ? ` On mainnet the site also runs on ${chainNameList(otherLive, "and")}.` : ""}${soon.length ? ` ${soonAnd} ${soon.length > 1 ? "are" : "is"} coming soon on mainnet.` : ""}`
        : live.length > 1
          ? `${liveAnd}. Pick one with the network button beside your wallet and the whole site follows it: balances, positions, pools and explorer links. Every market is open on each of them, each with its own pool. Quick Rounds run on Asset Chain only.${baseLive ? " On Base, where USDT is a bridged token, this site caps stakes at 50 a wallet and 500 a market (the contract doesn't enforce this yet)." : ""}${soonLine}`
          : `${liveAnd}, for now. Every market, Quick Rounds and everything else run there.${soonLine}`,
    },
    {
      question: "Can I use a light theme?",
      section: "Getting started",
      answer: "Yes. The site opens in the dark theme; choose Light, or Same as my device, in Settings.",
    },
    {
      question: "In Mises or a similar browser, the wallet screen stays open after I sign. Is that normal?",
      section: "Wallets and Asset Chain",
      answer: "Yes. Browsers that run wallet extensions on Android show the wallet in its own screen, and some don't close it after you approve. Your signature has already gone through: swipe back to Asset Oracle and your action carries on.",
    },
    {
      question: "My wallet is on the wrong network or won't switch. What do I do?",
      section: "Wallets and Asset Chain",
      answer: `Tap Switch network when the site asks${network.isTestnet ? "" : ` and pick ${liveOr}`}. If your wallet refuses, add ${network.isTestnet ? "Asset Chain Testnet" : "the network"} in your wallet's network settings (the site's wallet help shows the details), then try again. You can also tap Disconnect, then connect again.`,
    },
  ];
}
