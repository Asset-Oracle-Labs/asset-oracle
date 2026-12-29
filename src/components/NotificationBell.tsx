import { useEffect, useMemo, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useWalletAccount } from "../data/queries";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSignMessage } from "wagmi";
import { getAnnouncements, getWalletNotifications, getWalletSession, getWatchlist, markWalletNotificationsSeen, postAnnouncement, removeAnnouncement } from "../markets/marketApi";
import { usePublicWalletRole } from "../data/queries";
import { friendlyError } from "../utils/friendlyError";
import { feedItem, type BellItem as Item } from "../utils/bellItems";
import { combineSeen, markSeen, parseSeen, serverSeen, unseenCount, type SeenState } from "../utils/bellSeen";
import { MARKET_STATUS } from "../contracts/assetOracle";
import type { Page } from "./Nav";

/**
 * In-app notifications, with no setup. Payouts and refunds are sent automatically, so the bell says what already
 * happened (owner's request, 12 Dec 2026): a result came in, winnings or a refund were paid into the wallet, and points
 * earned. Also results under review and markets you follow. Items you have opened are remembered on this device.
 * A refund says why under it (21 Dec 2026). Tapping an item tied to a market opens that market.
 * Two tabs (22 Dec 2026): Trades, which is everything above, and Announcements, which the owner posts from here.
 * Announcements show to everyone, with or without a wallet.
 * Opening the bell clears its number (28 Dec 2026): everything in it then, and anything that comes in while it is open,
 * counts as seen, and stays seen after a reload and in other tabs on this device (see utils/bellSeen.ts).
 * The server keeps what each wallet has seen too (29 Dec 2026), so it also stays cleared in phone wallets' built-in
 * browsers that don't keep the site's saved data, and on the wallet's other devices.
 */

const SEEN_KEY = "asset-oracle:notifications-seen";
const SEEN_AT_KEY = "asset-oracle:notifications-seen-at";

function readSeen(): SeenState {
  try { return parseSeen(window.localStorage.getItem(SEEN_KEY), window.localStorage.getItem(SEEN_AT_KEY)); } catch { return parseSeen(null, null); }
}

