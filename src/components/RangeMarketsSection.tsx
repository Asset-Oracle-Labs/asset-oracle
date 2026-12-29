import type { ReactNode } from "react";
import { formatUnits } from "viem";
import { MarketGridSkeleton } from "./Skeletons";
import type { DisplayMarket } from "../pages/HomePage";
import EconomicIcon from "./EconomicIcon";
import RangeCard, { RangeLogoImage } from "./RangeCard";
import { getEconomicIconKind, getMarketIdentityVisual } from "./MarketCard";
import { useMarketActivity } from "../data/queries";
import { setActivityScore } from "../utils/marketActivity";
import { NETWORK } from "../config/network";
import { useActiveFeeDecimals } from "../config/activeChain";
import { buildRangeSets, endedBetween, formatRangeValue, ladderRows, openValueOf, rangeQuestion, setPool } from "../utils/rangeCards";
import { currentSettings, displayTimeZone } from "../settings/settingsStore";
import { formatNumber } from "../utils/intlCache";
import "../marketCardTheme.css";

type RangeMarketsSectionProps = {
  rangeMarkets: DisplayMarket[];
  settledMarketIds: Set<string>;
  marketOutcomes: Map<string, number>;
  marketsLoading: boolean;
  marketsError: string;
  onRetryMarkets: () => void;
  onVerify: (market: DisplayMarket) => void;
  onOpenMarket: (market: DisplayMarket) => void;
};

/** The range markets, under Home's Crypto > Range, every asset (29 Dec 2026) (moved here from the removed Markets page, 22 Dec 2026). */
export default function RangeMarketsSection({ rangeMarkets, settledMarketIds, marketOutcomes, marketsLoading, marketsError, onRetryMarkets, onVerify, onOpenMarket }: RangeMarketsSectionProps) {
  const feeDecimals = useActiveFeeDecimals();
  const activity = useMarketActivity();
  // Range markets (owner, 11 Dec 2026): every range set gets its own card, open sets first (soonest to close), then
  // settled ones (newest first). Owner's redesign (11 Dec 2026): each card shows the asset's own logo and name, never
  // its category. Owner, later on 11 Dec: no filter row; open and settled cards each sit in one row that scrolls sideways.
  function rangeLogo(market: DisplayMarket, ticker: string): ReactNode {
    const economic = getEconomicIconKind(market);
    if (economic) return <EconomicIcon kind={economic} />;
    const coinId = String((market.resolutionRule?.query as { coinId?: unknown } | undefined)?.coinId ?? "").trim().toLowerCase();
    const url = getMarketIdentityVisual(market)?.imageUrl ?? (coinId === "xend-finance" ? "/rwa-logo.png" : null);
    return url ? <RangeLogoImage key={url} src={url} fallback={ticker} /> : <span className="range-card-ticker-badge">{ticker}</span>;
  }
  function rangeSource(market: DisplayMarket): string {
    const source = String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
    return source === "coingecko" ? "CoinGecko" : source === "exchangerate" ? "ExchangeRate-API" : "";
  }
  function poolLine(markets: DisplayMarket[]): string {
    const whole = Number(formatUnits(setPool(markets), feeDecimals));
    return `${formatNumber(whole, undefined, { maximumFractionDigits: 0 })} ${NETWORK.feeToken.symbol}`;
  }
  function renderRangeSets(list: DisplayMarket[], settled: boolean) {
    const timeZone = displayTimeZone(currentSettings()) || undefined;
    // Open sets: the most active first (owner, 11 Dec 2026), then the ones nobody has joined yet, soonest to close.
    // Settled sets: newest first.
    const score = (set: { markets: DisplayMarket[] }) => settled ? 0 : setActivityScore(set.markets, activity.data, feeDecimals);
    const sets = buildRangeSets(list)
      .sort((a, b) => (score(b) - score(a)) || (settled ? Date.parse(b.closesAt) - Date.parse(a.closesAt) : Date.parse(a.closesAt) - Date.parse(b.closesAt)));
    return (
      <div className="range-markets-row" role="list" aria-label={settled ? "Settled range markets" : "Open range markets"} tabIndex={0}>
        {sets.map((set) => {
          const first = set.markets[0]!;
          const openValue = openValueOf(set.markets);
          const rows = ladderRows(set.markets, { openValue, outcomes: marketOutcomes, settled });
          const currency = first.resolutionRule?.currency;
          const isRate = Boolean((first.resolutionRule?.query as { quote?: unknown } | undefined)?.quote);
          const ended = settled ? endedBetween(rows) : null;
          const stats = [
            ...(settled
              ? ended ? [{ label: "Ended between", value: ended }] : []
              : openValue !== null ? [{ label: isRate ? "Rate at open" : "Price at open", value: formatRangeValue(openValue, currency) }] : []),
            { label: "In the pool", value: poolLine(set.markets) },
          ];
          return (
            <div key={`range-${set.key}`} className="range-markets-slide" role="listitem">
              <RangeCard asset={set.asset} logo={rangeLogo(first, set.asset.ticker)}
                question={rangeQuestion(set.title, set.resolvesAt, timeZone)} closesAt={set.closesAt} settled={settled}
                stats={stats} rows={rows} source={rangeSource(first)}
                onOpen={(market) => settledMarketIds.has(market.id) ? onVerify(market) : onOpenMarket(market)} />
            </div>
          );
        })}
      </div>
    );
  }
  function renderRangeSection() {
    const openRange = rangeMarkets.filter((market) => !settledMarketIds.has(market.id));
    const settledRange = rangeMarkets.filter((market) => settledMarketIds.has(market.id));
    if (marketsLoading) return <MarketGridSkeleton />;
    if (marketsError) return (
      <div className="empty-state market-empty-state" role="status">
        <h3>Markets aren&apos;t available right now</h3>
        <p>We&apos;re refreshing the market list. Please check back in a moment.</p>
        <button className="primary-button" type="button" onClick={onRetryMarkets}>Refresh</button>
      </div>
    );
    if (rangeMarkets.length === 0) return (
      <div className="empty-state market-empty-state" role="status">
        <h3>No range markets yet</h3>
        <p>Range markets ask where a price will be on a date, with several levels to pick from. New ones will show here.</p>
      </div>
    );
    return (
      <section className="range-markets-section" aria-label="Range markets">
        {openRange.length > 0 ? renderRangeSets(openRange, false) : (
          <div className="empty-state market-empty-state" role="status"><h3>No open range markets right now</h3><p>{settledRange.length > 0 ? "Settled range markets are below." : "New ones will show here."}</p></div>
        )}
        {settledRange.length > 0 && <>
          <h2 className="range-markets-heading">Settled</h2>
          {renderRangeSets(settledRange, true)}
        </>}
      </section>
    );
  }
  return renderRangeSection();
}
