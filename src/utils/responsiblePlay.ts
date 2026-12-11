/** Responsible play helpers. Pure. */

/** "24 hours", "7 days", "6 months", "1 year", "5 years". */
export function breakLengthLabel(days: number): string {
  if (days === 1) return "24 hours";
  if (days < 60) return `${days} days`;
  if (days < 300) return `${Math.round(days / 30.4)} months`;
  const years = Math.round(days / 365);
  return years === 1 ? "1 year" : `${years} years`;
}

export const RISK_NOTICE_KEY = "ao-risk-notice-v1";

/** Whether this browser has accepted the age and risk notice. Storage errors count as not yet. */
export function riskNoticeAccepted(storage: Pick<Storage, "getItem"> | null): boolean {
  try { return storage?.getItem(RISK_NOTICE_KEY) === "yes"; } catch { return false; }
}
