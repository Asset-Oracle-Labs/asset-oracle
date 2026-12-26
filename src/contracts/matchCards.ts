/** AssetOracleMatchCards (owner, 26 Dec 2026): what the site calls. The address comes from the backend's card list. */
export const matchCardsAbi = [
  { type: "function", name: "placeSlip", stateMutability: "nonpayable", inputs: [
    { name: "cardId", type: "uint256" }, { name: "pickedMask", type: "uint128" }, { name: "yesPickMask", type: "uint128" }, { name: "stake", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "slipsOf", stateMutability: "view", inputs: [{ name: "cardId", type: "uint256" }], outputs: [{ type: "uint256[]" }] },
  { type: "function", name: "slips", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [
    { name: "owner", type: "address" }, { name: "pickedMask", type: "uint128" }, { name: "yesPickMask", type: "uint128" }, { name: "result", type: "uint8" },
    { name: "paid", type: "bool" }, { name: "cardId", type: "uint256" }, { name: "stake", type: "uint256" }, { name: "tradingFee", type: "uint256" }] },
  { type: "function", name: "payoutOf", stateMutability: "view", inputs: [{ name: "slipId", type: "uint256" }], outputs: [{ type: "uint256" }] },
] as const;
