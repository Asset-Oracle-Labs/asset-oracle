import assert from "node:assert/strict";
import { test } from "node:test";
import { MAINNET_CHAIN_RELEASE, chainNameList, releasedChainNames, releasedProductionChains } from "../src/config/chainRelease.ts";
import { isChainReleased, unreleasedChainFor } from "../src/config/chainGate.ts";
import { faqItems } from "../src/content/faq.ts";

const mainnet = { isTestnet: false, customChain: false };
const testnet = { isTestnet: true, customChain: false };
const custom = { isTestnet: false, customChain: true };

test("mainnet opens with Asset Chain only; BNB Smart Chain and Base stay coming soon until released", () => {
  assert.deepEqual(MAINNET_CHAIN_RELEASE, { asset: true, bnb: false, base: false });
  assert.deepEqual(releasedProductionChains().map((chain) => chain.chainId), [42420]);
  assert.equal(releasedChainNames("and"), "Asset Chain");
});

test("a wallet on BNB Smart Chain or Base gets the coming soon screen on mainnet; Asset Chain gets the site", () => {
  assert.equal(unreleasedChainFor(42420, mainnet), null);
  assert.equal(unreleasedChainFor(56, mainnet)?.key, "bnb");
  assert.equal(unreleasedChainFor(8453, mainnet)?.key, "base");
  assert.equal(isChainReleased(56, mainnet), false);
  assert.equal(isChainReleased(42420, mainnet), true);
});

test("no wallet, an unknown chain, testnet and custom builds never show the coming soon screen", () => {
  assert.equal(unreleasedChainFor(undefined, mainnet), null);
  assert.equal(unreleasedChainFor(null, mainnet), null);
  assert.equal(unreleasedChainFor(1, mainnet), null, "other chains get the wrong-network banner instead");
  assert.equal(unreleasedChainFor(56, testnet), null);
  assert.equal(unreleasedChainFor(8453, custom), null);
});

test("each chain is released on its own", () => {
  const bnbOpen = { asset: true, bnb: true, base: false };
  assert.equal(unreleasedChainFor(56, mainnet, bnbOpen), null);
  assert.equal(unreleasedChainFor(8453, mainnet, bnbOpen)?.key, "base");
  assert.equal(releasedChainNames("or", bnbOpen), "Asset Chain or BNB Smart Chain");
  const allOpen = { asset: true, bnb: true, base: true };
  assert.equal(unreleasedChainFor(8453, mainnet, allOpen), null);
  assert.equal(releasedChainNames("and", allOpen), "Asset Chain, BNB Smart Chain and Base");
});

test("chain names join naturally", () => {
  assert.equal(chainNameList([]), "");
  assert.equal(chainNameList(["Asset Chain"]), "Asset Chain");
  assert.equal(chainNameList(["A", "B", "C"], "and"), "A, B and C");
});

test("the mainnet FAQ names only released chains and calls the rest coming soon", () => {
  const items = faqItems({ isTestnet: false, feeTokenSymbol: "USDT" });
  const networks = items.find((item) => item.question === "Which networks does Asset Oracle run on?");
  assert.ok(networks);
  assert.match(networks.answer, /^Asset Chain, for now\./);
  assert.match(networks.answer, /BNB Smart Chain and Base are coming soon/);
  const all = items.map((item) => item.answer).join(" ");
  assert.doesNotMatch(all, /runs on Asset Chain, BNB Smart Chain and Base/);
  assert.doesNotMatch(all, /bridged token/, "the Base stake cap only shows once Base is open");

  const opened = faqItems({ isTestnet: false, feeTokenSymbol: "USDT" }, { asset: true, bnb: true, base: true });
  const openedNetworks = opened.find((item) => item.question === "Which networks does Asset Oracle run on?");
  assert.match(openedNetworks?.answer ?? "", /^Asset Chain, BNB Smart Chain and Base\. Pick one/);
  assert.match(openedNetworks?.answer ?? "", /bridged token/);
});
