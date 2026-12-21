/**
 * The stake panel's check that a market's manager is the current Asset Oracle contract (21 Dec 2026).
 *
 * Before this, a read that failed for a moment (a slow or busy Asset Chain RPC) counted the same as a wrong
 * contract, and the panel never checked again: Stake stayed greyed out with "Staking is temporarily unavailable"
 * until the page was reloaded. Now a failed read is "unreachable" and the panel tries again by itself, and only a
 * contract that really answers wrongly is "incompatible".
 */
export type ManagerCheck = "checking" | "compatible" | "incompatible" | "unreachable";

export type ManagerCheckResult = { result: Exclude<ManagerCheck, "checking">; verifyAddress: string | null };

const ZERO_ADDRESS = /^0x0{40}$/i;

/** True when the contract answered and refused (a revert, or no such function), not when the network failed. */
export function isContractAnswer(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 8; depth += 1) {
    const name = (current as { name?: unknown }).name;
    if (name === "ContractFunctionRevertedError" || name === "ContractFunctionZeroDataError") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/** Markets V5 and V6 have verify() and a getMarket() that returns marketType and evidenceHash. */
export async function checkManager(
  readVerify: () => Promise<string>,
  readMarket: () => Promise<unknown>,
): Promise<ManagerCheckResult> {
  let verifyAddress: string;
  try {
    verifyAddress = await readVerify();
  } catch (error) {
    return { result: isContractAnswer(error) ? "incompatible" : "unreachable", verifyAddress: null };
  }
  if (!verifyAddress || ZERO_ADDRESS.test(verifyAddress)) return { result: "incompatible", verifyAddress: null };
  let shape: unknown;
  try {
    shape = await readMarket();
  } catch (error) {
    return { result: isContractAnswer(error) ? "incompatible" : "unreachable", verifyAddress: null };
  }
  const compatible = Boolean(shape && typeof shape === "object" && "marketType" in shape && "evidenceHash" in shape);
  return { result: compatible ? "compatible" : "incompatible", verifyAddress: compatible ? verifyAddress : null };
}

/** Seconds before the next try after an unreachable check: 3, 6, 12, then every 20. */
export function managerRetryDelayMs(attempt: number): number {
  return Math.min(20_000, 3_000 * 2 ** Math.max(0, attempt));
}

/** What the stake panel says while the manager check isn't "compatible". */
export function managerCheckMessage(check: ManagerCheck, networkName: string): string {
  if (check === "checking") return "Checking the market contract…";
  if (check === "unreachable") return `Couldn't reach ${networkName} to check this market. Trying again by itself…`;
  if (check === "incompatible") return "Staking is blocked: this market's contract doesn't match the current Asset Oracle contract.";
  return "";
}
