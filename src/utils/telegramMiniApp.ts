/**
 * Milestone 5 Telegram Mini App. When the site is opened from the bot's menu button inside Telegram:
 * - tell Telegram the page is ready and use the full height;
 * - paint Telegram's own top bar, background and bottom bar in the site's colour, so it looks like the website;
 * - stop a downward swipe from closing the app while people scroll;
 * - send links that leave the site (wallet apps, explorers, downloads) out through Telegram, which hands them to the
 *   phone, so wallet apps actually open. Telegram blocks wallet links opened the normal way.
 * No Telegram script is loaded: the signals are sent the way Telegram's own script sends them, so the site's security
 * rules stay unchanged.
 */
type TelegramProxy = { postEvent?: (eventType: string, eventData: string) => void };

const SITE_COLOUR = "#071A24";
const REMEMBER = "ao-in-telegram";

function hasTelegramSignal(win: Window): boolean {
  const proxy = (win as unknown as { TelegramWebviewProxy?: TelegramProxy }).TelegramWebviewProxy;
  return Boolean(proxy?.postEvent) || /tgWebAppData=|tgWebAppPlatform=/.test(win.location.hash);
}

/** True inside the Telegram mini app, also after the page has moved on (Telegram's marker is only on the first URL). */
export function insideTelegram(win: Window = window): boolean {
  try {
    if (hasTelegramSignal(win)) { win.sessionStorage.setItem(REMEMBER, "1"); return true; }
    return win.sessionStorage.getItem(REMEMBER) === "1";
  } catch {
    return hasTelegramSignal(win);
  }
}

function post(win: Window, eventType: string, eventData: Record<string, unknown> = {}): void {
  const proxy = (win as unknown as { TelegramWebviewProxy?: TelegramProxy }).TelegramWebviewProxy;
  const data = JSON.stringify(eventData);
  if (proxy?.postEvent) { proxy.postEvent(eventType, data); return; }
  if (win.parent && win.parent !== win) win.parent.postMessage(JSON.stringify({ eventType, eventData }), "https://web.telegram.org");
}

/** Pure: a link Telegram should hand to the phone (another site, a wallet app link), not one inside Asset Oracle. */
export function leavesSite(href: string, origin: string): boolean {
  try {
    const url = new URL(href, origin);
    return (url.protocol === "https:" || url.protocol === "http:") && url.origin !== origin;
  } catch {
    return false;
  }
}

/** Opens a link outside the mini app (the phone opens the wallet app when the link is a wallet's). */
export function openOutside(url: string, win: Window = window): void {
  post(win, "web_app_open_link", { url, try_instant_view: false });
}

function routeLinksThroughTelegram(win: Window): void {
  const origin = win.location.origin;
  // Wallet lists open wallet links with window.open or a link click; both are blocked for wallet apps in Telegram.
  const nativeOpen = win.open.bind(win);
  win.open = ((url?: string | URL, target?: string, features?: string) => {
    const href = url ? String(url) : "";
    if (href && leavesSite(href, origin)) { openOutside(new URL(href, origin).toString(), win); return null; }
    return nativeOpen(url, target, features);
  }) as typeof win.open;
  const Anchor = (win as unknown as { HTMLAnchorElement: typeof HTMLAnchorElement }).HTMLAnchorElement;
  const nativeClick = Anchor.prototype.click;
  Anchor.prototype.click = function click(this: HTMLAnchorElement) {
    if (this.href && leavesSite(this.href, origin)) { openOutside(this.href, win); return; }
    nativeClick.call(this);
  };
  win.document.addEventListener("click", (event) => {
    const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!link || event.defaultPrevented || !leavesSite(link.href, origin)) return;
    event.preventDefault();
    openOutside(link.href, win);
  }, true);
}

export function startTelegramMiniApp(win: Window = window): boolean {
  if (!insideTelegram(win)) return false;
  try {
    post(win, "web_app_ready");
    post(win, "web_app_expand");
    post(win, "web_app_set_header_color", { color: SITE_COLOUR });
    post(win, "web_app_set_background_color", { color: SITE_COLOUR });
    post(win, "web_app_set_bottom_bar_color", { color: SITE_COLOUR });
    post(win, "web_app_setup_swipe_behavior", { allow_vertical_swipe: false });
    win.document.documentElement.classList.add("in-telegram");
    routeLinksThroughTelegram(win);
  } catch { /* not inside Telegram after all */ }
  return true;
}
