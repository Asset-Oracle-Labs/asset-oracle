/** AssetOracleMatchCards (owner, 26 Dec 2026): what the site calls. The address comes from the backend's card list. */
export const matchCardsAbi = [
  { type: "function", name: "placeSlip", stateMutability: "nonpayable", inputs: [
    { name: "cardId", type: "uint256" }, { name: "pickedMask", type: "uint128" }, { name: "yesPickMask", type: "uint128" }, { name: "stake", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "slipsOf", stateMutability: "view", inputs: [{ name: "cardId", type: "uint256" }], outputs: [{ type: "uint256[]" }] },
  { type: "function", name: "slips", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [
    { name: "owner", type: "address" }, { name: "pickedMask", type: "uint128" }, { name: "yesPickMask", type: "uint128" }, { name: "result", type: "uint8" },
    { name: "paid", type: "bool" }, { name: "cardId", type: "uint256" }, { name: "stake", type: "uint256" }, { name: "tradingFee", type: "uint256" }] },
  { type: "function", name: "getCard", stateMutability: "view", inputs: [{ name: "cardId", type: "uint256" }], outputs: [{ type: "tuple", components: [
    { name: "creator", type: "address" }, { name: "token", type: "address" }, { name: "lockTime", type: "uint64" }, { name: "challengePeriod", type: "uint64" },
    { name: "status", type: "uint8" }, { name: "questionCount", type: "uint8" }, { name: "askCursor", type: "uint8" }, { name: "askedCount", type: "uint8" },
    { name: "finalCount", type: "uint8" }, { name: "noWinners", type: "bool" }, { name: "pickedMask", type: "uint128" }, { name: "yesMask", type: "uint128" },
    { name: "invalidMask", type: "uint128" }, { name: "minStake", type: "uint256" }, { name: "disputeBond", type: "uint256" }, { name: "totalStaked", type: "uint256" },
    { name: "heldTradingFee", type: "uint256" }, { name: "wallets", type: "uint256" }] }] },
  { type: "function", name: "TRADING_FEE_BPS", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "SETTLEMENT_FEE_BPS", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "payoutOf", stateMutability: "view", inputs: [{ name: "slipId", type: "uint256" }], outputs: [{ type: "uint256" }] },
] as const;
