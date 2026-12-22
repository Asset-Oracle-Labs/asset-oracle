import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { DisplayMarket } from "./HomePage";
import MarketCard from "../components/MarketCard";
import { MarketGridSkeleton } from "../components/Skeletons";
import { searchMarkets } from "../utils/marketSearch";
import { useFitCards } from "../hooks/useFitCards";
import "./bottomBarPages.css";

type SearchPageProps = {
  markets: DisplayMarket[];
  liveMarketIds: Set<string>;
  settledMarketIds: Set<string>;
  marketsLoading: boolean;
  onOpenMarket: (market: DisplayMarket, side?: "yes" | "no") => void;
  onVerify: (market: DisplayMarket) => void;
};

const SUGGESTIONS = ["Bitcoin", "Gold", "Naira", "Arsenal", "Weather"];
/** At most this many cards are drawn; the count still says how many matched. */
const MAX_SHOWN = 60;

/** Search (owner, 22 Dec 2026): any market, by its number or by what it is about. */
export default function SearchPage({ markets, liveMarketIds, settledMarketIds, marketsLoading, onOpenMarket, onVerify }: SearchPageProps) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  useFitCards();
  const results = searchMarkets(markets, text);

  return (
    <section className="page-section bar-page" aria-labelledby="search-title">
      <h1 id="search-title" className="bar-page-title">Search</h1>
      <label className="search-box bar-search-box">
        <Search size={19} aria-hidden="true" />
        <input ref={input} type="search" inputMode="search" placeholder="Market number, or what it's about" value={text}
          onChange={(event) => setText(event.target.value)} aria-label="Search markets" />
        {text && <button type="button" className="bar-search-clear" aria-label="Clear search" onClick={() => { setText(""); input.current?.focus(); }}><X size={16} /></button>}
      </label>

      {!text.trim() ? (
        <div className="bar-search-hints">
          <p>Type a market number, like 12, or a word, like:</p>
          <div className="bar-search-chips">
            {SUGGESTIONS.map((word) => <button key={word} type="button" onClick={() => setText(word)}>{word}</button>)}
          </div>
        </div>
      ) : marketsLoading ? (
        <MarketGridSkeleton count={2} />
      ) : results.length === 0 ? (
        <p className="bar-empty" role="status">No market matches “{text.trim()}”. Try another word or a market number.</p>
      ) : (
        <>
          <p className="bar-count" aria-live="polite"><strong>{results.length}</strong> {results.length === 1 ? "market" : "markets"}</p>
          <div className="markets-section bar-card-grid">
            <div className="market-grid">
              {results.slice(0, MAX_SHOWN).map((market, index) => (
                <MarketCard key={market.id} market={market} index={index} liveMarketIds={liveMarketIds} settledMarketIds={settledMarketIds}
                  onOpenMarket={onOpenMarket} onVerify={onVerify} />
              ))}
            </div>
          </div>
          {results.length > MAX_SHOWN && <p className="bar-count">Showing the first {MAX_SHOWN}. Add a word to narrow it down.</p>}
        </>
      )}
    </section>
  );
}
