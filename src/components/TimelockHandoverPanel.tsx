import { useEffect } from "react";
import { useAccount, useChainId, useReadContract, useReadContracts, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { CONFIGURED_CHAIN_ID, NETWORK_LABEL } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";
import { TIMELOCK_HANDOVERS, timelockHandoverState } from "../config/timelockHandover";
import { friendlyError } from "../utils/friendlyError";

const ownableAbi = [
  { type: "function", name: "pendingOwner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
] as const;
const timelockAbi = [
  { type: "function", name: "admin", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "acceptOwnerships", stateMutability: "nonpayable", inputs: [{ name: "targets", type: "address[]" }], outputs: [] },
] as const;

/**
 * Admin → Settings → Ownership (26 Dec 2026): the new contract set offered its ownership to the owner timelock, so the
 * owner wallet accepts all of them through the timelock with one transaction. Shown only to the timelock's admin.
 */
export default function TimelockHandoverPanel() {
  const handover = TIMELOCK_HANDOVERS[NETWORK.name];
  const contracts = handover?.contracts ?? [];
  const { address } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending: switching } = useSwitchChain();
  const onChain = chainId === CONFIGURED_CHAIN_ID;
  const admin = useReadContract({
    address: handover?.timelock, abi: timelockAbi, functionName: "admin", chainId: CONFIGURED_CHAIN_ID,
    query: { enabled: Boolean(handover && address) },
  });
  const reads = useReadContracts({
    contracts: contracts.flatMap((item) => [
      { address: item.address, abi: ownableAbi, functionName: "pendingOwner" as const, chainId: CONFIGURED_CHAIN_ID },
      { address: item.address, abi: ownableAbi, functionName: "owner" as const, chainId: CONFIGURED_CHAIN_ID },
    ]),
    query: { enabled: contracts.length > 0 && Boolean(address), refetchInterval: 15_000 },
  });
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash });
  useEffect(() => { if (receipt.isSuccess) void reads.refetch(); }, [receipt.isSuccess]); // eslint-disable-line react-hooks/exhaustive-deps

  const pairs = reads.data
    ? contracts.map((_, i) => {
      const pending = reads.data?.[i * 2];
      const owner = reads.data?.[i * 2 + 1];
      return pending?.status === "success" && owner?.status === "success" ? { pendingOwner: String(pending.result), owner: String(owner.result) } : undefined;
    })
    : [];
  const state = timelockHandoverState(handover, address, admin.data ? String(admin.data) : undefined, pairs);
  if (!handover || state.kind === "hidden" || state.kind === "not-admin") return null;
  const busy = isPending || receipt.isLoading;

  return (
    <div className="validator-access-card" role="region" aria-label="Accept the new contracts for the timelock">
      <span>New contract set</span>
      {state.kind === "done" && <strong>The timelock owns all {contracts.length} new contracts.</strong>}
      {state.kind === "unexpected" && <strong role="alert">{state.problem}</strong>}
      {state.kind === "ready" && <>
        <strong>
          {state.waiting.length} contract{state.waiting.length === 1 ? " is" : "s are"} waiting for the timelock to accept ownership.
          One transaction from this wallet accepts {state.waiting.length === 1 ? "it" : "all of them"}.
        </strong>
        <ul>
          {contracts.filter((item) => state.waiting.includes(item.address)).map((item) => (
            <li key={item.address}>{item.label} <code>{item.address.slice(0, 6)}…{item.address.slice(-4)}</code></li>
          ))}
        </ul>
        {!onChain ? (
          <button type="button" className="primary-button" disabled={switching} onClick={() => switchChain({ chainId: CONFIGURED_CHAIN_ID })}>
            {switching ? "Confirm in wallet…" : `Switch wallet to ${NETWORK_LABEL}`}
          </button>
        ) : (
          <button type="button" className="primary-button" disabled={busy} onClick={() => {
            reset();
            writeContract({ address: handover.timelock, abi: timelockAbi, functionName: "acceptOwnerships", args: [state.waiting], chainId: CONFIGURED_CHAIN_ID });
          }}>
            {busy ? "Confirm in wallet…" : "Accept all"}
          </button>
        )}
      </>}
      {receipt.isSuccess && <span role="status">Transaction confirmed.</span>}
      {error && <span role="alert">{friendlyError(error, "Transaction failed.")}</span>}
    </div>
  );
}
