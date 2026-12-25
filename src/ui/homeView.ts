import { useEffect, useState } from "react";
import { spotFor } from "./returnToCard";

/**
 * Home's tabs survive a trip into a market (owner, 25 Dec 2026). Home is drawn again when someone comes back from a
 * market, and its tabs (category, sub-tab, soccer competition, the status row's tab, an open match) used to start
 * over on Crypto > Quick Rounds, so the remembered scroll position and card landed on a different list. Each tab
 * choice is kept here while the person is on Home, and put back only when they come back to the card they opened
 * (see ui/returnToCard). Any other visit to Home starts on the usual tabs.
 */
const saved = new Map<string, unknown>();

/** True while coming back to a card on this page's list (read before App forgets the card). */
export function comingBackToCard(): boolean {
  return typeof window !== "undefined" && spotFor(window.location.pathname) !== null;
}

/** Like useState, but the value is put back when coming back from a market opened on this page. */
export function useHomeViewState<T>(name: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    if (comingBackToCard() && saved.has(name)) return saved.get(name) as T;
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });
  useEffect(() => { saved.set(name, value); }, [name, value]);
  return [value, setValue] as const;
}

/** Tests only. */
export function clearHomeView(): void {
  saved.clear();
}
