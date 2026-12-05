import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useInstallPrompt } from "../hooks/useInstallPrompt";
import { SITE_URL } from "../config/env";

const SHOWN_THIS_VISIT = "ao-install-popup-shown";

/** One short line for browsers that can't install with a single tap. */
const HINT: Record<string, string> = {
  ios: "Tap Share, then “Add to Home Screen”.",
  android: "Open the ⋮ menu, then “Install app”.",
  desktop: "Click the install icon in the address bar.",
  wallet: "Link copied. Open it in Chrome or Safari to install.",
};

/**
 * Owner's rule (5 Dec 2026): a slim bar slides down from the top 5 seconds after the site opens, in every browser
 * (wallet and in-app browsers included), unless this browser already has the app. "Install app" or swipe it away.
 */
export default function InstallPopup() {
  const { installed, platform, install } = useInstallPrompt();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);

  useEffect(() => {
    if (installed) return;
    try { if (window.sessionStorage.getItem(SHOWN_THIS_VISIT) === "1") return; } catch { /* storage blocked */ }
    const timer = window.setTimeout(() => {
      setOpen(true);
      try { window.sessionStorage.setItem(SHOWN_THIS_VISIT, "1"); } catch { /* storage blocked */ }
    }, 5_000);
    return () => window.clearTimeout(timer);
  }, [installed]);

  const dismiss = () => { setLeaving(true); window.setTimeout(() => setOpen(false), 250); };

  const onInstall = async () => {
    if (platform === "prompt") { if (await install()) dismiss(); return; }
    if (platform === "wallet") void navigator.clipboard?.writeText(SITE_URL).catch(() => undefined);
    setHint(HINT[platform] ?? HINT.desktop);
  };

  if (!open || installed) return null;
  return createPortal(
    <div
      className={`install-drop${leaving ? " is-leaving" : ""}`}
      role="dialog"
      aria-label="Install the Asset Oracle app"
      style={drag < 0 ? { transform: `translate(-50%, ${drag}px)`, transition: "none" } : undefined}
      onTouchStart={(event) => { startY.current = event.touches[0].clientY; }}
      onTouchMove={(event) => { if (startY.current !== null) setDrag(Math.min(0, event.touches[0].clientY - startY.current)); }}
      onTouchEnd={() => { if (drag < -40) dismiss(); setDrag(0); startY.current = null; }}
    >
      <div className="install-drop-row">
        <img src="/icon-192.png" alt="" width={36} height={36} onError={(event) => { event.currentTarget.hidden = true; }} />
        <strong>Asset Oracle</strong>
        <button type="button" className="install-drop-btn" onClick={() => { void onInstall(); }}>Install app</button>
        <button type="button" className="install-drop-close" aria-label="Close" onClick={dismiss}>×</button>
      </div>
      {hint && <p className="install-drop-hint">{hint}</p>}
      <span className="install-drop-grip" aria-hidden="true" />
    </div>,
    document.body,
  );
}
