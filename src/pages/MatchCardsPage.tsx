import "./matchCards.css";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { parseUnits, type Address } from "viem";
import { useAccount, useChainId, useReadContract, useReadContracts, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { API_BASE_URL } from "../config/env";
import { NETWORK } from "../config/network";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { FEE_TOKEN_SYMBOL, feeTokenAbi } from "../contracts/assetOracle";
import { matchCardsAbi } from "../contracts/matchCards";
import { formatPrice } from "../utils/orderBook";
import { friendlyError } from "../utils/friendlyError";
import { insufficientFundsMessage } from "../utils/funds";
import { useViewOnlyWallet } from "../ui/viewOnlyWallet";
import { cardWeight, pickProblem, togglePick, slipMasks, sampleShare, type CardPick } from "../utils/matchCardSlip";

/**
 * Match cards (owner, 26 Dec 2026): one card per game with every market in tabs. Picks on one card share one stake.
 * If any pick loses, the slip loses. Winners share the losing stakes (less 10%), each in proportion to stake times
 * a weight that doubles with every extra pick (1, 2, 4 … 64). If nobody wins, every stake comes back.
 */
export type CardAnswer = { label: string; questionIndex: number; yes: boolean };
export type CardRow = { key: string; tab: string; title: string; line: number | null; answers: CardAnswer[] };
export type MatchCardSummary = {
  id: string; cardId: string | null; contract: string; chainId: number; sport: string; title: string; lockTime: string; status: string;
  questionCount: number; tabs: string[]; rows: CardRow[];
};
type CardList = { enabled: boolean; contract?: string; chainId?: number; cards: MatchCardSummary[] };
type CardDetail = MatchCardSummary & { questions: Array<{ index: number; text: string; group: number; suggested: string | null; verifyQuestionId: string | null }> };

const SPORT_NAMES: Record<string, string> = {
  football: "Football", "highlightly-soccer": "Football", nba: "NBA", ncaab: "College hoops", nfl: "NFL", nhl: "NHL",
  tennis: "Tennis", rugby: "Rugby", cricket: "Cricket", ufc: "UFC", f1: "Formula 1",
};

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`The server answered ${response.status}.`);
  return response.json() as Promise<T>;
}

