import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  guessDeviceName,
  isPasskeyRequiredResponse,
  passkeyGate,
  passkeyPromptError,
  shortDate,
  type AdminPasskeyStatus,
} from "../src/utils/adminPasskeys.ts";
import { friendlyError } from "../src/utils/friendlyError.ts";

function status(overrides: Partial<AdminPasskeyStatus> = {}): AdminPasskeyStatus {
  return {
    available: true,
    role: "OWNER",
    required: false,
    sessionVerified: false,
    recoveryUntil: null,
    canAdd: true,
    canRemove: false,
    maxPasskeys: 10,
    passkeys: [],
    ...overrides,
  };
}

test("the fingerprint check is off for wallets it doesn't cover and for older backends", () => {
  assert.equal(passkeyGate(null), "off");
  assert.equal(passkeyGate(status({ available: false, role: null })), "off");
});

test("with no device yet the owner is asked to set one up, and nothing is locked", () => {
  assert.equal(passkeyGate(status()), "setup");
});

test("once a device exists, each sign-in must confirm before the owner tools open", () => {
  assert.equal(passkeyGate(status({ required: true, sessionVerified: false })), "confirm");
  assert.equal(passkeyGate(status({ required: true, sessionVerified: true })), "ready");
});

test("the server's 'confirm first' answer is recognised by its code only", () => {
  assert.equal(isPasskeyRequiredResponse({ error: "Confirm it's you…", code: "PASSKEY_REQUIRED" }), true);
  assert.equal(isPasskeyRequiredResponse({ error: "Forbidden" }), false);
  assert.equal(isPasskeyRequiredResponse(null), false);
  assert.equal(isPasskeyRequiredResponse("PASSKEY_REQUIRED"), false);
});

test("a new device gets a sensible starting name", () => {
  assert.equal(guessDeviceName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), "iPhone");
  assert.equal(guessDeviceName("Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile Safari"), "Android phone");
  assert.equal(guessDeviceName("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5)"), "Mac");
  assert.equal(guessDeviceName("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), "Windows PC");
  assert.equal(guessDeviceName(""), "This device");
});

test("the device prompt's errors read as plain words", () => {
  assert.equal(passkeyPromptError({ name: "NotAllowedError" }, false), "Cancelled or timed out. Try again.");
  assert.equal(passkeyPromptError({ name: "InvalidStateError" }, true), "This device is already added.");
  assert.equal(passkeyPromptError({ code: "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED" }, true), "This device is already added.");
  assert.match(passkeyPromptError({ name: "SecurityError" }, true), /main site address/);
  assert.equal(passkeyPromptError(new Error("x".repeat(500)), false), "The fingerprint check didn't finish. Try again.");
});

test("dates show in Lagos time", () => {
  assert.equal(shortDate(null), "never");
  assert.equal(shortDate("not a date"), "unknown");
  assert.match(shortDate("2026-12-11T09:00:00.000Z"), /10:00 WAT$/);
});

test("short error messages point to the fingerprint check", () => {
  assert.equal(friendlyError(new Error("Confirm it's you with your fingerprint or face on the admin page first.")), "Confirm with your fingerprint first.");
});

test("the admin page hides its tools until the fingerprint check is done", () => {
  const dashboard = readFileSync("src/components/AdminDashboard.tsx", "utf8");
  assert.match(dashboard, /<AdminPasskeyPanel /);
  assert.match(dashboard, /\{passkeyGate !== "confirm" && <>\s*\{\(role === "OWNER" \|\| role === "MARKET_CREATOR"\) && activeSection === "proposals"/);
  // At the top of the page the fingerprint panel only shows while the check is pending; the rest is under Settings.
  assert.match(dashboard, /<AdminPasskeyPanel [^>]*lockedOnly \/>/);
  // Settings (ownership, fees, control) sits outside the fingerprint gate, because ownership and pausing are on-chain.
  const beforeGate = dashboard.slice(0, dashboard.indexOf('{passkeyGate !== "confirm" && <>'));
  assert.match(beforeGate, /settingsSection && activeSection === "settings" && \(\s*<OwnerSettingsPanel /);
  assert.equal((dashboard.match(/<OwnerWalletChangePanel/g) ?? []).length, 0);
  const settings = readFileSync("src/components/OwnerSettingsPanel.tsx", "utf8");
  assert.equal((settings.match(/<OwnerWalletChangePanel/g) ?? []).length, 1);
  // The fee report needs the server, so it still waits for the check.
  assert.match(settings, /passkeyGate === "confirm"\s*\? <p[^]*?: <OwnerFeesPanel /);
  const api = readFileSync("src/markets/marketApi.ts", "utf8");
  assert.equal((api.match(/isPasskeyRequiredResponse\(data\)/g) ?? []).length, 2, "both request helpers tell the admin page");
});
