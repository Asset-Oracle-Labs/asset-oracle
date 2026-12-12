import { useEffect, useRef, useState } from "react";

const FIRST = 12;
const STEP = 24;

/**
 * Long lists (the Markets page has 120+ cards, each with a live chart) are put on screen a few at a time, so a tap
 * on a page opens it at once instead of waiting for every card to be drawn (owner's report, 12 Dec 2026). The first
 * 12 show straight away; more are added, 24 at a time, as the person scrolls near the end, or while the browser is
 * idle. Changing `resetKey` (a filter or search) starts again from the top.
 *
 * Returns how many items to show and a ref to put on an empty element after the list.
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
    // Keep filling in the background too, so search-in-page and quick scrolls find every card soon after.
    const useIdle = typeof window.requestIdleCallback === "function";
    const handle = useIdle ? window.requestIdleCallback(grow, { timeout: 1500 }) : window.setTimeout(grow, 400);
    return () => {
      observer?.disconnect();
      if (useIdle) window.cancelIdleCallback(handle); else window.clearTimeout(handle);
    };
  }, [count, total, done]);

  return { count: Math.min(count, total), sentinel, done };
}
