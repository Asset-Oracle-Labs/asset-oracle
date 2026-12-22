/**
 * The Support admin wallet (REGIONAL_CREATOR_WALLET_ADDRESSES on the server) may look at markets but never stake,
 * buy, sell, cash out, place orders, build parlays, bet on Quick Rounds or make practice picks. The site hides or
 * disables those controls for it, and the server's stake check refuses it as well. Staking straight from a wallet
 * against the contracts is outside the site, so the contracts themselves don't know about this role.
 */
export const VIEW_ONLY_NOTE = "This is the Support admin wallet. It can look at markets but can't stake, trade or bet. Use a personal wallet to play.";

/** True for the Support admin wallet (the role keeps its old name REGIONAL_CREATOR). The owner is never view-only. */
export function isViewOnlyWalletRole(role: string | null | undefined, isOwner: boolean): boolean {
  return !isOwner && role === "REGIONAL_CREATOR";
}

/** Pages a team wallet may open besides its own workspace page: the Support admin wallet also browses Discover (it browsed
 * the Markets page until that was removed, 22 Dec 2026). */
export function workspaceExtraPages(role: string | null | undefined): readonly string[] {
  return role === "REGIONAL_CREATOR" ? ["Discover"] : [];
}
