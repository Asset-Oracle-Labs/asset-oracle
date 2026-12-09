import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseEvmChainCatalogue,
  resolveChainContractConfiguration,
  type FrontendEvmChain,
} from "../src/config/evmChainRegistry.ts";

const MANAGER = "0x1111111111111111111111111111111111111111" as const;
const TOKEN = "0x2222222222222222222222222222222222222222" as const;

function catalogue(overrides: Record<string, unknown> = {}) {
  return {
    defaultChainId: 56,
    chains: [{
      key: "bnb-smart-chain",
      chainId: 56,
      name: "BNB Smart Chain",
      environment: "mainnet",
      explorerUrl: "https://bscscan.com",
      nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
      confirmations: 15,
      contracts: { marketManager: MANAGER, verify: MANAGER, positionExchange: MANAGER },
      tokens: { USDT: { address: TOKEN, decimals: 18 } },
      enabled: true,
      default: true,
      ...overrides,
    }],
  };
}

test("parses backend public catalogue without exposing or requiring RPC URLs", () => {
  const result = parseEvmChainCatalogue(catalogue());
  assert.equal(result.defaultChainId, 56);
  assert.equal(result.chains[0].chainId, 56);
  assert.equal(result.chains[0].rpcUrls, undefined);
  assert.equal(result.chains[0].tokens.USDT.address, TOKEN);
});

test("resolves only the selected chain's explicit manager and token", () => {
  const chain = parseEvmChainCatalogue(catalogue()).chains[0];
  const config = resolveChainContractConfiguration(chain, "USDT");
  assert.equal(config?.marketManagerAddress, MANAGER);
  assert.equal(config?.feeToken.address, TOKEN);
  assert.equal(config?.feeToken.decimals, 18);
  assert.equal(config?.verifyAddress, MANAGER);
  assert.equal(config?.positionExchangeAddress, MANAGER);
});

test("missing chain, manager, or requested token fails closed", () => {
  const chain = parseEvmChainCatalogue(catalogue({ contracts: {}, tokens: {} })).chains[0];
  assert.equal(resolveChainContractConfiguration(undefined, "USDT"), null);
  assert.equal(resolveChainContractConfiguration(chain, "USDT"), null);
  const managerOnly = { ...chain, contracts: { marketManager: MANAGER } } as FrontendEvmChain;
  assert.equal(resolveChainContractConfiguration(managerOnly, "USDT"), null);
});

test("rejects duplicate IDs, disabled defaults and non-mainnet entries", () => {
  const base = catalogue();
  assert.throws(() => parseEvmChainCatalogue({
    defaultChainId: 56,
    chains: [...base.chains, { ...base.chains[0], key: "duplicate", chainId: 56 }],
  }), /unique/);
  assert.throws(() => parseEvmChainCatalogue({
    defaultChainId: 56,
    chains: [{ ...base.chains[0], enabled: false }],
  }), /defaultChainId/);
  assert.throws(() => parseEvmChainCatalogue({
    defaultChainId: 56,
    chains: [{ ...base.chains[0], environment: "testnet" }],
  }), /Only mainnet/);
});

test("rejects malformed contract and token addresses from the API", () => {
  assert.throws(() => parseEvmChainCatalogue(catalogue({ contracts: { marketManager: "0x1234" } })), /contract address/);
  assert.throws(() => parseEvmChainCatalogue(catalogue({ tokens: { USDT: { address: "bad", decimals: 18 } } })), /token address/);
});
