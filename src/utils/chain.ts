
import { ASSET_CHAIN_ID } from "../config/assetChain";
import { SWITCHABLE_CHAINS } from "../config/switchableChains";
export { ASSET_CHAIN_ID };

export function normalizeChainId(
  chainId: string | number | undefined,
): string | null {
  if (chainId === undefined) {
    return null;
  }

  if (typeof chainId === "number") {
    return `0x${chainId.toString(16)}`;
  }

  const normalized = chainId.toLowerCase();

  if (normalized.startsWith("0x")) {
    return normalized;
  }

  const decimal = Number(normalized);

  if (Number.isFinite(decimal) && decimal >= 0) {
    return `0x${decimal.toString(16)}`;
  }

  return normalized;
}

/**
 * True when the wallet is on a chain this build runs on: the Enugu testnet (or a custom chain) on testnet builds,
 * and Asset Chain, BNB Smart Chain or Base on mainnet, where the whole site follows the wallet's chain.
 */
export function isConfiguredChain(chainId: string | null, allowedChainIds: readonly number[] = SWITCHABLE_CHAINS.map((chain) => chain.id)): boolean {
  if (chainId === null) {
    return false;
  }

  const normalized = normalizeChainId(chainId);
  return allowedChainIds.some((id) => normalized === `0x${id.toString(16)}`);
}

/** The wallet's chain as a number, or null when it is unknown. */
export function chainIdNumber(chainId: string | null | undefined): number | null {
  if (chainId === null || chainId === undefined) return null;
  const value = chainId.toLowerCase().startsWith("0x") ? Number.parseInt(chainId, 16) : Number(chainId);
  return Number.isFinite(value) ? value : null;
}

export function displayChainId(
  chainId: string | null | undefined,
): string {
  if (chainId === null || chainId === undefined) {
    return "Unknown";
  }

  try {
    if (chainId.toLowerCase().startsWith("0x")) {
      return `${Number.parseInt(chainId, 16)} (${chainId})`;
    }

    return `${Number(chainId)} (${chainId})`;
  } catch {
    return chainId;
  }
}
