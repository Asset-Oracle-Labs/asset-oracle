import { useEffect, useState } from "react";
import { installKind, type InstallKind } from "../utils/installPlatform";

/** Set once this browser has installed the app (or runs it as the installed app). */
export const INSTALLED_KEY = "ao-app-installed";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type EarlyWindow = Window & { __aoInstallPrompt?: InstallPromptEvent | null };

export type InstallPlatform = InstallKind;

/**
 * "Install the app". Browsers that can install in one tap send an offer (beforeinstallprompt) once, often before the
 * app has started, so public/splash.js catches it first and keeps it on window.__aoInstallPrompt. Every other browser
 * gets the right steps for it (see utils/installPlatform). Hidden when the site already runs as an installed app.
 */
export function useInstallPrompt(): { installed: boolean; platform: InstallPlatform; install: () => Promise<boolean> } {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(() => (window as EarlyWindow).__aoInstallPrompt ?? null);
  const [installed, setInstalled] = useState(() => {
    try {
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      // Remember that this browser has the app, so its install pop-up stops for good (owner's rule, 5 Dec 2026).
      if (standalone) window.localStorage.setItem(INSTALLED_KEY, "1");
      return standalone || window.localStorage.getItem(INSTALLED_KEY) === "1";
    } catch { return false; }
  });
  useEffect(() => {
    const early = () => setPromptEvent((window as EarlyWindow).__aoInstallPrompt ?? null);
    const capture = (event: Event) => { event.preventDefault(); (window as EarlyWindow).__aoInstallPrompt = event as InstallPromptEvent; setPromptEvent(event as InstallPromptEvent); };
    const done = () => {
      setPromptEvent(null);
      (window as EarlyWindow).__aoInstallPrompt = null;
      setInstalled(true);
      try { window.localStorage.setItem(INSTALLED_KEY, "1"); } catch { /* storage blocked */ }
    };
    early();
    window.addEventListener("ao-install-ready", early);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("ao-install-ready", early);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  const walletInjected = Boolean((window as { ethereum?: unknown }).ethereum);
  return {
    installed,
    platform: installKind(navigator.userAgent || "", { prompt: Boolean(promptEvent), walletInjected }),
    install: async () => {
      if (!promptEvent) return false;
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice.catch(() => null);
      setPromptEvent(null);
      (window as EarlyWindow).__aoInstallPrompt = null;
      return choice?.outcome === "accepted";
    },
  };
}
