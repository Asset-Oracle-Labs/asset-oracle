import { useMemo } from "react";
import type { Address } from "viem";
import { useReadContract, useReadContracts } from "wagmi";
import { CONFIGURED_CHAIN_ID, feeTokenDecimals } from "../contracts/assetOracle";
import { positionExchangeAbi } from "../contracts/mainnetExtras";
import { NETWORK } from "../config/network";
import { productionChainById } from "../config/productionChainRegistry";
import type { ExchangeOrder } from "../utils/orderBook";

/** How many of the newest orders are read (orders are deleted when filled or cancelled), as in PositionTrade. */
const RECENT_ORDERS = 300n;

/** The exchange's newest live orders, on the site's own chain (mainnet only). */
export function useExchangeOrders(enabled: boolean) {
  const exchange = NETWORK.isTestnet ? undefined : productionChainById(CONFIGURED_CHAIN_ID)?.contracts.positionExchange as Address | undefined;
  const on = enabled && Boolean(exchange);
  const count = useReadContract({ address: exchange, abi: positionExchangeAbi, functionName: "orderCount", chainId: CONFIGURED_CHAIN_ID, query: { enabled: on, refetchInterval: 15_000 } });
  const unitRead = useReadContract({ address: exchange, abi: positionExchangeAbi, functionName: "unit", chainId: CONFIGURED_CHAIN_ID, query: { enabled: on } });
  const ids = useMemo(() => {
    const total = (count.data as bigint | undefined) ?? 0n;
    const list: bigint[] = [];
    for (let id = total; id > 0n && total - id < RECENT_ORDERS; id--) list.push(id);
    return list;
  }, [count.data]);
  const reads = useReadContracts({
    contracts: exchange ? ids.map((id) => ({ address: exchange, abi: positionExchangeAbi, functionName: "orders" as const, args: [id] as const, chainId: CONFIGURED_CHAIN_ID })) : [],
    query: { enabled: on && ids.length > 0, refetchInterval: 15_000 },
  });
  const orders: ExchangeOrder[] = (reads.data ?? []).flatMap((read, index) => {
    if (read.status !== "success") return [];
    const [maker, market, side, isSell, amount, price, deposit] = read.result as readonly [string, bigint, boolean, boolean, bigint, bigint, bigint];
    return [{ id: ids[index], maker, marketId: market, yesSide: side, isSell, amount, price, deposit }];
  });
  const decimals = feeTokenDecimals();
  const unit = (unitRead.data as bigint | undefined) ?? 10n ** BigInt(decimals);
  const refetch = () => Promise.all([count.refetch(), reads.refetch()]);
  return { orders, unit, decimals, loading: on && (count.isPending || (ids.length > 0 && reads.isPending)), available: Boolean(exchange), refetch };
}
