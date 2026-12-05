import { useMemo, useState } from "react";
import { CircleHelp, Search } from "lucide-react";
import { NETWORK } from "../config/network";
import { FAQ_SECTIONS, faqItems, searchFaq } from "../content/faq";
import "./sitePages.css";
import "./faqPage.css";

/** Every question, in short sections, collapsed until tapped, with a search box. */
export default function FaqPage() {
  const [query, setQuery] = useState("");
  const items = useMemo(() => faqItems({ isTestnet: NETWORK.isTestnet, feeTokenSymbol: NETWORK.feeToken.symbol }), []);
  const found = searchFaq(items, query);
  const searching = query.trim().length > 0;
  return (
    <section className="page-section terms-page faq-page">
      <div className="terms-hero">
        <div className="terms-hero-icon"><CircleHelp size={25} aria-hidden="true" /></div>
        <span className="eyebrow">ASSET ORACLE · FAQ</span>
        <h1>Frequently asked questions.</h1>
        <p>Tap a question to see the answer, or search.</p>
      </div>

      <label className="search-box faq-search">
        <Search size={19} aria-hidden="true" />
        <input type="search" placeholder="Search, for example refund or fee" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search the questions" />
      </label>

      {searching && found.length === 0 && <div className="empty-state"><h3>No question matches</h3><p>Try another word, or open Contact to ask us.</p></div>}

      {FAQ_SECTIONS.map((section) => {
        const inSection = found.filter((item) => (item.section ?? "Getting started") === section);
        if (!inSection.length) return null;
        return (
          <section className="faq-section" key={section} aria-label={section}>
            <h2>{section}</h2>
            <div className="home-faq-list">
              {inSection.map((item) => (
                <details key={item.question} open={searching && found.length <= 3}>
                  <summary>{item.question}</summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        );
      })}
    </section>
  );
}
