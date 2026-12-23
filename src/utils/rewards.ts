/**
 * Pure helpers for the creator, ambassador and affiliate rewards (agreed by the founder on 21 Dec 2026). Only the
 * trading fee on stakes is shared; amounts come from the server in the token's smallest unit.
 */

export type ReferralState = "flagged" | "waiting" | "active" | "quiet";

export const REFERRAL_STATE_LABEL: Record<ReferralState, string> = {
  active: "Active",
  quiet: "Quiet for 7+ days",
  waiting: "Waiting for first predictions",
  flagged: "Flagged",
};

export const LEVEL_LABEL: Record<string, string> = { BRONZE: "Bronze", SILVER: "Silver", GOLD: "Gold" };

/** "20%" from 2000 basis points. */
export function percentOfBps(bps: number): string {
  return `${Math.round(bps / 100)}%`;
}

/** Token amount in its smallest unit as text, "1.25", trimmed to 2–6 decimals. Invalid input gives "0". */
export function formatTokenAmount(raw: string | bigint | null | undefined, decimals: number): string {
  let value: bigint;
  try { value = typeof raw === "bigint" ? raw : BigInt(String(raw ?? "0")); } catch { return "0"; }
  if (value < 0n) return "0";
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const fraction = (value % base).toString().padStart(decimals, "0").slice(0, 6).replace(/0+$/, "");
  const shown = fraction.length < 2 && fraction.length > 0 ? fraction.padEnd(2, "0") : fraction;
  return shown ? `${whole.toLocaleString("en-US")}.${shown}` : whole.toLocaleString("en-US");
}

/** Days from now until an ISO date, never below 0. */
export function daysUntil(iso: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  return Math.max(0, Math.ceil((Date.parse(iso) - now) / 86_400_000));
}

/** Progress toward a target, 0 to 100. */
export function progressPercent(value: number, target: number): number {
  if (!(target > 0)) return 0;
  return Math.max(0, Math.min(100, Math.round((value / target) * 100)));
}

/** Whether a posted week can be claimed now (24 hours after posting). A week with one earner has an empty proof. */
export function claimableNow(week: { status: string; claimableFrom: string | null }, now = Date.now()): boolean {
  return week.status === "POSTED" && week.claimableFrom !== null && Date.parse(week.claimableFrom) <= now;
}

/** The Lagos date "21 Dec 2026" of an ISO moment. */
export function lagosDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(Date.parse(iso) + 3_600_000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** The chains where the rewards pot reports this wallet as paused (frozen). Anything other than a plain true counts as not paused. */
export function pausedChainIds(reads: { chainId: number; frozen: unknown }[]): number[] {
  return reads.filter((read) => read.frozen === true).map((read) => read.chainId);
}

/** What the wallet's owner reads when rewards are paused on one or more chains, or null when nothing is paused. */
export function rewardsPausedText(chainNames: string[]): string | null {
  const names = [...new Set(chainNames.filter(Boolean))];
  if (names.length === 0) return null;
  const where = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `Rewards are paused for this wallet on ${where} while we look into it. Your earnings stay yours, and you can claim them as usual once the pause is lifted.`;
}
