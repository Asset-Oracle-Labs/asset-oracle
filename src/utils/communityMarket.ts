/** Community markets: proposed by people, decided by validators or carrying the proposer's picture. Pure helpers. */
import { isUploadedImage } from "./proposalImage";

export type CommunityMarket = {
  question: string;
  closesAt?: string;
  origin?: string | null;
  resolutionRule?: { sourceId?: unknown; query?: unknown } | null;
};

/** The picture a proposer attached, when it is a safe small PNG, JPEG or WebP. */
export function proposerPicture(market: CommunityMarket): string | null {
  const image = (market.resolutionRule?.query as { image?: unknown } | null | undefined)?.image;
  return isUploadedImage(image) ? image : null;
}

/**
 * A market the community proposed: not made by the platform, and it carries a picture, or it is decided by validators rather than a data feed
 * (owner, 13 Dec 2026: "the community card should be one of the most beautiful cards").
 */
export function isCommunityMarket(market: CommunityMarket): boolean {
  // Markets the platform made itself are never Community, even with a picture (owner, 22 Dec 2026: the Franklin BENJI
  // fund market, an automated RWA market, showed under Community and belongs under RWA > Yield).
  if (String(market.origin ?? "").toUpperCase() === "AUTOMATED") return false;
  if (proposerPicture(market)) return true;
  const source = String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
  return source === "human-validation";
}
