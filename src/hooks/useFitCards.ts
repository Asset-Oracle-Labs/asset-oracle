import { useLayoutEffect } from "react";

/** Every market card in the market rows, on phone and PC (owner's rule, 5 Dec 2026): the Regional card's size. */
export const FIT_CARD_SELECTOR = ".markets-section .market-grid > .market-card-compact:not(.market-card-mini), .markets-section .market-grid > .regional-card, .account-page .market-grid > .market-card";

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

export function useFitCards(): void {
  useLayoutEffect(() => {
    const run = () => document.querySelectorAll<HTMLElement>(FIT_CARD_SELECTOR).forEach(fitCard);
    run();
    const frame = window.requestAnimationFrame(run);
    window.addEventListener("resize", run);
    void document.fonts?.ready.then(run);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener("resize", run); };
  });
}
