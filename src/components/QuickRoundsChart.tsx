import { useEffect, useRef, type TouchEvent } from "react";
import {
  CandlestickSeries, createChart, createSeriesMarkers, HistogramSeries, LineSeries, LineStyle,
  type IChartApi, type IPriceLine, type ISeriesApi, type ISeriesMarkersPluginApi, type SeriesMarker, type Time, type UTCTimestamp,
} from "lightweight-charts";
import { priceDecimals, type Candle } from "../utils/priceFeed";
import { highLow } from "../utils/quickRoundsPlay";

/**
 * The live chart on the Quick Rounds Live tab (owner's go-ahead, 11 Dec 2026): the picked coin's last hour of
 * 1-minute candles, its own chart per coin. Loaded only when Quick Rounds opens.
 *
 * Owner's request (19 Dec 2026): proper candlesticks in plain green and red (a solid body and a thin wick for each
 * minute's high and low), and every round's entry price shown on the price axis the same way as the price and time
 * labels. An entry line runs across the round it belongs to, from the minute whose close set it to the round's end;
 * it is dashed while the round is still running. The live round's start price shows as a dashed "Start" line when
 * nobody has bet in it yet. Small ticks along the bottom mark the minutes whose close sets each round's price.
 *
 * Owner's request (22 Dec 2026, after comparing with Binance and a forex app): the player's own running bets as lines
 * across the chart in their side's colour, labelled with the side, stake and live winnings; an UP or DOWN mark on the
 * candle where each bet went in; the time left in the round beside the live price on the right edge; the highest and
 * lowest price on the chart; and 1-minute or 5-minute candles.
 * Drawn with TradingView's Lightweight Charts (Apache 2.0), which shows its small TradingView mark as its licence asks.
 */
const ROUND = 300;
const MINUTE = 60;
/** Plain market green and red, the same in the light and dark themes. */
const UP = "#0ECB81";
const DOWN = "#F6465D";
/** Entry lines: amber, so they stand apart from the green and red candles. */
const ENTRY = "#F0B90B";
const priceFormat = (decimals: number) => ({ type: "price" as const, precision: decimals, minMove: 1 / 10 ** decimals });
const PRICE_FORMAT = priceFormat(2);

const localTime = (time: Time) => new Date(Number(time) * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const asTime = (time: number) => time as UTCTimestamp;

/** One entry line: the round's lock time, its recorded entry price, the label beside it, and whether it is still running. */
export type ChartEntry = { round: number; price: number; label: string; running: boolean };

/**
 * One of the player's own bets. `line` is set while the round runs: a line across the chart at the player's start
 * price with its label (side, stake, live winnings). `time` is when the bet went in, for its mark on that candle.
 */
export type ChartBet = { round: number; up: boolean; time: number | null; line: { price: number; title: string } | null };

/** Muted text colour from the page's own Quick Rounds styles, so the axis text follows the light and dark themes. */
function mutedColour(host: HTMLElement) {
  const span = document.createElement("span");
  span.className = "qr-muted";
  host.appendChild(span);
  const colour = getComputedStyle(span).color;
  span.remove();
  const rgb = colour.match(/\d+(\.\d+)?/g)?.slice(0, 3).join(", ") ?? "128, 128, 128";
  return { text: colour, faint: (alpha: number) => `rgba(${rgb}, ${alpha})` };
}

const priceText = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: priceDecimals(value), maximumFractionDigits: priceDecimals(value) });

