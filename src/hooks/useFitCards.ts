import { useLayoutEffect } from "react";

/** Every market card in the market rows, on phone and PC (owner's rule, 5 Dec 2026): the Regional card's size. */
export const FIT_CARD_SELECTOR = ".markets-section .market-grid > .market-card-compact:not(.market-card-mini), .markets-section .market-grid > .regional-card, .markets-section .market-grid > .genesis-card, .account-page .market-grid > .market-card";

const STEPS = 5;
const MIN_FIT = 0.55;

/**
 * Shrinks what is inside each card (never removes or moves it) until it fits the card's fixed size.
 *
 * All cards are measured together: first every change is written, then every size is read, so the browser lays the
 * page out once per round instead of two or three times per card. Measuring one card at a time made a tap on
 * Markets wait about half a second on a phone (15 Dec 2026).
 */
export function fitCards(cards: HTMLElement[]): void {
  if (cards.length === 0) return;
  // Write: start every card at full size.
  for (const card of cards) {
    card.classList.add("card-fit");
    card.style.setProperty("--fit", "1");
  }
  // Read: the size each card has to fit into.
  const state = cards.map((card) => {
    const style = getComputedStyle(card);
    const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    return { card, have: card.offsetHeight, pad, fit: 1, need: 0 };
  });
  let pending = state;
  for (let step = 0; step < STEPS && pending.length > 0; step++) {
    // Write: let every card grow to the height its content wants.
    for (const item of pending) {
      item.card.style.setProperty("height", "auto", "important");
      item.card.style.setProperty("max-height", "none", "important");
    }
    // Read: one layout for all of them.
    for (const item of pending) item.need = item.card.offsetHeight;
    // Write: back to the fixed size, shrinking the content of those that did not fit.
    const next: typeof pending = [];
    for (const item of pending) {
      item.card.style.removeProperty("height");
      item.card.style.removeProperty("max-height");
      if (item.need <= item.have + 1) continue;
      item.fit = Math.max(MIN_FIT, item.fit * ((item.have - item.pad) / Math.max(1, item.need - item.pad)) - 0.005);
      item.card.style.setProperty("--fit", item.fit.toFixed(3));
      if (item.fit > MIN_FIT) next.push(item);
    }
    pending = next;
  }
}

/** What a card's fit depends on: its width and its words. Unchanged cards are not measured again. */
const fitted = new WeakMap<HTMLElement, string>();
function signature(card: HTMLElement): string {
  return `${card.clientWidth}|${card.clientHeight}|${wordsLength(card)}`;
}
function wordsLength(card: HTMLElement): number {
  return card.textContent?.length ?? 0;
}
/** True when a card's words are as long as when it was last fitted, read without making the page lay out again. */
function sameWords(card: HTMLElement): boolean {
  const known = fitted.get(card);
  return known !== undefined && Number(known.slice(known.lastIndexOf("|") + 1)) === wordsLength(card);
}

/** Fits the cards among these that are new or changed. */
export function fitIfChanged(cards: HTMLElement[]): void {
  // Read only (one layout at most): which cards are new or changed.
  const changed = cards.filter((card) => fitted.get(card) !== signature(card));
  if (changed.length === 0) return;
  fitCards(changed);
  for (const card of changed) fitted.set(card, signature(card));
}

/** Fits every market card that is new or changed. */
export function fitChangedCards(root: ParentNode = document): void {
  fitIfChanged(Array.from(root.querySelectorAll<HTMLElement>(FIT_CARD_SELECTOR)));
}

/**
 * The cards a batch of page changes touched: a card whose words changed, or cards that were just added.
 * Changes outside every card (a countdown elsewhere, the header, a tap's ripple) touch none.
 */
export function cardsTouchedBy(records: readonly MutationRecord[], selector = FIT_CARD_SELECTOR): Set<HTMLElement> {
  const touched = new Set<HTMLElement>();
  for (const record of records) {
    if (isRippleOnly(record)) continue;
    const node = record.target;
    const element = node instanceof Element ? node : node.parentElement;
    const card = element?.closest<HTMLElement>(selector);
    if (card) { touched.add(card); continue; }
    // Not inside a card: only added cards (or a new list of them) matter.
    for (const added of Array.from(record.addedNodes)) {
      if (!(added instanceof HTMLElement)) continue;
      if (added.matches(selector)) touched.add(added);
      else added.querySelectorAll<HTMLElement>(selector).forEach((inner) => touched.add(inner));
    }
  }
  return touched;
}

/**
 * Keeps the cards fitted. It measures only cards that are new or whose words changed, at most once per frame, and
 * all of them in one go.
 *
 * Smooth scrolling (owner's report, 22 Dec 2026: Markets stopped mid-swipe): every countdown tick, live price or
 * chart update anywhere on the page used to re-check all 175 or so cards on the next frame (their size and all their
 * words), which held a phone for 60 to 90 ms each time while the cards were being swiped. Now a change re-checks only
 * the card it happened in; a new window size still re-checks them all.
 */
export function useFitCards(): void {
  useLayoutEffect(() => {
    let frame = 0;
    let all = false;
    const touched = new Set<HTMLElement>();
    const run = () => {
      frame = 0;
      if (all) { all = false; touched.clear(); fitChangedCards(); return; }
      // A ticking countdown or a new price of the same length cannot change the fit: skip those without asking the
      // page for any size, which would make the phone lay the page out again mid-swipe.
      const cards = Array.from(touched).filter((card) => card.isConnected && !sameWords(card));
      touched.clear();
      fitIfChanged(cards);
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(run);
    };
    fitChangedCards();
    const observer = typeof MutationObserver === "undefined" ? null : new MutationObserver((records) => {
      const cards = cardsTouchedBy(records);
      if (cards.size === 0) return;
      cards.forEach((card) => touched.add(card));
      schedule();
    });
    observer?.observe(document.body, { childList: true, subtree: true, characterData: true });
    const onResize = () => { all = true; schedule(); };
    window.addEventListener("resize", onResize);
    void document.fonts?.ready.then(() => { document.querySelectorAll<HTMLElement>(FIT_CARD_SELECTOR).forEach((card) => fitted.delete(card)); all = true; schedule(); });
    return () => {
      observer?.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, []);
}

function isRippleOnly(record: MutationRecord): boolean {
  if (record.type !== "childList") return false;
  const nodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
  return nodes.length > 0 && nodes.every((node) => node instanceof HTMLElement && node.classList.contains("ao-ripple-layer"));
}
