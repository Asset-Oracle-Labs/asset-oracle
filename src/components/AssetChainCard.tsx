import { ASSET_CHAIN_MARK, type AssetChainCardModel } from "../utils/assetChainCard";

/**
 * The blue Asset Chain card (owner, 25 Dec 2026): a deep blue banner with the name tag and status on the left and the
 * Asset Chain mark on its own on the right as a large, faint watermark (owner's pick, 25 Dec 2026), then what the market
 * counts, the question, the line, YES / NO and the closing time. Same size as every market card; it shares the Genesis card's
 * blue palette and YES / NO buttons (marketCardLayout.css).
 */
type CardMarket = { question: string; oddsYes?: number | null };

export default function AssetChainCard({ model, market, status, closes, onPick }: {
  model: AssetChainCardModel; market: CardMarket; status?: string; closes?: string; onPick?: (side: "yes" | "no") => void;
}) {
  const yes = market.oddsYes;
  return (<>
    <div className="gc-banner acc-banner">
      <img className="acc-watermark" src={ASSET_CHAIN_MARK} alt="" width={76} height={73} loading="lazy" decoding="async" />
      <div className="gc-chips">
        <span className="gc-brand">ASSET CHAIN</span>
        {status && <span className="gc-status">{status}</span>}
      </div>
      <div className="gc-kicker">{model.kicker}</div>
    </div>
    <div className="gc-body">
      <h3 className="gc-q">{market.question}</h3>
      <div className="gc-box">
        <div className="gc-line">
          <span>{model.lineLabel}{model.line && <> <b className="gc-cyan">{model.line}</b></>}</span>
          {model.day && <span>{model.day}, UTC</span>}
        </div>
      </div>
      <div className="gc-yn">
        {(["yes", "no"] as const).map((side) => {
          const label = `${side.toUpperCase()}${yes != null ? ` ${side === "yes" ? yes : 100 - yes}%` : ""}`;
          // Open markets: YES / NO open the market with that side picked. Closed ones just show the split.
          return onPick
            ? <button key={side} type="button" className={`gc-${side}`} aria-label={`Pick ${side.toUpperCase()}: ${market.question}`}
                onClick={(event) => { event.stopPropagation(); onPick(side); }} onKeyDown={(event) => event.stopPropagation()}>{label}</button>
            : <span key={side} className={`gc-${side}`}>{label}</span>;
        })}
      </div>
      <div className="gc-foot">
        <span>{closes}</span>
        <span className="acc-source">Data: {model.source}</span>
      </div>
    </div>
  </>);
}
