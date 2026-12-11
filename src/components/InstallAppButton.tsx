import { useState } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";
import { useInstallPrompt } from "../hooks/useInstallPrompt";
import { SITE_URL } from "../config/env";
import { installSteps, openInBrowserUrl } from "../utils/installPlatform";

/** "Install the app": one tap where the browser supports it, otherwise short steps for this phone. */
export default function InstallAppButton({ className }: { className?: string }) {
  const { installed, platform, install } = useInstallPrompt();
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  if (installed) return null;
  const guide = installSteps(platform);
  const inApp = platform === "inapp-android" || platform === "inapp-ios";

  return (
    <>
      <button type="button" className={className} onClick={async () => {
        if (platform === "prompt") { await install(); return; }
        setHelp(true);
        const open = openInBrowserUrl(platform, window.location.href || SITE_URL);
        if (open) {
          void navigator.clipboard?.writeText(window.location.href || SITE_URL).then(() => setCopied(true)).catch(() => undefined);
          window.location.href = open;
        }
      }}>
        <Download size={14} aria-hidden="true" /> Install the app
      </button>
      {help && guide && createPortal(
        <div className="approval-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="install-help-title" onClick={(event) => { if (event.target === event.currentTarget) setHelp(false); }}>
          <div className="share-card-modal install-help">
            <button type="button" className="share-card-close" aria-label="Close" onClick={() => setHelp(false)}><X size={18} /></button>
            <h2 id="install-help-title">{guide.title}</h2>
            <ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
            {inApp && (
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
