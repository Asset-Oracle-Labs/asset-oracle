/**
 * The FAQ: the FAQ page shows every question by section; the Home page shows the HOME_FAQ ones. The same text is
 * given to search engines (FAQPage structured data, added to index.html at build time), so the two always match.
 */
export const FAQ_SECTIONS = ["Getting started", "Markets and predicting", "Results and data", "Wallets and Asset Chain", "For developers"] as const;
export type FaqSection = typeof FAQ_SECTIONS[number];
export type FaqItem = { question: string; answer: string; section?: FaqSection };

/** The four questions the Home page shows; the rest are on the FAQ page. */
export const HOME_FAQ = ["What is Asset Oracle?", "How do I make a prediction?", "How is a result decided?", "Is this real money?"] as const;

/** Pure: items whose question or answer contains every word of the search (case and accents ignored). */
export function searchFaq(items: readonly FaqItem[], query: string): FaqItem[] {
  const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [...items];
  return items.filter((item) => { const text = fold(`${item.question} ${item.answer}`); return words.every((word) => text.includes(word)); });
}

export function faqItems(network: { isTestnet: boolean; feeTokenSymbol: string }): FaqItem[] {
  return [
    {
      question: "What is Asset Oracle?",
      section: "Getting started",
      answer: "Asset Oracle is a prediction-market platform for real-world events in crypto, sports, economics, real-world assets and regional news. Every market states its question, its data source and its rules up front, so you know exactly how it will be decided. Every result is settled on-chain on Asset Chain.",
    },
    {
      question: "How do I make a prediction?",
      section: "Getting started",
      answer: "Open a live market, read the question and its rules, then connect your wallet and stake on Yes or No before the market closes. After it closes you can follow its result, and a winning stake can be claimed from your Portfolio or Claims page.",
    },
    {
      question: "What are Quick Rounds?",
      section: "Markets and predicting",
      answer: "Quick Rounds are 5-minute rounds on whether Bitcoin goes up or down. Pick UP or DOWN before the round locks; 5 minutes later the price decides. Winners share the losing side's stakes, less 10% of their profit, and a round where the price doesn't move, or only one side was picked, is refunded in full. Collect wins from the Quick Rounds card.",
    },
    {
      question: "How is a result decided?",
      section: "Results and data",
      answer: "When a market closes, the result is read from the data source named in its rules, such as CoinGecko or DefiLlama. Five independent validators review that evidence on Asset Oracle Verify, three matching votes decide the result, and there is a short challenge period before it is final. The evidence and the on-chain record stay public, so anyone can check them. A market whose result cannot be determined fairly can be marked refundable.",
    },
    {
      question: "Can I set limits on my predictions?",
      section: "Markets and predicting",
      answer: "Yes. In Portfolio, under Responsible play, you can set a daily stake limit, take a break for 24 hours, 7 days or 30 days, or exclude yourself for 6 months, 1 year or 5 years. Lowering a limit or taking a break works at once; raising or removing a limit waits 24 hours, and a break can't be ended early. Open predictions still settle and pay out as normal.",
    },
    {
      question: "How long do settled markets stay on the site?",
      section: "Markets and predicting",
      answer: "30 days after a market is decided, it leaves the Markets page; each settled card shows the date. Winnings and refunds are paid out automatically, and your positions stay in your Portfolio, read from the chain. The on-chain record stays on Asset Chain for good.",
    },
    {
      question: "What is Asset Chain?",
      section: "Wallets and Asset Chain",
      answer: "Asset Chain is a blockchain built for real-world assets. Asset Oracle runs on it, so every stake, result and payout is recorded on-chain where anyone can verify it.",
    },
    {
      question: "Which wallets can I use?",
      section: "Wallets and Asset Chain",
      answer: "Most popular wallets work, including MetaMask, Trust Wallet, OKX Wallet, Bitget Wallet, Binance Wallet and Owllet. Connect through WalletConnect from your browser, or open Asset Oracle inside your wallet's own browser.",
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
        ? "Not yet. Asset Oracle is running on the Asset Chain testnet, a test environment where tokens have no real-world value. Use it to learn how the platform works before mainnet."
        : `Yes. Asset Oracle runs on Asset Chain mainnet, and stakes and fees use real ${network.feeTokenSymbol}. Only stake what you can afford to lose, and always confirm the network and contract before signing.`,
    },
    {
      question: "How many markets open each day?",
      section: "Markets and predicting",
      answer: "Up to 7 new daily markets in each of Crypto, Real World Assets, Economics and Regional, taking turns so every market type comes back within a few days. SHALOM and WNT are always included. Sports follow the match calendar with no limit, and weekly, monthly and yearly markets open on their own schedule. Use the Today, This week, This month and This year filters to find them.",
    },
    {
      question: "Where does the data come from?",
      section: "Results and data",
      answer: "Every market reads its result automatically from a named source with history: CoinGecko and AssetClaw for crypto and tokenised stocks, RWA Pipe and DeFiLlama for tokenised funds, ExchangeRate-API (with the European Central Bank's rates as a second check for euro, pound and rand) for exchange rates, FRED and the US Bureau of Labor Statistics for US data, Open-Meteo for weather, air quality, waves and rivers, USGS for earthquakes, NASA FIRMS for wildfires, Wikipedia for page views, and football-data.org and API-Sports for sports. Lines such as 'above 31°C' or 'over 2.5 goals' are set from recent data, not fixed numbers.",
    },
    {
      question: "Why do some tabs say Not available yet?",
      section: "Markets and predicting",
      answer: "Tennis, Nigerian Exchange shares and fuel prices are built and waiting for their paid data plans, which come after mainnet. Their tabs stay visible so you know they are coming.",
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
      question: "In Mises or a similar browser, the wallet screen stays open after I sign. Is that normal?",
      section: "Wallets and Asset Chain",
      answer: "Yes. Browsers that run wallet extensions on Android show the wallet in its own screen, and some don't close it after you approve. Your signature has already gone through: swipe back to Asset Oracle and your action carries on.",
    },
    {
      question: "My wallet is on the wrong network or won't switch. What do I do?",
      section: "Wallets and Asset Chain",
      answer: `Tap Switch network when the site asks. If your wallet refuses, add ${network.isTestnet ? "Asset Chain Testnet" : "Asset Chain"} in your wallet's network settings (the site's wallet help shows the details), then try again. You can also tap Disconnect, then connect again.`,
    },
  ];
}
