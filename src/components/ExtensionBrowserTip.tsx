import { useState } from "react";
import { X } from "lucide-react";
import { isAndroidExtensionBrowser } from "../utils/extensionBrowser";

const KEY = "ao-extension-tip-dismissed";

/** One-time tip for Android browsers with wallet extensions (Mises, Kiwi): the wallet sheet may stay open after signing. */
export default function ExtensionBrowserTip({ connected }: { connected: boolean }) {
  const [dismissed, setDismissed] = useState(() => { try { return window.localStorage.getItem(KEY) === "1"; } catch { return false; } });
  const injected = typeof window !== "undefined" && Boolean((window as unknown as { ethereum?: unknown }).ethereum);
  if (!connected || dismissed || !isAndroidExtensionBrowser(navigator.userAgent, injected)) return null;
  return (
    <p className="wallet-message extension-tip" role="note">
      Using a browser with wallet extensions (like Mises)? After you approve in your wallet, swipe back to Asset Oracle if the wallet screen stays open. Your action carries on either way.
      <button type="button" aria-label="Dismiss tip" onClick={() => { setDismissed(true); try { window.localStorage.setItem(KEY, "1"); } catch { /* ignore */ } }}><X size={15} /></button>
    </p>
  );
}
