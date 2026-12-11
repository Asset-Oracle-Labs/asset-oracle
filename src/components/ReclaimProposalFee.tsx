import { keccak256, stringToHex } from "viem";
import { useAccount, useChainId, useReadContract, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { CONFIGURED_CHAIN_ID, FEE_TOKEN_SYMBOL } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";
import { friendlyError } from "../utils/friendlyError";

const escrowAbi = [
  { type: "function", name: "proposalPayments", stateMutability: "view", inputs: [{ name: "", type: "bytes32" }], outputs: [{ name: "payer", type: "address" }, { name: "decision", type: "uint8" }] },
  { type: "function", name: "paidAt", stateMutability: "view", inputs: [{ name: "", type: "bytes32" }], outputs: [{ name: "", type: "uint64" }] },
  { type: "function", name: "REVIEW_TIMEOUT", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint64" }] },
  { type: "function", name: "reclaimAfterTimeout", stateMutability: "nonpayable", inputs: [{ name: "proposalId", type: "bytes32" }], outputs: [] },
] as const;
const PENDING = 1;
const RECLAIMED = 4;

/**
 * Lets the payer take the 10-token proposal fee back when nobody reviewed the proposal within 14 days
 * (ProposalFeeEscrow version 2). Shows nothing until the fee can actually be reclaimed.
 */
export default function ReclaimProposalFee({ proposalId }: { proposalId: string }) {
  const escrow = NETWORK.proposalEscrowAddress;
  const { address } = useAccount();
  const chainId = useChainId();
  const id = keccak256(stringToHex(proposalId));
  const enabled = Boolean(escrow && address) && chainId === CONFIGURED_CHAIN_ID;
  const query = { enabled, retry: false, staleTime: 60_000 } as const;
  const payment = useReadContract({ address: escrow ?? undefined, abi: escrowAbi, functionName: "proposalPayments", args: [id], query });
  const paidAt = useReadContract({ address: escrow ?? undefined, abi: escrowAbi, functionName: "paidAt", args: [id], query });
  const timeout = useReadContract({ address: escrow ?? undefined, abi: escrowAbi, functionName: "REVIEW_TIMEOUT", query });
  const { writeContract, data: txHash, isPending, error } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });

  if (!escrow || !address || !payment.data || paidAt.data === undefined || timeout.data === undefined) return null;
  const [payer, decision] = payment.data;
  if (payer.toLowerCase() !== address.toLowerCase()) return null;
  if (receipt.isSuccess || Number(decision) === RECLAIMED) {
    return <p className="disabled-note" role="status">Your {FEE_TOKEN_SYMBOL} fee was returned to your wallet.</p>;
  }
  if (Number(decision) !== PENDING || paidAt.data === 0n) return null;
  if (Date.now() / 1000 < Number(paidAt.data + timeout.data)) return null;

  const busy = isPending || receipt.isLoading;
  return (
    <div className="proposal-feedback">
      <p>Nobody reviewed this proposal within 14 days, so you can take your 10 {FEE_TOKEN_SYMBOL} fee back. The proposal will then be closed.</p>
      <button type="button" className="secondary-button" disabled={busy}
        onClick={() => writeContract({ address: escrow, abi: escrowAbi, functionName: "reclaimAfterTimeout", args: [id], chainId: NETWORK.chainId })}>
        {busy ? "Confirm in wallet…" : `Take back my ${FEE_TOKEN_SYMBOL} fee`}
      </button>
      {error && <p role="alert">{friendlyError(error, "The fee could not be reclaimed.")}</p>}
    </div>
  );
}
