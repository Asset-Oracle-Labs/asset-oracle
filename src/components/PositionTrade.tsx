import "./MainnetTrading.css";
import { useEffect, useMemo, useState } from "react";
import { parseUnits, type Address } from "viem";
import { useAccount, useChainId, useReadContract, useReadContracts, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { FEE_TOKEN_SYMBOL, feeTokenAbi } from "../contracts/assetOracle";
import { marketManagerV6Abi, positionExchangeAbi } from "../contracts/mainnetExtras";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { NETWORK } from "../config/network";
import { bookFor, cashOutQuote, costOf, formatPrice, parsePrice, type ExchangeOrder } from "../utils/orderBook";
import { friendlyError } from "../utils/friendlyError";
import { insufficientFundsMessage } from "../utils/funds";
import { AGENT_PREFILL_NOTE, linkAmountWarning, readAgentPrefill } from "../utils/agentLink";
import { stakeAllowedByPlaySettings } from "../markets/marketApi";
import { useViewOnlyWallet } from "../ui/viewOnlyWallet";
import { VIEW_ONLY_NOTE } from "../utils/viewOnlyWallet";
import { useExchangeGatewayReady } from "../config/useExchangeGatewayReady";

const PLAY_LIMIT_MESSAGE = "This wallet has a daily limit or a break in place, so this position can't be bought now. See Portfolio → Responsible play.";

/** How many of the newest orders are read for the book (orders are deleted when filled or cancelled). */
const RECENT_ORDERS = 300n;

type Action = "allow" | "approve" | "cashout" | "buynow" | "place" | "cancel";

/**
 * Mainnet (Markets V6): cash out early or trade at your own price. Every trade is between two users: the exchange
 * never takes a side and the treasury only receives the 1% fee, paid by the seller.
 */
export default function PositionTrade({ marketId, managerAddress, closeTime }: { marketId: bigint; managerAddress: Address; closeTime: number }) {
  const transaction = useSelectedTransactionContext();
  const exchange = transaction.positionExchangeAddress as Address | undefined;
  const feeTokenAddress = transaction.feeTokenAddress as Address | undefined;
  const activeManager = transaction.managerAddress && managerAddress.toLowerCase() === transaction.managerAddress.toLowerCase()
    ? transaction.managerAddress as Address : undefined;
  const { address, isConnected } = useAccount();
  const viewOnly = useViewOnlyWallet();
  const chainId = useChainId();
  const onChain = transaction.isReady && chainId === transaction.chainId;
  const decimals = transaction.feeTokenDecimals;
  // A link an AI assistant prepared (?trade=..&side=..&amount=..&price=..&via=agent) fills in the fields; the person
  // still checks them and presses the button, and every usual check runs.
  const [agentPrefill] = useState(() => readAgentPrefill(window.location.search));
  const agentTrade = agentPrefill.trade;
  const [yesSide, setYesSide] = useState(() => agentPrefill.side !== "no");
  const [mode, setMode] = useState<"sell" | "buy">(() => (agentTrade === "buy" || agentTrade === "buynow" ? "buy" : "sell"));
  const [amountText, setAmountText] = useState(() => (agentTrade ? agentPrefill.amount ?? "" : ""));
  const [priceText, setPriceText] = useState(() => (agentTrade === "sell" || agentTrade === "buy" ? agentPrefill.price ?? "" : ""));
  const [message, setMessage] = useState("");
  const [lastAction, setLastAction] = useState<Action | null>(null);
  const open = closeTime * 1000 > Date.now();

  const enabled = Boolean(exchange && activeManager && feeTokenAddress) && open && onChain;
  const count = useReadContract({ address: exchange ?? undefined, abi: positionExchangeAbi, functionName: "orderCount", query: { enabled, refetchInterval: 15_000 } });
  const settings = useReadContracts({
    contracts: exchange ? [
      { address: exchange, abi: positionExchangeAbi, functionName: "feeBps" as const },
      { address: exchange, abi: positionExchangeAbi, functionName: "unit" as const },
    ] : [],
    query: { enabled },
  });
  const feeBps = settings.data?.[0]?.status === "success" ? settings.data[0].result as bigint : 100n;
  const unit = settings.data?.[1]?.status === "success" ? settings.data[1].result as bigint : 10n ** BigInt(decimals);

  const ids = useMemo(() => {
    const total = (count.data as bigint | undefined) ?? 0n;
    const list: bigint[] = [];
    for (let id = total; id > 0n && total - id < RECENT_ORDERS; id--) list.push(id);
    return list;
  }, [count.data]);
  const orderReads = useReadContracts({
    contracts: exchange ? ids.map((id) => ({ address: exchange, abi: positionExchangeAbi, functionName: "orders" as const, args: [id] as const })) : [],
    query: { enabled: enabled && ids.length > 0, refetchInterval: 15_000 },
  });
  const orders: ExchangeOrder[] = (orderReads.data ?? []).flatMap((read, index) => {
    if (read.status !== "success") return [];
    const [maker, market, side, isSell, amount, price, deposit] = read.result as readonly [string, bigint, boolean, boolean, bigint, bigint, bigint];
    return [{ id: ids[index], maker, marketId: market, yesSide: side, isSell, amount, price, deposit }];
  });
  const { sells, buys } = bookFor(orders, marketId, yesSide);
  const mine = orders.filter((order) => address && order.maker.toLowerCase() === address.toLowerCase() && order.marketId === marketId && order.amount > 0n);

  const position = useReadContract({
    address: activeManager!, abi: marketManagerV6Abi, functionName: "positions", args: [marketId, address!],
    query: { enabled: enabled && Boolean(address), refetchInterval: 15_000 },
  });
  const operator = useReadContract({
    address: managerAddress, abi: marketManagerV6Abi, functionName: "positionOperator", args: [address!, exchange!],
    query: { enabled: enabled && Boolean(address) },
  });
  // Final audit AUD-M3: on the next contract version, the approval waits until the exchange is linked to this chain's
  // Agent Allowance contract.
  const gatewayReady = useExchangeGatewayReady(transaction.chainId, exchange);
  const allowance = useReadContract({
    address: feeTokenAddress!, abi: feeTokenAbi, functionName: "allowance", args: [address!, exchange!],
    query: { enabled: enabled && Boolean(address) && onChain, refetchInterval: 15_000 },
  });
  const balance = useReadContract({
    address: feeTokenAddress!, abi: feeTokenAbi, functionName: "balanceOf", args: [address!],
    query: { enabled: enabled && Boolean(address) && onChain },
  });
  const held = position.data ? (yesSide ? position.data[0] : position.data[1]) : 0n;

  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });
  useEffect(() => { if (error) setMessage(friendlyError(error, "Transaction failed.")); }, [error]);
  useEffect(() => {
    if (!receipt.isSuccess) return;
    void Promise.all([count.refetch(), orderReads.refetch(), position.refetch(), operator.refetch(), allowance.refetch(), balance.refetch()]);
    const done: Record<Action, string> = {
      allow: "Trading allowed. Press the button again to continue.",
      approve: `${FEE_TOKEN_SYMBOL} approved. Press the button again to continue.`,
      cashout: "Cashed out. The money is in your wallet.",
      buynow: "Bought. The position is in your wallet.",
      place: "Order placed. It waits until someone takes it or the market closes.",
      cancel: "Order cancelled.",
    };
    if (lastAction) setMessage(done[lastAction]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt.isSuccess]);

  if (!exchange || !open) return null;

  let amount = 0n;
  try { amount = amountText.trim() ? parseUnits(amountText.trim(), decimals) : 0n; } catch { amount = 0n; }
  const price = parsePrice(priceText, decimals);
  const shown = (value: bigint) => formatPrice(value, decimals);
  const busy = isPending || (Boolean(txHash) && receipt.isLoading);
  // The Support admin wallet sees the book and prices but every trade button stays off.
  const locked = busy || viewOnly;
  const sideLabel = yesSide ? "YES" : "NO";
  const bestBuy = buys[0];
  const bestSell = sells.find((order) => !address || order.maker.toLowerCase() !== address.toLowerCase());

  function ready(): boolean {
    setMessage("");
    if (viewOnly) { setMessage(VIEW_ONLY_NOTE); return false; }
    if (!isConnected || !address) { setMessage("Connect your wallet first."); return false; }
    if (!onChain) { setMessage(`Switch your wallet to ${NETWORK.label}.`); return false; }
    reset();
    return true;
  }
  function needsOperator(): boolean {
    if (operator.data) return false;
    if (!gatewayReady) {
      setMessage("Selling positions opens once the exchange on this network has finished its setup. Try again shortly.");
      return true;
    }
    setLastAction("allow");
    writeContract({ address: activeManager!, abi: marketManagerV6Abi, functionName: "setPositionOperator", args: [exchange!, true], chainId: transaction.chainId });
    return true;
  }
  function needsApproval(cost: bigint): boolean {
    if ((allowance.data ?? 0n) >= cost) return false;
    if ((balance.data ?? 0n) < cost) { setMessage(insufficientFundsMessage({ need: formatPrice(cost, decimals), have: formatPrice(balance.data ?? 0n, decimals) })); return true; }
    setLastAction("approve");
    // Allow at least 100 at a go (owner's rule), never unlimited.
    const atAGo = 100n * 10n ** BigInt(decimals);
    writeContract({ address: feeTokenAddress!, abi: feeTokenAbi, functionName: "approve", args: [exchange!, cost > atAGo ? cost : atAGo], chainId: transaction.chainId });
    return true;
  }

  function cashOut() {
    if (!ready() || !bestBuy) return;
    const take = (amount > 0n ? amount : held) > bestBuy.amount ? bestBuy.amount : (amount > 0n ? amount : held);
    if (take <= 0n || take > held) { setMessage(`You hold ${shown(held)} ${FEE_TOKEN_SYMBOL} on ${sideLabel}.`); return; }
    if (needsOperator()) return;
    setLastAction("cashout");
    writeContract({ address: exchange!, abi: positionExchangeAbi, functionName: "fillBuy", args: [bestBuy.id, take], chainId: transaction.chainId });
  }
  /** Deep audit D18: buying a position spends money like a stake, so the wallet's own play limits apply too. */
  async function playLimitAllows(cost: bigint): Promise<boolean> {
    if (!address || await stakeAllowedByPlaySettings(address, Number(cost) / 10 ** decimals)) return true;
    setMessage(PLAY_LIMIT_MESSAGE);
    return false;
  }
  async function buyNow() {
    if (!ready() || !bestSell) return;
    const take = amount > 0n && amount < bestSell.amount ? amount : bestSell.amount;
    const cost = costOf(take, bestSell.price, unit);
    if (!await playLimitAllows(cost)) return;
    if (needsApproval(cost)) return;
    setLastAction("buynow");
    writeContract({ address: exchange!, abi: positionExchangeAbi, functionName: "fillSell", args: [bestSell.id, take], chainId: transaction.chainId });
  }
  async function place() {
    if (!ready()) return;
    if (amount <= 0n || !price) { setMessage("Enter an amount and a price."); return; }
    if (mode === "sell") {
      if (amount > held) { setMessage(`You hold ${shown(held)} ${FEE_TOKEN_SYMBOL} on ${sideLabel}.`); return; }
      if (needsOperator()) return;
      setLastAction("place");
      writeContract({ address: exchange!, abi: positionExchangeAbi, functionName: "placeSell", args: [marketId, yesSide, amount, price], chainId: transaction.chainId });
    } else {
      if (!await playLimitAllows(costOf(amount, price, unit))) return;
      if (needsApproval(costOf(amount, price, unit))) return;
      setLastAction("place");
      writeContract({ address: exchange!, abi: positionExchangeAbi, functionName: "placeBuy", args: [marketId, yesSide, amount, price], chainId: transaction.chainId });
    }
  }
  function cancel(order: ExchangeOrder) {
    if (!ready()) return;
    setLastAction("cancel");
    writeContract({ address: exchange!, abi: positionExchangeAbi, functionName: "cancel", args: [order.id], chainId: transaction.chainId });
  }

  const cashTake = bestBuy ? ((amount > 0n ? amount : held) > bestBuy.amount ? bestBuy.amount : (amount > 0n ? amount : held)) : 0n;
  const quote = bestBuy && cashTake > 0n ? cashOutQuote(bestBuy, cashTake, unit, feeBps) : null;
  const feeText = `${Number(feeBps) / 100}%`;

  return (
    <section className="trade-panel" aria-labelledby={`trade-${marketId}`}>
      <span className="eyebrow">CASH OUT EARLY</span>
      <h3 id={`trade-${marketId}`}>Trade this position</h3>
      <p className="trade-note">Sell your position to another player before the market closes, or buy one at your price. Trades are between players only; a {feeText} fee on the money is paid by the seller.</p>
      {agentPrefill.fromAgent && agentTrade && <p className="stake-disabled-note" role="note">{AGENT_PREFILL_NOTE} {{
        cashout: "Press Cash out now.", buynow: "Press Buy now.", sell: "Press Place sell order.", buy: "Press Place buy order.",
      }[agentTrade]}</p>}
      {agentTrade && linkAmountWarning(agentPrefill.amount, amountText) && <p className="stake-disabled-note" role="alert">{linkAmountWarning(agentPrefill.amount, amountText)}</p>}
      <div className="trade-toggle" role="group" aria-label="Side">
        <button type="button" className={yesSide ? "active" : ""} aria-pressed={yesSide} onClick={() => setYesSide(true)}>YES</button>
        <button type="button" className={!yesSide ? "active" : ""} aria-pressed={!yesSide} onClick={() => setYesSide(false)}>NO</button>
      </div>
      {address && <p className="trade-held">You hold <strong>{shown(held)} {FEE_TOKEN_SYMBOL}</strong> on {sideLabel}.</p>}

      <div className="trade-quick">
        <div>
          <span className="trade-label">Best offer to buy {sideLabel}</span>
          <strong>{bestBuy ? `${shown(bestBuy.price)} per 1 · up to ${shown(bestBuy.amount)}` : "None yet"}</strong>
          {quote && held > 0n && <small>Cash out {shown(cashTake)} now: you get {shown(quote.net)} {FEE_TOKEN_SYMBOL}</small>}
          <button type="button" disabled={locked || !bestBuy || held === 0n} onClick={cashOut}>Cash out now</button>
        </div>
        <div>
          <span className="trade-label">Cheapest {sideLabel} for sale</span>
          <strong>{bestSell ? `${shown(bestSell.price)} per 1 · ${shown(bestSell.amount)} available` : "None yet"}</strong>
          <button type="button" disabled={locked || !bestSell} onClick={() => { void buyNow(); }}>Buy now</button>
        </div>
      </div>

      <div className="trade-order">
        <div className="trade-toggle" role="group" aria-label="Order type">
          <button type="button" className={mode === "sell" ? "active" : ""} aria-pressed={mode === "sell"} onClick={() => setMode("sell")}>Sell at my price</button>
          <button type="button" className={mode === "buy" ? "active" : ""} aria-pressed={mode === "buy"} onClick={() => setMode("buy")}>Buy at my price</button>
        </div>
        <label>Amount ({FEE_TOKEN_SYMBOL} of stake)
          <input inputMode="decimal" value={amountText} onChange={(event) => setAmountText(event.target.value)} placeholder={mode === "sell" && held > 0n ? shown(held) : "10"} />
        </label>
        <label>Price per 1 {FEE_TOKEN_SYMBOL} of stake
          <input inputMode="decimal" value={priceText} onChange={(event) => setPriceText(event.target.value)} placeholder="0.60" />
        </label>
        {price && amount > 0n && <p className="trade-note">{mode === "sell"
          ? `If filled you get ${shown(costOf(amount, price, unit) - (costOf(amount, price, unit) * feeBps) / 10_000n)} ${FEE_TOKEN_SYMBOL} after the fee.`
          : `${shown(costOf(amount, price, unit))} ${FEE_TOKEN_SYMBOL} waits in the exchange until filled or cancelled.`}</p>}
        <button type="button" disabled={locked} onClick={() => { void place(); }}>{mode === "sell" ? "Place sell order" : "Place buy order"}</button>
      </div>

      {mine.length > 0 && <div className="trade-mine">
        <span className="trade-label">Your open orders</span>
        <ul>
          {mine.map((order) => (
            <li key={order.id.toString()}>
              <span>{order.isSell ? "Sell" : "Buy"} {order.yesSide ? "YES" : "NO"} · {shown(order.amount)} at {shown(order.price)}</span>
              <button type="button" disabled={locked} onClick={() => cancel(order)}>Cancel</button>
            </li>
          ))}
        </ul>
      </div>}
      {viewOnly && <p className="stake-disabled-note" role="status">{VIEW_ONLY_NOTE}</p>}
      {busy && <p className="trade-note" role="status">Waiting for confirmation…</p>}
      {message && <p className="trade-message" role="status">{message}</p>}
    </section>
  );
}