function lockText(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function MatchCardsPage() {
  const list = useQuery({ queryKey: ["match-cards", "open"], queryFn: () => getJson<CardList>("/api/match-cards?status=open"), refetchInterval: 60_000 });
  const [sport, setSport] = useState<string>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const cards = list.data?.cards ?? [];
  const sports = useMemo(() => [...new Set(cards.map((card) => SPORT_NAMES[card.sport] ?? card.sport))], [cards]);
  const shown = cards.filter((card) => sport === "all" || (SPORT_NAMES[card.sport] ?? card.sport) === sport);
  const open = cards.find((card) => card.id === openId) ?? null;

  if (list.isLoading) return <section className="match-cards page-section"><h1>Match cards</h1><p role="status">Loading cards…</p></section>;
  if (list.isError) return <section className="match-cards page-section"><h1>Match cards</h1><p>Cards could not be loaded. <button className="secondary-button" type="button" onClick={() => void list.refetch()}>Retry</button></p></section>;
  if (!list.data?.enabled) return <section className="match-cards page-section"><h1>Match cards</h1><p>Match cards are coming soon on {NETWORK.label}.</p></section>;
  if (open) return <MatchCardView card={open} onBack={() => setOpenId(null)} />;

  return (
    <section className="match-cards page-section">
      <header className="section-heading">
        <div>
          <span className="eyebrow">ONE STAKE · EVERY MARKET</span>
          <h1>Match cards</h1>
          <p>Pick as many markets as you like on one game, up to 10, with one stake. Every pick must win. Winners share the pot, and each extra pick doubles your share.</p>
        </div>
      </header>
      <div className="mc-chips" role="tablist" aria-label="Sports">
        {["all", ...sports].map((name) => (
          <button key={name} type="button" role="tab" aria-selected={sport === name} className={sport === name ? "mc-chip active" : "mc-chip"} onClick={() => setSport(name)}>
            {name === "all" ? "All" : name}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="mc-empty">No cards are open right now. New ones open a few hours before kickoff.</p>}
      <ul className="mc-list">
        {shown.map((card) => (
          <li key={card.id}>
            <button type="button" className="mc-list-item" onClick={() => setOpenId(card.id)}>
              <span className="mc-sport">{SPORT_NAMES[card.sport] ?? card.sport}</span>
              <strong>{card.title}</strong>
              <span className="mc-meta">{card.questionCount} markets · closes {lockText(card.lockTime)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MatchCardView({ card, onBack }: { card: MatchCardSummary; onBack: () => void }) {
  const [tab, setTab] = useState(card.tabs[0] ?? "");
  const [picks, setPicks] = useState<CardPick[]>([]);
  const [note, setNote] = useState("");
  const detail = useQuery({ queryKey: ["match-card", card.id], queryFn: () => getJson<CardDetail>(`/api/match-cards/${card.id}`), staleTime: 60_000 });
  const groups = useMemo(() => new Map((detail.data?.questions ?? []).map((q) => [q.index, q.group])), [detail.data]);
  const rows = card.rows.filter((row) => row.tab === tab);
  const closed = Date.parse(card.lockTime) <= Date.now();

  function choose(row: CardRow, answer: CardAnswer) {
    const result = togglePick(picks, { rowKey: row.key, rowTitle: row.title, label: answer.label, questionIndex: answer.questionIndex, yes: answer.yes }, groups);
    setNote(result.error ?? "");
    if (!result.error) setPicks(result.picks);
  }

  return (
    <section className="match-cards page-section">
      <button type="button" className="secondary-button mc-back" onClick={onBack}>← All cards</button>
      <header className="mc-card-head">
        <span className="mc-sport">{SPORT_NAMES[card.sport] ?? card.sport}</span>
        <h1>{card.title}</h1>
        <p className="mc-meta">{card.questionCount} markets · closes {lockText(card.lockTime)}</p>
      </header>
      <div className="mc-tabs" role="tablist" aria-label="Market groups">
        {card.tabs.map((name) => (
          <button key={name} type="button" role="tab" aria-selected={tab === name} className={tab === name ? "mc-tab active" : "mc-tab"} onClick={() => setTab(name)}>{name}</button>
        ))}
      </div>
      <div className="mc-rows">
        {rows.map((row) => (
          <div key={row.key} className="mc-row">
            <h3>{row.title}</h3>
            <div className="mc-answers" data-count={row.answers.length}>
              {row.answers.map((answer) => {
                const chosen = picks.some((p) => p.questionIndex === answer.questionIndex && p.yes === answer.yes);
                return (
                  <button key={`${answer.questionIndex}-${answer.yes}`} type="button" className={chosen ? "mc-answer chosen" : "mc-answer"} aria-pressed={chosen} disabled={closed} onClick={() => choose(row, answer)}>
                    {answer.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {note && <p className="trade-message" role="status">{note}</p>}
      <MatchCardSlip card={card} picks={picks} onRemove={(index) => setPicks(picks.filter((_, i) => i !== index))} onPlaced={() => setPicks([])} />
      <MySlips card={card} />
    </section>
  );
}

function MatchCardSlip({ card, picks, onRemove, onPlaced }: { card: MatchCardSummary; picks: CardPick[]; onRemove: (index: number) => void; onPlaced: () => void }) {
  const transaction = useSelectedTransactionContext();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const viewOnly = useViewOnlyWallet();
  const contract = card.contract as Address;
  const token = transaction.feeTokenAddress as Address | undefined;
  const decimals = transaction.feeTokenDecimals;
  const [stakeText, setStakeText] = useState("");
  const [message, setMessage] = useState("");
  const [lastAction, setLastAction] = useState<"approve" | "place" | null>(null);
  let stake = 0n;
  try { stake = stakeText.trim() ? parseUnits(stakeText.trim(), decimals) : 0n; } catch { stake = 0n; }
  const fee = stake > 0n ? (stake * 100n + 9_999n) / 10_000n : 0n;
  const due = stake + fee;
  const sameChain = transaction.isReady && chainId === card.chainId;
  const allowance = useReadContract({ address: token!, abi: feeTokenAbi, functionName: "allowance", args: [address!, contract], query: { enabled: Boolean(address && token) && sameChain, refetchInterval: 10_000 } });
  const balance = useReadContract({ address: token!, abi: feeTokenAbi, functionName: "balanceOf", args: [address!], query: { enabled: Boolean(address && token) && sameChain } });
  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });
  useEffect(() => { if (error) setMessage(friendlyError(error, "Transaction failed.")); }, [error]);
  useEffect(() => {
    if (!receipt.isSuccess) return;
    if (lastAction === "approve") { void allowance.refetch(); setMessage(`${FEE_TOKEN_SYMBOL} approved. Press Place slip again.`); }
    if (lastAction === "place") { onPlaced(); setMessage("Slip placed. It shows under My slips on this card."); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt.isSuccess]);

  if (picks.length === 0 && !message) return null;
  const weight = cardWeight(picks.length);

  function place() {
    setMessage("");
    if (viewOnly) { setMessage("This wallet can only look."); return; }
    if (!isConnected || !address) { setMessage("Connect your wallet first."); return; }
    if (!sameChain) { setMessage(`Switch your wallet to ${NETWORK.label}.`); return; }
    if (!card.cardId) { setMessage("This card is still opening. Try again in a minute."); return; }
    if (Date.parse(card.lockTime) <= Date.now()) { setMessage("This card has closed."); return; }
    const problem = pickProblem(picks);
    if (problem) { setMessage(problem); return; }
    if (stake <= 0n) { setMessage("Enter your stake."); return; }
    if ((balance.data ?? 0n) < due) { setMessage(insufficientFundsMessage({ need: formatPrice(due, decimals), have: formatPrice(balance.data ?? 0n, decimals) })); return; }
    reset();
    if ((allowance.data ?? 0n) < due) {
      setLastAction("approve");
      const atAGo = 100n * 10n ** BigInt(decimals);
      writeContract({ address: token!, abi: feeTokenAbi, functionName: "approve", args: [contract, due > atAGo ? due : atAGo], chainId: card.chainId });
      return;
    }
    const { picked, yes } = slipMasks(picks);
    setLastAction("place");
    writeContract({ address: contract, abi: matchCardsAbi, functionName: "placeSlip", args: [BigInt(card.cardId), picked, yes, stake], chainId: card.chainId });
  }

  const busy = isPending || (Boolean(txHash) && receipt.isLoading);
  return (
    <aside className="mc-slip" aria-label="Your slip">
      <div className="mc-slip-head">
        <strong>Your slip · {picks.length} pick{picks.length === 1 ? "" : "s"}</strong>
        <span className="mc-weight">×{weight} share</span>
      </div>
      <ul className="mc-slip-picks">
        {picks.map((pick, index) => (
          <li key={`${pick.questionIndex}-${pick.yes}`}>
            <span><small>{pick.rowTitle}</small>{pick.label}</span>
            <button type="button" aria-label={`Remove ${pick.label}`} onClick={() => onRemove(index)}>×</button>
          </li>
        ))}
      </ul>
      <label className="mc-stake">Stake ({FEE_TOKEN_SYMBOL})
        <input inputMode="decimal" value={stakeText} onChange={(event) => setStakeText(event.target.value)} placeholder="10" />
      </label>
      {stake > 0n && (
        <p className="mc-slip-note">
          You pay {formatPrice(due, decimals)} {FEE_TOKEN_SYMBOL} (1% fee included, given back if the card is refunded). {sampleShare(picks.length)}
        </p>
      )}
      <button type="button" className="primary-button" onClick={place} disabled={busy || picks.length === 0}>{busy ? "Confirm in your wallet…" : "Place slip"}</button>
      {message && <p className="trade-message" role="status">{message}</p>}
      <p className="mc-slip-rules">Every pick must win. A market that ends void is dropped from your slip. If nobody wins, every stake comes back. If fewer than two wallets play, the card is refunded.</p>
    </aside>
  );
}

const SLIP_RESULT = ["Waiting", "Won", "Lost", "Refunded"];

function MySlips({ card }: { card: MatchCardSummary }) {
  const { address } = useAccount();
  const contract = card.contract as Address;
  const transaction = useSelectedTransactionContext();
  const ids = useReadContract({ address: contract, abi: matchCardsAbi, functionName: "slipsOf", args: [BigInt(card.cardId ?? "0")], query: { enabled: Boolean(card.cardId && address), refetchInterval: 30_000 } });
  const list = (ids.data ?? []) as readonly bigint[];
  const slips = useReadContracts({ contracts: list.slice(-200).map((id) => ({ address: contract, abi: matchCardsAbi, functionName: "slips", args: [id] })), query: { enabled: list.length > 0 } });
  const mine = (slips.data ?? []).map((entry, i) => ({ id: list.slice(-200)[i]!, value: entry.result as readonly unknown[] | undefined }))
    .filter((entry) => entry.value && String(entry.value[0]).toLowerCase() === address?.toLowerCase());
  if (!address || mine.length === 0) return null;
  return (
    <section className="mc-my-slips">
      <h2>My slips</h2>
      <ul>
        {mine.map(({ id, value }) => {
          const picked = BigInt(value![1] as bigint);
          let count = 0;
          for (let m = picked; m > 0n; m &= m - 1n) count++;
          return (
            <li key={id.toString()}>
              <span>Slip #{id.toString()} · {count} pick{count === 1 ? "" : "s"} · {formatPrice(BigInt(value![6] as bigint), transaction.feeTokenDecimals)} {FEE_TOKEN_SYMBOL}</span>
              <strong>{value![4] ? "Paid" : SLIP_RESULT[Number(value![3])] ?? "Waiting"}</strong>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
