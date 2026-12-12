import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("Admin Settings has four groups, with fee wallets apart from ownership", () => {
  const settings = readFileSync("src/components/OwnerSettingsPanel.tsx", "utf8");
  assert.match(settings, /SETTINGS_GROUPS = \["ownership", "fees", "fee-wallets", "control"\]/);
  assert.match(settings, /"fee-wallets": "Where fees go"/);
  // Ownership shows only the transfer of ownership; the fee wallets show under Where fees go.
  assert.match(settings, /group === "ownership"[^]*?<OwnerWalletChangePanel part="ownership" \/>[^]*?group === "fee-wallets"[^]*?<OwnerWalletChangePanel part="fees" \/>/);
  const panel = readFileSync("src/components/OwnerWalletChangePanel.tsx", "utf8");
  // The ownership half returns before the fee section is rendered.
  const ownershipHalf = panel.slice(panel.indexOf('if (part === "fees") return ('));
  assert.equal((ownershipHalf.match(/\{feeSection\}/g) ?? []).length, 1, "the fee section shows in the fees half only");
});
