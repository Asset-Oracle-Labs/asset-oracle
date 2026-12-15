/**
 * Runs a screen change. The new screen is drawn at once; nothing waits for an animation.
 *
 * Page changes used to go through the browser's View Transitions with React's flushSync: the screen froze on the old
 * page until the whole new page was drawn, then cross-faded for a fifth of a second, and taps in that time were
 * lost. On a phone a tap on Markets took up to two seconds to show anything (15 Dec 2026). Now the page changes
 * straight away and only fades in lightly, from mostly visible, so it never looks blank (see motion.css). Tabs inside
 * a page switch with no animation at all. Nothing animates for people who turn on reduce-motion.
 */
export function runWithTransition(update: () => void, options: { fade?: boolean } = {}): void {
  update();
  if (options.fade === false) return;
  let reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { /* ignore */ }
  if (reduced) return;
  // After the new screen is on the page: a new page already fades in by itself (motion.css); a change inside the
  // same page (opening a market) gets the same light fade here. Nothing is measured, so nothing waits.
  window.requestAnimationFrame(() => {
    const content = document.querySelector<HTMLElement>(".page-content");
    if (!content || typeof content.animate !== "function") return;
    if (content.getAnimations?.().some((animation) => animation.playState === "running")) return;
    content.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 160, easing: "cubic-bezier(.25, .1, .25, 1)" });
  });
}
