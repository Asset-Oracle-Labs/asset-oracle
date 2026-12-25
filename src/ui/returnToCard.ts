/**
 * Back from a market lands on the card it was opened from (owner, 15 Dec 2026).
 *
 * Before: someone swiped deep into the Markets cards, opened one, staked and went back, and the cards started again
 * from the first one. The site's own "Back to markets" button always started at the top, and the cards row was drawn
 * again with only its first 12 cards (see useProgressiveCount) and its sideways position lost. Now the tapped card is
 * remembered when a market opens: which market it was and where it sat on the screen. Coming back (the page's Back
 * button, the browser's or phone's Back, or tapping Markets in the menu) draws the cards up to that one and puts it
 * back in the same place, down the page and along the row. The card is found by its market, not by a pixel position, because
 * staking can move a market up the "Most active" order. Rows that scroll sideways (Range markets, Right now) go back
 * to where they were too.
 */

type SidewaysRow = { className: string; index: number; scrollLeft: number };

export type CardSpot = {
  /** The list's address (pathname) when the market was opened. */
  path: string;
  /** The Markets filters in force (see MarketsPage); null for other pages. */
  listKey: string | null;
  marketId: string;
  /** True when the tap was on a card in the Markets grid, so the card itself can be found again. */
  inGrid: boolean;
  /** How far the tapped card's top was from the top of the screen. */
  cardTop: number | null;
  /** How far the tapped card's left edge was from the left edge of its row of cards (the row scrolls sideways). */
  cardLeft: number | null;
  scrollY: number;
  /** Which cards row (counting every .market-grid on the page) and which card in it, to find the card again. */
  rowIndex: number | null;
  cardIndex: number | null;
  /** How many cards the list had drawn. */
  shown: number;
  rows: SidewaysRow[];
  savedAt: number;
};

/** A spot older than this is not used: the person has moved on. */
const SPOT_TTL_MS = 30 * 60 * 1000;
const TAP_FRESH_MS = 1500;

let spot: CardSpot | null = null;

/** /markets and /markets/browse are the same list. */
function listPath(pathname: string): string {
  const path = pathname.replace(/\/$/, "") || "/";
  return path === "/markets/browse" ? "/markets" : path;
}
let lastTap: { element: Element; at: number } | null = null;
let currentList: { key: string; shown: number } | null = null;

if (typeof document !== "undefined") {
  const note = (event: Event) => {
    if (event.target instanceof Element) lastTap = { element: event.target, at: performance.now() };
  };
  document.addEventListener("click", note, { capture: true, passive: true });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") note(event);
  }, { capture: true, passive: true });
}

/** The Markets list says which filters it shows and how many cards it has drawn (cleared when it closes). */
export function setCurrentList(list: { key: string; shown: number } | null): void {
  currentList = list;
}

function sidewaysRowsAround(element: Element | null): SidewaysRow[] {
  const rows: SidewaysRow[] = [];
  for (let node = element; node && node !== document.body; node = node.parentElement) {
    if (!(node instanceof HTMLElement) || node.scrollWidth <= node.clientWidth + 1 || node.scrollLeft <= 0) continue;
    const className = node.classList[0];
    if (!className) continue;
    const index = Array.from(document.getElementsByClassName(className)).indexOf(node);
    if (index >= 0) rows.push({ className, index, scrollLeft: node.scrollLeft });
  }
  return rows;
}

/** Remember the card that opened `marketId`. Call it just before leaving the list. */
export function rememberCard(marketId: string): void {
  if (typeof window === "undefined") return;
  const now = performance.now();
  const tapped = lastTap && now - lastTap.at < TAP_FRESH_MS ? lastTap.element : document.activeElement;
  const card = tapped?.closest(".market-grid > *") ?? null;
  const row = card?.parentElement ?? null;
  spot = {
    path: listPath(window.location.pathname),
    listKey: currentList?.key ?? null,
    marketId,
    inGrid: Boolean(card),
    cardTop: card ? card.getBoundingClientRect().top : null,
    cardLeft: card && row ? card.getBoundingClientRect().left - row.getBoundingClientRect().left : null,
    rowIndex: row ? Array.from(document.getElementsByClassName("market-grid")).indexOf(row) : null,
    cardIndex: card && row ? Array.from(row.children).indexOf(card) : null,
    scrollY: window.scrollY,
    shown: currentList?.shown ?? 0,
    // The cards row itself is put back by its card (pinCard); other sideways rows by how far they were scrolled.
    rows: sidewaysRowsAround(row ?? tapped ?? null).filter((saved) => !row || saved.className !== row.classList[0]),
    savedAt: Date.now(),
  };
}

/** The remembered card for this list address, if there is one. */
export function spotFor(pathname: string): CardSpot | null {
  if (!spot || Date.now() - spot.savedAt > SPOT_TTL_MS) return null;
  return spot.path === listPath(pathname) ? spot : null;
}

export function hasSpot(): boolean {
  return Boolean(spot) && Date.now() - (spot?.savedAt ?? 0) <= SPOT_TTL_MS;
}

/** Where the remembered card's list lives, to go back there. */
export function spotPath(): string | null {
  return hasSpot() ? spot!.path : null;
}

export function forgetCard(): void {
  spot = null;
}

/**
 * Put the tapped card back where it was on the screen, down the page and along its row (owner, 25 Dec 2026: Back from
 * a market on Home started the row again from its first card).
 */
export function pinRememberedCard(saved: CardSpot): void {
  if (saved.rowIndex === null || saved.rowIndex < 0 || saved.cardIndex === null || saved.cardIndex < 0 || saved.cardTop === null) return;
  const rowIndex = saved.rowIndex;
  const cardIndex = saved.cardIndex;
  pinCard(() => document.getElementsByClassName("market-grid")[rowIndex]?.children[cardIndex] ?? null, saved.cardTop, saved.cardLeft);
}

/** Put the sideways rows back where they were. */
export function restoreRows(saved: CardSpot): void {
  for (const row of saved.rows) {
    const element = document.getElementsByClassName(row.className)[row.index];
    if (element instanceof HTMLElement) element.scrollLeft = row.scrollLeft;
  }
}

/**
 * Puts `find()`'s card back where it was: `top` pixels from the top of the screen and, when `left` is given, `left`
 * pixels from the left edge of its sideways row. Keeps it there for a moment while pictures and charts finish loading,
 * and stops at once if the person scrolls, swipes or taps.
 */
export function pinCard(find: () => Element | null, top: number, left: number | null, durationMs = 1200): void {
  const place = () => {
    const element = find();
    if (!element || !element.isConnected) return false;
    const row = element.parentElement;
    if (left !== null && row) {
      const deltaX = element.getBoundingClientRect().left - row.getBoundingClientRect().left - left;
      if (Math.abs(deltaX) > 1) row.scrollLeft += deltaX;
    }
    const deltaY = element.getBoundingClientRect().top - top;
    if (Math.abs(deltaY) > 1) window.scrollTo({ top: window.scrollY + deltaY, behavior: "instant" });
    return true;
  };
  if (!place()) return;
  let stopped = false;
  const events = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
  const stop = () => {
    stopped = true;
    for (const name of events) window.removeEventListener(name, stop, true);
  };
  for (const name of events) window.addEventListener(name, stop, { capture: true, passive: true });
  const until = performance.now() + durationMs;
  const tick = () => {
    if (stopped) return;
    if (performance.now() > until || !place()) { stop(); return; }
    window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
}
