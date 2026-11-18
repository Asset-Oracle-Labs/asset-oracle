import type { Address } from "viem";
import { ASSET_CHAIN_RPC_URL } from "../config/env";
import { NETWORK, feeTokenDecimals } from "../config/network";

/** Chain this build targets: Enugu testnet (42421) or Asset Chain mainnet (42420), from VITE_NETWORK. */
export const CONFIGURED_CHAIN_ID = NETWORK.chainId;
export const CONFIGURED_RPC_URL = ASSET_CHAIN_RPC_URL;
export const EXPLORER_URL = NETWORK.explorerUrl;
export const NETWORK_LABEL = NETWORK.label;

/**
 * The only stake/fee token for this network: test USDC on Enugu, USDT on mainnet.
 * Contract deployment and the UI independently verify code and decimals on-chain.
 */
export const FEE_TOKEN_ADDRESS = NETWORK.feeToken.address;
export const FEE_TOKEN_SYMBOL = NETWORK.feeToken.symbol;
/** AssetOracleMarketManager.Stablecoin enum value for FEE_TOKEN (USDC = 0, USDT = 1). */
export const FEE_TOKEN_STABLECOIN_INDEX = NETWORK.feeToken.stablecoinIndex;
export { feeTokenDecimals };

/**
 * Canonical Asset Oracle manager implementing the 2-of-3 human-validator flow.
 * Testnet: pinned Enugu deployment. Mainnet: VITE_MARKET_MANAGER_ADDRESS (required at build time).
 */
export const CURRENT_ASSET_ORACLE_MARKET_MANAGER_ADDRESS =
  (NETWORK.marketManagerAddress ?? "") as Address;

export const assetOracleMarketManagerAddress: Address =
  CURRENT_ASSET_ORACLE_MARKET_MANAGER_ADDRESS;

export const isAssetOracleContractConfigured = Boolean(CURRENT_ASSET_ORACLE_MARKET_MANAGER_ADDRESS);

