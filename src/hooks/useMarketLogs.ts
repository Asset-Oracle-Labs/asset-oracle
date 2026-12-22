import { useEffect, useState } from "react";
import { parseAbiItem, type Address, type Hash } from "viem";
import { usePublicClient } from "wagmi";
import { CONFIGURED_CHAIN_ID } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";
import { productionChainById } from "../config/productionChainRegistry";
import type { FillEvent, PlacedEvent, StakeEvent, TransferEvent } from "../utils/marketTrading";

const stakedEvent = parseAbiItem("event Staked(uint256 indexed marketId, address indexed user, bool yesSide, uint256 grossAmount, uint256 fee, uint256 netAmount)");
const transferEvent = parseAbiItem("event PositionTransferred(uint256 indexed marketId, address indexed from, address indexed to, bool yesSide, uint256 amount)");
const placedEvent = parseAbiItem("event OrderPlaced(uint256 indexed orderId, uint256 indexed marketId, address indexed maker, bool yesSide, bool isSell, uint256 amount, uint256 price)");
const filledEvent = parseAbiItem("event OrderFilled(uint256 indexed orderId, uint256 indexed marketId, address indexed taker, uint256 amount, uint256 paid, uint256 fee)");

/** Same piece size as Quick Rounds' history scan: the RPC answers ranges this long. */
const LOG_CHUNK = 20_000n;
const PARALLEL = 4;
/** Without a publication transaction, look back this far (well over a week on Asset Chain). */
const FALLBACK_LOOKBACK = 400_000n;

export type MarketLogs = {
  stakes: StakeEvent[];
  transfers: TransferEvent[];
  placed: PlacedEvent[];
  fills: FillEvent[];
  status: "idle" | "loading" | "ready" | "error";
};

const EMPTY: MarketLogs = { stakes: [], transfers: [], placed: [], fills: [], status: "idle" };

/**
 * A market's stakes, position transfers and exchange trades, read from the chain since the market was published.
 * Holders, Activity and the order book's last price come from these. Read once when a tab that needs them opens.
 */
export function useMarketLogs(marketId: string | null, managerAddress: string | null | undefined, publicationTx: string | null | undefined, enabled: boolean): MarketLogs {
  const publicClient = usePublicClient({ chainId: CONFIGURED_CHAIN_ID });
  const [logs, setLogs] = useState<MarketLogs>(EMPTY);

  useEffect(() => {
    if (!enabled || !publicClient || !marketId || !managerAddress || !/^0x[0-9a-fA-F]{40}$/.test(managerAddress)) return;
    let cancelled = false;
    const id = BigInt(marketId);
    const manager = managerAddress as Address;
    const exchange = NETWORK.isTestnet ? undefined : productionChainById(CONFIGURED_CHAIN_ID)?.contracts.positionExchange;
    setLogs((previous) => ({ ...previous, status: "loading" }));
    (async () => {
      const latest = await publicClient.getBlockNumber();
      let fromBlock = latest > FALLBACK_LOOKBACK ? latest - FALLBACK_LOOKBACK : 0n;
      if (publicationTx && /^0x[0-9a-fA-F]{64}$/.test(publicationTx)) {
        const receipt = await publicClient.getTransactionReceipt({ hash: publicationTx as Hash }).catch(() => null);
        if (receipt) fromBlock = receipt.blockNumber;
      }
      const ranges: Array<[bigint, bigint]> = [];
      for (let from = fromBlock; from <= latest; from += LOG_CHUNK) ranges.push([from, from + LOG_CHUNK - 1n > latest ? latest : from + LOG_CHUNK - 1n]);
      const result: MarketLogs = { stakes: [], transfers: [], placed: [], fills: [], status: "ready" };
      for (let i = 0; i < ranges.length; i += PARALLEL) {
        const batch = ranges.slice(i, i + PARALLEL);
        const pieces = await Promise.all(batch.map(async ([from, to]) => {
          const [stakes, transfers, placed, fills] = await Promise.all([
            publicClient.getLogs({ address: manager, event: stakedEvent, args: { marketId: id }, fromBlock: from, toBlock: to }),
            NETWORK.isTestnet ? Promise.resolve([]) : publicClient.getLogs({ address: manager, event: transferEvent, args: { marketId: id }, fromBlock: from, toBlock: to }).catch(() => []),
            exchange ? publicClient.getLogs({ address: exchange, event: placedEvent, args: { marketId: id }, fromBlock: from, toBlock: to }).catch(() => []) : Promise.resolve([]),
            exchange ? publicClient.getLogs({ address: exchange, event: filledEvent, args: { marketId: id }, fromBlock: from, toBlock: to }).catch(() => []) : Promise.resolve([]),
          ]);
          return { stakes, transfers, placed, fills };
        }));
        for (const piece of pieces) {
          for (const log of piece.stakes) if (log.args.user && log.args.yesSide !== undefined && log.args.netAmount !== undefined && log.blockNumber !== null) {
            result.stakes.push({ user: log.args.user, yesSide: log.args.yesSide, net: log.args.netAmount, block: log.blockNumber, logIndex: log.logIndex ?? 0 });
          }
          for (const log of piece.transfers) if (log.args.from && log.args.to && log.args.yesSide !== undefined && log.args.amount !== undefined && log.blockNumber !== null) {
            result.transfers.push({ from: log.args.from, to: log.args.to, yesSide: log.args.yesSide, amount: log.args.amount, block: log.blockNumber, logIndex: log.logIndex ?? 0 });
          }
          for (const log of piece.placed) if (log.args.orderId !== undefined && log.args.maker && log.args.yesSide !== undefined && log.args.isSell !== undefined && log.args.price !== undefined) {
            result.placed.push({ orderId: log.args.orderId, maker: log.args.maker, yesSide: log.args.yesSide, isSell: log.args.isSell, price: log.args.price });
          }
          for (const log of piece.fills) if (log.args.orderId !== undefined && log.args.taker && log.args.amount !== undefined && log.args.paid !== undefined && log.blockNumber !== null) {
            result.fills.push({ orderId: log.args.orderId, taker: log.args.taker, amount: log.args.amount, paid: log.args.paid, block: log.blockNumber, logIndex: log.logIndex ?? 0 });
          }
        }
        if (cancelled) return;
      }
      if (!cancelled) setLogs(result);
    })().catch(() => { if (!cancelled) setLogs({ ...EMPTY, status: "error" }); });
    return () => { cancelled = true; };
  }, [enabled, publicClient, marketId, managerAddress, publicationTx]);

  return logs;
}
