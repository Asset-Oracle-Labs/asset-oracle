import { test } from "node:test";
import assert from "node:assert/strict";
import { supportedChainsFor } from "../src/config/chains.ts";

const assetChain = { name: "Asset Chain", logo: "/logos/assetchain-large-mark.webp", mark: "/partners/assetchain-mark.webp", chainId: 42420, explorerUrl: "https://scan.assetchain.org" };

test("the footer lists every registered production chain on mainnet, and only the primary chain on testnet", () => {
  const mainnet = supportedChainsFor(assetChain, false);
  assert.deepEqual(mainnet.map((chain) => chain.name), ["Asset Chain", "BNB Smart Chain", "Base"]);
  assert.deepEqual(supportedChainsFor({ ...assetChain, chainId: 42421 }, true).map((chain) => chain.name), ["Asset Chain"]);

  const bnb = mainnet.find((chain) => chain.chainId === 56);
  assert.ok(bnb);
  assert.equal(bnb.explorerUrl, "https://bscscan.com");
  const fromBnb = supportedChainsFor(bnb, false);
  assert.equal(new Set(fromBnb.map((chain) => chain.chainId)).size, fromBnb.length, "never twice");
  assert.deepEqual(fromBnb, mainnet);
});