export default function NotificationBell({ address, onNavigate, onOpenMarket }: { address?: string; onNavigate: (page: Page) => void; onOpenMarket: (marketId: number) => void }) {
  const account = useWalletAccount(address, Boolean(address));
  const [open, setOpen] = useState(false);
  const [deviceSeen, setSeen] = useState<SeenState>(readSeen);
  const queryClient = useQueryClient();
  const wrapper = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<"trades" | "announcements">("trades");
  const announcements = useQuery({ queryKey: ["announcements"], queryFn: getAnnouncements, refetchInterval: 300_000, retry: false });
  const announcementItems = announcements.data?.announcements ?? [];

  const { signMessageAsync } = useSignMessage();
  // Milestone 5: markets you follow. Read only when a wallet session already exists, so the bell never asks to sign.
  const watch = useQuery({
    queryKey: ["watchlist", address?.toLowerCase()],
    queryFn: () => getWatchlist(address!, (message) => signMessageAsync({ message }), { allowWithoutTap: true }),
    enabled: Boolean(address && getWalletSession(address)),
    refetchInterval: 120_000,
    retry: false,
  });
  const feed = useQuery({
    queryKey: ["notifications", address?.toLowerCase()],
    queryFn: () => getWalletNotifications(address!),
    enabled: Boolean(address),
    refetchInterval: 60_000,
    retry: false,
  });
  const items = useMemo<Item[]>(() => {
    const data = account.data;
    const list: Item[] = (feed.data?.items ?? []).map(feedItem);
    for (const item of watch.data?.watchlist ?? []) {
      const id = Number(item.marketId);
      const closesIn = Date.parse(item.closesAt) - Date.now();
      if (item.outcome !== null) {
        const result = item.outcome === 1 ? "YES" : item.outcome === 2 ? "NO" : "refunded";
        list.push({ key: `watch-settled:${item.marketId}`, title: `Followed market settled: ${result}`, detail: item.question, page: "Markets", marketId: id });
      } else if (closesIn > 0 && closesIn <= 3_600_000) {
        list.push({ key: `watch-closing:${item.marketId}`, title: "Followed market closes within the hour", detail: `${item.question} · crowd ${Math.round(item.yesPercent)}% YES`, page: "Markets", marketId: id });
      } else if (item.followedAtYesPercent !== null && Math.abs(item.yesPercent - item.followedAtYesPercent) >= 10) {
        // Keyed by 10-point step, so a market drifting a point or two doesn't come back as new each refresh.
        list.push({ key: `watch-odds:${item.marketId}:${Math.round(item.yesPercent / 10) * 10}`, title: `The crowd moved: ${Math.round(item.followedAtYesPercent)}% → ${Math.round(item.yesPercent)}% YES`, detail: item.question, page: "Markets", marketId: id });
      }
    }
    if (!data) return list;
    for (const position of data.positions ?? []) {
      if (position.status === MARKET_STATUS.DISPUTED) {
        list.push({ key: `result:${position.managerAddress ?? ""}:${position.marketId}`, title: "Result is in", detail: `#${position.marketId} ${position.question}. It becomes final after the dispute window.`, page: "Markets", marketId: position.marketId });
      } else if (position.status === MARKET_STATUS.ARBITRATION) {
        list.push({ key: `review:${position.managerAddress ?? ""}:${position.marketId}`, title: "Result under review", detail: `#${position.marketId} ${position.question}. Validators are checking a dispute.`, page: "Markets", marketId: position.marketId });
      }
    }
    return list;
  }, [account.data, watch.data, feed.data]);

  const seen = useMemo(() => combineSeen(deviceSeen, serverSeen(feed.data?.seen)), [deviceSeen, feed.data?.seen]);
  const announcementSeeables = useMemo(() => announcementItems.map((item) => ({ key: `announcement:${item.id}`, at: item.createdAt })), [announcementItems]);
  const tradeUnseen = unseenCount(items, seen);
  const announcementUnseen = unseenCount(announcementSeeables, seen);
  const unseen = tradeUnseen + announcementUnseen;

  function markAllSeen() {
    const inBell = [...items, ...announcementSeeables];
    const server = serverSeen(feed.data?.seen);
    setSeen((current) => {
      const next = markSeen(combineSeen(current, server), inBell, Date.now());
      try {
        window.localStorage.setItem(SEEN_KEY, JSON.stringify([...next.keys]));
        window.localStorage.setItem(SEEN_AT_KEY, String(next.at));
      } catch { /* ignore */ }
      return next;
    });
    if (address) {
      const wallet = address.toLowerCase();
      // Kept on the server too, for browsers that drop what the site saves on the device.
      void markWalletNotificationsSeen(address, inBell.map((item) => item.key)).then(({ seen: saved }) => {
        queryClient.setQueryData<Awaited<ReturnType<typeof getWalletNotifications>>>(["notifications", wallet], (data) => data ? { ...data, seen: saved } : data);
      }).catch(() => { /* this device's marks still hold */ });
    }
  }

  // While the bell is open, whatever arrives counts as seen too, so the number doesn't come back on close.
  useEffect(() => {
    if (open && unseen > 0) markAllSeen();
  }, [open, unseen]);

  // Opening the bell in another tab clears it here too.
  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === SEEN_KEY || event.key === SEEN_AT_KEY) setSeen(readSeen()); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!wrapper.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, [open]);

  if (!address && announcementItems.length === 0) return null;

  return (
    <div className="notification-bell" ref={wrapper}>
      <button type="button" className="notification-bell-button" aria-label={unseen ? `Notifications, ${unseen} new` : "Notifications"} aria-expanded={open}
        onClick={() => {
          if (!open) setTab(tradeUnseen === 0 && announcementUnseen > 0 ? "announcements" : address ? tab : "announcements");
          setOpen((value) => !value);
          if (!open) markAllSeen();
        }}>
        <Bell size={20} aria-hidden="true" />
        {unseen > 0 && <span className="notification-bell-badge" aria-hidden="true">{unseen > 9 ? "9+" : unseen}</span>}
      </button>
      {open && (
        <div className="notification-panel" role="dialog" aria-label="Notifications">
          <strong className="notification-panel-title">Notifications</strong>
          <div className="notification-tabs" role="tablist" aria-label="Notification type">
            {address && <button type="button" role="tab" aria-selected={tab === "trades"} className={tab === "trades" ? "is-active" : ""} onClick={() => setTab("trades")}>Trades{tradeUnseen ? ` (${tradeUnseen})` : ""}</button>}
            <button type="button" role="tab" aria-selected={tab === "announcements"} className={tab === "announcements" ? "is-active" : ""} onClick={() => setTab("announcements")}>Announcements{announcementUnseen ? ` (${announcementUnseen})` : ""}</button>
          </div>
          {tab === "trades" && address ? (items.length === 0
            ? <p className="notification-empty">Nothing new. Results, payouts, refunds and points will show up here.</p>
            : <ul>
              {items.map((item) => (
                <li key={item.key}>
                  <button type="button" onClick={() => { setOpen(false); if (item.marketId) onOpenMarket(item.marketId); else onNavigate(item.page); }}>
                    <strong>{item.title}</strong>
                    <span>{item.detail}</span>
                    {item.reason && <span className="notification-reason">{item.reason}</span>}
                  </button>
                </li>
              ))}
            </ul>) : (
            <AnnouncementList address={address} items={announcementItems} />
          )}
        </div>
      )}
    </div>
  );
}

