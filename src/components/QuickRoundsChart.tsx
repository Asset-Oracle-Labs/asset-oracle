import { useEffect, useRef, type TouchEvent } from "react";
import {
  CandlestickSeries, createChart, HistogramSeries, LineSeries, LineStyle,
  type IChartApi, type IPriceLine, type ISeriesApi, type Time, type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "../utils/priceFeed";

/**
 * The live chart on the Quick Rounds Live tab (owner's go-ahead, 11 Dec 2026): the picked coin's last hour of
 * 1-minute candles, its own chart per coin. Loaded only when Quick Rounds opens.
 *
 * Owner's request (19 Dec 2026): proper candlesticks in plain green and red (a solid body and a thin wick for each
 * minute's high and low), and every round's entry price shown on the price axis the same way as the price and time
 * labels. An entry line runs across the round it belongs to, from the minute whose close set it to the round's end;
 * it is dashed while the round is still running. The live round's start price shows as a dashed "Start" line when
 * nobody has bet in it yet. Small ticks along the bottom mark the minutes whose close sets each round's price.
 * Drawn with TradingView's Lightweight Charts (Apache 2.0), which shows its small TradingView mark as its licence asks.
 */
const ROUND = 300;
const MINUTE = 60;
/** Plain market green and red, the same in the light and dark themes. */
const UP = "#0ECB81";
const DOWN = "#F6465D";
/** Entry lines: amber, so they stand apart from the green and red candles. */
const ENTRY = "#F0B90B";
const PRICE_FORMAT = { type: "price" as const, precision: 2, minMove: 0.01 };

const localTime = (time: Time) => new Date(Number(time) * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const asTime = (time: number) => time as UTCTimestamp;

/** One entry line: the round's lock time, its recorded entry price, the label beside it, and whether it is still running. */
export type ChartEntry = { round: number; price: number; label: string; running: boolean };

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

export default function QuickRoundsChart({ candles, startPrice, entries, label }: {
  candles: Candle[]; startPrice: number | null; entries: ChartEntry[]; label: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const marks = useRef<ISeriesApi<"Histogram"> | null>(null);
  const entryLines = useRef(new Map<number, ISeriesApi<"Line">>());
  const startLine = useRef<IPriceLine | null>(null);
  const shownFirst = useRef<number | null>(null);

  // Make the chart once; restyle the axis text when the theme changes.
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const made = createChart(element, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: "#9DB8C2", fontSize: 11, attributionLogo: true },
      grid: { vertLines: { visible: false }, horzLines: { color: "rgba(128, 128, 128, 0.12)" } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.1 } },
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
    series.current = made.addSeries(CandlestickSeries, {
      upColor: UP, downColor: DOWN, borderVisible: true, borderUpColor: UP, borderDownColor: DOWN,
      wickVisible: true, wickUpColor: UP, wickDownColor: DOWN, priceLineVisible: true, priceFormat: PRICE_FORMAT,
    });
    chart.current = made;

    const paint = () => {
      const colours = mutedColour(element);
      made.applyOptions({ layout: { textColor: colours.text } });
      marks.current?.applyOptions({ color: colours.faint(0.45) });
      startLine.current?.applyOptions({ color: colours.text });
    };
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const lines = entryLines.current;
    return () => {
      observer.disconnect();
      made.remove();
      lines.clear();
      chart.current = null; series.current = null; marks.current = null; startLine.current = null;
    };
  }, []);

  // New prices: replace the data, and zoom to fit only the first time (so a reader's own zoom stays).
  useEffect(() => {
    const candlesSeries = series.current;
    if (!candlesSeries || candles.length === 0) return;
    candlesSeries.setData(candles.map((c) => ({ time: asTime(c.time), open: c.open, high: c.high, low: c.low, close: c.close })));
    marks.current?.setData(candles.map((c) => ({ time: asTime(c.time), value: (c.time + MINUTE) % ROUND === 0 ? 1 : 0 })));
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
        const from = Math.max(entry.round - MINUTE, first);
        const to = Math.min(entry.round + ROUND - MINUTE, last);
        if (to < from) continue;
        wanted.add(entry.round);
        const options = {
          color: ENTRY, lineWidth: 2 as const, lineStyle: entry.running ? LineStyle.Dashed : LineStyle.Solid,
          title: entry.label, lastValueVisible: true, priceLineVisible: false, crosshairMarkerVisible: false, priceFormat: PRICE_FORMAT,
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
  }, [entries, candles]);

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
