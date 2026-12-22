import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { MarketGridSkeleton } from "../components/Skeletons";
import ResponsiveSectionTabs from "../components/ResponsiveSectionTabs";
import {
  ArrowUpRight,
  Search, SlidersHorizontal, ChevronDown
} from "lucide-react";
import type { DisplayMarket } from "./HomePage";
import type { MarketFilter } from "../types";
import EconomicIcon from "../components/EconomicIcon";
import RightNowRail, { type RightNowItem, type RightNowTab } from "../components/RightNowRail";
import FilterSheet from "../components/FilterSheet";
import { useAccount } from "wagmi";
import { useMarketActivity, useMarketOfTheDay, useRegionalReadings, useWalletAccount } from "../data/queries";
import { setActivityScore, sortByActivity } from "../utils/marketActivity";
import { MARKET_STATUS } from "../contracts/assetOracle";
import { QuickRoundsOnAssetChain } from "../components/QuickRoundsPanel";
import { NETWORK } from "../config/network";
import { formatUnits } from "viem";
import { useActiveFeeDecimals } from "../config/activeChain";
import { categoryLine } from "../utils/marketCard";
import { DURATION_TABS, durationOf, sportOf, subTabKeyOf, subTabsFor, type DurationTab } from "../utils/marketGroups";
import { groupByMatch, matchKeyOf, type MatchGroup } from "../utils/matchCards";
import MatchCard from "../components/MatchCard";
import MatchPicks from "../components/MatchPicks";
import OutcomeCard from "../components/OutcomeCard";
import RangeCard, { RangeLogoImage } from "../components/RangeCard";
import MarketCard, { getEconomicIconKind, getMarketIdentityVisual } from "../components/MarketCard";
import { buildRangeSets, endedBetween, formatRangeValue, ladderRows, openValueOf, rangeQuestion, setPool } from "../utils/rangeCards";
import { groupByOutcome, outcomeKeyOf } from "../utils/outcomeGroups";
import { useFitCards } from "../hooks/useFitCards";
import { useProgressiveCount } from "../hooks/useProgressiveCount";
import { forgetCard, pinCard, restoreRows, setCurrentList, spotFor, type CardSpot } from "../ui/returnToCard";
import { regionalSceneOf } from "../utils/regionalScene";
import TrackRecordPanel from "../components/TrackRecordPanel";
import { type RegionalReading } from "../markets/marketApi";
import "../marketCardTheme.css";
import "./BrowseTop.css";
import { currentSettings, displayTimeZone } from "../settings/settingsStore";
import { useQueryTab } from "../hooks/useRouteTab";
import { formatNumber } from "../utils/intlCache";

const SORT_ORDERS = ["closing", "newest", "popular", "question"] as const;
const STATUS_VIEWS = ["all", "live", "disputed", "refundable", "settled"] as const;
type StatusView = typeof STATUS_VIEWS[number];
/** Older links used ?category=live and ?category=settled-markets; those are now status filters. */
const LEGACY_STATUS_CATEGORIES: Partial<Record<MarketFilter, StatusView>> = { Live: "live", "Settled Markets": "settled" };
const STATUS_FILTER_BUTTONS: ReadonlyArray<readonly [StatusView, string]> = [
  ["all", "All"], ["live", "Live"], ["disputed", "Disputed"], ["refundable", "Refundable"], ["settled", "Settled"],
];
// Most active leads (owner, 11 Dec 2026); its key stays "popular" so older ?sort=popular links keep working.
const SORT_OPTIONS: ReadonlyArray<readonly ["newest" | "closing" | "popular" | "question", string]> = [
  ["popular", "Most active"], ["newest", "Newest first"], ["closing", "Closing soonest"], ["question", "Question A–Z"],
];
// Testnet hides mainnet-only tabs, unless VITE_SHOW_MAINNET_MARKETS=true previews mainnet's market set (owner, 13 Dec 2026).
const HIDE_MAINNET_ONLY = NETWORK.isTestnet && import.meta.env.VITE_SHOW_MAINNET_MARKETS !== "true";
const SUB_TAB_KEYS: readonly string[] = ["all", ...new Set(["Sports", "Digital Assets", "Regional", "Economics"].flatMap((category) => subTabsFor(category, HIDE_MAINNET_ONLY)).map((tab) => tab.key))];

