import { useEffect, useState } from "react";
import type { Hash } from "viem";
import { usePublicClient } from "wagmi";
import { CONFIGURED_CHAIN_ID } from "../contracts/assetOracle";

/** When a market opened: the time of the block its creation transaction landed in, as "22 Dec 2026, 06:00". */
export function useOpenedAt(creationTx: string | null | undefined): string | null {
  const publicClient = usePublicClient({ chainId: CONFIGURED_CHAIN_ID });
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  useEffect(() => {
    if (!publicClient || !creationTx || !/^0x[0-9a-fA-F]{64}$/.test(creationTx)) return;
    let cancelled = false;
    (async () => {
      const receipt = await publicClient.getTransactionReceipt({ hash: creationTx as Hash });
      const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
      if (cancelled) return;
      setOpenedAt(new Date(Number(block.timestamp) * 1000).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }));
    })().catch(() => undefined);
    return () => { cancelled = true; };
  }, [publicClient, creationTx]);
  return openedAt;
}
