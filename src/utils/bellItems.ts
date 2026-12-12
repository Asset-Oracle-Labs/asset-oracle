import type { Page } from "../components/Nav";
import type { WalletNotification } from "../markets/marketApi";
import { FEE_TOKEN_SYMBOL } from "../contracts/assetOracle";

export type BellItem = { key: string; title: string; detail: string; page: Page; marketId?: number; at?: string };

const money = (amount: string | null) => amount === null ? "" : `${Number(amount).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${FEE_TOKEN_SYMBOL}`;

/** Pure: one server bell item as the words people see. */
export function feedItem(item: WalletNotification): BellItem {
  const market = item.question ? `${item.marketId ? `#${item.marketId} ` : ""}${item.question}` : item.marketId ? `Market #${item.marketId}` : "";
  const marketId = item.marketId ? Number(item.marketId) : undefined;
  switch (item.kind) {
    case "paid": return { key: item.key, title: `You won: ${money(item.amount)} paid to your wallet`, detail: market, page: "Portfolio", marketId, at: item.at };
    case "refunded": return { key: item.key, title: `Refunded: ${money(item.amount)} back in your wallet`, detail: market, page: "Portfolio", marketId, at: item.at };
    case "result": return { key: item.key, title: `Result in: ${item.outcome ?? ""}. Not your pick this time`, detail: market, page: "Markets", marketId, at: item.at };
    default: return { key: item.key, title: `+${item.points ?? 0} points`, detail: `For ${item.pointsFor ?? "your activity"}`, page: "Portfolio", at: item.at };
  }
}
