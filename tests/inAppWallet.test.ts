import { test } from "node:test";
import assert from "node:assert/strict";
import { detectInAppWallet } from "../src/utils/inAppWallet.ts";

const ANDROID = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36";

test("phones inside a wallet browser get that wallet", () => {
  assert.equal(detectInAppWallet({ isTrust: true, isMetaMask: true }, {}, ANDROID, false), "trust");
  assert.equal(detectInAppWallet({ isMetaMask: true }, { okxwallet: {} }, ANDROID, false), "okx");
  assert.equal(detectInAppWallet({ isBitKeep: true }, {}, ANDROID, false), "bitget");
  assert.equal(detectInAppWallet(undefined, {}, ANDROID, true), "owllet");
});

test("MetaMask only with its own app's user agent", () => {
  assert.equal(detectInAppWallet({ isMetaMask: true }, {}, ANDROID, false), null);
  assert.equal(detectInAppWallet({ isMetaMask: true }, {}, `${ANDROID} MetaMaskMobile`, false), "metamask");
});

test("computers and plain phone browsers keep the full list", () => {
  assert.equal(detectInAppWallet({ isTrust: true }, {}, DESKTOP, false), null);
  assert.equal(detectInAppWallet(undefined, {}, ANDROID, false), null);
});
