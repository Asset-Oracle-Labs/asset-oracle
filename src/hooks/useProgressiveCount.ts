import { useCallback, useEffect, useRef, useState } from "react";

const FIRST = 12;
const STEP = 24;
const SCROLL_QUIET_MS = 400;

// When the page last scrolled, shared by every list on the page.
let lastScrollAt = -Infinity;
if (typeof window !== "undefined") {
  window.addEventListener("scroll", () => { lastScrollAt = performance.now(); }, { passive: true, capture: true });
}

/**
 * Long lists (the Markets page has 120+ cards, each with a live chart) are put on screen a few at a time, so a tap
 * on a page opens it at once instead of waiting for every card to be drawn (owner's report, 12 Dec 2026). The first
 * 12 show straight away; more are added, 24 at a time, as the person scrolls near the end, or while the browser is
 * idle. Changing `resetKey` (a filter or search) starts again from the top.
 *
 * Returns how many items to show, a ref to put on an empty element after the list, and `showAtLeast(n)`, which draws at
 * least n items at once (used to bring back the card someone came back to, see ui/returnToCard).
 */
export function useProgressiveCount(total: number, resetKey: string) {
  const [count, setCount] = useState(FIRST);
  const sentinel = useRef<HTMLDivElement | null>(null);
  const lastKey = useRef(resetKey);
  if (lastKey.current !== resetKey) {
    lastKey.current = resetKey;
    if (count !== FIRST) setCount(FIRST);
  }

  const done = count >= total;
  useEffect(() => {
    if (done) return;
    const grow = () => setCount((current) => Math.min(total, current + STEP));
    const element = sentinel.current;
    let observer: IntersectionObserver | null = null;
    if (element && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) grow();
      }, { rootMargin: "1200px 0px" });
      observer.observe(element);
    }
    // Keep filling in the background too, so search-in-page and quick scrolls find every card soon after. This waits
    // for a quiet moment with no scrolling, so new cards are never drawn in the middle of a swipe.
    const useIdle = typeof window.requestIdleCallback === "function";
    let handle = 0;
    const backgroundGrow = () => {
      if (performance.now() - lastScrollAt < SCROLL_QUIET_MS) { schedule(); return; }
      grow();
    };
    const schedule = () => {
      handle = useIdle ? window.requestIdleCallback(backgroundGrow, { timeout: 4000 }) : window.setTimeout(backgroundGrow, 600);
    };
    schedule();
    return () => {
      observer?.disconnect();
      if (useIdle) window.cancelIdleCallback(handle); else window.clearTimeout(handle);
    };
  }, [count, total, done]);

  const showAtLeast = useCallback((wanted: number) => setCount((current) => Math.max(current, wanted)), []);

  return { count: Math.min(count, total), sentinel, done, showAtLeast };
}
