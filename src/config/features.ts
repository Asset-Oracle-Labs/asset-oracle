import { NETWORK } from "./network";

/**
 * Milestone 2 switches. Each feature is on for mainnet and off for testnet. To try one on testnet, list it in the
 * build variable VITE_FEATURES (comma-separated, e.g. "settings,walkthrough"); to switch one off on mainnet, list it in
 * VITE_FEATURES_OFF.
 */
export type Feature = "settings" | "walkthrough" | "freeGas";
export const FEATURES: readonly Feature[] = ["settings", "walkthrough", "freeGas"];

function list(value: unknown): Set<string> {
  return new Set(String(value ?? "").split(",").map((item) => item.trim()).filter(Boolean));
}

/** Pure: whether a feature is on. */
export function featureOnFor(feature: Feature, isTestnet: boolean, on: unknown, off: unknown): boolean {
  if (list(off).has(feature)) return false;
  return isTestnet ? list(on).has(feature) : true;
}

export function featureOn(feature: Feature): boolean {
  const env = (import.meta as { env?: Record<string, unknown> }).env ?? {};
  return featureOnFor(feature, NETWORK.isTestnet, env.VITE_FEATURES, env.VITE_FEATURES_OFF);
}
