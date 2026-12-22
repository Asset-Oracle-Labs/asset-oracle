import { useEffect, useState } from "react";
import { formatUnits, type Address } from "viem";
import { useChainId, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { CONFIGURED_CHAIN_ID, FEE_TOKEN_SYMBOL } from "../contracts/assetOracle";
import { positionExchangeAbi } from "../contracts/mainnetExtras";
import { NETWORK } from "../config/network";
import { productionChainById } from "../config/productionChainRegistry";
import { useExchangeOrders } from "../hooks/useExchangeOrders";
import { friendlyError } from "../utils/friendlyError";
import type { WalletPositionRecord } from "../markets/marketApi";

const ZERO = "0x0000000000000000000000000000000000000000";

/** Portfolio: every open limit order this wallet has on the position exchange, across markets, with Cancel (mainnet). */
export default function MyOpenOrders({ address, positions, onOpenMarket }: { address: string; positions: readonly WalletPositionRecord[]; onOpenMarket: (marketId: string) => void }) {
  const exchange = NETWORK.isTestnet ? undefined : productionChainById(CONFIGURED_CHAIN_ID)?.contracts.positionExchange as Address | undefined;
  const { orders, decimals, loading, refetch } = useExchangeOrders(Boolean(exchange));
  const chainId = useChainId();
  const { switchChain, isPending: switching } = useSwitchChain();
  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });
  const [message, setMessage] = useState("");
  useEffect(() => { if (error) setMessage(friendlyError(error, "Cancel failed.")); }, [error]);
  useEffect(() => {
    if (!receipt.isSuccess) return;
    setMessage("Order cancelled. The money is back in your wallet.");
    reset();
    void refetch();
  }, [receipt.isSuccess, reset, refetch]);

  if (!exchange) return null;
  const mine = orders.filter((order) => order.maker.toLowerCase() !== ZERO && order.maker.toLowerCase() === address.toLowerCase() && order.amount > 0n);
  if (!loading && mine.length === 0) return null;
  const questions = new Map(positions.map((position) => [String(position.marketId), position.question]));
  const busy = isPending || receipt.isLoading;
  const onChain = chainId === CONFIGURED_CHAIN_ID;
  const fmt = (units: bigint) => Number(formatUnits(units, decimals)).toLocaleString("en-US", { maximumFractionDigits: 4 });

  return (
    <section className="pf-orders" aria-busy={loading}>
      <div className="pf-positions-head"><h2>Open orders</h2></div>
      {loading ? <p className="pf-muted">Reading your orders…</p> : (
        <ul className="pf-position-list">
          {mine.map((order) => (
            <li key={order.id.toString()} className="pf-position pf-order">
              <button type="button" className="pf-order-market" onClick={() => onOpenMarket(order.marketId.toString())}>
                {questions.get(order.marketId.toString()) ?? `Market #${order.marketId}`}
              </button>
              <span className="pf-position-meta">
                <span>{order.isSell ? "Sell" : "Buy"} <b className={order.yesSide ? "is-yes" : "is-no"}>{order.yesSide ? "YES" : "NO"}</b><span className="pf-muted"> · {fmt(order.amount)} at {fmt(order.price)} {FEE_TOKEN_SYMBOL}</span></span>
                {onChain
                  ? <button type="button" className="pf-order-cancel" disabled={busy} onClick={() => { setMessage(""); writeContract({ address: exchange, abi: positionExchangeAbi, functionName: "cancel", args: [order.id], chainId: CONFIGURED_CHAIN_ID }); }}>Cancel</button>
                  : <button type="button" className="pf-order-cancel" disabled={switching} onClick={() => switchChain({ chainId: CONFIGURED_CHAIN_ID })}>Switch to cancel</button>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {busy && <p className="pf-muted" role="status">Waiting for confirmation…</p>}
      {message && <p className="pf-muted" role="status">{message}</p>}
    </section>
  );
}
