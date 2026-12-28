import { useEffect, useState } from "react";
import type { QuickAssetKey } from "../config/quickRoundsAssets";
import { API_BASE_URL } from "../config/env";
import {
  applyTick, binanceCandlesUrl, CHART_SOURCES, binanceSocketUrl, coinbaseCandlesUrl, coinbaseSubscribe, COINBASE_SOCKET,
  parseBinanceCandles, parseCoinbaseCandles, parseTick, quickCandlesUrl, settleCandlesUrl, type Candle, type FeedSource,
} from "../utils/priceFeed";

export type PriceFeed = { candles: Candle[]; price: number | null; source: FeedSource | null; status: "loading" | "live" | "error" };

const POLL_MS = 5_000; // if the live socket can't open, the candles are fetched again this often
/** The result-price candles are read again this often (Asset Oracle's server reads the exchanges at most every 2 s). */
const SETTLE_POLL_MS = 2_000;

/**
 * The last hour of 1-minute candles for one coin (or the last 5 hours of 5-minute candles when `step` is 300), kept
 * live. First choice (owner's report, 28 Dec 2026): the price that settles the rounds, from Asset Oracle's server,
 * read again every 2 seconds, so the chart and the "winning so far" price follow the same price as the result. If the
 * server can't be reached when the chart opens: Coinbase first (Binance first for Gold), the other exchange if the first
 * can't be reached.
 * Each coin has its own feed; switching coins or candle lengths closes the old one.
 */
export function usePriceFeed(asset: QuickAssetKey, step: number = 60): PriceFeed {
  const [feed, setFeed] = useState<PriceFeed>({ candles: [], price: null, source: null, status: "loading" });

  useEffect(() => {
    let stopped = false;
    let socket: WebSocket | null = null;
    let poll: number | undefined;
    // Busy markets send many trades a second; the screen takes the newest one once a second.
    let pending: { price: number; time: number; from: FeedSource } | null = null;
    const flush = window.setInterval(() => {
      if (!pending || stopped) return;
      const tick = pending;
      pending = null;
      setFeed((previous) => ({ candles: applyTick(previous.candles, tick.price, tick.time, step), price: tick.price, source: tick.from, status: "live" }));
    }, 1_000);
    let source: FeedSource = CHART_SOURCES[asset][0];
    setFeed({ candles: [], price: null, source: null, status: "loading" });

    const fetchCandles = async (from: FeedSource): Promise<Candle[]> => {
      const url = from === "Coinbase" ? coinbaseCandlesUrl(asset, step) : from === "Binance" ? binanceCandlesUrl(asset, step) : quickCandlesUrl(API_BASE_URL, asset, step);
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`${from} ${response.status}`);
      const body: unknown = await response.json();
      const candles = from === "Coinbase" ? parseCoinbaseCandles(body, step) : parseBinanceCandles(body, step);
      if (candles.length === 0) throw new Error(`${from} sent no prices`);
      return candles;
    };
    const show = (candles: Candle[]) => {
      if (stopped) return;
      setFeed({ candles, price: candles[candles.length - 1]?.close ?? null, source, status: "live" });
    };
    const load = async () => {
      try { show(await fetchCandles(source)); return true; } catch { /* try the other exchange */ }
      const [first, second] = CHART_SOURCES[asset];
      if (first === second) return false;
      source = source === first ? second : first;
      try { show(await fetchCandles(source)); return true; } catch { return false; }
    };
    const startPolling = () => {
      if (poll !== undefined || stopped) return;
      poll = window.setInterval(() => { void load(); }, POLL_MS);
    };
    const openSocket = () => {
      // Pi has no live socket here, so its chart is fetched again every few seconds.
      if (stopped || typeof WebSocket === "undefined" || source === "OKX") { startPolling(); return; }
      try {
        socket = new WebSocket(source === "Coinbase" ? COINBASE_SOCKET : binanceSocketUrl(asset));
      } catch { startPolling(); return; }
      const from = source;
      socket.onopen = () => { if (from === "Coinbase") socket?.send(coinbaseSubscribe(asset)); };
      socket.onmessage = (event) => {
        let data: unknown;
        try { data = JSON.parse(String(event.data)); } catch { return; }
        const tick = parseTick(from, data);
        if (tick && !stopped) pending = { ...tick, from };
      };
      // A dropped socket falls back to fetching the candles every few seconds.
      socket.onerror = () => startPolling();
      socket.onclose = () => startPolling();
    };

    // The result price, from Asset Oracle's server. Used whenever its first read works.
    const settleUrl = settleCandlesUrl(API_BASE_URL, asset, step);
    const loadSettle = async (): Promise<boolean> => {
      try {
        const response = await fetch(settleUrl, { cache: "no-store" });
        if (!response.ok) return false;
        const candles = parseBinanceCandles(await response.json(), step);
        if (candles.length === 0 || stopped) return false;
        setFeed({ candles, price: candles[candles.length - 1]!.close, source: "Result price", status: "live" });
        return true;
      } catch { return false; }
    };

    void (async () => {
      if (await loadSettle()) {
        // A failed read keeps the last candles on screen; the next read 2 seconds later brings it back.
        poll = window.setInterval(() => { void loadSettle(); }, SETTLE_POLL_MS);
        return;
      }
      if (stopped) return;
      const ok = await load();
      if (stopped) return;
      if (!ok) { setFeed((previous) => ({ ...previous, status: "error" })); startPolling(); return; }
      openSocket();
    })();

    return () => {
      stopped = true;
      window.clearInterval(flush);
      if (poll !== undefined) window.clearInterval(poll);
      if (socket) { socket.onclose = null; socket.onerror = null; socket.onmessage = null; socket.close(); }
    };
  }, [asset, step]);

  return feed;
}
