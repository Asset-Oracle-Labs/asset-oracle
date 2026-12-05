/**
 * Milestone 5 Telegram Mini App. When the site is opened from the bot's menu button inside Telegram, tell Telegram
 * the page is ready and let it use the full height. No Telegram script is loaded: the two signals are sent the way
 * Telegram's own script sends them, so the site's security rules stay unchanged.
 */
type TelegramProxy = { postEvent?: (eventType: string, eventData: string) => void };

export function insideTelegram(win: Window = window): boolean {
  const proxy = (win as unknown as { TelegramWebviewProxy?: TelegramProxy }).TelegramWebviewProxy;
  return Boolean(proxy?.postEvent) || /tgWebAppData=|tgWebAppPlatform=/.test(win.location.hash);
}

function post(win: Window, eventType: string): void {
  const proxy = (win as unknown as { TelegramWebviewProxy?: TelegramProxy }).TelegramWebviewProxy;
  if (proxy?.postEvent) { proxy.postEvent(eventType, "{}"); return; }
  if (win.parent && win.parent !== win) win.parent.postMessage(JSON.stringify({ eventType, eventData: {} }), "https://web.telegram.org");
}

export function startTelegramMiniApp(win: Window = window): boolean {
  if (!insideTelegram(win)) return false;
  try {
    post(win, "web_app_ready");
    post(win, "web_app_expand");
    win.document.documentElement.classList.add("in-telegram");
  } catch { /* not inside Telegram after all */ }
  return true;
}
