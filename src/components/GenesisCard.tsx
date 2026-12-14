import { GENESIS_MINT_URL, type GenesisCardModel } from "../utils/genesisCard";

/**
 * The blue AssetClaw Genesis card (owner-approved sample, 14 Dec 2026): the Genesis 625 characters across the top, the
 * market's kind, the question, the figure at listing, YES / NO and the closing time. Same size as every market card.
 */
type CardMarket = { question: string; oddsYes?: number | null };

const BANNER = "/partners/assetclaw-genesis-banner.webp";

export default function GenesisCard({ model, market, status, closes, onPick }: {
  model: GenesisCardModel; market: CardMarket; status?: string; closes?: string; onPick?: (side: "yes" | "no") => void;
}) {
  const yes = market.oddsYes;
  const line = (
    <div className="gc-line">
      <span>{model.left.text}{model.left.strong && <b>{model.left.strong}</b>}{model.left.after}</span>
      {model.right && <span>{model.right.text}<b className={`gc-${model.right.tone}`}>{model.right.strong}</b></span>}
      {model.boxDate && <span>{model.boxDate}</span>}
    </div>
  );
  return (<>
    <div className="gc-banner">
      <img src={BANNER} alt="AssetClaw Genesis 625 characters" loading="lazy" decoding="async" />
      <div className="gc-banner-shade" />
      <div className="gc-chips">
        <span className="gc-brand">ASSETCLAW</span>
        {status && <span className="gc-status">{status}</span>}
      </div>
      <div className="gc-kicker">{model.kicker}</div>
    </div>
    <div className="gc-body">
      <h3 className="gc-q">{market.question}</h3>
      {model.kind === "whales" ? <div className="gc-box">{line}</div> : (
        <div>
          {line}
          {model.bar && (
            <div className="gc-track">
              <div className="gc-fill" style={{ width: `${model.bar.fill}%` }} />
              {model.bar.marker !== undefined && <div className="gc-marker" style={{ left: `${model.bar.marker}%` }} />}
            </div>
          )}
        </div>
      )}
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
        {model.kind === "mints"
          ? <a className="gc-gold" href={GENESIS_MINT_URL} target="_blank" rel="noopener noreferrer"
              onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>Mint on AssetPad →</a>
          : <span className="gc-gold">Data: AssetClaw</span>}
      </div>
    </div>
  </>);
}
