import type { Address } from "viem";
import { NETWORK } from "../config/network";

/**
 * Mainnet (Markets V6) extras, owner's approval 7 Dec 2026: users trade positions with each other (cash out early,
 * limit orders) and rolling parlays. Both are null on testnet, so nothing here shows there.
 */
export const POSITION_EXCHANGE_ADDRESS: Address | null = NETWORK.positionExchangeAddress;
export const PARLAY_ADDRESS: Address | null = NETWORK.parlayAddress;
export const RESULTS_ADDRESS: Address | null = NETWORK.resultsAddress;

/** The Markets V6 calls the exchange needs: your position, and letting the exchange move it when you sell. */
export const marketManagerV6Abi = [
  {
    type: "function", name: "positions", stateMutability: "view",
    inputs: [{ name: "marketId", type: "uint256" }, { name: "user", type: "address" }],
    outputs: [{ name: "yes", type: "uint256" }, { name: "no", type: "uint256" }, { name: "claimed", type: "bool" }],
  },
  {
    type: "function", name: "positionOperator", stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }, { name: "operator", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function", name: "setPositionOperator", stateMutability: "nonpayable",
    inputs: [{ name: "operator", type: "address" }, { name: "approved", type: "bool" }],
    outputs: [],
  },
  {
    type: "function", name: "CREATOR_SHARE_OF_TRADING_FEE_BPS", stateMutability: "view",
    inputs: [], outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export const positionExchangeAbi = [
  { type: "function", name: "orderCount", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "feeBps", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "unit", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  {
    type: "function", name: "orders", stateMutability: "view", inputs: [{ name: "", type: "uint256" }],
    outputs: [
      { name: "maker", type: "address" }, { name: "marketId", type: "uint256" }, { name: "yesSide", type: "bool" },
      { name: "isSell", type: "bool" }, { name: "amount", type: "uint256" }, { name: "price", type: "uint256" },
      { name: "deposit", type: "uint256" },
    ],
  },
  {
    type: "function", name: "costOf", stateMutability: "view",
    inputs: [{ name: "amount", type: "uint256" }, { name: "price", type: "uint256" }], outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function", name: "placeSell", stateMutability: "nonpayable",
    inputs: [{ name: "marketId", type: "uint256" }, { name: "yesSide", type: "bool" }, { name: "amount", type: "uint256" }, { name: "price", type: "uint256" }],
    outputs: [{ name: "orderId", type: "uint256" }],
  },
  {
    type: "function", name: "placeBuy", stateMutability: "nonpayable",
    inputs: [{ name: "marketId", type: "uint256" }, { name: "yesSide", type: "bool" }, { name: "amount", type: "uint256" }, { name: "price", type: "uint256" }],
    outputs: [{ name: "orderId", type: "uint256" }],
  },
  { type: "function", name: "fillSell", stateMutability: "nonpayable", inputs: [{ name: "orderId", type: "uint256" }, { name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "fillBuy", stateMutability: "nonpayable", inputs: [{ name: "orderId", type: "uint256" }, { name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "cancel", stateMutability: "nonpayable", inputs: [{ name: "orderId", type: "uint256" }], outputs: [] },
] as const;

export const parlayAbi = [
  { type: "function", name: "parlayCount", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  {
    type: "function", name: "parlays", stateMutability: "view", inputs: [{ name: "", type: "uint256" }],
    outputs: [
      { name: "owner", type: "address" }, { name: "legCount", type: "uint8" }, { name: "current", type: "uint8" },
      { name: "done", type: "bool" }, { name: "amount", type: "uint256" }, { name: "payout", type: "uint256" },
    ],
  },
  {
    type: "function", name: "legsOf", stateMutability: "view", inputs: [{ name: "parlayId", type: "uint256" }],
    outputs: [{ name: "marketIds", type: "uint256[]" }, { name: "sides", type: "bool[]" }],
  },
  {
    type: "function", name: "create", stateMutability: "nonpayable",
    inputs: [{ name: "marketIds", type: "uint256[]" }, { name: "sides", type: "bool[]" }, { name: "stake", type: "uint256" }],
    outputs: [{ name: "parlayId", type: "uint256" }],
  },
  { type: "function", name: "withdraw", stateMutability: "nonpayable", inputs: [{ name: "parlayId", type: "uint256" }], outputs: [] },
] as const;
