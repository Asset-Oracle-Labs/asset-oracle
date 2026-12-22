/** Sent by the market page's pinned YES and NO buttons; the stake form for that market listens and picks the side. */
export const PICK_SIDE_EVENT = "asset-oracle:pick-side";

export type PickSideDetail = { marketId: string; side: "yes" | "no" };
