import { ArrowUpRight, ChartNoAxesCombined, Database, ShieldCheck } from "lucide-react";
import { NETWORK } from "../config/network";
import { SITE } from "../config/site";

type HomeProductsProps = {
  onExploreMarkets: () => void;
};

/** Asset Oracle Labs product lines on the home page. Verify and Data link to their docs pages. */
export default function HomeProducts({ onExploreMarkets }: HomeProductsProps) {
  return (
    <section className="site-section home-products" aria-labelledby="home-products-title">
      <span className="eyebrow">ASSET ORACLE LABS</span>
      <h2 id="home-products-title">What we build</h2>
      <p>One verification engine (evidence, a five-validator vote and on-chain results) powering three products.</p>
      <div className="site-grid">
        <article className="site-card">
          <span className="site-card-icon"><ChartNoAxesCombined size={19} aria-hidden="true" /></span>
          <span className="product-status">{NETWORK.isTestnet ? "Live on testnet" : "Live"}</span>
          <h3>Asset Oracle Markets</h3>
          <p>Predict real-world events with YES or NO positions, or play 5-minute Quick Rounds on coin and gold prices. Every result is settled from evidence you can check.</p>
          <button className="site-card-action" type="button" onClick={onExploreMarkets}>
            Explore markets <ArrowUpRight size={14} aria-hidden="true" />
          </button>
        </article>
        <article className="site-card">
          <span className="site-card-icon"><ShieldCheck size={19} aria-hidden="true" /></span>
          <span className="product-status">{NETWORK.isTestnet ? "Live on testnet" : "Live"}</span>
          <h3>Asset Oracle Verify</h3>
          <p>Five validators appointed by Asset Oracle vote on each market's result on-chain. Partner access for other apps is coming.</p>
          <a className="site-card-action" href={`${SITE.docsUrl}/asset-oracle-verify/verify`} target="_blank" rel="noopener noreferrer">
            Learn more <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </article>
        <article className="site-card">
          <span className="site-card-icon"><Database size={19} aria-hidden="true" /></span>
          <span className="product-status">Pilot</span>
          <h3>Asset Oracle Data</h3>
          <p>Pilot data feeds for developers, focused on Asset Chain tokens and RWA. Available through the API.</p>
          <a className="site-card-action" href={`${SITE.docsUrl}/asset-oracle-data/data`} target="_blank" rel="noopener noreferrer">
            Learn more <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </article>
      </div>
    </section>
  );
}
