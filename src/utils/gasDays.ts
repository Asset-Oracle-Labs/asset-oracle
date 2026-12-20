/** Owner gas dashboard. Pure: how a wallet's remaining days read, and how urgent it is. */
export function gasDaysLabel(daysLeft: number | null): { text: string; tone: "ok" | "warn" | "bad" } {
  if (daysLeft === null) return { text: "Days left: measuring", tone: "ok" };
  if (daysLeft < 3) return { text: `About ${daysLeft} days left`, tone: "bad" };
  if (daysLeft < 7) return { text: `About ${daysLeft} days left`, tone: "warn" };
  return { text: `About ${daysLeft} days left`, tone: "ok" };
}
