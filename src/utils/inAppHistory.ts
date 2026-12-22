/**
 * Back goes back to where you came from (owner, 22 Dec 2026).
 *
 * Every page the site itself opens is a new browser-history entry that carries `aoDepth`: how many in-app pages sit
 * behind it in this tab. A Back button on a page steps back through that history (like the phone's Back), so it lands
 * on the exact page, tab and scroll position the person tapped from. Only a page opened straight from a link, with
 * nothing of ours behind it, falls back to a fixed page such as Home or Discover.
 */
export const DEPTH_KEY = "aoDepth";

/** How many in-app pages are behind this history state (0 for a page opened straight from a link). */
export function depthOf(state: unknown): number {
  const value = state && typeof state === "object" ? (state as Record<string, unknown>)[DEPTH_KEY] : undefined;
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** The state for a new entry pushed on top of `current`. */
export function pushedState(current: unknown): Record<string, unknown> {
  return { [DEPTH_KEY]: depthOf(current) + 1 };
}

/** The state that replaces `current` in place: same depth, other keys (scroll position) dropped. */
export function replacedState(current: unknown): Record<string, unknown> {
  const depth = depthOf(current);
  return depth > 0 ? { [DEPTH_KEY]: depth } : {};
}

/** True when the page before this one in the tab is one of ours. */
export function canGoBackInApp(): boolean {
  try { return depthOf(window.history.state) > 0; } catch { return false; }
}

/** Back to the page this one was opened from; `fallback` only when there is none (opened straight from a link). */
export function goBackInApp(fallback: () => void): void {
  if (canGoBackInApp()) window.history.back();
  else fallback();
}
