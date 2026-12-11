/**
 * Android browsers that run wallet extensions (Mises, Kiwi and similar) show the extension's approval screen as a
 * separate sheet that the browser, not the site, must close. A wallet's own in-app browser is an Android WebView
 * ("; wv)" in its user agent); an extension browser is a full browser with an injected wallet.
 */
export function isAndroidExtensionBrowser(userAgent: string, hasInjectedWallet: boolean): boolean {
  return hasInjectedWallet && /Android/i.test(userAgent) && !/;\s*wv\)/i.test(userAgent);
}
