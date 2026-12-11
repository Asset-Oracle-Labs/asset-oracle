import { useEffect, useRef, type TouchEvent } from "react";
import {
  CandlestickSeries, createChart, HistogramSeries, LineStyle,
  type IChartApi, type IPriceLine, type ISeriesApi, type Time, type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "../utils/priceFeed";

/**
 * The live chart on the Quick Rounds Live tab (owner's go-ahead, 11 Dec 2026): the picked coin's last hour of
 * 1-minute candles, its own chart per coin. A dashed line marks the running round's start price, and a faint bar
 * marks each minute whose close sets a round's price (every 5 minutes). Loaded only when Quick Rounds opens.
 * Drawn with TradingView's Lightweight Charts (Apache 2.0), which shows its small TradingView mark as its licence asks.
 */
const ROUND = 300;
const localTime = (time: Time) => new Date(Number(time) * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const asTime = (time: number) => time as UTCTimestamp;

/** Colours come from the page's own Quick Rounds styles, so the chart follows the light and dark themes. */
function themeColours(host: HTMLElement) {
  const probe = (className: string) => {
    const span = document.createElement("span");
    span.className = className;
    host.appendChild(span);
    const colour = getComputedStyle(span).color;
    span.remove();
    return colour;
  };
  const text = probe("qr-muted");
  // The round marks: the muted text colour, faint.
  const rgb = text.match(/\d+(\.\d+)?/g)?.slice(0, 3).join(", ") ?? "128, 128, 128";
  return { text, up: probe("qr-green"), down: probe("qr-red"), line: `rgba(${rgb}, 0.16)` };
}

export default function QuickRoundsChart({ candles, startPrice, label }: { candles: Candle[]; startPrice: number | null; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const marks = useRef<ISeriesApi<"Histogram"> | null>(null);
  const startLine = useRef<IPriceLine | null>(null);
  const shownFirst = useRef<number | null>(null);

  // Make the chart once; restyle it when the theme changes.
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const made = createChart(element, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: "#9DB8C2", fontSize: 11, attributionLogo: true },
      grid: { vertLines: { visible: false }, horzLines: { color: "rgba(128, 128, 128, 0.15)" } },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, tickMarkFormatter: (time: Time) => localTime(time) },
      localization: { timeFormatter: (time: Time) => localTime(time) },
      crosshair: { horzLine: { labelVisible: true }, vertLine: { labelVisible: true } },
      handleScale: { axisPressedMouseMove: { time: true, price: false } },
      // Up-and-down swipes on a phone scroll the page, not the chart.
      handleScroll: { vertTouchDrag: false },
    });
    marks.current = made.addSeries(HistogramSeries, { priceScaleId: "rounds", lastValueVisible: false, priceLineVisible: false });
    made.priceScale("rounds").applyOptions({ scaleMargins: { top: 0, bottom: 0 }, visible: false });
    series.current = made.addSeries(CandlestickSeries, { borderVisible: false, priceLineVisible: true });
    chart.current = made;

    const paint = () => {
      const colours = themeColours(element);
      made.applyOptions({ layout: { textColor: colours.text } });
      series.current?.applyOptions({ upColor: colours.up, downColor: colours.down, wickUpColor: colours.up, wickDownColor: colours.down });
      marks.current?.applyOptions({ color: colours.line });
      startLine.current?.applyOptions({ color: colours.text });
    };
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      observer.disconnect();
      made.remove();
      chart.current = null; series.current = null; marks.current = null; startLine.current = null;
    };
  }, []);

  // New prices: replace the data, and zoom to fit only the first time (so a reader's own zoom stays).
  useEffect(() => {
    const candlesSeries = series.current;
    if (!candlesSeries || candles.length === 0) return;
    candlesSeries.setData(candles.map((c) => ({ time: asTime(c.time), open: c.open, high: c.high, low: c.low, close: c.close })));
    marks.current?.setData(candles.map((c) => ({ time: asTime(c.time), value: (c.time + 60) % ROUND === 0 ? 1 : 0 })));
    if (shownFirst.current === null) {
      shownFirst.current = candles[0]!.time;
      chart.current?.timeScale().fitContent();
    }
  }, [candles]);

  // The running round's start price, once the bot has recorded it.
  useEffect(() => {
    const candlesSeries = series.current;
    if (!candlesSeries || !host.current) return;
    if (startLine.current) { candlesSeries.removePriceLine(startLine.current); startLine.current = null; }
    if (startPrice && startPrice > 0) {
      startLine.current = candlesSeries.createPriceLine({
        price: startPrice, color: themeColours(host.current).text, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: "Start",
      });
    }
  }, [startPrice]);

  // Sideways drags scroll the chart, so they must not also switch the Quick Rounds tabs.
  const stop = (event: TouchEvent) => event.stopPropagation();
  return <div ref={host} className="qr-chart-canvas" role="img" aria-label={label} onTouchStart={stop} onTouchEnd={stop} />;
}
