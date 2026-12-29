/** A pick on a match card: one answer button, standing for a YES or NO on one contract question. */
export type CardPick = { rowKey: string; rowTitle: string; label: string; questionIndex: number; yes: boolean };

export const MAX_CARD_PICKS = 10;

/** The contract's weight for a slip with this many counted picks: 1, 2, 4, 8, 16, 32, then 64 for 7 to 10. */
export function cardWeight(picks: number): number {
  if (picks <= 0) return 0;
  return picks >= 7 ? 64 : 2 ** (picks - 1);
}

/**
 * Pure: the slip after pressing an answer. Pressing a chosen answer takes it off. Another answer in the same row (the
 * other side of a two-answer row, or another YES in the same answer group) replaces the old one, since both can't win.
 */
export function togglePick(picks: readonly CardPick[], pick: CardPick, groups: ReadonlyMap<number, number>): { picks: CardPick[]; error?: string } {
  if (picks.some((p) => p.questionIndex === pick.questionIndex && p.yes === pick.yes)) {
    return { picks: picks.filter((p) => !(p.questionIndex === pick.questionIndex && p.yes === pick.yes)) };
  }
  const group = groups.get(pick.questionIndex) ?? 0;
  const kept = picks.filter((p) => {
    if (p.questionIndex === pick.questionIndex) return false;
    if (pick.yes && p.yes && group > 0 && (groups.get(p.questionIndex) ?? 0) === group) return false;
    return true;
  });
  if (kept.length >= MAX_CARD_PICKS) return { picks: [...picks], error: `A slip takes up to ${MAX_CARD_PICKS} picks.` };
  return { picks: [...kept, pick] };
}

/** Pure: why the slip can't be placed, or null. */
export function pickProblem(picks: readonly CardPick[]): string | null {
  if (picks.length === 0) return "Pick at least one market.";
  if (picks.length > MAX_CARD_PICKS) return `A slip takes up to ${MAX_CARD_PICKS} picks.`;
  if (new Set(picks.map((p) => p.questionIndex)).size !== picks.length) return "One market is picked twice.";
  if (picks.some((p) => !Number.isInteger(p.questionIndex) || p.questionIndex < 0 || p.questionIndex > 127)) return "A pick is not on this card.";
  return null;
}

/** Pure: the contract's two masks for a slip (which questions, and which of them are YES picks). */
export function slipMasks(picks: readonly CardPick[]): { picked: bigint; yes: bigint } {
  let picked = 0n, yes = 0n;
  for (const pick of picks) {
    picked |= 1n << BigInt(pick.questionIndex);
    if (pick.yes) yes |= 1n << BigInt(pick.questionIndex);
  }
  return { picked, yes };
}

/** Pure: one sentence on what the picks do to the share of the pot. */
export function sampleShare(picks: number): string {
  if (picks <= 1) return "One pick: your share of the pot is in proportion to your stake.";
  return `${picks} picks: if they all win, your stake counts ${cardWeight(picks)} times when the pot is shared.`;
}

/**
 * Pure: a placed slip's picks in words, read back from the contract's masks and the card's rows. A question with no
 * button on the card (it shouldn't happen) still shows, as "Market n" with Yes or No.
 */
export function picksFromMasks(
  rows: ReadonlyArray<{ title: string; answers: ReadonlyArray<{ label: string; questionIndex: number; yes: boolean }> }>,
  pickedMask: bigint,
  yesMask: bigint,
): Array<{ market: string; pick: string }> {
  const picks: Array<{ market: string; pick: string }> = [];
  for (let index = 0; index < 128; index++) {
    const bit = 1n << BigInt(index);
    if ((pickedMask & bit) === 0n) continue;
    const yes = (yesMask & bit) !== 0n;
    const row = rows.find((r) => r.answers.some((a) => a.questionIndex === index && a.yes === yes));
    const answer = row?.answers.find((a) => a.questionIndex === index && a.yes === yes);
    picks.push(row && answer ? { market: row.title, pick: answer.label } : { market: `Market ${index + 1}`, pick: yes ? "Yes" : "No" });
  }
  return picks;
}

/**
 * A slip's own page (owner, 29 Dec 2026): /match-cards/slip/<card>/<slip>. A wallet's own browser can refuse to save the
 * slip picture, so the slip's panel offers this address to copy and open in a normal browser, where the picture is
 * drawn again from the card and the slip on chain. It holds only the card's number on our server and the slip's
 * number on chain, both public; no wallet address.
 */
export function slipLinkPath(cardKey: string, slipId: bigint | string): string {
  return `/match-cards/slip/${encodeURIComponent(cardKey)}/${slipId.toString()}`;
}

/** Pure: the card and slip numbers in a slip page's address, or null for any other address. */
export function parseSlipLink(pathname: string): { cardKey: string; slipId: bigint } | null {
  const match = /^\/match-cards\/slip\/([0-9]{1,18})\/([0-9]{1,30})\/?$/.exec(pathname);
  if (!match) return null;
  return { cardKey: match[1]!, slipId: BigInt(match[2]!) };
}

export type SlipOutcome = "Placed" | "Won" | "Lost" | "Refunded";

/**
 * Pure: what a slip came to (owner, 29 Dec 2026: show Won or Lost on ended cards, not Placed). The contract only
 * marks Won, Lost or Refunded on a slip when the card is tallied. A card refunded at close (fewer than two wallets),
 * after the 30-day timeout, or cancelled is never tallied, so its slips stay unmarked although every stake came
 * back: those read Refunded. On a settled card with no winner every stake comes back too, so those read Refunded.
 * cardStatus is the contract's Status (4 SETTLED, 5 REFUNDABLE, 6 CANCELLED); null while it is still loading.
 */
export function slipOutcome(slipResult: number, card: { status: number; noWinners: boolean } | null): SlipOutcome {
  if (card && (card.status === 5 || card.status === 6)) return "Refunded";
  if (card && card.status === 4 && card.noWinners) return "Refunded";
  return (["Placed", "Won", "Lost", "Refunded"] as const)[slipResult] ?? "Placed";
}