export default function QuickRoundsChart({ candles, startPrice, entries, label, step = MINUTE, bets = [], closesIn = "" }: {
  candles: Candle[]; startPrice: number | null; entries: ChartEntry[]; label: string;
  /** Candle length in seconds: 60, or 300 (one round per candle). */
  step?: number;
  bets?: ChartBet[];
  /** Time left until the next round boundary, shown beside the live price on the right edge. */
  closesIn?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const marks = useRef<ISeriesApi<"Histogram"> | null>(null);
  const entryLines = useRef(new Map<number, ISeriesApi<"Line">>());
  const startLine = useRef<IPriceLine | null>(null);
  const shownFirst = useRef<number | null>(null);
  const shownDecimals = useRef(2);
  const markers = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const betLines = useRef(new Map<number, IPriceLine>());
  const muted = useRef("#9DB8C2");

  // Make the chart once; restyle the axis text when the theme changes.
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const made = createChart(element, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: "#9DB8C2", fontSize: 11, attributionLogo: true },
      grid: { vertLines: { visible: false }, horzLines: { color: "rgba(128, 128, 128, 0.12)" } },
      // Room at the bottom so the lowest-price label clears the TradingView mark in the corner.
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.18 } },
      timeScale: {
        borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 3, minBarSpacing: 3,
        tickMarkFormatter: (time: Time) => localTime(time),
      },
      localization: { timeFormatter: (time: Time) => localTime(time) },
      crosshair: { horzLine: { labelVisible: true }, vertLine: { labelVisible: true } },
      handleScale: { axisPressedMouseMove: { time: true, price: false } },
      // Up-and-down swipes on a phone scroll the page, not the chart.
      handleScroll: { vertTouchDrag: false },
    });
    // Round ticks: a short mark along the bottom, on their own hidden scale, so they never cover the candles.
    marks.current = made.addSeries(HistogramSeries, { priceScaleId: "rounds", lastValueVisible: false, priceLineVisible: false, base: 0 });
    made.priceScale("rounds").applyOptions({ scaleMargins: { top: 0.95, bottom: 0 }, visible: false });
    const candlesSeries = made.addSeries(CandlestickSeries, {
      upColor: UP, downColor: DOWN, borderVisible: true, borderUpColor: UP, borderDownColor: DOWN,
      wickVisible: true, wickUpColor: UP, wickDownColor: DOWN, priceLineVisible: true, priceFormat: PRICE_FORMAT,
    });
    series.current = candlesSeries;
    markers.current = createSeriesMarkers(candlesSeries, []);
    chart.current = made;

    const paint = () => {
      const colours = mutedColour(element);
      muted.current = colours.text;
      made.applyOptions({ layout: { textColor: colours.text } });
      marks.current?.applyOptions({ color: colours.faint(0.45) });
      startLine.current?.applyOptions({ color: colours.text });
    };
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const lines = entryLines.current;
    const ownLines = betLines.current;
    return () => {
      observer.disconnect();
      made.remove();
      lines.clear();
      ownLines.clear();
      chart.current = null; series.current = null; marks.current = null; startLine.current = null; markers.current = null;
    };
  }, []);

  // A new candle length reloads the candles: zoom to fit them again.
  useEffect(() => { shownFirst.current = null; }, [step]);

  // New prices: replace the data, and zoom to fit only the first time (so a reader's own zoom stays).
  useEffect(() => {
    const candlesSeries = series.current;
    if (!candlesSeries || candles.length === 0) return;
    // Cheap coins (Pi, about $0.06) need more decimals on the axis than cents.
    const decimals = priceDecimals(candles[candles.length - 1]!.close);
    if (decimals !== shownDecimals.current) {
      shownDecimals.current = decimals;
      candlesSeries.applyOptions({ priceFormat: priceFormat(decimals) });
    }
    candlesSeries.setData(candles.map((c) => ({ time: asTime(c.time), open: c.open, high: c.high, low: c.low, close: c.close })));
    // Round ticks only on 1-minute candles: with 5-minute candles every candle is a round.
    marks.current?.setData(candles.map((c) => ({ time: asTime(c.time), value: step === MINUTE && (c.time + MINUTE) % ROUND === 0 ? 1 : 0 })));
    if (shownFirst.current === null) {
      shownFirst.current = candles[0]!.time;
      chart.current?.timeScale().fitContent();
    }
  }, [candles]);

  // Entry lines: one per round with bets, across that round's minutes on the chart, with its price on the axis.
  useEffect(() => {
    const made = chart.current;
    if (!made) return;
    const first = candles[0]?.time;
    const last = candles[candles.length - 1]?.time;
    const lines = entryLines.current;
    const wanted = new Set<number>();
    if (first !== undefined && last !== undefined) {
      for (const entry of entries) {
        // From the minute whose close set the price (it ends at the round's start) to the round's last minute.
        const from = Math.max(entry.round - step, first);
        const to = Math.min(entry.round + ROUND - step, last);
        if (to < from) continue;
        wanted.add(entry.round);
        const options = {
          color: ENTRY, lineWidth: 2 as const, lineStyle: entry.running ? LineStyle.Dashed : LineStyle.Solid,
          title: entry.label, lastValueVisible: true, priceLineVisible: false, crosshairMarkerVisible: false, priceFormat: priceFormat(priceDecimals(entry.price)),
        };
        let line = lines.get(entry.round);
        if (line) line.applyOptions(options);
        else { line = made.addSeries(LineSeries, options); lines.set(entry.round, line); }
        line.setData(from === to
          ? [{ time: asTime(from), value: entry.price }]
          : [{ time: asTime(from), value: entry.price }, { time: asTime(to), value: entry.price }]);
      }
    }
    for (const [round, line] of lines) {
      if (wanted.has(round)) continue;
      made.removeSeries(line);
      lines.delete(round);
    }
  }, [entries, candles, step]);

  // The player's own running bets: a line across the chart at their start price, in their side's colour.
  useEffect(() => {
    const candlesSeries = series.current;
    if (!candlesSeries) return;
    const lines = betLines.current;
    const wanted = new Set<number>();
    for (const bet of bets) {
      if (!bet.line) continue;
      wanted.add(bet.round);
      const options = {
        price: bet.line.price, color: bet.up ? UP : DOWN, lineWidth: 2 as const, lineStyle: LineStyle.Dashed,
        axisLabelVisible: true, title: bet.line.title,
      };
      const line = lines.get(bet.round);
      if (line) line.applyOptions(options);
      else lines.set(bet.round, candlesSeries.createPriceLine(options));
    }
    for (const [round, line] of lines) {
      if (wanted.has(round)) continue;
      candlesSeries.removePriceLine(line);
      lines.delete(round);
    }
  }, [bets]);

  // Marks on the candles: UP or DOWN where each of the player's bets went in, and the chart's highest and lowest price.
  useEffect(() => {
    const plugin = markers.current;
    if (!plugin) return;
    const first = candles[0]?.time;
    const last = candles[candles.length - 1]?.time;
    const list: SeriesMarker<Time>[] = [];
    if (first !== undefined && last !== undefined) {
      for (const bet of bets) {
        if (bet.time === null) continue;
        const time = Math.floor(bet.time / step) * step;
        if (time < first || time > last) continue;
        list.push(bet.up
          ? { time: asTime(time), position: "belowBar", shape: "arrowUp", color: UP, text: "UP" }
          : { time: asTime(time), position: "aboveBar", shape: "arrowDown", color: DOWN, text: "DOWN" });
      }
      const range = highLow(candles);
      if (range) {
        list.push({ time: asTime(range.highTime), position: "aboveBar", shape: "circle", size: 0.4, color: muted.current, text: priceText(range.high) });
        list.push({ time: asTime(range.lowTime), position: "belowBar", shape: "circle", size: 0.4, color: muted.current, text: priceText(range.low) });
      }
    }
    list.sort((a, b) => Number(a.time) - Number(b.time));
    plugin.setMarkers(list);
  }, [bets, candles, step]);

  // The time left in the round, beside the live price on the right edge.
  useEffect(() => {
    series.current?.applyOptions({ title: closesIn });
  }, [closesIn]);

  // The running round's start price, once the bot has recorded it, while nobody has an entry line in it.
  useEffect(() => {
    const candlesSeries = series.current;
    if (!candlesSeries || !host.current) return;
    if (startLine.current) { candlesSeries.removePriceLine(startLine.current); startLine.current = null; }
    if (startPrice && startPrice > 0) {
      startLine.current = candlesSeries.createPriceLine({
        price: startPrice, color: mutedColour(host.current).text, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: "Start",
      });
    }
  }, [startPrice]);

  // Sideways drags scroll the chart, so they must not also switch the Quick Rounds tabs.
  const stop = (event: TouchEvent) => event.stopPropagation();
  return <div ref={host} className="qr-chart-canvas" role="img" aria-label={label} onTouchStart={stop} onTouchEnd={stop} />;
}
