import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useInstallPrompt } from "../hooks/useInstallPrompt";
import { SITE_URL } from "../config/env";
import { insideTelegram } from "../utils/telegramMiniApp";
import { barTop } from "../utils/installBar";

const SHOWN_THIS_VISIT = "ao-install-popup-shown";

/** One short line for browsers that can't install with a single tap. */
const HINT: Record<string, string> = {
  ios: "Tap Share, then “Add to Home Screen”.",
  android: "Open the ⋮ menu, then “Install app”.",
  desktop: "Click the install icon in the address bar.",
  wallet: "Link copied. Open it in Chrome or Safari to install.",
};

/**
 * Owner's rule (5 Dec 2026): a slim bar slides down 5 seconds after the site opens, in every browser (wallet and
 * in-app browsers included), unless this browser already has the app. It rests on the line under the header, so the
 * menu, logo and Connect wallet stay visible and tappable, and closes by itself after 10 seconds.
 * "Install app", swipe it up, or ×. Not shown inside the Telegram mini app (Telegram cannot install it).
 */
const AUTO_CLOSE_MS = 10_000;

export default function InstallPopup() {
  const { installed, platform, install } = useInstallPrompt();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);
  const [top, setTop] = useState(8);
  const touched = useRef(false);

  useEffect(() => {
    if (installed || insideTelegram()) return;
    try { if (window.sessionStorage.getItem(SHOWN_THIS_VISIT) === "1") return; } catch { /* storage blocked */ }
    const timer = window.setTimeout(() => {
      setOpen(true);
      try { window.sessionStorage.setItem(SHOWN_THIS_VISIT, "1"); } catch { /* storage blocked */ }
    }, 5_000);
    return () => window.clearTimeout(timer);
  }, [installed]);

  const dismiss = () => { setLeaving(true); window.setTimeout(() => setOpen(false), 250); };

  // Rest on the header line, following it while the page scrolls.
  useEffect(() => {
    if (!open) return;
    const place = () => setTop(barTop(document.querySelector("header.header")?.getBoundingClientRect().bottom ?? null));
    place();
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place); window.removeEventListener("resize", place); };
  }, [open]);

  // Close by itself after 10 seconds unless the person is using it.
  useEffect(() => {
    if (!open || leaving) return;
    const timer = window.setTimeout(() => { if (!touched.current) dismiss(); }, AUTO_CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [open, leaving]);

  const onInstall = async () => {
    touched.current = true;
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
      style={{ top, ...(drag < 0 ? { transform: `translate(-50%, ${drag}px)`, transition: "none" } : {}) }}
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
