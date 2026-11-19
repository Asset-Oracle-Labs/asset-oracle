/**
 * Six 4-hour windows of a day in Lagos time (UTC+1, no daylight saving), used to sort creators' and validators'
 * work by its deadline: 12–4am, 4–8am, 8am–12pm, 12–4pm, 4–8pm, 8pm–12am.
 */
export const LAGOS_OFFSET_MS = 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const SLOT_MS = 4 * 60 * 60_000;

export const SLOT_LABELS = ["12a–4a", "4a–8a", "8a–12p", "12p–4p", "4p–8p", "8p–12a"] as const;
export const SLOT_TITLES = ["12 am – 4 am", "4 am – 8 am", "8 am – 12 pm", "12 pm – 4 pm", "4 pm – 8 pm", "8 pm – 12 am"] as const;

export type SlotDay = "today" | "tomorrow" | "later";

/** Lagos day number (days since 1970-01-01 in Lagos time). */
function lagosDay(ms: number): number {
  return Math.floor((ms + LAGOS_OFFSET_MS) / DAY_MS);
}

/** Which 4-hour window (0–5) a time falls in, in Lagos time. */
export function slotOf(ms: number): number {
  const sinceMidnight = (((ms + LAGOS_OFFSET_MS) % DAY_MS) + DAY_MS) % DAY_MS;
  return Math.min(5, Math.floor(sinceMidnight / SLOT_MS));
}

export type Placement = { overdue: true } | { overdue: false; day: SlotDay; slot: number };

/** Where an item with this deadline belongs right now. Items without a valid deadline count as "later". */
export function placeDeadline(deadlineMs: number, now: number): Placement {
  if (!Number.isFinite(deadlineMs)) return { overdue: false, day: "later", slot: 0 };
  if (deadlineMs < now) return { overdue: true };
  const offset = lagosDay(deadlineMs) - lagosDay(now);
  const day: SlotDay = offset <= 0 ? "today" : offset === 1 ? "tomorrow" : "later";
  return { overdue: false, day, slot: slotOf(deadlineMs) };
}

export type SlotSummary<T> = {
  overdue: T[];
  /** counts[day][slot] for today and tomorrow. */
  counts: Record<"today" | "tomorrow", number[]>;
  later: number;
  /** Items in the chosen view (day, and slot when one is picked), soonest deadline first. */
  shown: T[];
};

/**
 * Groups items by deadline. `slot` null means the whole day. Overdue items are always returned separately,
 * soonest first, so nothing hides behind a button.
 */
export function groupBySlot<T>(items: T[], deadline: (item: T) => number, now: number, day: SlotDay, slot: number | null): SlotSummary<T> {
  const sorted = [...items].sort((a, b) => {
    const da = deadline(a), db = deadline(b);
    return (Number.isFinite(da) ? da : Infinity) - (Number.isFinite(db) ? db : Infinity);
  });
  const counts = { today: [0, 0, 0, 0, 0, 0], tomorrow: [0, 0, 0, 0, 0, 0] };
  let later = 0;
  const overdue: T[] = [];
  const shown: T[] = [];
  for (const item of sorted) {
    const place = placeDeadline(deadline(item), now);
    if (place.overdue) { overdue.push(item); continue; }
    if (place.day === "later") later++;
    else counts[place.day][place.slot]++;
    if (place.day === day && (day === "later" || slot === null || place.slot === slot)) shown.push(item);
  }
  return { overdue, counts, later, shown };
}

/** "Thu 20 Nov, 3:45 pm" in Lagos time. */
export function formatLagosDeadline(ms: number): string {
  if (!Number.isFinite(ms)) return "No deadline";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true,
  }).format(new Date(ms));
}