/** The Announcements tab. The owner wallet also sees a short form to post one, and can take one down. */
function AnnouncementList({ address, items }: { address?: string; items: { id: number; title: string; body: string; createdAt: string }[] }) {
  const role = usePublicWalletRole(address, Boolean(address));
  const isOwner = Boolean(address && role.data?.isOwner);
  const { signMessageAsync } = useSignMessage();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const sign = (text: string) => signMessageAsync({ message: text });

  async function post() {
    if (!address) return;
    setBusy(true); setMessage(null);
    try {
      await postAnnouncement(address, title, body, sign);
      setTitle(""); setBody(""); setMessage("Posted. Everyone sees it in their bell.");
      await queryClient.invalidateQueries({ queryKey: ["announcements"] });
    } catch (error) { setMessage(friendlyError(error)); } finally { setBusy(false); }
  }
  async function remove(id: number) {
    if (!address) return;
    setBusy(true); setMessage(null);
    try {
      await removeAnnouncement(address, id, sign);
      await queryClient.invalidateQueries({ queryKey: ["announcements"] });
    } catch (error) { setMessage(friendlyError(error)); } finally { setBusy(false); }
  }

  return (
    <div className="notification-announcements">
      {items.length === 0
        ? <p className="notification-empty">No announcements yet. News from Asset Oracle will show up here.</p>
        : <ul>
          {items.map((item) => (
            <li key={item.id} className="notification-announcement">
              <strong>{item.title}</strong>
              {item.body && <span>{item.body}</span>}
              <span className="notification-reason">{new Date(item.createdAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              {isOwner && <button type="button" className="notification-announcement-remove" disabled={busy} onClick={() => void remove(item.id)}>Take down</button>}
            </li>
          ))}
        </ul>}
      {isOwner && (
        <form className="notification-announcement-form" onSubmit={(event) => { event.preventDefault(); void post(); }}>
          <label>Title<input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} disabled={busy} /></label>
          <label>Text<textarea value={body} maxLength={400} rows={3} onChange={(event) => setBody(event.target.value)} disabled={busy} /></label>
          <button type="submit" className="primary-button" disabled={busy || title.trim().length < 3}>Post to everyone</button>
        </form>
      )}
      {message && <p className="notification-empty" role="status">{message}</p>}
    </div>
  );
}
