import { strict as assert } from "node:assert";
import { test } from "node:test";
import { MAINNET_MATCH_CARDS, cardContractAllowed } from "../src/contracts/matchCards.ts";

const mainnet = { name: "mainnet", chainId: 42420 };
const testnet = { name: "testnet", chainId: 42421 };

test("mainnet keeps only cards from the 27 Dec contract on chain 42420", () => {
  assert.equal(cardContractAllowed(mainnet, { contract: MAINNET_MATCH_CARDS.toLowerCase(), chainId: 42420 }), true);
  assert.equal(cardContractAllowed(mainnet, { contract: "0x" + "1".repeat(40), chainId: 42420 }), false);
  assert.equal(cardContractAllowed(mainnet, { contract: MAINNET_MATCH_CARDS, chainId: 42421 }), false);
});

test("testnet keeps any card contract on its own chain; other networks keep none", () => {
  assert.equal(cardContractAllowed(testnet, { contract: "0x783D767A599587dA0bBEefD89184c6aFa6A283bc", chainId: 42421 }), true);
  assert.equal(cardContractAllowed(testnet, { contract: "0x783D767A599587dA0bBEefD89184c6aFa6A283bc", chainId: 42420 }), false);
  assert.equal(cardContractAllowed({ name: "base", chainId: 8453 }, { contract: MAINNET_MATCH_CARDS, chainId: 8453 }), false);
});
