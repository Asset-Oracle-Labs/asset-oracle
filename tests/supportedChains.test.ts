import { test } from "node:test";
import assert from "node:assert/strict";
import { BNB_SMART_CHAIN, supportedChainsFor } from "../src/config/chains.ts";

const assetChain = { name: "Asset Chain", logo: "/logos/assetchain.webp", mark: "/partners/assetchain-mark.webp", chainId: 42420, explorerUrl: "https://scan.assetchain.org" };

test("the footer lists BNB Smart Chain after Asset Chain on mainnet only", () => {
  assert.deepEqual(supportedChainsFor(assetChain, false).map((chain) => chain.name), ["Asset Chain", "BNB Smart Chain"]);
  assert.deepEqual(supportedChainsFor({ ...assetChain, chainId: 42421 }, true).map((chain) => chain.name), ["Asset Chain"]);
  assert.deepEqual(supportedChainsFor(BNB_SMART_CHAIN, false), [BNB_SMART_CHAIN], "never twice");
  assert.equal(BNB_SMART_CHAIN.explorerUrl, "https://bscscan.com");
});
