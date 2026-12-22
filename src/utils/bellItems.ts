import type { Page } from "../components/Nav";
import type { WalletNotification } from "../markets/marketApi";
import { FEE_TOKEN_SYMBOL } from "../contracts/assetOracle";

/** `reason`: a line under the item saying why, shown for refunds (owner's request, 21 Dec 2026). */
export type BellItem = { key: string; title: string; detail: string; page: Page; marketId?: number; at?: string; reason?: string };

/** Why a market was refunded, in the words the bell shows under the refund. Matches the backend's refundReasons.ts. */
export const REFUND_REASON_TEXT: Record<NonNullable<WalletNotification["refundReason"]>, string> = {
  one_sided: "The market didn't get enough predictions on both sides, so there was nobody to win from.",
  invalid: "The validators couldn't confirm a YES or NO result.",
  cancelled: "The market was cancelled before it closed.",
  timed_out: "No final result came within 30 days of the market closing.",
};

const money = (amount: string | null) => amount === null ? "" : `${Number(amount).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${FEE_TOKEN_SYMBOL}`;

/** Pure: one server bell item as the words people see. */
export function feedItem(item: WalletNotification): BellItem {
  const market = item.question ? `${item.marketId ? `#${item.marketId} ` : ""}${item.question}` : item.marketId ? `Market #${item.marketId}` : "";
  const marketId = item.marketId ? Number(item.marketId) : undefined;
  switch (item.kind) {
    case "paid": return { key: item.key, title: `You won: ${money(item.amount)} paid to your wallet`, detail: market, page: "Portfolio", marketId, at: item.at };
    case "refunded": {
      const reason = item.refundReason ? REFUND_REASON_TEXT[item.refundReason] : undefined;
      return { key: item.key, title: `Refunded: ${money(item.amount)} back in your wallet`, detail: market, page: "Portfolio", marketId, at: item.at, ...(reason ? { reason } : {}) };
    }
    case "result": return { key: item.key, title: `Result in: ${item.outcome ?? ""}. Not your pick this time`, detail: market, page: "Markets", marketId, at: item.at };
    // Points are on My stats since 22 Dec 2026 (owner).
    default: return { key: item.key, title: `+${item.points ?? 0} points`, detail: `For ${item.pointsFor ?? "your activity"}`, page: "Stats", at: item.at };
  }
}
