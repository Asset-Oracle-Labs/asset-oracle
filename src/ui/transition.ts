import { flushSync } from "react-dom";

/**
 * Runs a screen change with the same smooth cross-fade everywhere: page changes, tabs inside a
 * page, and the phone's Back/Forward. Uses the browser's View Transitions where available; elsewhere
 * (many wallet browsers) the page content simply fades and rises in. Nothing animates for people
 * who turn on reduce-motion.
 */
export function runWithTransition(update: () => void): void {
  let reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { /* ignore */ }
  const start = (document as Document & { startViewTransition?: (callback: () => void) => unknown }).startViewTransition;
  if (!reduced && typeof start === "function") {
    start.call(document, () => flushSync(update));
    return;
  }
  update();
  if (reduced) return;
  const content = document.querySelector(".page-content");
  if (content) {
    content.classList.remove("ao-fade-in");
    void (content as HTMLElement).offsetWidth; // restart the animation
    content.classList.add("ao-fade-in");
  }
}
