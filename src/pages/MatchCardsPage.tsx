import "./matchCards.css";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import MatchBanner from "../components/MatchBanner";
import ResponsiveSectionTabs from "../components/ResponsiveSectionTabs";
import MarketComments from "../components/engagement/MarketComments";
import PoolMatchCard, { cardIdentity } from "../components/PoolMatchCard";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { useQuery } from "@tanstack/react-query";
import { parseUnits, type Address } from "viem";
import { useAccount, useChainId, useReadContract, useReadContracts, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { API_BASE_URL } from "../config/env";
import { NETWORK } from "../config/network";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { FEE_TOKEN_SYMBOL, feeTokenAbi } from "../contracts/assetOracle";
import { cardContractAllowed, matchCardsAbi } from "../contracts/matchCards";
import { formatPrice } from "../utils/orderBook";
import { friendlyError } from "../utils/friendlyError";
import { insufficientFundsMessage } from "../utils/funds";
import { useViewOnlyWallet } from "../ui/viewOnlyWallet";
import { cardWeight, parseSlipLink, pickProblem, picksFromMasks, slipLinkPath, slipOutcome, togglePick, slipMasks, sampleShare, type CardPick, type SlipOutcome } from "../utils/matchCardSlip";
import { canvasToPng, drawSlipStory, loadCrest } from "../utils/slipStory";

/**
 * Match cards (owner, 26 Dec 2026): one card per game with every market in tabs. Picks on one card share one stake.
 * If any pick loses, the slip loses. Winners share the losing stakes (less the settlement fee), each in proportion to stake times
 * a weight that doubles with every extra pick (1, 2, 4 … 64). If nobody wins, every stake comes back.
 */
export type CardAnswer = { label: string; questionIndex: number; yes: boolean };
export type CardRow = { key: string; tab: string; title: string; line: number | null; answers: CardAnswer[] };
export type MatchCardSummary = {
  id: string; cardId: string | null; contract: string; chainId: number; sport: string; title: string; lockTime: string; status: string;
  questionCount: number; tabs: string[]; rows: CardRow[];
  home?: string | null; away?: string | null; homeCrest?: string | null; awayCrest?: string | null; competition?: string | null;
};
type CardList = { enabled: boolean; contract?: string; chainId?: number; cards: MatchCardSummary[] };
type CardDetail = MatchCardSummary & { questions: Array<{ index: number; text: string; group: number; suggested: string | null; verifyQuestionId: string | null }> };


/**
 * Open match cards from the backend. Empty when match cards are off. Testnet and, since 27 Dec 2026, mainnet; on
 * mainnet only cards from the pinned contract are kept.
 */
export function useOpenMatchCards(enabled = true) {
  return useQuery({
    queryKey: ["match-cards", "open"],
    queryFn: async () => {
      const list = await getJson<CardList>("/api/match-cards?status=open");
      return { ...list, cards: (list.cards ?? []).filter((card) => cardContractAllowed(NETWORK, card)) };
    },
    enabled: enabled && (NETWORK.name === "testnet" || NETWORK.name === "mainnet"),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`The server answered ${response.status}.`);
  return response.json() as Promise<T>;
}


export default function MatchCardsPage() {
  const slipLink = parseSlipLink(window.location.pathname);
  return slipLink ? <SlipLinkPage link={slipLink} /> : <MatchCardsList />;
}

function MatchCardsList() {
  const list = useOpenMatchCards();
  const [openId, setOpenId] = useState<string | null>(null);
  const cards = list.data?.cards ?? [];
  const open = cards.find((card) => card.id === openId) ?? null;
  if (list.isLoading) return <section className="match-cards page-section"><h1>Match cards</h1><p role="status">Loading cards…</p></section>;
  if (list.isError) return <section className="match-cards page-section"><h1>Match cards</h1><p>Cards could not be loaded. <button className="secondary-button" type="button" onClick={() => void list.refetch()}>Retry</button></p></section>;
  if (!list.data?.enabled) return <section className="match-cards page-section"><h1>Match cards</h1><p>Match cards are coming soon on {NETWORK.label}.</p></section>;
  return (
    <section className="markets-section page-section">
      <h1>Match cards</h1>
      {cards.length === 0 && <p className="mc-empty">No cards are open right now. New ones open a few hours before kickoff.</p>}
      <div className="market-grid">
        {cards.map((card) => <PoolMatchCard key={card.id} card={card} onOpen={() => setOpenId(card.id)} />)}
      </div>
      {open && <MatchCardSheet card={open} onClose={() => setOpenId(null)} />}
    </section>
  );
}

/** Option 1 (owner, 26 Dec 2026): a match card opens over the page, like match picks: tabs, markets, slip. */
export function MatchCardSheet({ card, onClose }: { card: MatchCardSummary; onClose: () => void }) {
  useBodyScrollLock(true);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="match-picks-backdrop" role="dialog" aria-modal="true" aria-label={`${card.title}: all markets`} onClick={onClose}>
      <div className="match-picks mc-sheet" onClick={(event) => event.stopPropagation()}>
        <button className="match-picks-close" type="button" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <MatchBanner identity={cardIdentity(card)} />
        <MatchCardView card={card} />
      </div>
    </div>,
    document.body,
  );
}

/**
 * The same sections as a market's page (owner, 26 Dec 2026): the card's markets, then my slips, holders, activity,
 * rules and comments. The order book, chart and trading are left out: a card's slips can't be traded.
 */
const CARD_SECTIONS = [["markets", "Markets"], ["mine", "My slips"], ["holders", "Holders"], ["activity", "Activity"], ["rules", "Rules"], ["comments", "Comments"]] as const;
type CardSection = typeof CARD_SECTIONS[number][0];

function MatchCardView({ card }: { card: MatchCardSummary }) {
  const [section, setSection] = useState<CardSection>("markets");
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

  const slips = useCardSlips(card, section !== "markets" && section !== "rules" && section !== "comments");
  return (
    <div className="match-cards">
      <ResponsiveSectionTabs as="nav" className="page-section-tabs mc-sections" ariaLabel="Match card sections">
        {CARD_SECTIONS.map(([key, label]) => (
          <button key={key} type="button" className={section === key ? "active" : ""} aria-pressed={section === key} onClick={() => setSection(key)}>{label}</button>
        ))}
      </ResponsiveSectionTabs>
      {section === "mine" && <MySlips card={card} slips={slips} />}
      {section === "holders" && <CardHolders card={card} slips={slips} />}
      {section === "activity" && <CardActivity slips={slips} />}
      {section === "rules" && <CardRules card={card} questions={detail.data?.questions ?? null} />}
      {section === "comments" && (card.cardId ? <MarketComments cardId={card.cardId} /> : <p className="mc-empty">Comments open once the card is on chain.</p>)}
      {section === "markets" && <>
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
      </>}
    </div>
  );
}

/**
 * A card contract's two fees in basis points, read from the contract (owner, 27 Dec 2026: testnet 1% and 10%,
 * mainnet 2% and 5%). Until the read answers, testnet's values are assumed.
 */
function useCardFees(contract: string): { trading: bigint; settlement: bigint } {
  const reads = useReadContracts({
    contracts: [
      { address: contract as Address, abi: matchCardsAbi, functionName: "TRADING_FEE_BPS" },
      { address: contract as Address, abi: matchCardsAbi, functionName: "SETTLEMENT_FEE_BPS" },
    ],
    query: { staleTime: Infinity },
  });
  const trading = reads.data?.[0]?.result;
  const settlement = reads.data?.[1]?.result;
  return { trading: typeof trading === "bigint" ? trading : 100n, settlement: typeof settlement === "bigint" ? settlement : 1_000n };
}

const percentText = (bps: bigint) => `${Number(bps) / 100}%`;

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
  const fees = useCardFees(card.contract);
  const fee = stake > 0n ? (stake * fees.trading + 9_999n) / 10_000n : 0n;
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
          You pay {formatPrice(due, decimals)} {FEE_TOKEN_SYMBOL} ({percentText(fees.trading)} fee included, given back if the card is refunded). {sampleShare(picks.length)}
        </p>
      )}
      <button type="button" className="primary-button" onClick={place} disabled={busy || picks.length === 0}>{busy ? "Confirm in your wallet…" : "Place slip"}</button>
      {message && <p className="trade-message" role="status">{message}</p>}
      <p className="mc-slip-rules">Every pick must win. A market that ends void is dropped from your slip. If nobody wins, every stake comes back. If fewer than two wallets play, the card is refunded.</p>
    </aside>
  );
}

