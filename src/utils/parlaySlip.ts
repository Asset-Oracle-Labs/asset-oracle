/**
 * Mainnet rolling parlays (Markets V6): 2 to 5 picks on markets that close one after another. The stake goes into the
 * first pick; each win rolls the whole payout into the next pick. Pure helpers plus a small saved slip.
 */

export type ParlayLeg = { marketId: string; question: string; closesAt: number; yesSide: boolean };

export const MIN_LEGS = 2;
export const MAX_LEGS = 5;
const STORAGE_KEY = "ao-parlay-slip";
export const PARLAY_SLIP_EVENT = "ao-parlay-slip-changed";

/** The picks in the order the contract needs: by close time. */
export function orderedLegs(legs: readonly ParlayLeg[]): ParlayLeg[] {
  return [...legs].sort((a, b) => a.closesAt - b.closesAt);
}

/** Adds a pick (or changes its side); a sixth pick is refused. */
export function addLeg(legs: readonly ParlayLeg[], leg: ParlayLeg): { legs: ParlayLeg[]; error?: string } {
  const others = legs.filter((item) => item.marketId !== leg.marketId);
  if (others.length >= MAX_LEGS) return { legs: [...legs], error: `A parlay has at most ${MAX_LEGS} picks.` };
  return { legs: orderedLegs([...others, leg]) };
}

export function removeLeg(legs: readonly ParlayLeg[], marketId: string): ParlayLeg[] {
  return legs.filter((item) => item.marketId !== marketId);
}

/** Why the slip cannot be placed yet, or null when it can. */
export function slipProblem(legs: readonly ParlayLeg[], nowMs: number): string | null {
  if (legs.length < MIN_LEGS) return `Add at least ${MIN_LEGS} picks.`;
  if (legs.length > MAX_LEGS) return `A parlay has at most ${MAX_LEGS} picks.`;
  const ordered = orderedLegs(legs);
  if (ordered.some((leg) => leg.closesAt <= nowMs)) return "One of the picks has closed. Remove it.";
  for (let i = 1; i < ordered.length; i++) {
    if (ordered[i].closesAt === ordered[i - 1].closesAt) return "Two picks close at the same time. Each pick must close after the one before.";
  }
  return null;
}

export function loadSlip(): ParlayLeg[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) as unknown : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((leg): leg is ParlayLeg => Boolean(leg) && typeof leg.marketId === "string" && typeof leg.question === "string"
      && typeof leg.closesAt === "number" && typeof leg.yesSide === "boolean").slice(0, MAX_LEGS);
  } catch {
    return [];
  }
}

export function saveSlip(legs: readonly ParlayLeg[]): void {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(legs)); } catch { /* storage off: the slip lives for this visit only */ }
  try { window.dispatchEvent(new CustomEvent(PARLAY_SLIP_EVENT)); } catch { /* no window */ }
}
