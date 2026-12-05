import { useState } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";
import { useInstallPrompt } from "../hooks/useInstallPrompt";
import { SITE_URL } from "../config/env";

export const STEPS: Record<"ios" | "wallet" | "android" | "desktop", { title: string; steps: string[] }> = {
  ios: { title: "Install on iPhone", steps: ["Open this site in Safari.", "Tap the Share button (the square with an arrow).", "Tap “Add to Home Screen”, then “Add”."] },
  wallet: { title: "Install from your phone's browser", steps: ["Wallet browsers can't install apps.", `Copy the link and open it in Chrome (Android) or Safari (iPhone): ${SITE_URL}`, "Then tap Install the app again there."] },
  android: { title: "Install on Android", steps: ["Open this site in Chrome.", "Tap the ⋮ menu at the top right.", "Tap “Install app” or “Add to Home screen”."] },
  desktop: { title: "Install on your computer", steps: ["In Chrome or Edge, click the install icon at the right of the address bar,", "or open the ⋮ menu and choose “Install Asset Oracle”."] },
};

/** "Install the app": one tap where the browser supports it, otherwise short steps for this phone. */
export default function InstallAppButton({ className }: { className?: string }) {
  const { installed, platform, install } = useInstallPrompt();
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  if (installed) return null;
  const guide = platform === "prompt" ? null : STEPS[platform];

  return (
    <>
      <button type="button" className={className} onClick={async () => { if (platform === "prompt") await install(); else setHelp(true); }}>
        <Download size={14} aria-hidden="true" /> Install the app
      </button>
      {help && guide && createPortal(
        <div className="approval-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="install-help-title" onClick={(event) => { if (event.target === event.currentTarget) setHelp(false); }}>
          <div className="share-card-modal install-help">
            <button type="button" className="share-card-close" aria-label="Close" onClick={() => setHelp(false)}><X size={18} /></button>
            <h2 id="install-help-title">{guide.title}</h2>
            <ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
            {platform === "wallet" && (
              <button type="button" className="primary-button" onClick={() => { void navigator.clipboard?.writeText(SITE_URL).then(() => setCopied(true)).catch(() => undefined); }}>
                {copied ? "Link copied" : "Copy the link"}
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
