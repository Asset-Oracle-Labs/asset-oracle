import { ArrowLeft, Code, Database, FileSearch, Link2, ShieldAlert } from "lucide-react";
import EmailLink from "../components/EmailLink";
import ApiKeysPanel from "../components/ApiKeysPanel";
import DataFeedsPanel from "../components/DataFeedsPanel";
import "./sitePages.css";
import { SITE } from "../config/site";
import { NETWORK } from "../config/network";

const IS_MAINNET = NETWORK.name === "mainnet";
const API_HOST = IS_MAINNET ? "https://api.assetoracleapp.xyz" : "https://api-testnet.assetoracleapp.xyz";

type DevelopersPageProps = {
  onBack: () => void;
  onOpenContact: () => void;
};

const features = [
  { icon: Code, title: "Check an outcome", text: "Look up the result of a settled market by its ID." },
  { icon: FileSearch, title: "Read the evidence", text: "See the source, the time and the record behind each result." },
  { icon: Link2, title: "Match it on-chain", text: "Compare every answer with its on-chain record." },
  { icon: Database, title: "Asset Oracle Data", text: "Prices, exchange rates, RWA figures, US releases and sports results, each with a fingerprint." },
];

const steps = [
  IS_MAINNET
    ? "Connect your wallet and create a key below. The Free plan needs no payment."
    : "Connect your wallet and create a key below. It is free on testnet.",
  "Send your key in the X-API-Key header with every request.",
  "Read markets and results. The free plan covers testing; on mainnet you can upgrade to Starter, Builder or Pro, paid in USDT from your wallet.",
];

const tryIt = `curl -H "X-API-Key: YOUR_KEY" \\
  "${API_HOST}/v1/markets?limit=5"

curl -H "X-API-Key: YOUR_KEY" \\
  "${API_HOST}/v1/data/feeds/usd-ngn"

curl -H "X-API-Key: YOUR_KEY" \\
  "${API_HOST}/v1/data/sports/football/results?date=2026-11-22"`;

const example = `{
  "marketId": "...",
  "status": "settled",
  "outcome": "YES",
  "source": "...",
  "evidenceHash": "0x...",
  "settledAt": "..."
}`;

// Mainnet: the free on-chain results reader (AssetOracleResults) and the embeddable market widget.
const resultsSnippet = (address: string) => `// viem: read a result for free, straight from the chain (no key, no plan)
const result = await client.readContract({
  address: "${address}",
  abi: [{ type: "function", name: "resultOf", stateMutability: "view",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [{ type: "tuple", components: [
      { name: "marketId", type: "uint256" }, { name: "state", type: "uint8" }, { name: "yes", type: "bool" },
      { name: "question", type: "string" }, { name: "rules", type: "string" },
      { name: "evidenceSource", type: "string" }, { name: "evidenceHash", type: "bytes32" },
      { name: "closeTime", type: "uint64" }, { name: "resolvedAt", type: "uint64" } ] }] }],
  functionName: "resultOf",
  args: [14n],
});
// state: 0 = PENDING (not decided yet), 1 = FINAL (yes is the answer), 2 = VOID (no result)`;

const widgetSnippet = (siteUrl: string) => `<script async src="${siteUrl.replace(/\/$/, "")}/widget.js" data-market="14"></script>`;

export default function DevelopersPage({ onBack, onOpenContact }: DevelopersPageProps) {
  return (
    <section className="page-section terms-page">
      <div className="terms-hero">
        <div className="terms-hero-icon"><Code size={25} aria-hidden="true" /></div>
        <span className="eyebrow">ASSET ORACLE · DEVELOPERS</span>
        <h1>Real-world outcomes and their evidence, in one API.</h1>
        <p>Check market results and the evidence behind them from your own prediction market or DeFi app.</p>
        <div className="terms-meta">{IS_MAINNET
          ? <><span>Status: Mainnet</span><span>Free, Starter, Builder and Pro plans</span></>
          : <><span>Status: Testnet</span><span>Free for now</span></>}</div>
      </div>

      {!IS_MAINNET && (
        <div className="terms-notice" role="note">
          <ShieldAlert size={20} aria-hidden="true" />
          <p><strong>Testnet only.</strong> The API here reads Asset Chain testnet markets and is free for now. Mainnet has its own API, keys and plans at assetoracleapp.xyz.</p>
        </div>
      )}

      <div className="site-section">
        <h2>What it does</h2>
        <div className="site-grid">
          {features.map(({ icon: Icon, title, text }) => (
            <article className="site-card" key={title}>
              <span className="site-card-icon"><Icon size={20} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="site-section">
        <h2>How access works</h2>
        <ol className="site-steps">
          {steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <p className="site-note" style={{ marginTop: 14 }}>Markets: GET /v1/markets, GET /v1/markets/:id and GET /v1/markets/:id/result. Asset Oracle Data: GET /v1/data/feeds, GET /v1/data/feeds/:id, GET /v1/data/feeds/:id/history and GET /v1/data/sports/:sport/results. The API is read-only.</p>
      </div>

      <div className="site-section">
        <h2>Try it</h2>
        <pre className="site-code" aria-label="Example request"><code>{tryIt}</code></pre>
      </div>

      <div className="site-section">
        <h2>Example response</h2>
        <pre className="site-code" aria-label="Example API response"><code>{example}</code></pre>
        <p className="site-code-note">Illustrative only. Field names and values will change.</p>
      </div>

      {IS_MAINNET && NETWORK.resultsAddress && (
        <div className="site-section">
          <h2>Read results on-chain, free</h2>
          <p className="site-note">Any contract or app can read a settled result straight from the chain, with no key and no plan. Contract on {NETWORK.label}: <code>{NETWORK.resultsAddress}</code>. Functions: <code>resultOf(marketId)</code>, <code>resultsOf(marketIds)</code> (up to 50 at once) and <code>isYes(marketId)</code> (reverts until the result is final).</p>
          <pre className="site-code" aria-label="On-chain results example"><code>{resultsSnippet(NETWORK.resultsAddress)}</code></pre>
        </div>
      )}

      {IS_MAINNET && (
        <div className="site-section">
          <h2>Embed a market</h2>
          <p className="site-note">Show a live market card on your own site or blog. Paste this where the card should appear and change the market number.</p>
          <pre className="site-code" aria-label="Embed code"><code>{widgetSnippet(NETWORK.siteUrl)}</code></pre>
        </div>
      )}

      {/* Keys and plans come after the explanation, so developers read how it works before they subscribe. */}
      <ApiKeysPanel />

      <DataFeedsPanel />

      <div className="site-actions">
        <EmailLink className="primary-button" subject="Developer API">Ask a question</EmailLink>
        <button className="text-action" type="button" onClick={onOpenContact}>Contact us</button>
        <a className="text-action" href={`${SITE.docsUrl}/developers/api-terms`} target="_blank" rel="noopener noreferrer">API Terms of Use</a>
      </div>

      <div className="terms-bottom-actions">
        <button className="text-action" type="button" onClick={onBack}><ArrowLeft size={16} /> Back to home</button>
        <span>Asset Oracle · Real-world truth, on-chain.</span>
      </div>
    </section>
  );
}
