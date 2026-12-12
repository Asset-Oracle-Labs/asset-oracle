import { useEffect } from "react";
import { formatUnits } from "viem";
import { useAccount, useChainId, useReadContract, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import {
  FEE_TOKEN_SYMBOL,
  assetOracleMarketManagerAbi,
} from "../contracts/assetOracle";
import { friendlyError } from "../utils/friendlyError";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";

/**
 * Contract actions for the owner and validators (contract version 3):
 * - accept ownership after a deploy or hand-over (two-step ownership),
 * - pause or resume new markets and stakes (claims and refunds are never paused),
 * - withdraw fees credited to the connected wallet (the bot also sends them on hourly).
 * On an older contract these reads fail and the panel shows nothing.
 * `parts` picks what to show (Admin → Settings shows ownership, pausing and fees under their own headings).
 */
export type ContractOwnerPart = "ownership" | "pause" | "fees";

export default function ContractOwnerPanel({ parts = ["ownership", "pause", "fees"] }: { parts?: ContractOwnerPart[] }) {
  const { address } = useAccount();
  const chainId = useChainId();
  const transaction = useSelectedTransactionContext();
  const manager = transaction.managerAddress as `0x${string}` | undefined;
  const tokenAddress = transaction.feeTokenAddress as `0x${string}` | undefined;
  const enabled = Boolean(manager && tokenAddress && address && transaction.isReady) && chainId === transaction.chainId;
  const read = { enabled, retry: false, refetchInterval: 30_000 } as const;

  const owner = useReadContract({ address: manager, abi: assetOracleMarketManagerAbi, functionName: "owner", query: read });
  const pendingOwner = useReadContract({ address: manager, abi: assetOracleMarketManagerAbi, functionName: "pendingOwner", query: read });
  const paused = useReadContract({ address: manager, abi: assetOracleMarketManagerAbi, functionName: "paused", query: read });
  const credited = useReadContract({
    address: manager, abi: assetOracleMarketManagerAbi, functionName: "withdrawable",
    args: [address!, tokenAddress!], query: read,
  });

  const { writeContract, data: txHash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });
  useEffect(() => {
    if (receipt.isSuccess) {
      void owner.refetch(); void pendingOwner.refetch(); void paused.refetch(); void credited.refetch();
    }
  }, [receipt.isSuccess]);

  if (!address || paused.isError || paused.data === undefined) return null;
  const me = address.toLowerCase();
  const isOwner = owner.data?.toLowerCase() === me;
  const isPendingOwner = pendingOwner.data?.toLowerCase() === me;
  const owed = credited.data ?? 0n;
  const showOwnership = parts.includes("ownership") && isPendingOwner;
  const showPause = parts.includes("pause") && isOwner;
  const showFees = parts.includes("fees") && owed > 0n;
  if (!showOwnership && !showPause && !showFees) return null;

  const busy = isPending || receipt.isLoading;
  const send = (functionName: "acceptOwnership" | "setPaused" | "withdraw", args?: readonly unknown[]) => {
    reset();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    writeContract({ address: manager!, abi: assetOracleMarketManagerAbi, functionName, args, chainId: transaction.chainId } as any);
  };

  return (
    <div className="validator-access-card" role="region" aria-label="Contract controls">
      <span>Contract controls</span>
      {showOwnership && <>
        <strong>You have been offered ownership of the market contract.</strong>
        <button type="button" className="primary-button" disabled={busy} onClick={() => send("acceptOwnership")}>
          {busy ? "Confirm in wallet…" : "Accept ownership"}
        </button>
      </>}
      {showPause && <>
        <strong>{paused.data ? "New markets and stakes are paused." : "Markets and stakes are running."}</strong>
        <span>Pausing never stops claims, refunds, votes or payouts.</span>
        <button type="button" className={paused.data ? "primary-button" : "secondary-button"} disabled={busy} onClick={() => send("setPaused", [!paused.data])}>
          {busy ? "Confirm in wallet…" : paused.data ? "Resume markets and stakes" : "Pause new markets and stakes"}
        </button>
      </>}
      {showFees && <>
        <strong>{formatUnits(owed, transaction.feeTokenDecimals)} {FEE_TOKEN_SYMBOL} of fees is waiting for this wallet.</strong>
        <span>The bot sends fees on every hour; you can also withdraw now.</span>
        <button type="button" className="secondary-button" disabled={busy} onClick={() => send("withdraw", [tokenAddress!])}>
          {busy ? "Confirm in wallet…" : "Withdraw fees"}
        </button>
      </>}
      {receipt.isSuccess && <span role="status">Transaction confirmed.</span>}
      {error && <span role="alert">{friendlyError(error, "Transaction failed.")}</span>}
    </div>
  );
}
