import { useEffect, useMemo, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { formatUnits } from "viem";
import { useWalletAccount } from "../data/queries";
import { useQuery } from "@tanstack/react-query";
import { useSignMessage } from "wagmi";
import { getWalletSession, getWatchlist } from "../markets/marketApi";
import { FEE_TOKEN_SYMBOL, MARKET_STATUS } from "../contracts/assetOracle";
import type { Page } from "./Nav";

/**
 * In-app notifications, with no setup: money waiting to be claimed, refunds, and results that are
 * in. Built from the wallet's own positions (the same data as Portfolio), so it needs no extra
 * server work. Items you have opened are remembered on this device.
 */

type Item = { key: string; title: string; detail: string; page: Page; marketId?: number };
const SEEN_KEY = "asset-oracle:notifications-seen";

function readSeen(): Set<string> {
  try { return new Set(JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]") as string[]); } catch { return new Set(); }
}

export default function NotificationBell({ address, onNavigate, onOpenMarket }: { address?: string; onNavigate: (page: Page) => void; onOpenMarket: (marketId: number) => void }) {
  const account = useWalletAccount(address, Boolean(address));
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<Set<string>>(readSeen);
  const wrapper = useRef<HTMLDivElement>(null);

  const { signMessageAsync } = useSignMessage();
  // Milestone 5: markets you follow. Read only when a wallet session already exists, so the bell never asks to sign.
  const watch = useQuery({
    queryKey: ["watchlist", address?.toLowerCase()],
    queryFn: () => getWatchlist(address!, (message) => signMessageAsync({ message }), { allowWithoutTap: true }),
    enabled: Boolean(address && getWalletSession(address)),
    refetchInterval: 120_000,
    retry: false,
  });
  const items = useMemo<Item[]>(() => {
    const data = account.data;
    const list: Item[] = [];
    for (const item of watch.data?.watchlist ?? []) {
      const id = Number(item.marketId);
      const closesIn = Date.parse(item.closesAt) - Date.now();
      if (item.outcome !== null) {
        const result = item.outcome === 1 ? "YES" : item.outcome === 2 ? "NO" : "refunded";
        list.push({ key: `watch-settled:${item.marketId}`, title: `Followed market settled: ${result}`, detail: item.question, page: "Markets", marketId: id });
      } else if (closesIn > 0 && closesIn <= 3_600_000) {
        list.push({ key: `watch-closing:${item.marketId}`, title: "Followed market closes within the hour", detail: `${item.question} · crowd ${Math.round(item.yesPercent)}% YES`, page: "Markets", marketId: id });
      } else if (item.followedAtYesPercent !== null && Math.abs(item.yesPercent - item.followedAtYesPercent) >= 10) {
        list.push({ key: `watch-odds:${item.marketId}:${Math.round(item.yesPercent)}`, title: `The crowd moved: ${Math.round(item.followedAtYesPercent)}% → ${Math.round(item.yesPercent)}% YES`, detail: item.question, page: "Markets", marketId: id });
      }
    }
    if (!data) return list;
    for (const position of data.claimable ?? []) {
      const amount = Number(formatUnits(BigInt(position.claimableAmount || "0"), position.tokenDecimals));
      const refund = position.status === MARKET_STATUS.REFUNDABLE || position.status === MARKET_STATUS.CANCELLED;
      list.push({
        key: `claim:${position.managerAddress ?? ""}:${position.marketId}`,
        title: refund ? "Refund ready" : "Winnings ready to claim",
        detail: `${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${FEE_TOKEN_SYMBOL} · #${position.marketId} ${position.question}`,
        page: "Claims",
      });
    }
    for (const position of data.positions ?? []) {
      if (position.status === MARKET_STATUS.DISPUTED) {
        list.push({ key: `result:${position.managerAddress ?? ""}:${position.marketId}`, title: "Result is in", detail: `#${position.marketId} ${position.question}. It becomes final after the dispute window.`, page: "Markets", marketId: position.marketId });
      } else if (position.status === MARKET_STATUS.ARBITRATION) {
        list.push({ key: `review:${position.managerAddress ?? ""}:${position.marketId}`, title: "Result under review", detail: `#${position.marketId} ${position.question}. Validators are checking a dispute.`, page: "Markets", marketId: position.marketId });
      }
    }
    return list;
  }, [account.data, watch.data]);

  const unseen = items.filter((item) => !seen.has(item.key)).length;

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!wrapper.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, [open]);

  if (!address) return null;

  function markAllSeen() {
    const next = new Set([...seen, ...items.map((item) => item.key)]);
    setSeen(next);
    try { window.localStorage.setItem(SEEN_KEY, JSON.stringify([...next].slice(-300))); } catch { /* ignore */ }
  }

  return (
    <div className="notification-bell" ref={wrapper}>
      <button type="button" className="notification-bell-button" aria-label={unseen ? `Notifications, ${unseen} new` : "Notifications"} aria-expanded={open}
        onClick={() => { setOpen((value) => !value); if (!open) markAllSeen(); }}>
        <Bell size={20} aria-hidden="true" />
        {unseen > 0 && <span className="notification-bell-badge" aria-hidden="true">{unseen > 9 ? "9+" : unseen}</span>}
      </button>
      {open && (
        <div className="notification-panel" role="dialog" aria-label="Notifications">
          <strong className="notification-panel-title">Notifications</strong>
          {items.length === 0
            ? <p className="notification-empty">Nothing new. Results and money to claim will show up here.</p>
            : <ul>
              {items.map((item) => (
                <li key={item.key}>
                  <button type="button" onClick={() => { setOpen(false); if (item.marketId) onOpenMarket(item.marketId); else onNavigate(item.page); }}>
                    <strong>{item.title}</strong>
                    <span>{item.detail}</span>
                  </button>
                </li>
              ))}
            </ul>}
        </div>
      )}
    </div>
  );
}
