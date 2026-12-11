import { useState } from "react";
import { isAddress, type Address } from "viem";
import { useAccount, useChainId, useReadContracts, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { NETWORK } from "../config/network";
import { friendlyError } from "../utils/friendlyError";

const ownableAbi = [
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "pendingOwner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "acceptOwnership", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;

/**
 * Owner only: accept ownership of a newly deployed contract (Markets V5, Verify, Quick Rounds…) without the block
 * explorer. Paste the contract address; when this wallet is its pending owner, one tap calls acceptOwnership().
 */
export default function AcceptOwnershipPanel() {
  const [input, setInput] = useState(NETWORK.marketManagerAddress ?? "");
  const contract = isAddress(input.trim()) ? (input.trim() as Address) : null;
  const { address } = useAccount();
  const chainId = useChainId();
  const transaction = useSelectedTransactionContext();
  const reads = useReadContracts({
    contracts: contract ? [
      { address: contract, abi: ownableAbi, functionName: "owner" },
      { address: contract, abi: ownableAbi, functionName: "pendingOwner" },
    ] : [],
    query: { enabled: Boolean(contract) && transaction.isReady && chainId === transaction.chainId, refetchInterval: 8_000 },
  });
  const owner = reads.data?.[0]?.result as Address | undefined;
  const pending = reads.data?.[1]?.result as Address | undefined;
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash, query: { enabled: Boolean(hash) } });
  const same = (a?: string, b?: string) => Boolean(a && b && a.toLowerCase() === b.toLowerCase());
  const isOwnerAlready = same(owner, address);
  const canAccept = Boolean(contract && address && transaction.isReady && chainId === transaction.chainId && same(pending, address) && !isOwnerAlready);

  return (
    <section className="admin-panel accept-ownership-panel" aria-label="Accept contract ownership">
      <h3>Accept contract ownership</h3>
      <p className="muted">Paste a contract that offered ownership to this wallet (for example the new Markets V5 or Verify), then accept it here. No block explorer needed.</p>
      <label htmlFor="accept-ownership-address">Contract address</label>
      <input id="accept-ownership-address" value={input} onChange={(event) => setInput(event.target.value)} placeholder="0x…" spellCheck={false} />
      {contract && (!transaction.isReady || chainId !== transaction.chainId) && <p className="muted">Switch your wallet to a supported, verified chain.</p>}
      {contract && transaction.isReady && chainId === transaction.chainId && (
        reads.isLoading ? <p className="muted">Reading the contract…</p>
        : reads.data?.[0]?.status !== "success" ? <p className="muted">Could not read this contract. Check the address.</p>
        : (
          <dl className="accept-ownership-facts">
            <dt>Owner now</dt><dd>{owner}{isOwnerAlready ? " (this wallet)" : ""}</dd>
            <dt>Waiting to accept</dt><dd>{pending && !/^0x0{40}$/i.test(pending) ? pending : "nobody"}</dd>
          </dl>
        )
      )}
      {isOwnerAlready && <p role="status">This wallet already owns this contract.</p>}
      {contract && !isOwnerAlready && pending && !same(pending, address) && !/^0x0{40}$/i.test(pending) && (
        <p className="muted">Connect the wallet ending {pending.slice(-4)} to accept.</p>
      )}
      <button
        className="primary-button"
        type="button"
        disabled={!canAccept || isPending || (Boolean(hash) && receipt.isLoading)}
        onClick={() => contract && writeContract({ address: contract, abi: ownableAbi, functionName: "acceptOwnership", chainId: transaction.chainId })}
      >
        {isPending ? "Confirm in your wallet…" : hash && receipt.isLoading ? "Accepting…" : "Accept ownership"}
      </button>
      {receipt.isSuccess && <p role="status">Ownership accepted.</p>}
      {error && <p role="alert">{friendlyError(error, "Could not accept ownership.")}</p>}
    </section>
  );
}
