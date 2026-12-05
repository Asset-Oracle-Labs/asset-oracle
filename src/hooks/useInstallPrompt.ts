import { useEffect, useState } from "react";

/** Set once this browser has installed the app (or runs it as the installed app). */
export const INSTALLED_KEY = "ao-app-installed";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export type InstallPlatform = "prompt" | "ios" | "wallet" | "android" | "desktop";

function detectPlatform(): Exclude<InstallPlatform, "prompt"> {
  const agent = navigator.userAgent || "";
  // Wallet in-app browsers cannot install apps; people open the site in Chrome or Safari instead.
  if (/MetaMask|Trust|OKApp|OKEx|Bitget|TokenPocket|imToken|Coinbase|CoinbaseWallet|Phantom|Rainbow|SafePal/i.test(agent) || (window as { ethereum?: { isMetaMask?: boolean } }).ethereum?.isMetaMask && /Mobile/i.test(agent)) return "wallet";
  if (/iPhone|iPad|iPod/i.test(agent)) return "ios";
  if (/Android/i.test(agent)) return "android";
  return "desktop";
}

/**
 * "Install the app". Chrome-based browsers offer a one-tap install (beforeinstallprompt); other
 * browsers get short steps for their own menu. Hidden when the site already runs as an installed app.
 */
export function useInstallPrompt(): { installed: boolean; platform: InstallPlatform; install: () => Promise<boolean> } {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(() => {
    try {
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      // Remember that this browser has the app, so its install pop-up stops for good (owner's rule, 5 Dec 2026).
      if (standalone) window.localStorage.setItem(INSTALLED_KEY, "1");
      return standalone || window.localStorage.getItem(INSTALLED_KEY) === "1";
    } catch { return false; }
  });
  useEffect(() => {
    const capture = (event: Event) => { event.preventDefault(); setPromptEvent(event as InstallPromptEvent); };
    const done = () => {
      setPromptEvent(null);
      setInstalled(true);
      try { window.localStorage.setItem(INSTALLED_KEY, "1"); } catch { /* storage blocked */ }
    };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", capture); window.removeEventListener("appinstalled", done); };
  }, []);
  return {
    installed,
    platform: promptEvent ? "prompt" : detectPlatform(),
    install: async () => {
      if (!promptEvent) return false;
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice.catch(() => null);
      setPromptEvent(null);
      return choice?.outcome === "accepted";
    },
  };
}