/** A slip's state on the contract. Before the result it is in and counted, so it says "Placed", not "Waiting". */

type CardSlip = { id: bigint; owner: string; picks: number; stake: bigint; result: string; outcome: SlipOutcome; pickedMask: bigint; yesMask: bigint };
type CardSlips = { status: "loading" | "ready" | "error" | "none"; slips: CardSlip[]; mine: CardSlip[]; address?: string; decimals: number };

/** Every slip on the card, newest first (the last 200), read from the contract. Holders, Activity and My slips use it. */
function useCardSlips(card: MatchCardSummary, enabled: boolean): CardSlips {
  const { address } = useAccount();
  const contract = card.contract as Address;
  const transaction = useSelectedTransactionContext();
  const on = enabled && Boolean(card.cardId);
  const ids = useReadContract({ address: contract, abi: matchCardsAbi, functionName: "slipsOf", args: [BigInt(card.cardId ?? "0")], query: { enabled: on, refetchInterval: 30_000 } });
  const list = ((ids.data ?? []) as readonly bigint[]).slice(-200);
  const reads = useReadContracts({ contracts: list.map((id) => ({ address: contract, abi: matchCardsAbi, functionName: "slips", args: [id] })), query: { enabled: on && list.length > 0, refetchInterval: 30_000 } });
  const onChain = useCardState(card, on);
  const slips: CardSlip[] = [];
  (reads.data ?? []).forEach((entry, i) => {
    const value = entry.result as readonly unknown[] | undefined;
    if (value) slips.push(slipFromRead(list[i]!, value, onChain.state));
  });
  slips.reverse();
  // The card's state is waited for too, so a picture is never drawn from a slip read before it (see ShareSlip).
  const status = !card.cardId ? "none" : ids.isError || reads.isError || onChain.isError ? "error" : ids.isLoading || (list.length > 0 && reads.isLoading) || !onChain.state ? "loading" : "ready";
  const mine = address ? slips.filter((slip) => slip.owner.toLowerCase() === address.toLowerCase()) : [];
  return { status, slips, mine, address, decimals: transaction.feeTokenDecimals };
}