export const assetOracleMarketManagerAbi = [
  {
    type: "function",
    name: "owner",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "hasRole",
    stateMutability: "view",
    inputs: [{ name: "role", type: "bytes32" }, { name: "account", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "AUTOMATED_MARKET_CREATOR_ROLE",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "DISPUTE_RESOLUTION_TIMEOUT",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint64" }],
  },
  {
    type: "function",
    name: "disputeConsensusReached",
    stateMutability: "view",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "validatorRosterConfigured",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bool" }],
  },
  // Version 3 reads and owner actions.
  { type: "function", name: "paused", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "bool" }] },
  { type: "function", name: "marketSettlementFeeBps", stateMutability: "view", inputs: [{ name: "marketId", type: "uint256" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "setPaused", stateMutability: "nonpayable", inputs: [{ name: "paused_", type: "bool" }], outputs: [] },
  { type: "function", name: "pendingOwner", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "address" }] },
  { type: "function", name: "acceptOwnership", stateMutability: "nonpayable", inputs: [], outputs: [] },
  { type: "function", name: "marketDisputeBond", stateMutability: "view", inputs: [{ name: "marketId", type: "uint256" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "withdrawable", stateMutability: "view", inputs: [{ name: "account", type: "address" }, { name: "token", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "withdraw", stateMutability: "nonpayable", inputs: [{ name: "token", type: "address" }], outputs: [] },
  {
    type: "function",
    name: "isValidator",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "hasVoted",
    stateMutability: "view",
    inputs: [{ name: "marketId", type: "uint256" }, { name: "validator", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "voteCountByKey",
    stateMutability: "view",
    inputs: [{ name: "marketId", type: "uint256" }, { name: "voteKey", type: "bytes32" }],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "hasVotedOnDispute",
    stateMutability: "view",
    inputs: [{ name: "marketId", type: "uint256" }, { name: "validator", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "disputeVoteCountByKey",
    stateMutability: "view",
    inputs: [{ name: "marketId", type: "uint256" }, { name: "voteKey", type: "bytes32" }],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "marketCount",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "participantCountByMarket",
    stateMutability: "view",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "getMarket",
    stateMutability: "view",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [
      {
        name: "market",
        type: "tuple",
        components: [
          { name: "id", type: "uint256" },
          { name: "creator", type: "address" },
          { name: "marketType", type: "uint8" },
          { name: "stablecoin", type: "uint8" },
          { name: "question", type: "string" },
          { name: "resolutionRules", type: "string" },
          { name: "evidenceSource", type: "string" },
          { name: "closeTime", type: "uint64" },
          { name: "challengePeriod", type: "uint64" },
          { name: "resolvedAt", type: "uint64" },
          { name: "totalYes", type: "uint256" },
          { name: "totalNo", type: "uint256" },
          { name: "totalStaked", type: "uint256" },
          { name: "outcome", type: "uint8" },
          { name: "status", type: "uint8" },
          { name: "evidenceHash", type: "bytes32" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "positions",
    stateMutability: "view",
    inputs: [
      { name: "", type: "uint256" },
      { name: "", type: "address" },
    ],
    outputs: [
      { name: "yes", type: "uint256" },
      { name: "no", type: "uint256" },
      { name: "claimed", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "stablecoins",
    stateMutability: "view",
    inputs: [{ name: "", type: "uint8" }],
    outputs: [
      { name: "token", type: "address" },
      { name: "decimals", type: "uint8" },
      { name: "enabled", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "createAutomatedMarket",
    stateMutability: "nonpayable",
    inputs: [
      { name: "stablecoin", type: "uint8" },
      { name: "question", type: "string" },
      { name: "resolutionRules", type: "string" },
      { name: "evidenceSource", type: "string" },
      { name: "closeTime", type: "uint64" },
      { name: "challengePeriod", type: "uint64" },
    ],
    outputs: [{ name: "marketId", type: "uint256" }],
  },
  {
    type: "function",
    name: "createMarket",
    stateMutability: "nonpayable",
    inputs: [
      { name: "stablecoin", type: "uint8" },
      { name: "question", type: "string" },
      { name: "resolutionRules", type: "string" },
      { name: "evidenceSource", type: "string" },
      { name: "closeTime", type: "uint64" },
      { name: "challengePeriod", type: "uint64" },
    ],
    outputs: [{ name: "marketId", type: "uint256" }],
  },
  {
    type: "function",
    name: "stake",
    stateMutability: "nonpayable",
    inputs: [
      { name: "marketId", type: "uint256" },
      { name: "yesSide", type: "bool" },
      { name: "grossAmount", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "closeMarket",
    stateMutability: "nonpayable",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "resolveMarket",
    stateMutability: "nonpayable",
    inputs: [
      { name: "marketId", type: "uint256" },
      { name: "outcome", type: "uint8" },
      { name: "evidenceHash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "disputeResolution",
    stateMutability: "nonpayable",
    inputs: [
      { name: "marketId", type: "uint256" },
      { name: "evidenceHash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "resolveDispute",
    stateMutability: "nonpayable",
    inputs: [
      { name: "marketId", type: "uint256" },
      { name: "outcome", type: "uint8" },
      { name: "evidenceHash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "refundDisputedTimeout",
    stateMutability: "nonpayable",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "refundTimedOutMarket",
    stateMutability: "nonpayable",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "finalizeMarket",
    stateMutability: "nonpayable",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "claim",
    stateMutability: "nonpayable",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "refundCancelled",
    stateMutability: "nonpayable",
    inputs: [{ name: "marketId", type: "uint256" }],
    outputs: [],
  },
] as const;

export const feeTokenAbi = [
  {
    type: "function",
    name: "name",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
  {
    type: "function",
    name: "symbol",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
  {
    type: "function",
    name: "mint",
    stateMutability: "nonpayable",
    inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "allowance",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "value", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
] as const;

export const MARKET_STATUS = {
  OPEN: 0,
  CLOSED: 1,
  DISPUTED: 2,
  SETTLED: 3,
  REFUNDABLE: 4,
  CANCELLED: 5,
  ARBITRATION: 6,
} as const;

export const MARKET_OUTCOME = {
  UNRESOLVED: 0,
  YES: 1,
  NO: 2,
  INVALID: 3,
} as const;
