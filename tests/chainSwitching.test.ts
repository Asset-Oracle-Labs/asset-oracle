import assert from "node:assert/strict";
import { test } from "node:test";
import { buildNetwork } from "../src/config/network.ts";
import { activeChainProfileFor } from "../src/config/activeChainProfile.ts";
import { signInChainIdFor } from "../src/config/walletChainStore.ts";
import { switchableChainsFor } from "../src/config/switchableChains.ts";
import { isConfiguredChain } from "../src/utils/chain.ts";

const MANAGER = "0x1111111111111111111111111111111111111111";
const mainnet = buildNetwork({ VITE_NETWORK: "mainnet", VITE_API_URL: "https://api.example", VITE_MARKET_MANAGER_ADDRESS: MANAGER });
const testnet = buildNetwork({ VITE_TESTNET_MARKET_MANAGER_ADDRESS: MANAGER });

test("mainnet lets the wallet use Asset Chain, BNB Smart Chain and Base; testnet stays on its one chain", () => {
  const asset = { id: 42420 };
  const extras = [{ id: 56 }, { id: 8453 }];
  assert.deepEqual(switchableChainsFor(asset, extras, true).map((chain) => chain.id), [42420, 56, 8453]);
  assert.deepEqual(switchableChainsFor({ id: 42421 }, extras, false).map((chain) => chain.id), [42421]);
  assert.deepEqual(switchableChainsFor(asset, [asset, ...extras], true).map((chain) => chain.id), [42420, 56, 8453], "never twice");
});

test("a wallet on any of the three mainnet chains is on a supported network", () => {
  const ids = [42420, 56, 8453];
  assert.equal(isConfiguredChain("0xa5b4", ids), true);
  assert.equal(isConfiguredChain("0x38", ids), true);
  assert.equal(isConfiguredChain("8453", ids), true);
  assert.equal(isConfiguredChain("0x1", ids), false);
  assert.equal(isConfiguredChain("0x38", [42421]), false, "testnet never accepts BNB Smart Chain");
  assert.equal(isConfiguredChain(null, ids), false);
});

test("pages follow the wallet's chain on mainnet: each chain's own USDT, decimals, explorer and gas token", () => {
  const bnb = activeChainProfileFor(56, mainnet);
  assert.equal(bnb.chainId, 56);
  assert.equal(bnb.name, "BNB Smart Chain");
  assert.equal(bnb.nativeSymbol, "BNB");
  assert.equal(bnb.explorerUrl, "https://bscscan.com");
  assert.equal(bnb.feeToken.address, "0x55d398326f99059fF775485246999027B3197955");
  assert.equal(bnb.feeToken.decimals, 18);

  const base = activeChainProfileFor(8453, mainnet);
  assert.equal(base.nativeSymbol, "ETH");
  assert.equal(base.explorerUrl, "https://basescan.org");
  assert.equal(base.feeToken.decimals, 6, "bridged USDT on Base has 6 decimals");

  const asset = activeChainProfileFor(42420, mainnet);
  assert.equal(asset.chainId, 42420);
  assert.equal(asset.nativeSymbol, "RWA");
  assert.equal(asset.feeToken.address, mainnet.feeToken.address);

  assert.equal(activeChainProfileFor(1, mainnet).chainId, 42420, "an unsupported chain falls back to Asset Chain");
  assert.equal(activeChainProfileFor(undefined, mainnet).chainId, 42420);
});

test("testnet pages never leave the testnet chain", () => {
  assert.equal(activeChainProfileFor(56, testnet).chainId, testnet.chainId);
  assert.equal(activeChainProfileFor(8453, testnet).feeToken.address, testnet.feeToken.address);
});

test("sign-in names the wallet's mainnet chain, and this build's chain everywhere else", () => {
  const ids = [42420, 56, 8453];
  assert.equal(signInChainIdFor(56, mainnet, ids), 56);
  assert.equal(signInChainIdFor(8453, mainnet, ids), 8453);
  assert.equal(signInChainIdFor(1, mainnet, ids), 42420);
  assert.equal(signInChainIdFor(null, mainnet, ids), 42420);
  assert.equal(signInChainIdFor(56, testnet, ids), testnet.chainId);
});
