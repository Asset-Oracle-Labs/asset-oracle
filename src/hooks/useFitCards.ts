import { useLayoutEffect } from "react";

/** Every market card in the market rows, on phone and PC (owner's rule, 5 Dec 2026): the Regional card's size. */
export const FIT_CARD_SELECTOR = ".markets-section .market-grid > .market-card-compact:not(.market-card-mini), .markets-section .market-grid > .regional-card, .markets-section .market-grid > .genesis-card, .account-page .market-grid > .market-card";

/** Shrinks what is inside a card (never removes or moves it) until it fits the card's fixed size. */
function naturalHeight(card: HTMLElement): number {
  card.style.setProperty("height", "auto", "important");
  card.style.setProperty("max-height", "none", "important");
  const height = card.offsetHeight;
  card.style.removeProperty("height");
  card.style.removeProperty("max-height");
  return height;
}

/** Shrinks what is inside a card (never removes or moves it) until it fits the card's fixed size. */
export function fitCard(card: HTMLElement): void {
  card.classList.add("card-fit");
  let fit = 1;
  card.style.setProperty("--fit", "1");
  const have = card.offsetHeight;
  const style = getComputedStyle(card);
  const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
  for (let step = 0; step < 5; step++) {
    const need = naturalHeight(card);
    if (need <= have + 1) break;
    fit = Math.max(0.55, fit * ((have - pad) / Math.max(1, need - pad)) - 0.005);
    card.style.setProperty("--fit", fit.toFixed(3));
  }
}

/** What a card's fit depends on: its width and its words. Unchanged cards are not measured again. */
const fitted = new WeakMap<HTMLElement, string>();
function signature(card: HTMLElement): string {
  return `${card.clientWidth}|${card.clientHeight}|${card.textContent?.length ?? 0}`;
}

/** Fits every card that is new or changed. */
export function fitChangedCards(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>(FIT_CARD_SELECTOR).forEach((card) => {
    const before = fitted.get(card);
    if (before !== undefined && before === signature(card)) return;
    fitCard(card);
    fitted.set(card, signature(card));
  });
}

/**
 * Keeps the cards fitted. It used to measure every card after every screen update (several forced layouts per card,
 * about 140 cards), which made taps feel slow (owner's report, 7 Dec 2026). Now it measures only cards that are new
 * or whose size or words changed, at most once per frame.
 */
export function useFitCards(): void {
  useLayoutEffect(() => {
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => { frame = 0; fitChangedCards(); });
    };
    fitChangedCards();
    const observer = typeof MutationObserver === "undefined" ? null : new MutationObserver(schedule);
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
