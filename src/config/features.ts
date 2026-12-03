/**
 * Milestone 2 switches. Each feature is on for testnet and mainnet. To switch one off on a network, list it in that
 * site's build variable VITE_FEATURES_OFF (comma-separated, e.g. "walkthrough,freeGas").
 */
export type Feature = "settings" | "walkthrough" | "freeGas";
export const FEATURES: readonly Feature[] = ["settings", "walkthrough", "freeGas"];

function list(value: unknown): Set<string> {
  return new Set(String(value ?? "").split(",").map((item) => item.trim()).filter(Boolean));
}

/** Pure: whether a feature is on. */
export function featureOnFor(feature: Feature, off: unknown): boolean {
  return !list(off).has(feature);
}

export function featureOn(feature: Feature): boolean {
  const env = (import.meta as { env?: Record<string, unknown> }).env ?? {};
  return featureOnFor(feature, env.VITE_FEATURES_OFF);
}
