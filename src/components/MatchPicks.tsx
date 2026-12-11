import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { X } from "lucide-react";
import { parseUnits, type Address } from "viem";
import { useAccount, useChainId, useReadContract, useReadContracts, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import MatchBanner from "./MatchBanner";
import { useCountdown } from "./MatchCard";
import { matchRows, type MatchGroup, type MatchMarket, type PickOption } from "../utils/matchCards";
import {
  FEE_TOKEN_SYMBOL, assetOracleMarketManagerAbi,
  feeTokenAbi,
} from "../contracts/assetOracle";
import { marketManagerV5Abi } from "../contracts/assetOracleVerify";
import { NETWORK } from "../config/network";
import { stakeAllowedByPlaySettings } from "../markets/marketApi";
import { getStakeTotalWithFee, winnerPayout } from "../utils/stakeFee";
import ShareCardButton, { type ShareCardData } from "./ShareCardButton";
import { friendlyError } from "../utils/friendlyError";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";

const MAX_PICKS = 10;
const PLAY_LIMIT_MESSAGE = "This wallet has a daily limit or a break in place, so these picks can't be placed now. See Portfolio → Responsible play.";

/**
 * Milestone 3 inside view of a match card: every market on the match as a row with two options. The player taps one
 * option per row they want, types one amount, and it is multiplied by the number of picks. On Markets V5 every pick goes
 * in one transaction (stakeMany); the older testnet contract takes one pick at a time.
 */
export default function MatchPicks<T extends MatchMarket>({ group, onClose }: { group: MatchGroup<T>; onClose: () => void }) {
  const rows = useMemo(() => matchRows(group), [group]);
  const [picks, setPicks] = useState<Map<string, PickOption<T>>>(new Map());
  const [amountText, setAmountText] = useState("");
  const [message, setMessage] = useState("");
  const [placed, setPlaced] = useState(false);
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const transaction = useSelectedTransactionContext();
  const feeTokenAddress = transaction.feeTokenAddress as Address | undefined;
  const decimals = transaction.feeTokenDecimals;
  const activeManager = transaction.managerAddress as Address | undefined;
  const ready = transaction.isReady && chainId === transaction.chainId && Boolean(activeManager && feeTokenAddress);
  const oneTransaction = NETWORK.settlementFeeOnProfit; // Markets V5 (mainnet, or the testnet V5 trial) has stakeMany.
  const countdown = useCountdown(Date.parse(group.closesAt));
  const groupManager = group.markets[0]?.onchainManagerAddress;
  const manager = activeManager && groupManager && groupManager.toLowerCase() === activeManager.toLowerCase() ? activeManager : null;

  const choose = (rowKey: string, option: PickOption<T>) => {
    setMessage("");
    setPicks((current) => {
      const next = oneTransaction ? new Map(current) : new Map<string, PickOption<T>>();
      const same = current.get(rowKey);
      if (same && same.market.id === option.market.id && same.yesSide === option.yesSide) next.delete(rowKey);
      else if (oneTransaction && next.size >= MAX_PICKS && !next.has(rowKey)) setMessage(`At most ${MAX_PICKS} picks at once.`);
      else next.set(rowKey, option);
      return next;
    });
  };

  let amount = 0n;
  try { amount = amountText.trim() ? parseUnits(amountText.trim(), decimals) : 0n; } catch { amount = 0n; }
  const chosen = [...picks.values()];
  const totalStake = amount * BigInt(chosen.length);
  const totalDue = chosen.reduce((sum) => sum + getStakeTotalWithFee(amount), 0n);
  const shown = (value: bigint) => (Number(value) / 10 ** feeTokenDecimals()).toLocaleString("en-US", { maximumFractionDigits: 2 });

  const allowance = useReadContract({
    address: feeTokenAddress!, abi: feeTokenAbi, functionName: "allowance", args: [address!, manager!],
    query: { enabled: Boolean(address && manager) && ready, refetchInterval: 10_000 },
  });
  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });
  const [lastAction, setLastAction] = useState<"approve" | "stake" | null>(null);

  useEffect(() => { if (error) setMessage(friendlyError(error, "Transaction failed.")); }, [error]);
  useEffect(() => {
    if (!receipt.isSuccess) return;
    if (lastAction === "approve") {
      void allowance.refetch();
      setMessage(`${FEE_TOKEN_SYMBOL} approved. Press Place again to confirm your picks.`);
    } else if (lastAction === "stake") {
      setPlaced(true);
      setMessage(chosen.length === 1 ? "Pick placed." : `${chosen.length} picks placed in one transaction.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt.isSuccess]);

  async function place() {
    setMessage("");
    if (!isConnected || !address) { setMessage("Connect your wallet first."); return; }
    if (!ready) { setMessage(`Switch your wallet to ${NETWORK.label}.`); return; }
    if (!manager || chosen.length === 0 || amount <= 0n) return;
    if (chosen.some((option) => !option.market.onchainMarketId)) { setMessage("One of these markets is not on-chain yet. Try again shortly."); return; }
    if (!await stakeAllowedByPlaySettings(address, Number(totalStake) / 10 ** feeTokenDecimals())) { setMessage(PLAY_LIMIT_MESSAGE); return; }
    reset();
    if ((allowance.data ?? 0n) < totalDue) {
      setLastAction("approve");
      // Allow at least 100 at a go, so the next picks need one tap (owner's rule, 7 Dec 2026).
      const atAGo = 100n * 10n ** BigInt(feeTokenDecimals());
      writeContract({ address: feeTokenAddress!, abi: feeTokenAbi, functionName: "approve", args: [manager, totalDue > atAGo ? totalDue : atAGo], chainId: transaction.chainId });
      return;
    }
    setLastAction("stake");
    if (oneTransaction) {
      writeContract({
        address: manager, abi: marketManagerV5Abi, functionName: "stakeMany",
        args: [chosen.map((option) => BigInt(option.market.onchainMarketId!)), chosen.map((option) => option.yesSide), chosen.map(() => amount)], chainId: transaction.chainId,
      });
    } else {
      const option = chosen[0];
      writeContract({ address: manager, abi: assetOracleMarketManagerAbi, functionName: "stake", args: [BigInt(option.market.onchainMarketId!), option.yesSide, amount], chainId: transaction.chainId });
    }
  }

  // After the picks are placed: "Share my card" for each pick, as on a market's own page (owner's request, 7 Dec 2026).
  const placedReads = useReadContracts({
    contracts: placed && manager ? chosen.map((option) => ({
      address: manager, abi: assetOracleMarketManagerAbi, functionName: "getMarket" as const, args: [BigInt(option.market.onchainMarketId!)] as const, chainId: transaction.chainId,
    })) : [],
    query: { enabled: placed && Boolean(manager) },
  });
  const shareCards: ShareCardData[] = placed ? chosen.map((option, index) => {
    const read = placedReads.data?.[index];
    const data = read?.status === "success" ? read.result as unknown as { question: string; totalYes: bigint; totalNo: bigint; totalStaked: bigint; closeTime: bigint } : null;
    const decimals = feeTokenDecimals();
    const toNumber = (value: bigint) => Number(value) / 10 ** decimals;
    const fmt = (value: bigint) => toNumber(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
    const sidePool = data ? (option.yesSide ? data.totalYes : data.totalNo) : 0n;
    const payout = data && sidePool > 0n ? winnerPayout(amount, sidePool, data.totalStaked, 1_000n, NETWORK.settlementFeeOnProfit) : amount;
    const oddsYes = data && data.totalStaked > 0n ? Number((data.totalYes * 100n) / data.totalStaked) : null;
    return {
      kind: "prediction", marketId: option.market.onchainMarketId ?? option.market.id, question: data?.question || option.market.question,
      category: "Sports", side: option.yesSide ? "YES" : "NO", staked: fmt(amount), payout: fmt(payout), stakedValue: toNumber(amount), payoutValue: toNumber(payout),
      firstIn: data ? data.totalStaked - sidePool === 0n : undefined, oddsYes, pool: data ? fmt(data.totalStaked) : null, closesAt: data ? Number(data.closeTime) : Date.parse(option.market.closesAt) / 1000,
    };
  }) : [];

  // The page behind the opened card stays still; only the card scrolls. Escape closes it.
  useBodyScrollLock(true);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const busy = isPending || (Boolean(txHash) && receipt.isLoading);
  const sport = group.sport === "basketball" || group.sport === "american-football" || group.sport === "tennis" ? group.sport : "football";
  // Rendered on <body> so no parent (animations, transforms, stacking) can push page content over the card.
  return createPortal(
    <div className="match-picks-backdrop" role="dialog" aria-modal="true" aria-label={`${group.home} vs ${group.away} markets`} onClick={onClose}>
      <div className="match-picks" onClick={(event) => event.stopPropagation()}>
        <button className="match-picks-close" type="button" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <MatchBanner identity={{ home: { name: group.home, crest: group.homeCrest }, away: { name: group.away, crest: group.awayCrest }, competition: group.competition || undefined, sport, kickoffMs: Date.parse(group.closesAt) }} />
        <p className="match-picks-countdown">{countdown ? <>Closes at kickoff · {countdown} left</> : "Closed: match in progress"}</p>
        {rows.map((row) => (
          <section className="match-picks-row" key={row.key}>
            <p className="match-picks-question">{row.title}</p>
            <div className="match-picks-options">
              {row.options.map((option) => {
                const selected = picks.get(row.key);
                const active = Boolean(selected && selected.market.id === option.market.id && selected.yesSide === option.yesSide);
                return (
                  <button
                    key={`${option.market.id}-${option.yesSide}`}
                    type="button"
                    className={`match-picks-option${active ? " active" : ""}`}
                    aria-pressed={active}
                    disabled={!countdown || placed}
                    onClick={() => choose(row.key, option)}
                  >
                    {option.label}
                    <small>{option.percent === null ? "–" : `${option.percent}%`}</small>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
        {!oneTransaction && <p className="match-picks-note">On this testnet contract picks go one at a time. One confirmation for several picks comes with the Markets V5 update.</p>}
        <label className="match-picks-amount-label" htmlFor="match-picks-amount">YOUR AMOUNT PER PICK</label>
        <div className="match-picks-amount">
          <input id="match-picks-amount" inputMode="decimal" placeholder="0" value={amountText} onChange={(event) => setAmountText(event.target.value.replace(/[^0-9.]/g, ""))} disabled={placed} />
          <span>{FEE_TOKEN_SYMBOL}</span>
        </div>
        <p className="match-picks-total">
          <span>{chosen.length} {chosen.length === 1 ? "pick" : "picks"} × {amountText || "0"}</span>
          <strong>{shown(totalStake)} {FEE_TOKEN_SYMBOL} total</strong>
        </p>
        <p className="match-picks-fee">Plus the 1% trading fee on each pick ({shown(totalDue - totalStake)} {FEE_TOKEN_SYMBOL}). Each pick wins or loses on its own.</p>
        <button className="primary-button match-picks-place" type="button" disabled={busy || placed || !countdown || chosen.length === 0 || amount <= 0n} onClick={() => void place()}>
          {busy ? "Confirm in your wallet…" : placed ? "Placed" : `Place ${chosen.length || ""} ${chosen.length === 1 ? "pick" : "picks"}`.replace("  ", " ")}
        </button>
        {oneTransaction && <p className="match-picks-fee">One confirmation in your wallet{(allowance.data ?? 0n) < totalDue && chosen.length > 0 ? ", after a one-time approval" : ""}.</p>}
        {message && <p className="match-picks-message" role="status">{message}</p>}
        {shareCards.map((card, index) => (
          <div className="share-card-row" key={`${card.marketId}-${index}`}>
            {shareCards.length > 1 && <span className="match-picks-fee">{chosen[index]?.label}</span>}
            <ShareCardButton data={card} address={address} />
          </div>
        ))}
      </div>
    </div>,
    document.body,
  );
}