/** The card's on-chain status and whether nobody won, which decide what an ended card's slips came to. */
function useCardState(card: MatchCardSummary, enabled: boolean): { state: { status: number; noWinners: boolean } | null; isError: boolean } {
  const read = useReadContract({ address: card.contract as Address, abi: matchCardsAbi, functionName: "getCard", args: [BigInt(card.cardId ?? "0")], chainId: card.chainId, query: { enabled: enabled && Boolean(card.cardId), refetchInterval: 30_000 } });
  return { state: read.data ? { status: Number(read.data.status), noWinners: Boolean(read.data.noWinners) } : null, isError: read.isError };
}

/** One slip as the contract's slips(id) returns it, with what it came to (see slipOutcome). */
function slipFromRead(id: bigint, value: readonly unknown[], card: { status: number; noWinners: boolean } | null): CardSlip {
  let picks = 0;
  for (let m = BigInt(value[1] as bigint); m > 0n; m &= m - 1n) picks++;
  const outcome = slipOutcome(Number(value[3]), card);
  return { id, owner: String(value[0]), picks, stake: BigInt(value[6] as bigint), result: value[4] ? `${outcome} · paid` : outcome, outcome,
    pickedMask: BigInt(value[1] as bigint), yesMask: BigInt(value[2] as bigint) };
}

const shortWallet = (wallet: string) => `${wallet.slice(0, 6)}…${wallet.slice(-4)}`;
const explorer = () => NETWORK.explorerUrl.replace(/\/$/, "");

function slipsNote(slips: CardSlips): string | null {
  if (slips.status === "none") return "This card is still opening.";
  if (slips.status === "loading") return "Reading the card's slips…";
  if (slips.status === "error") return "Slips can't load right now.";
  return null;
}

