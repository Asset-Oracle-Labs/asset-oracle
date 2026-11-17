import assert from "node:assert/strict";
import { test } from "node:test";
import {
  NETWORK,
  buildNetwork,
  ensureFeeTokenDecimals,
  explorerTxUrl,
  feeTokenDecimals,
  isExpectedFeePayment,
  networkBuildErrors,
  resolveNetworkName,
  wholeTokens,
} from "../src/config/network.ts";

const MANAGER = "0x1111111111111111111111111111111111111111";

test("VITE_NETWORK defaults to testnet and rejects unknown values", () => {
  assert.equal(resolveNetworkName({}), "testnet");
  assert.equal(resolveNetworkName({ VITE_NETWORK: "MAINNET" }), "mainnet");
  assert.throws(() => resolveNetworkName({ VITE_NETWORK: "sepolia" }), /Unsupported VITE_NETWORK/);
});

test("default build is the live Enugu testnet, unchanged", () => {
  assert.equal(NETWORK.name, "testnet");
  const n = buildNetwork({});
  assert.equal(n.chainId, 42421);
  assert.equal(n.chainName, "Asset Chain Testnet");
  assert.equal(n.rpcUrl, "https://enugu-rpc.assetchain.org");
  assert.equal(n.explorerUrl, "https://scan-testnet.assetchain.org");
  assert.deepEqual(n.feeToken, {
    symbol: "USDC", address: "0xc33741fddEBeA854d265db6F9707900Efb0211a2", decimals: 6, stablecoinIndex: 0,
  });
  assert.equal(n.marketManagerAddress, "0xa3c11C6141689050c83f2b53f7e5892BF2fffeD2");
  assert.equal(n.apiBaseUrl, "https://asset-oracle-testnet-backend.onrender.com");
  assert.equal(n.siteUrl, "https://testnet.assetoracleapp.xyz");
  assert.equal(feeTokenDecimals(), 6);
  assert.deepEqual(networkBuildErrors({}), []);
});

test("configured RPC fallback is included after the official primary endpoint", () => {
  const n = buildNetwork({ VITE_RPC_FALLBACK_URL: "https://rpc-provider.example/testnet" });
  assert.equal(n.rpcUrl, "https://enugu-rpc.assetchain.org");
  assert.equal(n.rpcFallbackUrl, "https://rpc-provider.example/testnet");
  assert.deepEqual(n.rpcUrls, [
    "https://enugu-rpc.assetchain.org",
    "https://rpc-provider.example/testnet",
  ]);
});

test("mainnet uses chain 42420 and USDT with decimals read on-chain", () => {
  const n = buildNetwork({ VITE_NETWORK: "mainnet", VITE_API_URL: "https://api.example", VITE_MARKET_MANAGER_ADDRESS: MANAGER });
  assert.equal(n.chainId, 42420);
  assert.equal(n.rpcUrl, "https://mainnet-rpc.assetchain.org");
  assert.equal(n.explorerUrl, "https://scan.assetchain.org");
  assert.equal(n.feeToken.symbol, "USDT");
  assert.equal(n.feeToken.address, "0x26E490d30e73c36800788DC6d6315946C4BbEa24");
  assert.equal(n.feeToken.decimals, null);
  assert.equal(n.feeToken.stablecoinIndex, 1);
  assert.equal(n.marketManagerAddress, MANAGER);
  assert.equal(n.siteUrl, "https://assetoracleapp.xyz");
  assert.equal(explorerTxUrl("0xabc", n), "https://scan.assetchain.org/tx/0xabc");
});

test("a mainnet build without its own API URL or manager is refused (never falls back to testnet)", () => {
  const errors = networkBuildErrors({ VITE_NETWORK: "mainnet" });
  assert.equal(errors.length, 2);
  assert.match(errors.join(" "), /VITE_API_URL/);
  assert.match(errors.join(" "), /VITE_MARKET_MANAGER_ADDRESS/);
  assert.equal(buildNetwork({ VITE_NETWORK: "mainnet" }).apiBaseUrl, null);
  assert.deepEqual(networkBuildErrors({ VITE_NETWORK: "mainnet", VITE_API_URL: "https://api.example", VITE_MARKET_MANAGER_ADDRESS: MANAGER }), []);
});

