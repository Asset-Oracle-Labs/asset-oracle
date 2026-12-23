import { useEffect, useRef, useState, type RefObject } from "react";

/** How fast a Discover row drifts, in pixels a second: about one card every twelve seconds. */
export const DRIFT_PX_PER_SECOND = 24;
/** After a touch, swipe, mouse wheel or keyboard focus, the row waits this long before it drifts again. */
export const DRIFT_RESUME_AFTER_MS = 4000;
/** The page settles for a moment before the rows start to move. */
const DRIFT_START_DELAY_MS = 1200;

export function prefersReducedMotion(): boolean {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return true; }
}

/**
 * How many cards to draw again after the last one so the row can loop without a gap: enough to fill the row's width,
 * plus one. None when every card already fits on screen (nothing to scroll).
 */
export function driftCloneCount(rowWidth: number, cardsWidth: number, cardStep: number, itemCount: number): number {
  if (itemCount < 2 || cardStep <= 0 || cardsWidth <= rowWidth + 8) return 0;
  return Math.min(itemCount, Math.ceil(rowWidth / cardStep) + 1);
}

/**
 * Discover's moving rows (owner, 23 Dec 2026): a sideways row of cards drifts slowly on its own, like a moving wall,
 * and loops round without a gap. Neighbouring rows drift in opposite directions.
 *
 * The row stays a normal scroller, so people can still swipe it; a touch, swipe, wheel or focus pauses the drift for a
 * few seconds, and a mouse over the row holds it. It stops while the row is off screen or the tab is hidden, and it
 * never starts when the person has asked their device for less motion.
 *
 * `itemCount` is how many real cards the row has drawn and `complete` says whether that is all of them. Once it is,
 * the hook returns how many of the first cards the caller should draw again after the last; those copies are hidden
 * from screen readers and can't be focused. Only transform-free scrolling is used: one scroll position change a frame.
 */
export function useDriftRow(row: RefObject<HTMLElement | null>, options: { direction: "left" | "right"; enabled: boolean; itemCount: number; complete: boolean }): number {
  const { direction, enabled, itemCount, complete } = options;
  const [cloneCount, setCloneCount] = useState(0);
  const active = enabled && typeof window !== "undefined" && !prefersReducedMotion();
  const loopWidth = useRef(0);

  // Measure: how many copies the loop needs, and how wide one lap is.
  useEffect(() => {
    const element = row.current;
    if (!active || !complete || !element) { setCloneCount(0); loopWidth.current = 0; return; }
    const measure = () => {
      const cards = Array.from(element.children).slice(0, itemCount) as HTMLElement[];
      const first = cards[0];
      const last = cards[cards.length - 1];
      if (!first || !last) { setCloneCount(0); return; }
      const step = cards[1] ? cards[1].offsetLeft - first.offsetLeft : first.offsetWidth;
      const cardsWidth = last.offsetLeft + last.offsetWidth - first.offsetLeft;
      setCloneCount(driftCloneCount(element.clientWidth, cardsWidth, step, itemCount));
      loopWidth.current = step * itemCount;
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [row, active, complete, itemCount]);

  // The copies are only there for the loop: screen readers skip them and they can't be tabbed to.
  useEffect(() => {
    const element = row.current;
    if (!element) return;
    Array.from(element.children).forEach((child, index) => {
      if (index >= itemCount && index < itemCount + cloneCount) {
        child.setAttribute("aria-hidden", "true");
        child.setAttribute("inert", "");
      }
    });
  }, [row, itemCount, cloneCount]);

  // Move.
  useEffect(() => {
    const element = row.current;
    if (!active || !element) return;
    element.classList.add("drift-row");
    let frame = 0;
    let last = 0;
    let position = element.scrollLeft;
    let lastSet = position;
    let pausedUntil = Date.now() + DRIFT_START_DELAY_MS;
    let hovering = false;
    let visible = false;
    const pause = () => { pausedUntil = Date.now() + DRIFT_RESUME_AFTER_MS; };
    const enter = () => { hovering = true; };
    const leave = () => { hovering = false; };
    const tick = (time: number) => {
      frame = 0;
      const elapsed = last ? Math.min(64, time - last) : 16;
      last = time;
      const lap = cloneCount > 0 ? loopWidth.current : 0;
      if (!hovering && Date.now() >= pausedUntil && lap > 0) {
        // Someone swiped: carry on from where they left it.
        if (Math.abs(element.scrollLeft - lastSet) > 2) position = element.scrollLeft;
        position += (direction === "left" ? 1 : -1) * DRIFT_PX_PER_SECOND * elapsed / 1000;
        if (position >= lap) position -= lap;
        if (position <= 0) position += lap;
        element.scrollLeft = position;
        lastSet = element.scrollLeft;
      }
      if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const run = () => { if (!frame && visible && !document.hidden) { last = 0; frame = requestAnimationFrame(tick); } };
    const halt = () => { if (frame) cancelAnimationFrame(frame); frame = 0; };
    const visibility = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) run(); else halt();
    });
    if (visibility) visibility.observe(element); else { visible = true; run(); }
    const onVisibility = () => { if (document.hidden) halt(); else run(); };
    element.addEventListener("pointerdown", pause, { passive: true });
    element.addEventListener("touchstart", pause, { passive: true });
    element.addEventListener("wheel", pause, { passive: true });
    element.addEventListener("focusin", pause);
    element.addEventListener("mouseenter", enter);
    element.addEventListener("mouseleave", leave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      halt();
      visibility?.disconnect();
      element.classList.remove("drift-row");
      element.removeEventListener("pointerdown", pause);
      element.removeEventListener("touchstart", pause);
      element.removeEventListener("wheel", pause);
      element.removeEventListener("focusin", pause);
      element.removeEventListener("mouseenter", enter);
      element.removeEventListener("mouseleave", leave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [row, active, direction, cloneCount]);

  return active && complete ? cloneCount : 0;
}
