import assert from "node:assert/strict";
import { test } from "node:test";
import {
  NETWORK,
  applyCustomChain,
  buildNetwork,
  ensureFeeTokenDecimals,
  explorerTxUrl,
  feeTokenDecimals,
  isExpectedFeePayment,
  networkBuildErrors,
  resolveNetworkName,
  wholeTokens,
} from "../src/config/network.ts";
import { PRODUCTION_CHAIN_REGISTRY } from "../src/config/productionChainRegistry.ts";

const MANAGER = "0x1111111111111111111111111111111111111111";

test("VITE_NETWORK defaults to testnet and rejects unknown values", () => {
  assert.equal(resolveNetworkName({}), "testnet");
  assert.equal(resolveNetworkName({ VITE_NETWORK: "MAINNET" }), "mainnet");
  assert.throws(() => resolveNetworkName({ VITE_NETWORK: "sepolia" }), /Unsupported VITE_NETWORK/);
});

test("default build targets Enugu but refuses to assume a market manager", () => {
  assert.equal(NETWORK.name, "testnet");
  const n = buildNetwork({});
  assert.equal(n.chainId, 42421);
  assert.equal(n.chainName, "Asset Chain Testnet");
  assert.equal(n.rpcUrl, "https://enugu-rpc.assetchain.org");
  assert.equal(n.explorerUrl, "https://scan-testnet.assetchain.org");
  assert.deepEqual(n.feeToken, {
    symbol: "USDC", address: "0x5f7277C83fDbB55D04aa86cef530fF606D8E5dEF", decimals: 6, stablecoinIndex: 0, claimable: true,
  });
  assert.equal(n.marketManagerAddress, null);
  assert.equal(n.proposalEscrowAddress, null);
  assert.equal(n.apiBaseUrl, "https://asset-oracle-testnet-backend.onrender.com");
  assert.equal(n.siteUrl, "https://testnet.assetoracleapp.xyz");
  assert.equal(feeTokenDecimals(), 6);
  assert.match(networkBuildErrors({}).join(" "), /VITE_TESTNET_MARKET_MANAGER_ADDRESS/);
});

test("testnet requires an explicit manager and never falls back when it is invalid", () => {
  const configured = buildNetwork({ VITE_TESTNET_MARKET_MANAGER_ADDRESS: MANAGER });
  assert.equal(configured.marketManagerAddress, MANAGER);
  assert.equal(configured.settlementFeeOnProfit, true);
  assert.equal(configured.chainId, 42421);
  assert.equal(configured.feeToken.address, "0x5f7277C83fDbB55D04aa86cef530fF606D8E5dEF");
  assert.equal(buildNetwork({ VITE_TESTNET_MARKET_MANAGER_ADDRESS: "invalid" }).marketManagerAddress, null);
  assert.match(networkBuildErrors({ VITE_TESTNET_MARKET_MANAGER_ADDRESS: "invalid" }).join(" "), /VITE_TESTNET_MARKET_MANAGER_ADDRESS/);
  assert.deepEqual(networkBuildErrors({ VITE_TESTNET_MARKET_MANAGER_ADDRESS: MANAGER }), []);
});

test("mainnet uses chain 42420, the registry manager and USDT with pinned decimals", () => {
  const n = buildNetwork({ VITE_NETWORK: "mainnet", VITE_API_URL: "https://api.example", VITE_MARKET_MANAGER_ADDRESS: MANAGER });
  assert.equal(n.chainId, 42420);
  assert.equal(n.rpcUrl, "https://mainnet-rpc.assetchain.org");
  assert.equal(n.explorerUrl, "https://scan.assetchain.org");
  assert.equal(n.feeToken.symbol, "USDT");
  assert.equal(n.feeToken.address, "0x26E490d30e73c36800788DC6d6315946C4BbEa24");
  // Pinned by the production chain registry; ensureFeeTokenDecimals still checks it on-chain.
  assert.equal(n.feeToken.decimals, 18);
  assert.equal(n.feeToken.stablecoinIndex, 1);
  assert.equal(n.marketManagerAddress, PRODUCTION_CHAIN_REGISTRY.asset.contracts.marketManager);
  assert.equal(n.siteUrl, "https://assetoracleapp.xyz");
  assert.equal(explorerTxUrl("0xabc", n), "https://scan.assetchain.org/tx/0xabc");
});

