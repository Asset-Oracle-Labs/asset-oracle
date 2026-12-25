import { PRODUCTION_CHAINS, type ProductionChainDeployment, type ProductionChainKey } from "./productionChainRegistry";

/**
 * Which mainnet chains are open to the public (owner, 24 Dec 2026). Asset Chain launches first (target Q1 2027).
 * BNB Smart Chain and Base stay closed, even with their contracts deployed, until the owner says to release each one:
 * a wallet on a closed chain sees only the "coming soon" screen, on every page.
 *
 * To release a chain, change its `false` to `true` here and merge; the mainnet site picks it up on its next deploy.
 * Testnet and custom-chain builds ignore this list. (Only the list and plain helpers live here, with no build settings,
 * so the build's FAQ can read it; the per-wallet check is in chainGate.ts.)
 */
export const MAINNET_CHAIN_RELEASE: Readonly<Record<ProductionChainKey, boolean>> = {
  asset: true,
  bnb: false,
  base: false,
};

/** The released mainnet chains, in the registry's order (Asset Chain first). */
export function releasedProductionChains(
  release: Readonly<Record<ProductionChainKey, boolean>> = MAINNET_CHAIN_RELEASE,
): ProductionChainDeployment[] {
  return PRODUCTION_CHAINS.filter((chain) => release[chain.key]);
}

/** "Asset Chain", "Asset Chain or BNB Smart Chain", "Asset Chain, BNB Smart Chain or Base" (joiner "and" or "or"). */
export function chainNameList(names: readonly string[], joiner: "and" | "or" = "or"): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} ${joiner} ${names[names.length - 1]}`;
}

/** The released mainnet chains' names, joined ("Asset Chain" while only Asset Chain is open). */
export function releasedChainNames(
  joiner: "and" | "or" = "or",
  release: Readonly<Record<ProductionChainKey, boolean>> = MAINNET_CHAIN_RELEASE,
): string {
  return chainNameList(releasedProductionChains(release).map((chain) => chain.name), joiner);
}
