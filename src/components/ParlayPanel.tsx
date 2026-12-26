import "./MainnetTrading.css";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { parseUnits } from "viem";
import { useAccount, useChainId, useReadContract, useReadContracts, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { X } from "lucide-react";
import { FEE_TOKEN_SYMBOL, feeTokenAbi } from "../contracts/assetOracle";
import { parlayAbi } from "../contracts/mainnetExtras";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { NETWORK } from "../config/network";
import { getStakeTotalWithFee, tradingFeeLabel } from "../utils/stakeFee";
import { useTradingFeeBps } from "../hooks/useTradingFeeBps";
import { formatPrice } from "../utils/orderBook";
import { friendlyError } from "../utils/friendlyError";
import { insufficientFundsMessage } from "../utils/funds";
import { stakeAllowedByPlaySettings } from "../markets/marketApi";
import { useViewOnlyWallet } from "../ui/viewOnlyWallet";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { PARLAY_SLIP_EVENT, addLeg, loadSlip, orderedLegs, removeLeg, saveSlip, slipProblem, type ParlayLeg } from "../utils/parlaySlip";
import { AGENT_PREFILL_NOTE, linkAmountWarning, readAgentPrefill } from "../utils/agentLink";
import { usePublishedMarkets } from "../data/queries";

const PLAY_LIMIT_MESSAGE = "This wallet has a daily limit or a break in place, so this parlay can't be placed now. See Portfolio → Responsible play.";

function useSlip(): [ParlayLeg[], (legs: ParlayLeg[]) => void] {
  const [legs, setLegs] = useState<ParlayLeg[]>(() => loadSlip());
  useEffect(() => {
    const sync = () => setLegs(loadSlip());
    window.addEventListener(PARLAY_SLIP_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(PARLAY_SLIP_EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return [legs, (next) => { setLegs(next); saveSlip(next); }];
}

/** Market page (mainnet): add this market's YES or NO to the parlay slip. */
export function AddToParlay({ marketId, question, closeTime }: { marketId: string; question: string; closeTime: number }) {
  const [legs, setLegs] = useSlip();
  const [note, setNote] = useState("");
  const transaction = useSelectedTransactionContext();
  const viewOnly = useViewOnlyWallet();
  const parlay = transaction.parlayAddress;
  // The Support admin wallet only looks at markets, so it gets no parlay controls.
  if (viewOnly || !parlay || !transaction.isReady || closeTime * 1000 <= Date.now()) return null;
  const inSlip = legs.find((leg) => leg.marketId === marketId);
  const add = (yesSide: boolean) => {
    const result = addLeg(legs, { marketId, question, closesAt: closeTime * 1000, yesSide });
    if (result.error) { setNote(result.error); return; }
    setLegs(result.legs);
    setNote(`Added ${yesSide ? "YES" : "NO"} to your parlay (${result.legs.length} of up to 5 picks).`);
  };
  return (
    <section className="parlay-panel" id={`parlay-${marketId}`} aria-label="Rolling parlay">
      <span className="eyebrow">ROLLING PARLAY</span>
      <h3>Add to a parlay</h3>
      <p className="trade-note">Pick 2 to 5 markets that close one after another. Your stake goes into the first pick; each win rolls the whole payout into the next. One losing pick ends it.</p>
      <div className="parlay-add">
        <button type="button" onClick={() => add(true)} aria-pressed={inSlip?.yesSide === true}>Add YES</button>
        <button type="button" onClick={() => add(false)} aria-pressed={inSlip?.yesSide === false}>Add NO</button>
        {inSlip && <button type="button" onClick={() => { setLegs(removeLeg(legs, marketId)); setNote("Removed from your parlay."); }}>Remove</button>}
      </div>
      {note && <p className="trade-message" role="status">{note}</p>}
    </section>
  );
}

/** Everywhere (mainnet): a small bar when the slip has picks; it opens the slip to place the parlay. */
export function ParlaySlipBar() {
  const [legs, setLegs] = useSlip();
  const [open, setOpen] = useState(false);
  const transaction = useSelectedTransactionContext();
  // A parlay an AI assistant prepared (?parlay=12y,15n&amount=..&via=agent): once the markets are loaded, its picks
  // replace the slip and the slip opens with the stake filled in. The person checks it and presses Place parlay.
  const [agent] = useState(() => readAgentPrefill(window.location.search));
  const [agentApplied, setAgentApplied] = useState(false);
  const [agentNote, setAgentNote] = useState("");
  const markets = usePublishedMarkets();
  const ready = Boolean(transaction.parlayAddress && transaction.isReady);
  const viewOnly = useViewOnlyWallet();
  useEffect(() => {
    if (agentApplied || !ready || agent.parlay.length === 0 || !markets.data) return;
    setAgentApplied(true);
    const picks: ParlayLeg[] = [];
    for (const pick of agent.parlay) {
      const market = markets.data.find((item) => item.onchainMarketId === pick.marketId);
      const closesAt = market ? Date.parse(market.closesAt) : NaN;
      if (!market || !Number.isFinite(closesAt) || closesAt <= Date.now()) {
        setAgentNote(`Market #${pick.marketId} from your assistant's parlay isn't open on this chain, so the parlay wasn't filled in.`);
        setOpen(legs.length > 0);
        return;
      }
      picks.push({ marketId: pick.marketId, question: market.question, closesAt, yesSide: pick.yesSide });
    }
    setLegs(orderedLegs(picks));
    setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentApplied, ready, markets.data]);
  if (viewOnly || !ready || (legs.length === 0 && !agentNote)) return null;
  return (
    <>
      {!open && legs.length > 0 && <button type="button" className="parlay-bar" onClick={() => setOpen(true)}>Parlay · {legs.length} pick{legs.length === 1 ? "" : "s"}</button>}
      {open && <ParlaySlipSheet legs={legs} setLegs={setLegs} onClose={() => { setOpen(false); setAgentNote(""); }}
        agentStake={agent.fromAgent && agent.parlay.length > 0 && !agentNote ? agent.amount : null} agentNote={agentNote} />}
      {!open && agentNote && <p className="trade-message parlay-bar" role="status">{agentNote}</p>}
    </>
  );
}

function ParlaySlipSheet({ legs, setLegs, onClose, agentStake = null, agentNote = "" }: {
  legs: ParlayLeg[]; setLegs: (legs: ParlayLeg[]) => void; onClose: () => void; agentStake?: string | null; agentNote?: string;
}) {
  const transaction = useSelectedTransactionContext();
  const parlay = transaction.parlayAddress;
  const feeTokenAddress = transaction.feeTokenAddress as `0x${string}` | undefined;
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const decimals = transaction.feeTokenDecimals;
  const [stakeText, setStakeText] = useState(() => agentStake ?? "");
  const [message, setMessage] = useState(agentNote);
  const [lastAction, setLastAction] = useState<"approve" | "create" | null>(null);
  useBodyScrollLock(true);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const ordered = orderedLegs(legs);
  let stake = 0n;
  try { stake = stakeText.trim() ? parseUnits(stakeText.trim(), decimals) : 0n; } catch { stake = 0n; }
  // Each pick pays its market's trading fee (2% on Markets V7, 1% on V6), read from the market contract.
  const tradingFeeBps = useTradingFeeBps(transaction.managerAddress, transaction.chainId, transaction.isReady && chainId === transaction.chainId);
  const feeLabel = tradingFeeLabel(tradingFeeBps);
  const due = stake > 0n ? getStakeTotalWithFee(stake, tradingFeeBps) : 0n;
  const allowance = useReadContract({
    address: feeTokenAddress!, abi: feeTokenAbi, functionName: "allowance", args: [address!, parlay!],
    query: { enabled: Boolean(address && parlay && feeTokenAddress) && transaction.isReady && chainId === transaction.chainId, refetchInterval: 10_000 },
  });
  const balance = useReadContract({
    address: feeTokenAddress!, abi: feeTokenAbi, functionName: "balanceOf", args: [address!],
    query: { enabled: Boolean(address) && transaction.isReady && chainId === transaction.chainId },
  });
  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });
  useEffect(() => { if (error) setMessage(friendlyError(error, "Transaction failed.")); }, [error]);
  useEffect(() => {
    if (!receipt.isSuccess) return;
    if (lastAction === "approve") {
      void allowance.refetch();
      setMessage(`${FEE_TOKEN_SYMBOL} approved. Press Place parlay again.`);
    } else if (lastAction === "create") {
      setLegs([]);
      setMessage("Parlay placed. Follow it in Portfolio → My parlays.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt.isSuccess]);

  async function place() {
    setMessage("");
    if (!isConnected || !address) { setMessage("Connect your wallet first."); return; }
    if (!transaction.isReady || chainId !== transaction.chainId) { setMessage(`Switch your wallet to ${NETWORK.label}.`); return; }
    const problem = slipProblem(ordered, Date.now());
    if (problem) { setMessage(problem); return; }
    if (stake <= 0n) { setMessage("Enter your stake."); return; }
    if ((balance.data ?? 0n) < due) { setMessage(insufficientFundsMessage({ need: formatPrice(due, decimals), have: formatPrice(balance.data ?? 0n, decimals) })); return; }
    if (!await stakeAllowedByPlaySettings(address, Number(stake) / 10 ** decimals)) { setMessage(PLAY_LIMIT_MESSAGE); return; }
    reset();
    if ((allowance.data ?? 0n) < due) {
      setLastAction("approve");
      const atAGo = 100n * 10n ** BigInt(decimals);
      writeContract({ address: feeTokenAddress!, abi: feeTokenAbi, functionName: "approve", args: [parlay!, due > atAGo ? due : atAGo], chainId: transaction.chainId });
      return;
    }
    setLastAction("create");
    writeContract({
      address: parlay!, abi: parlayAbi, functionName: "create",
      args: [ordered.map((leg) => BigInt(leg.marketId)), ordered.map((leg) => leg.yesSide), stake], chainId: transaction.chainId,
    });
  }

  const busy = isPending || (Boolean(txHash) && receipt.isLoading);
  return createPortal(
    <div className="match-picks-backdrop" onClick={onClose}>
      <div className="match-picks parlay-panel" role="dialog" aria-modal="true" aria-label="Your parlay" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="match-picks-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <span className="eyebrow">ROLLING PARLAY</span>
        <h3>Your parlay</h3>
        <p className="trade-note">Picks run in the order their markets close. Each win rolls the whole payout into the next pick (each stake pays the market's {feeLabel} trading fee). If a later market has already closed when a pick settles, the parlay ends and pays what it has.</p>
        {agentStake !== null && <p className="stake-disabled-note" role="note">{AGENT_PREFILL_NOTE}</p>}
        {linkAmountWarning(agentStake, stakeText) && <p className="stake-disabled-note" role="alert">{linkAmountWarning(agentStake, stakeText)}</p>}
        <ul>
          {ordered.map((leg, index) => (
            <li key={leg.marketId}>
              <span>{index + 1}. {leg.yesSide ? "YES" : "NO"} · {leg.question}</span>
              <button type="button" disabled={busy} onClick={() => setLegs(removeLeg(legs, leg.marketId))} aria-label={`Remove pick ${index + 1}`}>Remove</button>
            </li>
          ))}
        </ul>
        <label style={{ marginTop: 12 }}>Stake ({FEE_TOKEN_SYMBOL})
          <input inputMode="decimal" value={stakeText} onChange={(event) => setStakeText(event.target.value)} placeholder="10" />
        </label>
        {due > 0n && <p className="trade-note">You pay {formatPrice(due, decimals)} {FEE_TOKEN_SYMBOL} (stake plus the first pick's {feeLabel} fee).</p>}
        <button type="button" disabled={busy || ordered.length < 2} onClick={() => void place()} style={{ width: "100%", marginTop: 8 }}>Place parlay</button>
        {busy && <p className="trade-note" role="status">Waiting for confirmation…</p>}
        {message && <p className="trade-message" role="status">{message}</p>}
      </div>
    </div>,
    document.body,
  );
}

/** How many of the newest parlays are read for "My parlays". */
const RECENT_PARLAYS = 500n;

/** Portfolio (mainnet): your parlays, where each one stands, and Withdraw once it is done. */
export function MyParlays() {
  const transaction = useSelectedTransactionContext();
  const parlay = transaction.parlayAddress;
  const { address } = useAccount();
  const chainId = useChainId();
  const decimals = transaction.feeTokenDecimals;
  const [message, setMessage] = useState("");
  const enabled = Boolean(parlay && address && transaction.isReady && chainId === transaction.chainId);
  const count = useReadContract({ address: parlay ?? undefined, abi: parlayAbi, functionName: "parlayCount", query: { enabled, refetchInterval: 30_000 } });
  const ids = useMemo(() => {
    const total = (count.data as bigint | undefined) ?? 0n;
    const list: bigint[] = [];
    for (let id = total; id > 0n && total - id < RECENT_PARLAYS; id--) list.push(id);
    return list;
  }, [count.data]);
  const reads = useReadContracts({
    contracts: parlay ? ids.map((id) => ({ address: parlay, abi: parlayAbi, functionName: "parlays" as const, args: [id] as const })) : [],
    query: { enabled: enabled && ids.length > 0, refetchInterval: 30_000 },
  });
  const mine = (reads.data ?? []).flatMap((read, index) => {
    if (read.status !== "success" || !address) return [];
    const [owner, legCount, current, done, amount, payout] = read.result as readonly [string, number, number, boolean, bigint, bigint];
    return owner.toLowerCase() === address.toLowerCase() ? [{ id: ids[index], legCount, current, done, amount, payout }] : [];
  });
  const { writeContract, data: txHash, isPending, error } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });
  useEffect(() => { if (error) setMessage(friendlyError(error, "Transaction failed.")); }, [error]);
  useEffect(() => { if (receipt.isSuccess) { setMessage("Paid to your wallet."); void reads.refetch(); } }, [receipt.isSuccess]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!parlay || !address || !transaction.isReady || chainId !== transaction.chainId) return null;
  const shown = (value: bigint) => formatPrice(value, decimals);
  const busy = isPending || (Boolean(txHash) && receipt.isLoading);
  return (
    <section className="parlay-panel" aria-label="My parlays">
      <span className="eyebrow">ROLLING PARLAYS</span>
      <h3>My parlays</h3>
      {mine.length === 0 && <p className="trade-note">No parlays yet. Open a market and tap Add YES or Add NO under “Add to a parlay”.</p>}
      <ul>
        {mine.map((item) => (
          <li key={item.id.toString()}>
            <span>#{item.id.toString()} · {item.done
              ? item.payout > 0n ? `Done · ${shown(item.payout)} ${FEE_TOKEN_SYMBOL} to collect` : "Ended"
              : `Pick ${item.current + 1} of ${item.legCount} · ${shown(item.amount)} ${FEE_TOKEN_SYMBOL} riding`}</span>
            {item.done && item.payout > 0n && (
              <button type="button" disabled={busy || !transaction.isReady || chainId !== transaction.chainId}
                onClick={() => { setMessage(""); writeContract({ address: parlay, abi: parlayAbi, functionName: "withdraw", args: [item.id], chainId: transaction.chainId }); }}>Withdraw</button>
            )}
          </li>
        ))}
      </ul>
      {message && <p className="trade-message" role="status">{message}</p>}
    </section>
  );
}
