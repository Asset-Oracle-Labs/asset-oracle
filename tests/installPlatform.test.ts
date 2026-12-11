import test from "node:test";
import assert from "node:assert/strict";
import { installButtonLabel, installKind, installSteps, openInBrowserUrl } from "../src/utils/installPlatform";

const UA = {
  chromeAndroid: "Mozilla/5.0 (Linux; Android 13; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  telegramAndroid: "Mozilla/5.0 (Linux; Android 12; TECNO KI5k; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0 Mobile Safari/537.36 Telegram-Android/10.5.0",
  instagramIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 309.0.0.40.113",
  metamaskAndroid: "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36 MetaMaskMobile",
  safariIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1",
  chromeIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1",
  webviewIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  samsung: "Mozilla/5.0 (Linux; Android 13; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0 Mobile Safari/537.36",
  operaMini: "Opera/9.80 (Android; Opera Mini/36.2/191.256; U; en) Presto/2.12.423 Version/12.16",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15",
  firefoxDesktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
  chromeDesktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
};

test("a one-tap install offer wins everywhere", () => {
  assert.equal(installKind(UA.chromeAndroid, { prompt: true }), "prompt");
  assert.equal(installSteps("prompt"), null);
});

test("in-app and wallet browsers open the site in Chrome or Safari", () => {
  assert.equal(installKind(UA.telegramAndroid), "inapp-android");
  assert.equal(installKind(UA.metamaskAndroid), "inapp-android");
  assert.equal(installKind(UA.operaMini), "inapp-android");
  assert.equal(installKind(UA.instagramIos), "inapp-ios");
  assert.equal(installKind(UA.webviewIos), "inapp-ios");
  assert.equal(installKind(UA.chromeAndroid, { walletInjected: true }), "inapp-android");
  assert.equal(installButtonLabel("inapp-android"), "Open in Chrome");
  assert.equal(installButtonLabel("inapp-ios"), "Open in Safari");
  assert.equal(openInBrowserUrl("inapp-ios", "https://testnet.assetoracleapp.xyz/markets"), "x-safari-https://testnet.assetoracleapp.xyz/markets");
  const intent = openInBrowserUrl("inapp-android", "https://testnet.assetoracleapp.xyz/markets?ref=AB");
  assert.ok(intent?.startsWith("intent://testnet.assetoracleapp.xyz/markets?ref=AB#Intent;scheme=https;package=com.android.chrome;"));
  assert.ok(intent?.includes("S.browser_fallback_url=https%3A%2F%2Ftestnet.assetoracleapp.xyz%2Fmarkets%3Fref%3DAB"));
});

test("normal browsers get their own steps", () => {
  assert.equal(installKind(UA.safariIos), "ios-safari");
  assert.equal(installKind(UA.chromeIos), "ios-other");
  assert.equal(installKind(UA.chromeAndroid), "android");
  assert.equal(installKind(UA.samsung), "android");
  assert.equal(installKind(UA.macSafari), "desktop-safari");
  assert.equal(installKind(UA.firefoxDesktop), "desktop-firefox");
  assert.equal(installKind(UA.chromeDesktop), "desktop");
  for (const kind of ["ios-safari", "ios-other", "android", "desktop-safari", "desktop-firefox", "desktop"] as const) {
    assert.ok((installSteps(kind)?.steps.length ?? 0) >= 2, kind);
    assert.equal(openInBrowserUrl(kind, "https://testnet.assetoracleapp.xyz/"), null);
  }
});