test("a mainnet build without its own API URL is refused (never falls back to testnet)", () => {
  // The mainnet manager comes from the production chain registry, so only the API URL is required.
  const errors = networkBuildErrors({ VITE_NETWORK: "mainnet" });
  assert.equal(errors.length, 1);
  assert.match(errors.join(" "), /VITE_API_URL/);
  assert.equal(buildNetwork({ VITE_NETWORK: "mainnet" }).apiBaseUrl, null);
  assert.deepEqual(networkBuildErrors({ VITE_NETWORK: "mainnet", VITE_API_URL: "https://api.example", VITE_MARKET_MANAGER_ADDRESS: MANAGER }), []);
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

const CUSTOM = {
  VITE_CUSTOM_CHAIN_ID: "8453",
  VITE_CUSTOM_CHAIN_NAME: "Example Chain",
  VITE_CUSTOM_CHAIN_RPC_URL: "https://rpc.example.org/",
  VITE_CUSTOM_CHAIN_EXPLORER_URL: "https://scan.example.org",
  VITE_CUSTOM_CHAIN_FEE_TOKEN_ADDRESS: "0x2222222222222222222222222222222222222222",
  VITE_CUSTOM_CHAIN_FEE_TOKEN_SYMBOL: "usdt",
  VITE_CUSTOM_CHAIN_SITE_URL: "https://example.assetoracleapp.xyz",
};

test("no VITE_CUSTOM_CHAIN_* variables keeps the Asset Chain builds unchanged", () => {
  const testnet = buildNetwork({});
  assert.equal(testnet.chainId, 42421);
  assert.equal(testnet.nativeSymbol, "RWA");
  assert.equal(testnet.brandName, "Asset Chain");
  assert.equal(testnet.customChain, false);
  assert.equal(buildNetwork({ VITE_NETWORK: "mainnet", VITE_API_URL: "https://api.example", VITE_MARKET_MANAGER_ADDRESS: MANAGER }).chainId, 42420);
  assert.equal(applyCustomChain(testnet, { VITE_API_URL: "https://x.example" }), testnet);
});

test("a complete custom chain swaps the chain and never carries Asset Chain contracts over", () => {
  const n = buildNetwork({ ...CUSTOM, VITE_API_URL: "https://api.example", VITE_MARKET_MANAGER_ADDRESS: MANAGER });
  assert.equal(n.name, "testnet");
  assert.equal(n.chainId, 8453);
  assert.equal(n.rpcUrl, "https://rpc.example.org");
  assert.equal(n.nativeSymbol, "ETH");
  assert.equal(n.brandName, "Example Chain");
  assert.equal(n.customChain, true);
  assert.deepEqual(n.feeToken, { symbol: "USDT", address: CUSTOM.VITE_CUSTOM_CHAIN_FEE_TOKEN_ADDRESS, decimals: null, stablecoinIndex: 1 });
  assert.equal(n.marketManagerAddress, MANAGER);
  assert.equal(n.proposalEscrowAddress, null);
  assert.equal(n.automationWalletAddress, null);
  assert.equal(n.siteUrl, "https://example.assetoracleapp.xyz");
  assert.deepEqual(networkBuildErrors({ ...CUSTOM, VITE_API_URL: "https://api.example", VITE_MARKET_MANAGER_ADDRESS: MANAGER }), []);
});

test("Base mainnet can be built as an isolated custom-chain deployment without changing Enugu testnet", () => {
  const baseEnv = {
    ...CUSTOM,
    VITE_NETWORK: "mainnet",
    VITE_CUSTOM_CHAIN_NAME: "Base",
    VITE_CUSTOM_CHAIN_RPC_URL: "https://mainnet.base.org",
    VITE_CUSTOM_CHAIN_EXPLORER_URL: "https://basescan.org",
    VITE_CUSTOM_CHAIN_SITE_URL: "https://base.assetoracleapp.xyz",
    VITE_API_URL: "https://base-api.example",
    VITE_MARKET_MANAGER_ADDRESS: MANAGER,
    VITE_PROPOSAL_ESCROW_ADDRESS: MANAGER,
    VITE_POSITION_EXCHANGE_ADDRESS: MANAGER,
    VITE_PARLAY_ADDRESS: MANAGER,
    VITE_RESULTS_ADDRESS: MANAGER,
  };
  const base = buildNetwork(baseEnv);
  assert.equal(base.name, "mainnet");
  assert.equal(base.isTestnet, false);
  assert.equal(base.chainId, 8453);
  assert.equal(base.chainName, "Base");
  assert.equal(base.rpcUrl, "https://mainnet.base.org");
  assert.equal(base.explorerUrl, "https://basescan.org");
  assert.equal(base.marketManagerAddress, MANAGER);
  assert.equal(base.positionExchangeAddress, MANAGER);
  assert.equal(base.parlayAddress, MANAGER);
  assert.equal(base.resultsAddress, MANAGER);
  assert.deepEqual(networkBuildErrors(baseEnv), []);

  const testnet = buildNetwork({ VITE_TESTNET_MARKET_MANAGER_ADDRESS: MANAGER });
  assert.equal(testnet.chainId, 42421);
  assert.equal(testnet.marketManagerAddress, MANAGER);
  assert.equal(testnet.feeToken.address, "0x5f7277C83fDbB55D04aa86cef530fF606D8E5dEF");
  assert.equal(testnet.proposalEscrowAddress, null);
});

test("a partial or unsafe custom chain fails the build", () => {
  const { VITE_CUSTOM_CHAIN_SITE_URL: _omit, ...partial } = CUSTOM;
  assert.match(networkBuildErrors(partial)[0], /incomplete; set VITE_CUSTOM_CHAIN_SITE_URL/);
  assert.match(networkBuildErrors({ ...CUSTOM, VITE_CUSTOM_CHAIN_ID: "42421" })[0], /Asset Chain ID/);
  assert.match(networkBuildErrors({ ...CUSTOM, VITE_CUSTOM_CHAIN_FEE_TOKEN_SYMBOL: "DAI" })[0], /USDC or USDT/);
  const errors = networkBuildErrors({ ...CUSTOM });
  assert.ok(errors.some((e) => /VITE_API_URL/.test(e)) && errors.some((e) => /VITE_MARKET_MANAGER_ADDRESS/.test(e)));
});
