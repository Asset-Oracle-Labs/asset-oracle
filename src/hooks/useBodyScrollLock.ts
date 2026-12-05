import { useEffect } from "react";

let locks = 0;
let saved: { html: string; body: string } | null = null;

/**
 * While an opened card or dialog is showing, the page behind it must not scroll (on touch screens a swipe inside the
 * sheet would otherwise move the page underneath). Nested dialogs share one lock; the last to close restores it.
 */
export function useBodyScrollLock(active = true): void {
  useEffect(() => {
    if (!active || typeof document === "undefined") return;
    const html = document.documentElement;
    const body = document.body;
    if (locks === 0) {
      saved = { html: html.style.overflow, body: body.style.overflow };
      html.style.overflow = "hidden";
      body.style.overflow = "hidden";
    }
    locks += 1;
    return () => {
      locks = Math.max(0, locks - 1);
      if (locks === 0 && saved) {
        html.style.overflow = saved.html;
        body.style.overflow = saved.body;
        saved = null;
      }
    };
  }, [active]);
}