const STATUS_EMPTY_HINTS: Record<StatusView, string> = {
  all: "Markets appear here after publication and are filtered by the selected category.",
  live: "Markets appear here only while on-chain status is open and the participation deadline has not passed.",
  disputed: "Markets appear here while validators' result is in its challenge period or under dispute.",
  refundable: "Markets appear here when stakes can be refunded, for example when no result could be confirmed in time.",
  settled: "Markets move here after their on-chain settlement status is confirmed.",
};


type MarketsPageProps = {
  categories: MarketFilter[];
  activeCategory: MarketFilter;
  search: string;
  markets: DisplayMarket[];
  /** Every published market, whatever category is selected: the source of the Closing soon strip. */
  closingSoonMarkets?: DisplayMarket[];
  liveMarketIds: Set<string>;
  settledMarketIds: Set<string>;
  marketOutcomes: Map<string, number>;
  marketEvidenceSources: Map<string, string>;
  onVerify: (market: DisplayMarket) => void;
  marketsLoading: boolean;
  marketsError: string;
  proposalMessage: string;
  walletConnected: boolean;
  onConnect: () => void;
  onCategoryChange: (category: MarketFilter) => void;
  onSearchChange: (value: string) => void;
  onTrackProposal: () => void;
  onRetryMarkets: () => void;
  onOpenMarket: (market: DisplayMarket, side?: "yes" | "no") => void;
  /** Every published range market (open and settled), for the Range markets section. Browse markets leaves them out. */
  rangeMarkets: DisplayMarket[];
  /** Markets sections (owner's order, 6 Dec 2026): Quick Rounds, Range markets, Browse markets, Track record.
   *  "Propose a market" moved to My Proposals. All four fit side by side on every screen (owner, 11 Dec 2026). */
  section: "quick" | "range" | "browse" | "track";
  onSectionChange: (section: "quick" | "range" | "browse" | "track") => void;
  /** Track record: open a settled market's verification page by its on-chain number. */
  onOpenVerificationById: (marketId: string) => void;
};

