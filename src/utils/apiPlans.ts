/**
 * Developer API plan helpers for the Developers page (prices come from the server's /plans).
 */
export type PlanAccess = { historyDays: number | null; oddsDelayMinutes: number; indicatorDelayHours: number };
export type Plan = {
  name: string; label: string; monthlyPrice: number; dailyLimit: number; perMinute: number; maxKeysPerWallet: number;
  /** What the plan sees (history window and delays). */
  access?: PlanAccess;
  /** The exact total for each length (1, 3, 6, 12), from the server: shown and sent as is. */
  prices?: Record<string, { amount: string; amountAtomic: string | null }> | null;
};
/** The total for a plan and length: the server's figure when given, otherwise price × months. */
export function planTotal(plan: Plan, months: number, decimals: number | null): { amount: string; atomic: bigint | null } {
  const quoted = plan.prices?.[String(months)];
  if (quoted) return { amount: quoted.amount, atomic: quoted.amountAtomic ? BigInt(quoted.amountAtomic) : null };
  const whole = plan.monthlyPrice * months;
  return { amount: String(whole), atomic: decimals === null ? null : BigInt(whole) * 10n ** BigInt(decimals) };
}

/** One line on what a plan sees. */
export function accessLine(access: PlanAccess | undefined): string {
  if (!access) return "";
  const history = access.historyDays === null ? "Full history" : `${access.historyDays} days of history`;
  if (access.oddsDelayMinutes === 0 && access.indicatorDelayHours === 0) return `Live data · ${history}`;
  const parts: string[] = [];
  if (access.oddsDelayMinutes) parts.push(`crowd odds ${access.oddsDelayMinutes >= 60 ? `${access.oddsDelayMinutes / 60} hour` : `${access.oddsDelayMinutes} min`} behind`);
  if (access.indicatorDelayHours) parts.push(`indicators ${access.indicatorDelayHours} hours behind`);
  return `${history} · ${parts.join(", ")}`;
}

