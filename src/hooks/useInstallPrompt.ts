import { useEffect, useState } from "react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/**
 * "Install app": Chrome and Android offer it through the beforeinstallprompt event. Other browsers
 * (and wallet browsers) do not; there, people use the browser menu's "Add to Home screen".
 */
export function useInstallPrompt(): { canInstall: boolean; install: () => Promise<void> } {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  useEffect(() => {
    const capture = (event: Event) => { event.preventDefault(); setPromptEvent(event as InstallPromptEvent); };
    const installed = () => setPromptEvent(null);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    return () => { window.removeEventListener("beforeinstallprompt", capture); window.removeEventListener("appinstalled", installed); };
  }, []);
  return {
    canInstall: promptEvent !== null,
    install: async () => {
      if (!promptEvent) return;
      await promptEvent.prompt();
      await promptEvent.userChoice.catch(() => undefined);
      setPromptEvent(null);
    },
  };
}
