/**
 * How "Install app" works on this phone or computer (owner's request, 7 Dec 2026: it must work on every device).
 *
 * - prompt: the browser offers a one-tap install (Chrome, Edge, Samsung Internet, Opera on Android, Chrome/Edge on a
 *   computer). The site catches that offer as early as possible (public/splash.js), so it is not missed.
 * - inapp-android / inapp-ios: inside another app's browser (Telegram, WhatsApp, Instagram, Facebook, TikTok, X,
 *   Snapchat, LinkedIn, wallets…), which can never install. The button opens the site in Chrome (Android) or Safari
 *   (iPhone) and copies the link in case the phone refuses.
 * - ios-safari / ios-other: Safari, or Chrome/Firefox/Edge on iPhone: Share, then "Add to Home Screen".
 * - android: a phone browser that has not offered a one-tap install: its menu, then "Install app" / "Add to Home screen".
 * - desktop-safari / desktop-firefox / desktop: the computer's own steps.
 */
export type InstallKind =
  | "prompt"
  | "inapp-android"
  | "inapp-ios"
  | "ios-safari"
  | "ios-other"
  | "android"
  | "desktop-safari"
  | "desktop-firefox"
  | "desktop";

const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Bytedance|Twitter|Snapchat|LinkedInApp|Line\/|MicroMessenger|Telegram|WhatsApp|Pinterest|GSA\/|; wv\)/i;
const WALLET = /MetaMask|Trust|OKApp|OKEx|Bitget|TokenPocket|imToken|Coinbase|CoinbaseWallet|Phantom|Rainbow|SafePal|Binance|BNC\//i;

export function installKind(userAgent: string, options: { prompt?: boolean; walletInjected?: boolean } = {}): InstallKind {
  if (options.prompt) return "prompt";
  const ua = userAgent || "";
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && /Mobile/i.test(ua));
  const android = /Android/i.test(ua);
  const mobile = ios || android || /Mobile/i.test(ua);
  const inApp = IN_APP.test(ua) || WALLET.test(ua) || (mobile && options.walletInjected === true);
  if (ios) {
    if (inApp) return "inapp-ios";
    if (/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)) return "ios-other";
    // Real Safari says "Safari/"; an app's own web view usually leaves it out.
    return /Safari\//i.test(ua) ? "ios-safari" : "inapp-ios";
  }
  if (android) return inApp || /Opera Mini|OPR\/.*Mini/i.test(ua) ? "inapp-android" : "android";
  if (/Firefox\//i.test(ua)) return "desktop-firefox";
  if (/Safari\//i.test(ua) && !/Chrome|Chromium|Edg\//i.test(ua)) return "desktop-safari";
  return "desktop";
}

/** The button's words for each kind. */
export function installButtonLabel(kind: InstallKind): string {
  if (kind === "inapp-android") return "Open in Chrome";
  if (kind === "inapp-ios") return "Open in Safari";
  return "Install app";
}

/** Short steps shown after the tap, when the browser cannot install in one tap. */
export function installSteps(kind: InstallKind): { title: string; steps: string[] } | null {
  switch (kind) {
    case "prompt":
      return null;
    case "inapp-android":
      return { title: "Install on Android", steps: [
        "This app's browser can't install apps, so we opened the site in Chrome (the link is also copied).",
        "If Chrome didn't open: tap ⋮ at the top right and choose “Open in Chrome” or “Open in browser”, or paste the link in Chrome.",
        "In Chrome, tap “Install app” again.",
      ] };
    case "inapp-ios":
      return { title: "Install on iPhone", steps: [
        "This app's browser can't install apps, so we opened the site in Safari (the link is also copied).",
        "If Safari didn't open: tap ••• or the share button and choose “Open in Safari”, or paste the link in Safari.",
        "In Safari, tap Share (the square with an arrow), then “Add to Home Screen”, then “Add”.",
      ] };
    case "ios-safari":
      return { title: "Install on iPhone", steps: [
        "Tap Share (the square with an arrow) at the bottom or top of the screen.",
        "Scroll down and tap “Add to Home Screen”.",
        "Tap “Add”.",
      ] };
    case "ios-other":
      return { title: "Install on iPhone", steps: [
        "Tap Share (the square with an arrow) in the address bar or the ••• menu.",
        "Tap “Add to Home Screen”, then “Add”.",
        "Not there? Open the site in Safari and do the same.",
      ] };
    case "android":
      return { title: "Install on Android", steps: [
        "Open the browser menu (⋮ or ☰).",
        "Tap “Install app” or “Add to Home screen” (Samsung Internet: “Add page to”, then “Home screen”).",
        "Not there? Open the site in Chrome and tap “Install app” again.",
      ] };
    case "desktop-safari":
      return { title: "Install on Mac", steps: ["In Safari, open the File menu.", "Choose “Add to Dock”."] };
    case "desktop-firefox":
      return { title: "Install on your computer", steps: ["Firefox can't install web apps.", "Open the site in Chrome or Edge, then click the install icon at the right of the address bar."] };
    default:
      return { title: "Install on your computer", steps: [
        "Click the install icon at the right of the address bar,",
        "or open the ⋮ menu and choose “Install Asset Oracle” (Edge: “Apps”, then “Install this site as an app”).",
      ] };
  }
}

/** The address that opens this page in the phone's main browser, or null where none exists. */
export function openInBrowserUrl(kind: InstallKind, pageUrl: string): string | null {
  let url: URL;
  try { url = new URL(pageUrl); } catch { return null; }
  if (url.protocol !== "https:") return null;
  if (kind === "inapp-android") {
    // Chrome when installed; otherwise Android's own browser choice (browser_fallback_url).
    return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url.href)};end`;
  }
  if (kind === "inapp-ios") return `x-safari-${url.href}`;
  return null;
}

/** One short line for the install bar. */
export function installHint(kind: InstallKind): string {
  switch (kind) {
    case "inapp-android": return "Opening Chrome… If it doesn't open, tap ⋮ → “Open in browser”. Link copied.";
    case "inapp-ios": return "Opening Safari… If it doesn't open, tap ••• → “Open in Safari”. Link copied.";
    case "ios-safari": return "Tap Share, then “Add to Home Screen”.";
    case "ios-other": return "Tap Share in the address bar, then “Add to Home Screen”.";
    case "android": return "Open the browser menu (⋮), then “Install app” or “Add to Home screen”.";
    case "desktop-safari": return "In Safari: File → “Add to Dock”.";
    case "desktop-firefox": return "Firefox can't install apps. Open the site in Chrome or Edge.";
    case "desktop": return "Click the install icon in the address bar.";
    default: return "";
  }
}