function MySlips({ card, slips }: { card: MatchCardSummary; slips: CardSlips }) {
  const note = slipsNote(slips);
  const [sharing, setSharing] = useState<CardSlip | null>(null);
  return (
    <section className="mc-my-slips market-tab-panel" aria-label="My slips">
      <h2>My slips</h2>
      {!slips.address ? <p className="market-tab-empty">Connect your wallet to see your slips.</p>
        : note ? <p className="market-tab-empty">{note}</p>
        : slips.mine.length === 0 ? <p className="market-tab-empty">You have no slips on this card yet.</p>
        : (
          <ul>
            {slips.mine.map((slip) => (
              <li key={slip.id.toString()}>
                <span>Slip #{slip.id.toString()} · {slip.picks} pick{slip.picks === 1 ? "" : "s"} · {formatPrice(slip.stake, slips.decimals)} {FEE_TOKEN_SYMBOL}</span>
                <span className="mc-slip-actions">
                  <strong>{slip.result}</strong>
                  <button type="button" className="mc-share-button" aria-pressed={sharing?.id === slip.id} onClick={() => setSharing(sharing?.id === slip.id ? null : slip)}>Share slip</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      {sharing && <ShareSlip key={sharing.id.toString()} card={card} slip={sharing} decimals={slips.decimals} onClose={() => setSharing(null)} />}
      <p className="mc-slip-rules">A placed slip is in the pot. It shows Won, Lost or Refunded once the match ends and the results are final, and winnings are sent to your wallet.</p>
    </section>
  );
}

function CardHolders({ card, slips }: { card: MatchCardSummary; slips: CardSlips }) {
  const totals = useReadContract({ address: card.contract as Address, abi: matchCardsAbi, functionName: "getCard", args: [BigInt(card.cardId ?? "0")], query: { enabled: Boolean(card.cardId), refetchInterval: 30_000 } });
  const byWallet = new Map<string, { stake: bigint; count: number }>();
  for (const slip of slips.slips) {
    const key = slip.owner.toLowerCase();
    const current = byWallet.get(key) ?? { stake: 0n, count: 0 };
    byWallet.set(key, { stake: current.stake + slip.stake, count: current.count + 1 });
  }
  const holders = [...byWallet.entries()].sort((a, b) => (b[1].stake > a[1].stake ? 1 : b[1].stake < a[1].stake ? -1 : 0)).slice(0, 25);
  const note = slipsNote(slips);
  return (
    <section className="market-tab-panel" aria-label="Holders">
      <h2>Holders</h2>
      {totals.data && (
        <p className="mc-holders-totals">
          Pot <strong>{formatPrice(totals.data.totalStaked, slips.decimals)} {FEE_TOKEN_SYMBOL}</strong> · <strong>{totals.data.wallets.toString()}</strong> wallet{totals.data.wallets === 1n ? "" : "s"}
        </p>
      )}
      {note ? <p className="market-tab-empty">{note}</p> : holders.length === 0 ? <p className="market-tab-empty">No slips yet.</p> : (
        <ol className="mc-holders">
          {holders.map(([wallet, total]) => (
            <li key={wallet}>
              <a href={`${explorer()}/address/${wallet}`} target="_blank" rel="noreferrer">{shortWallet(wallet)}</a>
              <span>{total.count} slip{total.count === 1 ? "" : "s"} · {formatPrice(total.stake, slips.decimals)} {FEE_TOKEN_SYMBOL}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="market-tab-note">{FEE_TOKEN_SYMBOL} staked on this card, read from the match cards contract. Picks stay hidden until the card closes.</p>
    </section>
  );
}

function CardActivity({ slips }: { slips: CardSlips }) {
  const note = slipsNote(slips);
  return (
    <section className="market-tab-panel" aria-label="Activity">
      <h2>Activity</h2>
      {note ? <p className="market-tab-empty">{note}</p> : slips.slips.length === 0 ? <p className="market-tab-empty">No slips yet.</p> : (
        <ul className="activity-list">
          {slips.slips.slice(0, 50).map((slip) => (
            <li key={slip.id.toString()}>
              <span><a href={`${explorer()}/address/${slip.owner}`} target="_blank" rel="noreferrer">{shortWallet(slip.owner)}</a> placed a {slip.picks}-pick slip</span>
              <span>{formatPrice(slip.stake, slips.decimals)} {FEE_TOKEN_SYMBOL} · {slip.result}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CardRules({ card, questions }: { card: MatchCardSummary; questions: CardDetail["questions"] | null }) {
  const lock = new Date(card.lockTime);
  const fees = useCardFees(card.contract);
  return (
    <section className="resolution-preview market-tab-panel" aria-label="Rules">
      <div className="market-detail-section-heading">
        <span className="eyebrow">HOW THIS CARD WORKS</span>
        <h2>One stake, every pick must win</h2>
      </div>
      <ul className="mc-rules">
        <li>Pick up to 10 markets on this card and place one stake on them all.</li>
        <li>Every pick must win. If one loses, the whole slip loses. A market that ends void is dropped from your slip.</li>
        <li>Winners share the losing stakes, less a {percentText(fees.settlement)} fee. Each share grows with your stake and doubles with every extra pick: ×1, ×2, ×4 up to ×64.</li>
        <li>If nobody wins, every stake comes back. If fewer than two wallets play, the card is refunded.</li>
        <li>A {percentText(fees.trading)} fee is added when you place a slip, and given back if the card is refunded.</li>
      </ul>
      <dl className="resolution-rule-facts">
        <div><dt>Closes</dt><dd>{Number.isNaN(lock.getTime()) ? "—" : lock.toLocaleString()}</dd></div>
        <div><dt>Markets</dt><dd>{card.questionCount}</dd></div>
        <div><dt>Results</dt><dd>From the match's official result, confirmed by validators</dd></div>
      </dl>
      {questions && questions.length > 0 && (
        <details className="mc-question-list">
          <summary>Every market on this card ({questions.length})</summary>
          <ol>{questions.map((question) => <li key={question.index}>{question.text}</li>)}</ol>
        </details>
      )}
    </section>
  );
}

/**
 * The shareable slip (owner's pick, 26 Dec 2026: design C, a status-sized picture). Crests come through our server,
 * so the picture can be saved; a crest that can't be had shows the team's initials instead.
 */
function ShareSlip({ card, slip, decimals, onClose }: { card: MatchCardSummary; slip: CardSlip; decimals: number; onClose?: () => void }) {
  const [state, setState] = useState<{ url: string; file: File } | { error: string } | null>(null);
  const payout = useReadContract({ address: card.contract as Address, abi: matchCardsAbi, functionName: "payoutOf", args: [slip.id], chainId: card.chainId, query: { enabled: slip.outcome === "Won" } });
  const waitingForPayout = slip.outcome === "Won" && payout.isLoading;

  useEffect(() => {
    if (waitingForPayout) return;
    let cancelled = false;
    let url: string | null = null;
    (async () => {
      const crest = (side: "home" | "away", has: string | null | undefined) => (has ? `${API_BASE_URL}/api/match-cards/${encodeURIComponent(card.id)}/crest/${side}` : null);
      const [homeCrest, awayCrest] = await Promise.all([loadCrest(crest("home", card.homeCrest)), loadCrest(crest("away", card.awayCrest))]);
      const [home, away] = card.home && card.away ? [card.home, card.away] : card.title.split(/\s+(?:v|vs\.?|@)\s+/i).concat("", "").slice(0, 2);
      const picks = picksFromMasks(card.rows, slip.pickedMask, slip.yesMask);
      const won = typeof payout.data === "bigint" && payout.data > slip.stake ? payout.data - slip.stake : null;
      const canvas = drawSlipStory({
        home: home || card.title, away: away || "", competition: card.competition ?? null, kickoff: new Date(card.lockTime),
        homeCrest, awayCrest, picks, stake: formatPrice(slip.stake, decimals), weight: cardWeight(picks.length),
        result: slip.outcome, payout: won === null ? null : formatPrice(won, decimals),
        slipId: slip.id.toString(), token: FEE_TOKEN_SYMBOL,
      });
      const blob = await canvasToPng(canvas);
      if (cancelled) return;
      url = URL.createObjectURL(blob);
      setState({ url, file: new File([blob], `asset-oracle-slip-${slip.id.toString()}.png`, { type: "image/png" }) });
    })().catch((error: unknown) => { if (!cancelled) setState({ error: friendlyError(error, "The slip picture couldn't be made.") }); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitingForPayout]);

  const ready = state && "url" in state ? state : null;
  const canShare = Boolean(ready && typeof navigator !== "undefined" && navigator.canShare?.({ files: [ready.file] }));
  async function share() {
    if (!ready) return;
    try {
      await navigator.share({ files: [ready.file], title: `${card.title}: my slip`, text: "My match card slip on Asset Oracle" });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setState({ error: "Sharing didn't work here. Download the picture and share it from your gallery." });
    }
  }

  return (
    <div className="mc-share" role="group" aria-label={`Share slip #${slip.id.toString()}`}>
      {state === null && <p className="market-tab-empty" role="status">Making your slip picture…</p>}
      {state && "error" in state && <p className="trade-message" role="status">{state.error}</p>}
      {ready && <img className="mc-share-preview" src={ready.url} alt={`Slip #${slip.id.toString()} for ${card.title}`} />}
      <div className="mc-share-buttons">
        {ready && <a className="primary-button" href={ready.url} download={ready.file.name}>Download</a>}
        {ready && canShare && <button type="button" className="secondary-button" onClick={() => void share()}>Share</button>}
        {onClose && <button type="button" className="secondary-button" onClick={onClose}>Close</button>}
      </div>
      {onClose && <CopySlipLink card={card} slip={slip} />}
    </div>
  );
}

/**
 * Under Download (owner, 29 Dec 2026): a wallet's own browser can refuse to save the picture, so the slip's page can be
 * copied and opened in a normal browser, where Download works. If copying is blocked too, the link shows to copy by hand.
 */
function CopySlipLink({ card, slip }: { card: MatchCardSummary; slip: CardSlip }) {
  const [copied, setCopied] = useState<"yes" | "blocked" | null>(null);
  const link = `${window.location.origin}${slipLinkPath(card.id, slip.id)}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
      window.setTimeout(() => setCopied(null), 2500);
    } catch {
      setCopied("blocked");
    }
  }
  return (
    <div className="mc-share-link">
      <p>Card not downloading? Copy the link and open it in your browser to download it there.</p>
      <button type="button" className="secondary-button" onClick={() => void copy()}>{copied === "yes" ? "Link copied" : "Copy link"}</button>
      {copied === "blocked" && (
        <label>
          <span>Copying is blocked here. Press and hold the link to copy it.</span>
          <input type="text" readOnly value={link} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}

/**
 * A slip's own page (owner, 29 Dec 2026), opened from a copied link in a normal browser. The card comes from our
 * server and the slip from the contract, so it works without a wallet. Only a slip on that card is drawn.
 */
const EMPTY_CARD: MatchCardSummary = { id: "", cardId: null, contract: "0x0000000000000000000000000000000000000000", chainId: 0, sport: "", title: "", lockTime: "", status: "", questionCount: 0, tabs: [], rows: [] };

function SlipLinkPage({ link }: { link: { cardKey: string; slipId: bigint } }) {
  const detail = useQuery({ queryKey: ["match-card", link.cardKey], queryFn: () => getJson<CardDetail>(`/api/match-cards/${link.cardKey}`), staleTime: 60_000, retry: 1 });
  const card = detail.data && detail.data.cardId && cardContractAllowed(NETWORK, detail.data) ? detail.data : null;
  const read = useReadContract({ address: card?.contract as Address, abi: matchCardsAbi, functionName: "slips", args: [link.slipId], chainId: card?.chainId, query: { enabled: Boolean(card) } });
  const onChain = useCardState(detail.data ?? EMPTY_CARD, Boolean(card));
  const transaction = useSelectedTransactionContext();
  const value = read.data as readonly unknown[] | undefined;
  // Wait for the card's state too, so an ended card's slip is never drawn as Placed.
  const slip = card && value && onChain.state && BigInt(value[1] as bigint) !== 0n && BigInt(value[5] as bigint).toString() === card.cardId ? slipFromRead(link.slipId, value, onChain.state) : null;
  const missing = detail.isError || (detail.data && !card) || read.isError || onChain.isError || (read.data && onChain.state && !slip);
  return (
    <section className="match-cards page-section mc-slip-page">
      <h1>Slip #{link.slipId.toString()}</h1>
      {card && <p className="mc-slip-page-title">{card.title}</p>}
      {missing ? <p className="market-tab-empty">This slip can't be found. Check that the whole link was copied.</p>
        : !slip || !card ? <p className="market-tab-empty" role="status">Loading the slip…</p>
        : <ShareSlip card={card} slip={slip} decimals={transaction.feeTokenDecimals} />}
      <p><a href="/match-cards">See match cards</a></p>
    </section>
  );
}
