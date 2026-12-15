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

/** One card on its own (the "Closing soon" row). */
export function fitCard(card: HTMLElement): void {
  fitCards([card]);
}

/** What a card's fit depends on: its width and its words. Unchanged cards are not measured again. */
const fitted = new WeakMap<HTMLElement, string>();
function signature(card: HTMLElement): string {
  return `${card.clientWidth}|${card.clientHeight}|${card.textContent?.length ?? 0}`;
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
 * Keeps the cards fitted. It measures only cards that are new or whose size or words changed, at most once per
 * frame, and all of them in one go.
 */
export function useFitCards(): void {
  useLayoutEffect(() => {
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => { frame = 0; fitChangedCards(); });
    };
    fitChangedCards();
    // Only changes that can alter a card's words or add a card matter; a tap's ripple (an empty span) does not.
    const observer = typeof MutationObserver === "undefined" ? null : new MutationObserver((records) => {
      if (records.every(isRippleOnly)) return;
      schedule();
    });
    observer?.observe(document.body, { childList: true, subtree: true, characterData: true });
    const onResize = () => { schedule(); };
    window.addEventListener("resize", onResize);
    void document.fonts?.ready.then(() => { document.querySelectorAll<HTMLElement>(FIT_CARD_SELECTOR).forEach((card) => fitted.delete(card)); schedule(); });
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
