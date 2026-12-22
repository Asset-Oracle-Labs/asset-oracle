import "./MarketTabs.css";
import { useEffect, useState } from "react";
import { formatUnits } from "viem";
import { ArrowLeftRight, MoreHorizontal } from "lucide-react";
import { FEE_TOKEN_SYMBOL, feeTokenDecimals } from "../contracts/assetOracle";
import { getOddsHistory } from "../markets/marketApi";
import { bookFor } from "../utils/orderBook";
import { activityFor, centsText, holdersFor, ladderFor, lastPriceFor, pointsInRange, spreadOf, type OddsRange } from "../utils/marketTrading";
import { shortAddress } from "../utils/ownerHandover";
import type { MarketLogs } from "../hooks/useMarketLogs";
import { useExchangeOrders } from "../hooks/useExchangeOrders";
import { PICK_SIDE_EVENT } from "../ui/pickSide";


function amountText(units: bigint, decimals: number): string {
  return Number(formatUnits(units, decimals)).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** Order book: sells above, buys below, with running totals, depth bars, the last trade and the spread. */
export function OrderBookPanel({ marketId, logs }: { marketId: string; logs: MarketLogs }) {
  const [yesSide, setYesSide] = useState(true);
  const { orders, unit, decimals, loading, available } = useExchangeOrders(true);
  const { sells, buys } = bookFor(orders, BigInt(marketId), yesSide);
  const sellRows = ladderFor(sells, unit).slice(0, 8).reverse();
  const buyRows = ladderFor(buys, unit).slice(0, 8);
  const last = lastPriceFor(logs.placed, logs.fills, yesSide);
  const spread = spreadOf(sells[0]?.price, buys[0]?.price);
  const side = yesSide ? "YES" : "NO";
  if (!available) return <section className="market-tab-panel"><p className="market-tab-empty">The order book opens on mainnet, where positions can be traded.</p></section>;
  return (
    <section className="market-tab-panel" aria-label={`Order book for ${side}`}>
      <div className="market-tab-head">
        <h2>Order book · {side}</h2>
        <button type="button" className="market-tab-chip" onClick={() => setYesSide(!yesSide)} aria-label={`Show ${yesSide ? "NO" : "YES"} orders`}>
          <ArrowLeftRight size={14} aria-hidden="true" /> {yesSide ? "NO" : "YES"}
        </button>
      </div>
      <div className="order-ladder" role="table" aria-label="Orders">
        <div className="order-ladder-row order-ladder-head" role="row"><span role="columnheader">Price</span><span role="columnheader">Shares</span><span role="columnheader">Total ({FEE_TOKEN_SYMBOL})</span></div>
        {sellRows.map((row) => (
          <div className="order-ladder-row is-sell" role="row" key={`s-${row.price}`}>
            <i style={{ width: `${row.depthPercent}%` }} aria-hidden="true" />
            <span role="cell">{centsText(row.price, decimals)}</span><span role="cell">{amountText(row.amount, decimals)}</span><span role="cell">{amountText(row.total, decimals)}</span>
          </div>
        ))}
        <div className="order-ladder-mid" role="row">
          <span role="cell">Last {last !== null ? centsText(last, decimals) : "—"}</span>
          <span role="cell">Spread {spread !== null ? centsText(spread, decimals) : "—"}</span>
        </div>
        {buyRows.map((row) => (
          <div className="order-ladder-row is-buy" role="row" key={`b-${row.price}`}>
            <i style={{ width: `${row.depthPercent}%` }} aria-hidden="true" />
            <span role="cell">{centsText(row.price, decimals)}</span><span role="cell">{amountText(row.amount, decimals)}</span><span role="cell">{amountText(row.total, decimals)}</span>
          </div>
        ))}
      </div>
      {!loading && sellRows.length === 0 && buyRows.length === 0 && <p className="market-tab-empty">No open orders on {side} yet. Place one at your own price on the Market status tab.</p>}
    </section>
  );
}

/** The crowd's YES and NO shares over time, from the hourly snapshots the server keeps (mainnet). */
export function OddsChartPanel({ marketId }: { marketId: string }) {
  const [range, setRange] = useState<OddsRange>("7D");
  const [points, setPoints] = useState<Array<{ at: string; probabilityYes: number }> | null>(null);
  useEffect(() => {
    let cancelled = false;
    getOddsHistory(marketId)
      .then((result) => {
        if (cancelled) return;
        setPoints(result.points.flatMap((point) => typeof point.probabilityYes === "number"
          ? [{ at: point.at, probabilityYes: point.probabilityYes <= 1 ? point.probabilityYes * 100 : point.probabilityYes }] : []));
      })
      .catch(() => { if (!cancelled) setPoints([]); });
    return () => { cancelled = true; };
  }, [marketId]);
  const shown = points ? pointsInRange(points, range, Date.now()) : [];
  const path = (values: number[]) => values.length < 2 ? "" : values.map((value, index) =>
    `${index === 0 ? "M" : "L"}${((index / (values.length - 1)) * 300).toFixed(1)},${(100 - Math.max(0, Math.min(100, value))).toFixed(1)}`).join(" ");
  const yes = shown.map((point) => point.probabilityYes);
  const now = yes.length ? Math.round(yes[yes.length - 1]) : null;
  return (
    <section className="market-tab-panel" aria-label="Odds chart">
      <div className="market-tab-head">
        <h2>Chart</h2>
        {now !== null && <span className="odds-legend"><span className="is-yes">YES {now}%</span><span className="is-no">NO {100 - now}%</span></span>}
      </div>
      {yes.length >= 2 ? (
        <svg className="odds-chart" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label={`YES share over ${range === "All" ? "the last 14 days" : `the last ${range}`}`}>
          <line x1="0" y1="50" x2="300" y2="50" className="odds-chart-mid" />
          <path d={path(yes)} className="odds-chart-yes" />
          <path d={path(yes.map((value) => 100 - value))} className="odds-chart-no" />
        </svg>
      ) : (
        <p className="market-tab-empty">{points === null ? "Loading…" : "Not enough history for this range yet. The server records the odds every 10 minutes."}</p>
      )}
      <div className="market-tab-chips" role="group" aria-label="Range">
        {(["1H", "3H", "24H", "7D", "All"] as const).map((option) => (
          <button key={option} type="button" className={`market-tab-chip${range === option ? " active" : ""}`} aria-pressed={range === option} onClick={() => setRange(option)}>{option}</button>
        ))}
      </div>
    </section>
  );
}

/** The largest stakes on each side, after positions bought or sold on the exchange. */
export function HoldersPanel({ logs, explorerUrl }: { logs: MarketLogs; explorerUrl: string }) {
  const decimals = feeTokenDecimals();
  const explorer = explorerUrl.replace(/\/$/, "");
  const columns = [true, false].map((yesSide) => ({ yesSide, holders: holdersFor(logs.stakes, logs.transfers, yesSide) }));
  return (
    <section className="market-tab-panel" aria-label="Holders">
      <h2>Holders</h2>
      {logs.status === "loading" || logs.status === "idle" ? <p className="market-tab-empty">Reading the market's stakes…</p>
        : logs.status === "error" ? <p className="market-tab-empty">Holders can't load right now.</p>
        : (
          <div className="holders-grid">
            {columns.map(({ yesSide, holders }) => (
              <div key={String(yesSide)}>
                <h3 className={yesSide ? "is-yes" : "is-no"}>Top {yesSide ? "YES" : "NO"}</h3>
                {holders.length === 0 ? <p className="market-tab-empty">No stakes yet.</p> : (
                  <ol>
                    {holders.map((holder) => (
                      <li key={holder.address}><a href={`${explorer}/address/${holder.address}`} target="_blank" rel="noreferrer">{shortAddress(holder.address)}</a><span>{amountText(holder.amount, decimals)}</span></li>
                    ))}
                  </ol>
                )}
              </div>
            ))}
          </div>
        )}
      <p className="market-tab-note">{FEE_TOKEN_SYMBOL} staked, read from the market contract.</p>
    </section>
  );
}

/** The market's latest stakes and exchange trades, newest first. */
export function ActivityPanel({ logs, explorerUrl }: { logs: MarketLogs; explorerUrl: string }) {
  const decimals = feeTokenDecimals();
  const explorer = explorerUrl.replace(/\/$/, "");
  const items = activityFor(logs.stakes, logs.placed, logs.fills);
  return (
    <section className="market-tab-panel" aria-label="Activity">
      <h2>Activity</h2>
      {logs.status === "loading" || logs.status === "idle" ? <p className="market-tab-empty">Reading the market's activity…</p>
        : logs.status === "error" ? <p className="market-tab-empty">Activity can't load right now.</p>
        : items.length === 0 ? <p className="market-tab-empty">No stakes or trades yet.</p>
        : (
          <ul className="activity-list">
            {items.map((item) => (
              <li key={item.key}>
                <span><a href={`${explorer}/address/${item.who}`} target="_blank" rel="noreferrer">{shortAddress(item.who)}</a> {item.action.toLowerCase()}</span>
                <span>{amountText(item.amount, decimals)} {FEE_TOKEN_SYMBOL}{item.price !== null ? ` at ${centsText(item.price, decimals)}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}

/** Pinned YES and NO buttons that pick the side in the stake form and bring it into view. */
export function StickyTradeBar({ marketId, yesPercent, noPercent, showTradeMenu }: { marketId: string; yesPercent: number | null; noPercent: number | null; showTradeMenu: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pick = (side: "yes" | "no") => {
    window.dispatchEvent(new CustomEvent(PICK_SIDE_EVENT, { detail: { marketId, side } }));
  };
  const scrollTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  return (
    <div className="sticky-trade-bar" role="region" aria-label="Quick buy">
      <button type="button" className="sticky-trade-yes" onClick={() => pick("yes")}>Buy YES{yesPercent !== null ? ` ${Math.round(yesPercent)}%` : ""}</button>
      <button type="button" className="sticky-trade-no" onClick={() => pick("no")}>Buy NO{noPercent !== null ? ` ${Math.round(noPercent)}%` : ""}</button>
      {showTradeMenu && (
        <div className="sticky-trade-more">
          <button type="button" aria-label="More ways to trade" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><MoreHorizontal size={20} aria-hidden="true" /></button>
          {menuOpen && (
            <div className="sticky-trade-menu" role="menu">
              <button type="button" role="menuitem" onClick={() => scrollTo(`trade-${marketId}`)}>Trade at my price</button>
              <button type="button" role="menuitem" onClick={() => scrollTo(`trade-${marketId}`)}>Cash out early</button>
              <button type="button" role="menuitem" onClick={() => scrollTo(`parlay-${marketId}`)}>Add to parlay</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
