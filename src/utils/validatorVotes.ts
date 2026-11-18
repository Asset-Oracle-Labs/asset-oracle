/**
 * Matching validator votes a market needs. The mainnet contract (version 4) needs 2 on every market;
 * the testnet contract settles automated markets (marketType 1) on 1. Disputes always need 2.
 */
export function votesNeeded(marketType: number, isArbitration: boolean, network: string): 1 | 2 {
  if (isArbitration || network === "mainnet") return 2;
  return marketType === 1 ? 1 : 2;
}

/** One line describing the vote rule of this network. */
export function votesRuleText(network: string): string {
  return network === "mainnet"
    ? "Every market and every dispute: 2 of 3"
    : "Automated markets: 1 vote · Manual markets and disputes: 2 of 3";
}