export default function MarketsPage({
  categories,
  activeCategory,
  search,
  markets,
  rangeMarkets,
  closingSoonMarkets,
  liveMarketIds,
  settledMarketIds,
  marketOutcomes,
  onVerify,
  marketsLoading,
  marketsError,
  proposalMessage,
  walletConnected,
  onCategoryChange,
  onSearchChange,
  onTrackProposal,
  onRetryMarkets,
  onOpenMarket,
  section: activeMarketSection,
  onSectionChange: setActiveMarketSection,
  onOpenVerificationById,
}: MarketsPageProps) {
  // Pools are in the active chain's USDT: 18 decimals on Asset Chain and BNB Smart Chain, 6 on Base.
  const feeDecimals = useActiveFeeDecimals();
  const activity = useMarketActivity();
  // Most active first is the default (owner, 11 Dec 2026): the markets people engage with most come first.
  // These choices are kept for the visit, so coming back to Markets shows the same view.
  // These views are part of the address (?sort=closing, ?status=disputed, ?sub=football), so a
  // refresh or a shared link opens the same list.
  const [sortOrder, setSortOrder] = useQueryTab("markets-sort", "sort", SORT_ORDERS, "popular");
  // The status row (All, Live, Disputed, Refundable, Settled) and the category (with its sub-tab) are two separate
  // filters that work together: Live + Digital Assets + Major Coins shows only live major-coin markets. Choosing a
  // category or sub-tab never resets the status, and choosing a status never resets the category.
  const [statusParam, setStatusParam] = useQueryTab<StatusView>("markets-status-view", "status", STATUS_VIEWS, "all");
  // Milestone 3: Today / This week / This month / This year, by when a market closes.
  const [durationTab, setDurationTab] = useQueryTab<DurationTab>("markets-duration", "when", DURATION_TABS.map(([key]) => key), "any");
  const legacyStatus = LEGACY_STATUS_CATEGORIES[activeCategory];
  const statusView: StatusView = legacyStatus ?? statusParam;
  // An old ?category=live link becomes the Live status across all categories.
  useEffect(() => {
    if (!legacyStatus) return;
    setStatusParam(legacyStatus);
    onCategoryChange("All Markets");
  }, [legacyStatus, setStatusParam, onCategoryChange]);
  const changeCategory = (category: MarketFilter) => onCategoryChange(category);
  const isDisputedMarket = (market: DisplayMarket) => market.onchainLifecycleStatus === "DISPUTED" || market.onchainLifecycleStatus === "ARBITRATION";
  const isRefundableMarket = (market: DisplayMarket) => market.onchainLifecycleStatus === "REFUNDABLE";
  const matchesStatus = (market: DisplayMarket): boolean => {
    switch (statusView) {
      case "live": return liveMarketIds.has(market.id);
      case "settled": return settledMarketIds.has(market.id);
      case "disputed": return isDisputedMarket(market);
      case "refundable": return isRefundableMarket(market);
      // Settled, Disputed and Refundable markets have their own filters, so "All" leaves them out in every category.
      default: return !settledMarketIds.has(market.id) && !isDisputedMarket(market) && !isRefundableMarket(market);
    }
  };
  const selectedSubjectCategory =
    categories.includes(activeCategory) &&
    !["All Markets", "Live", "Settled Markets"].includes(activeCategory)
      ? activeCategory
      : "All Markets";
  const subjectCategories = categories.filter(
    (category) => !["All Markets", "Live", "Settled Markets"].includes(category),
  );

  // Sports and Digital Assets have sub-tabs (game or kind of token). Choosing another category starts again at "All".
  const subTabs = subTabsFor(activeCategory, HIDE_MAINNET_ONLY);
  const [subTab, setSubTab] = useQueryTab<string>("markets-sub-tab", "sub", SUB_TAB_KEYS, "all");
  // Choosing another category starts again at "All" (but returning to the page keeps the sub-tab).
  const previousCategory = useRef(activeCategory);
  useEffect(() => {
    if (previousCategory.current === activeCategory) return;
    previousCategory.current = activeCategory;
    setSubTab("all");
  }, [activeCategory, setSubTab]);
  const activeSubTab = subTabs.some((tab) => tab.key === subTab) ? subTab : "all";
  // Only markets that match the chosen status are listed and counted.
  const statusMarkets = markets.filter(matchesStatus);
  const subTabCounts = new Map<string, number>();
  for (const market of statusMarkets) {
    const key = subTabKeyOf(activeCategory, market);
    subTabCounts.set(key, (subTabCounts.get(key) ?? 0) + 1);
  }
  const subTabLabel = subTabs.find((tab) => tab.key === activeSubTab)?.label ?? "";

  const activeSubTabInfo = subTabs.find((tab) => tab.key === activeSubTab);
  const durationNow = Date.now();
  const listedMarkets = (activeSubTab === "all"
    ? statusMarkets
    : statusMarkets.filter((market) => subTabKeyOf(activeCategory, market) === activeSubTab))
    .filter((market) => durationTab === "any" || durationOf(market.closesAt, durationNow) === durationTab);

  // Keep all filtered published markets visible; sort locally without changing API or contract state.
  // Most active: people, recent stakes, comments and pool first; markets nobody has joined yet follow, newest first.
  const visibleMarkets = sortOrder === "popular" ? sortByActivity(listedMarkets, activity.data, feeDecimals) : [...listedMarkets].sort((a, b) => {
    if (sortOrder === "question") return a.question.localeCompare(b.question);
    const dateA = Date.parse(a.closesAt ?? "");
    const dateB = Date.parse(b.closesAt ?? "");
    if (sortOrder === "newest") {
      if (!Number.isNaN(dateA) && !Number.isNaN(dateB) && dateA !== dateB) return dateB - dateA;
      return b.id.localeCompare(a.id);
    }
    if (Number.isNaN(dateA)) return 1;
    if (Number.isNaN(dateB)) return -1;
    return dateA - dateB;
  });

  // Owner's rule (5 Dec 2026): Market of the day, Headline markets and Closing soon show only on the main Browse markets
  // view: All Markets, no search, no status, no When filter. Once someone picks a category or filter, the list starts
  // straight away.
  const onMainBrowse = !search.trim() && statusView === "all" && durationTab === "any" && activeCategory === "All Markets";
  // Live markets that close within a day, soonest first, from every category.
  const nowMs = Date.now();
  const closingSoon = !onMainBrowse
    ? []
    : (closingSoonMarkets ?? markets)
      .filter((market) => {
        const closes = Date.parse(market.closesAt ?? "");
        const live = (market.onchainLifecycleStatus ?? "OPEN") === "OPEN";
        return live && !Number.isNaN(closes) && closes > nowMs && closes - nowMs < 24 * 3_600_000;
      })
      .sort((a, b) => Date.parse(a.closesAt) - Date.parse(b.closesAt))
      .slice(0, 30);

  // Headline markets: up to five live markets the owner pinned, shown first while browsing (not while searching).
  const headlines = !onMainBrowse
    ? []
    : (closingSoonMarkets ?? markets)
      .filter((market) => market.headlineAt && (market.onchainLifecycleStatus ?? "OPEN") === "OPEN" && Date.parse(market.closesAt ?? "") > nowMs)
      .sort((a, b) => Date.parse(b.headlineAt ?? "") - Date.parse(a.headlineAt ?? ""))
      .slice(0, 5);

  // "No live Football markets right now", "No disputed RWA markets", …
  const sectionName = subTabLabel || (selectedSubjectCategory === "All Markets" ? "" : selectedSubjectCategory === "RWA" ? "RWA" : selectedSubjectCategory);
  const statusWord = statusView === "all" ? "" : statusView;
  const emptyTitle = !statusWord && !sectionName
    ? "No published markets yet"
    : `No ${[statusWord, sectionName].filter(Boolean).join(" ")} markets ${statusView === "live" ? "right now" : "yet"}`;

  /** mini: the same card at the "Closing soon" size (no banner, data panel or description). */
  function renderMarketCard(market: DisplayMarket, categoryIndex: number, mini = false) {
    return (
      <MarketCard key={market.id} market={market} index={categoryIndex} mini={mini} liveMarketIds={liveMarketIds}
        settledMarketIds={settledMarketIds} regionalReading={regionalReadings[market.id]} onOpenMarket={onOpenMarket} onVerify={onVerify} />
    );
  }

  useFitCards();
  // Regional cards: the latest reading for each Regional market on screen (display only).
  const regionalIds = visibleMarkets.filter((market) => (market as { category?: string }).category === "Regional" && regionalSceneOf(market)).map((market) => market.id).slice(0, 40).sort().join(",");
  const regionalReadings: Record<string, RegionalReading> = useRegionalReadings(regionalIds).data ?? {};

  // Milestone 3: market of the day (owner's pin today, otherwise the most important open market), shown first.
  const motd = useMarketOfTheDay().data ?? null;
  const motdMarket = motd && !search.trim() && (statusView === "all" || statusView === "live")
    ? markets.find((market) => market.id === motd.id && Date.parse(market.closesAt ?? "") > Date.now()) ?? null
    : null;

  // Milestone 3: every market on one match is one card; tapping it opens all of them (open markets only).
  const groupMatches = statusView === "all" || statusView === "live";
  const { groups: matchGroups } = groupMatches ? groupByMatch(visibleMarkets) : { groups: [] as MatchGroup<DisplayMarket>[] };
  const groupByKey = new Map(matchGroups.map((group) => [group.key, group]));
  const [openMatchKey, setOpenMatchKey] = useState<string | null>(null);
  // Looked up among every market, so the market-of-the-day card opens even when the list below is filtered.
  const openMatch = openMatchKey
    ? groupByKey.get(openMatchKey) ?? groupByMatch(markets.filter((market) => matchKeyOf(market) === openMatchKey)).groups[0] ?? null
    : null;
  // Multi-outcome and range markets (mainnet): the levels of one question show as one card.
  const outcomeByKey = new Map((groupMatches ? groupByOutcome(visibleMarkets).groups : []).map((group) => [group.key, group]));
  // Each entry draws one card only when it is called, so a tap re-draws the cards on screen, not all 170.
  // gridIds holds, for each card, the markets it opens (one, or every market of a match or multi-outcome card), so a
  // person coming back from a market can be put back on its card (see ui/returnToCard).
  const gridIds: string[][] = [];
  function renderGrid(): Array<() => ReactNode> {
    const shown = new Set<string>();
    return visibleMarkets.flatMap((market, index): Array<() => ReactNode> => {
      const outcomeKey = outcomeKeyOf(market);
      const outcome = outcomeKey ? outcomeByKey.get(outcomeKey) : undefined;
      if (outcome) {
        if (shown.has(`outcome-${outcome.key}`)) return [];
        shown.add(`outcome-${outcome.key}`);
        gridIds.push(outcome.markets.map((item) => item.id));
        return [() => <OutcomeCard key={`outcome-${outcome.key}`} group={outcome} kicker={categoryLine(market.label, null)} onOpenOption={(option) => onOpenMarket(option)} />];
      }
      const key = matchKeyOf(market);
      const group = key ? groupByKey.get(key) : undefined;
      if (!group) { gridIds.push([market.id]); return [() => renderMarketCard(market, index)]; }
      if (shown.has(group.key)) return [];
      shown.add(group.key);
      gridIds.push(group.markets.map((item) => item.id));
      return [() => <MatchCard key={`match-${group.key}`} group={group} kicker={categoryLine("Sports", sportOf(market))} onOpen={() => setOpenMatchKey(group.key)} />];
    });
  }

  const gridItems = renderGrid();
  // Only the first cards are drawn when the page opens; the rest follow as you scroll (see useProgressiveCount).
  const listKey = `${activeMarketSection}|${activeCategory}|${activeSubTab}|${statusView}|${durationTab}|${search.trim()}`;
  // The cards sit in one row that swipes sideways, on every screen size (compactCards.css).
  const gridRow = useRef<HTMLDivElement>(null);
  const progressive = useProgressiveCount(gridItems.length, listKey, { row: gridRow });

  // Coming back from a market (owner, 15 Dec 2026): land on the card it was opened from, at the same place on the
  // screen, not at the top of the list. The list draws up to that card first, then scrolls it into its old place.
  const returning = useRef<CardSpot | null | undefined>(undefined);
  if (returning.current === undefined) {
    const saved = typeof window === "undefined" ? null : spotFor(window.location.pathname);
    returning.current = saved && saved.listKey === listKey ? saved : null;
    if (saved && !returning.current) forgetCard();
  }
  const gridIdsRef = useRef(gridIds);
  gridIdsRef.current = gridIds;
  useEffect(() => { setCurrentList({ key: listKey, shown: progressive.count }); }, [listKey, progressive.count]);
  useEffect(() => {
    // A swipe before the list is ready means the person has moved on: leave the scroll alone.
    const giveUp = () => { returning.current = null; };
    window.addEventListener("wheel", giveUp, { passive: true });
    window.addEventListener("touchmove", giveUp, { passive: true });
    return () => {
      window.removeEventListener("wheel", giveUp);
      window.removeEventListener("touchmove", giveUp);
      setCurrentList(null);
    };
  }, []);
  useLayoutEffect(() => {
    const saved = returning.current;
    if (!saved || marketsLoading) return;
    const browsing = activeMarketSection === "browse";
    const cardIndex = browsing && saved.inGrid ? gridIds.findIndex((ids) => ids.includes(saved.marketId)) : -1;
    // Draw every card up to the one they opened, plus a few after it (the rest keep filling in as usual), then put
    // it back where it was, down the page and along the row of cards. Opened from elsewhere on the page: draw as many cards as before, so the page is as tall as it was.
    const wanted = Math.min(gridItems.length, cardIndex >= 0 ? cardIndex + 1 + 8 : saved.shown);
    if (browsing && progressive.count < wanted) { progressive.showAtLeast(wanted); return; }
    returning.current = null;
    forgetCard();
    restoreRows(saved);
    if (cardIndex >= 0 && saved.cardTop !== null) {
      pinCard(() => {
        const index = gridIdsRef.current.findIndex((ids) => ids.includes(saved.marketId));
        return index >= 0 ? document.querySelector(".market-grid")?.children[index] ?? null : null;
      }, saved.cardTop, saved.cardLeft);
    } else {
      // Opened from somewhere else on the page (Right now, Range markets): back to the same scroll position.
      window.scrollTo({ top: saved.scrollY, behavior: "instant" });
    }
  });

  // Owner-approved Browse top: the Filters sheet, and what it shows as switched on.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilterCount = (statusView !== "all" ? 1 : 0) + (durationTab !== "any" ? 1 : 0);
  const statusLabel = STATUS_FILTER_BUTTONS.find(([view]) => view === statusView)?.[1] ?? "";
  const durationLabel = DURATION_TABS.find(([key]) => key === durationTab)?.[1] ?? "";

  // "Right now" row: Closing soon, Market of the day (with the owner's headline markets) and Your markets.
  const { address } = useAccount();
  const account = useWalletAccount(address, onMainBrowse && Boolean(address));
  const toItem = (market: DisplayMarket, extra: Partial<RightNowItem> = {}): RightNowItem => {
    const key = matchKeyOf(market);
    const open = () => {
      if (key) { setOpenMatchKey(key); return; }
      if (settledMarketIds.has(market.id)) onVerify(market); else onOpenMarket(market);
    };
    return {
      id: market.id,
      kicker: categoryLine(market.label, market.label.trim().toLowerCase() === "sports" ? sportOf(market) : null),
      question: market.question,
      closesAt: market.closesAt,
      oddsYes: market.oddsYes,
      open,
      ...extra,
    };
  };
  const dayMarkets = [motdMarket, ...headlines.filter((market) => market.id !== motdMarket?.id)].filter((market): market is DisplayMarket => Boolean(market));
  const symbol = NETWORK.feeToken.symbol;
  const myItems: RightNowItem[] = (account.data?.positions ?? []).flatMap((position) => {
    if (position.claimed || position.status !== MARKET_STATUS.OPEN) return [];
    const market = markets.find((item) => item.onchainMarketId === String(position.marketId)
      && (!position.managerAddress || item.onchainManagerAddress?.toLowerCase() === position.managerAddress.toLowerCase()));
    if (!market || !(Date.parse(market.closesAt ?? "") > nowMs)) return [];
    const yes = Number(formatUnits(BigInt(position.yesStake || "0"), position.tokenDecimals));
    const no = Number(formatUnits(BigInt(position.noStake || "0"), position.tokenDecimals));
    const side = yes > 0 && no > 0 ? `YES ${yes} · NO ${no}` : yes > 0 ? `YES · ${yes}` : `NO · ${no}`;
    return [toItem(market, { mine: `You: ${side} ${symbol}` })];
  }).sort((a, b) => Date.parse(a.closesAt ?? "") - Date.parse(b.closesAt ?? ""));
  const rightNowTabs: RightNowTab[] = [
    { key: "closing", label: "Closing soon", items: closingSoon.slice(0, 12).map((market) => toItem(market)) },
    // Market of the day keeps its own full card (owner's rule, 6 Dec 2026), shrunk to fit the row.
    { key: "day", label: "Market of the day", items: dayMarkets.map((market, index) => toItem(market, { card: () => {
      const key = matchKeyOf(market);
      const group = key ? groupByMatch(markets.filter((item) => matchKeyOf(item) === key)).groups[0] : undefined;
      return group
        ? <MatchCard key={`day-${group.key}`} group={group} kicker={categoryLine("Sports", sportOf(market))} onOpen={() => setOpenMatchKey(group.key)} />
        : renderMarketCard(market, index);
    } })) },
    { key: "mine", label: "Your markets", items: myItems },
  ];

  return (
    <section className="markets-section page-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">DISCOVER</span>
          <h1>Markets</h1>
        </div>

      </div>

      <ResponsiveSectionTabs as="nav" className="page-section-tabs markets-section-tabs" ariaLabel="Markets sections">
        {NETWORK.quickRoundsAddress && <button type="button" className={activeMarketSection === "quick" ? "active" : ""} aria-pressed={activeMarketSection === "quick"} onClick={() => setActiveMarketSection("quick")}>Quick Rounds</button>}
        <button type="button" className={activeMarketSection === "range" ? "active" : ""} aria-pressed={activeMarketSection === "range"} onClick={() => setActiveMarketSection("range")}>Range markets</button>
        <button type="button" className={activeMarketSection === "browse" ? "active" : ""} aria-pressed={activeMarketSection === "browse"} onClick={() => setActiveMarketSection("browse")}>Browse markets</button>
        <button type="button" className={activeMarketSection === "track" ? "active" : ""} aria-pressed={activeMarketSection === "track"} onClick={() => setActiveMarketSection("track")}>Track record</button>
      </ResponsiveSectionTabs>
      {activeMarketSection === "quick" && NETWORK.quickRoundsAddress && <QuickRoundsOnAssetChain />}
      {activeMarketSection === "track" && <TrackRecordPanel onOpenVerification={onOpenVerificationById} />}
      {activeMarketSection === "browse" && <>
      {proposalMessage && (
        <div className="empty-state" role="status">
          <h3>Proposal received</h3>
          <p>{proposalMessage}</p>
          <p>Your proposal is awaiting review. Submission does not guarantee approval or publication.</p>
          {walletConnected && (
            <button className="text-action" type="button" onClick={onTrackProposal}>
              Track my proposal <ArrowUpRight size={15} />
            </button>
          )}
        </div>
      )}

      {/* Owner-approved Browse top (5 Dec 2026): search and Filters first, then category chips, the results line and
          the "Right now" row. Status, When and Sort live in the Filters sheet. */}
      <div className="browse-search-row">
        <label className="search-box">
          <Search size={19} aria-hidden="true" />
          <input type="search" placeholder="Search markets..." value={search}
            onChange={(event) => onSearchChange(event.target.value)} aria-label="Search markets" />
        </label>
        <button type="button" className={`browse-filters-button${activeFilterCount > 0 ? " is-on" : ""}`} onClick={() => setFiltersOpen((open) => !open)} aria-haspopup="dialog" aria-expanded={filtersOpen}>
          <SlidersHorizontal size={18} aria-hidden="true" />Filters{activeFilterCount > 0 && <span className="browse-filters-count">{activeFilterCount}</span>}
        </button>
        <FilterSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          status={statusView}
          statusOptions={STATUS_FILTER_BUTTONS}
          onStatus={(value) => setStatusParam(value as typeof statusView)}
          duration={durationTab}
          durationOptions={DURATION_TABS}
          onDuration={(value) => setDurationTab(value as DurationTab)}
          sort={sortOrder}
          sortOptions={SORT_OPTIONS}
          onSort={(value) => setSortOrder(value as "closing" | "newest" | "popular" | "question")}
          onClear={() => { setStatusParam("all"); setDurationTab("any"); setSortOrder("popular"); }}
          resultCount={visibleMarkets.length}
        />
      </div>

      <div className="browse-category-chips" role="group" aria-label="Filter markets by category">
        {[["All Markets", "All"] as const, ...subjectCategories.map((category) => [category, category] as const)].map(([value, label]) => (
          <button key={value} type="button" className={selectedSubjectCategory === value ? "is-on" : ""} aria-pressed={selectedSubjectCategory === value}
            onClick={() => changeCategory(value as MarketFilter)}>{label}</button>
        ))}
      </div>

      {subTabs.length > 0 && (
        <div className={`market-sub-tabs${activeCategory === "Digital Assets" ? " market-sub-tabs-digital-assets" : ""}`} aria-label={`${activeCategory} types`} role="group">
          {[{ key: "all", label: "All" }, ...subTabs].map((tab) => (
            <button
              className={["market-sub-tab", activeSubTab === tab.key ? "active" : ""].filter(Boolean).join(" ")}
              key={tab.key}
              type="button"
              onClick={() => setSubTab(tab.key)}
              aria-pressed={activeSubTab === tab.key}
            >
              {tab.label}
              {"unavailable" in tab && tab.unavailable
                ? <span className="market-sub-tab-count market-sub-tab-soon">Soon</span>
                : <span className="market-sub-tab-count">{tab.key === "all" ? statusMarkets.length : subTabCounts.get(tab.key) ?? 0}</span>}
            </button>
          ))}
        </div>
      )}

      {!marketsLoading && !marketsError && (
        <div className="browse-results-line">
          <p className="market-results-count" aria-live="polite">
            <strong>{visibleMarkets.length}</strong> {visibleMarkets.length === 1 ? "market" : "markets"}
            {search.trim() ? <span> for “{search.trim()}”</span> : null}
            {statusView !== "all" && <button type="button" className="browse-filter-tag" onClick={() => setStatusParam("all")} aria-label={`Remove ${statusLabel} filter`}>{statusLabel} ×</button>}
            {durationTab !== "any" && <button type="button" className="browse-filter-tag" onClick={() => setDurationTab("any")} aria-label={`Remove ${durationLabel} filter`}>{durationLabel} ×</button>}
          </p>
          <button type="button" className="browse-sort-button" onClick={() => setFiltersOpen(true)}>
            {SORT_OPTIONS.find(([key]) => key === sortOrder)?.[1]} <ChevronDown size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {!marketsLoading && onMainBrowse && <RightNowRail tabs={rightNowTabs} />}


      {marketsLoading ? (
        <MarketGridSkeleton />
      ) : marketsError ? (
        // Shown when the market service cannot be reached. Calm wording: it is usually temporary (a waking server).
        <div className="empty-state market-empty-state" role="status">
          <h3>Markets aren&apos;t available right now</h3>
          <p>We&apos;re refreshing the market list. Once markets are active, you&apos;ll find them here. Please check back in a moment.</p>
          <button className="primary-button" type="button" onClick={onRetryMarkets}>Refresh</button>
        </div>
      ) : activeSubTabInfo?.unavailable ? (
        // A tab built ahead of its paid data source (Milestone 3): visible, but no markets until it is switched on.
        <div className="empty-state market-empty-state" role="status">
          <h3>{activeSubTabInfo.label}: not available yet</h3>
          <p>{activeSubTabInfo.unavailable}</p>
        </div>
      ) : visibleMarkets.length === 0 ? (
        <div className="empty-state market-empty-state">
          <span className="market-empty-icon" aria-hidden="true"><Search size={22} /></span>
          <h3>{search.trim() ? "No matching markets" : emptyTitle}</h3>
          <p>{search.trim() ? "Try a different keyword or clear your search to see more published markets." : STATUS_EMPTY_HINTS[statusView]}</p>
          {(search.trim() || activeCategory !== "All Markets" || statusView !== "all" || durationTab !== "any") && (
            <button
              className="text-action"
              type="button"
              onClick={() => {
                onSearchChange("");
                setStatusParam("all");
                setDurationTab("any");
                changeCategory("All Markets");
              }}
            >
              Clear filters <ArrowUpRight size={15} />
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="market-grid" ref={gridRow}>{gridItems.slice(0, progressive.count).map((draw) => draw())}</div>
          {!progressive.done && <div ref={progressive.sentinel} className="market-grid-more" aria-hidden="true" />}
        </>
      )}

      <p className="market-disclaimer">
        Every market is reviewed before it is published. Read a market's rules before you predict{NETWORK.isTestnet ? ", and remember that testnet tokens have no real-world value" : ""}.
      </p>
      </>}
      {activeMarketSection === "range" && (
        <RangeMarketsSection rangeMarkets={rangeMarkets} settledMarketIds={settledMarketIds} marketOutcomes={marketOutcomes}
          marketsLoading={marketsLoading} marketsError={marketsError} onRetryMarkets={onRetryMarkets} onVerify={onVerify} onOpenMarket={onOpenMarket} />
      )}
      {openMatch && <MatchPicks group={openMatch} onClose={() => setOpenMatchKey(null)} />}
    </section>
  );
}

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

/** The range markets, as on Markets > Range markets. Home shows the same section under Crypto > Range Markets. */
export function RangeMarketsSection({ rangeMarkets, settledMarketIds, marketOutcomes, marketsLoading, marketsError, onRetryMarkets, onVerify, onOpenMarket }: RangeMarketsSectionProps) {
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