test("fee-token startup verification fails over to the configured secondary RPC", async () => {
  const mainnet = buildNetwork({
    VITE_NETWORK: "mainnet",
    VITE_API_URL: "https://api.example",
    VITE_MARKET_MANAGER_ADDRESS: MANAGER,
    VITE_RPC_FALLBACK_URL: "https://rpc-provider.example/mainnet",
  });
  const calls: string[] = [];
  const fakeFetch = (async (url: string, init: { body: string }) => {
    const { method } = JSON.parse(init.body) as { method: string };
    calls.push(url + ":" + method);
    if (url === mainnet.rpcUrl) {
      return { ok: false, status: 429, json: async () => ({}) };
    }
    const result = method === "eth_chainId" ? "0xa5b4" : "0x" + (18).toString(16).padStart(64, "0");
    return { ok: true, status: 200, json: async () => ({ result }) };
  }) as unknown as typeof fetch;
  assert.equal(await ensureFeeTokenDecimals(fakeFetch, mainnet), 18);
  assert.deepEqual(calls, [
    mainnet.rpcUrl + ":eth_chainId",
    "https://rpc-provider.example/mainnet:eth_chainId",
    mainnet.rpcUrl + ":eth_chainId",
    "https://rpc-provider.example/mainnet:eth_chainId",
    mainnet.rpcUrl + ":eth_call",
    "https://rpc-provider.example/mainnet:eth_call",
  ]);
});

test("fee quotes must match the network, token, address and decimals exactly", () => {
  const testnet = buildNetwork({});
  const quote = { network: "TESTNET", token: "USDC", tokenAddress: testnet.feeToken.address, tokenDecimals: 6, amountAtomic: "10000000" };
  assert.equal(isExpectedFeePayment(quote, testnet, 6), true);
  assert.equal(isExpectedFeePayment({ ...quote, amountAtomic: "1000000" }, testnet, 6), false);
  assert.equal(isExpectedFeePayment({ ...quote, token: "USDT" }, testnet, 6), false);

  const mainnet = buildNetwork({ VITE_NETWORK: "mainnet" });
  const usdt = { network: "MAINNET", token: "USDT", tokenAddress: mainnet.feeToken.address, tokenDecimals: 18, amountAtomic: wholeTokens(10n, 18).toString() };
  assert.equal(isExpectedFeePayment(usdt, mainnet, 18), true);
  assert.equal(isExpectedFeePayment({ ...usdt, network: "TESTNET" }, mainnet, 18), false);
  assert.equal(isExpectedFeePayment(usdt, mainnet, 6), false);
});

test("mainnet decimals are read from the chain and checked against the chain ID", async () => {
  const mainnet = buildNetwork({ VITE_NETWORK: "mainnet" });
  const calls: string[] = [];
  const fakeFetch = (async (_url: string, init: { body: string }) => {
    const { method } = JSON.parse(init.body) as { method: string };
    calls.push(method);
    const result = method === "eth_chainId" ? "0xa5b4" : "0x" + (18).toString(16).padStart(64, "0");
    return { ok: true, json: async () => ({ result }) };
  }) as unknown as typeof fetch;
  assert.equal(await ensureFeeTokenDecimals(fakeFetch, mainnet), 18);
  assert.deepEqual(calls, ["eth_chainId", "eth_call"]);

  const wrongChain = (async () => ({ ok: true, json: async () => ({ result: "0xa5b5" }) })) as unknown as typeof fetch;
  await assert.rejects(ensureFeeTokenDecimals(wrongChain, mainnet), /expected Asset Chain Mainnet/);
});
