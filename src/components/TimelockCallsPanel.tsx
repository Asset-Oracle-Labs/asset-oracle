import { useEffect, useState } from "react";
import { encodeAbiParameters, keccak256 } from "viem";
import { useAccount, useChainId, useReadContract, useReadContracts, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { CONFIGURED_CHAIN_ID, NETWORK_LABEL } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";
import { TIMELOCK_CALLS, timelockCallState, type TimelockCall } from "../config/timelockCalls";
import { friendlyError } from "../utils/friendlyError";

const timelockAbi = [
  { type: "function", name: "admin", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "readyAt", stateMutability: "view", inputs: [{ type: "bytes32" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "schedule", stateMutability: "nonpayable", inputs: [{ name: "target", type: "address" }, { name: "data", type: "bytes" }, { name: "salt", type: "bytes32" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "execute", stateMutability: "nonpayable", inputs: [{ name: "target", type: "address" }, { name: "data", type: "bytes" }, { name: "salt", type: "bytes32" }], outputs: [] },
  { type: "function", name: "cancel", stateMutability: "nonpayable", inputs: [{ name: "id", type: "bytes32" }], outputs: [] },
] as const;
const verifyAbi = [
  { type: "function", name: "isRequester", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "bool" }] },
] as const;

const operationId = (call: TimelockCall) =>
  keccak256(encodeAbiParameters([{ type: "address" }, { type: "bytes" }, { type: "bytes32" }], [call.target, call.data, call.salt]));
const when = (seconds: number) => new Date(seconds * 1000).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * Admin → Settings → Ownership, mainnet (owner, 27 Dec 2026): owner changes that go through the timelock. Each row is
 * scheduled with one transaction, then carried out with a second one once its 48 hours have passed. Shown only to the
 * timelock's admin.
 */
export default function TimelockCallsPanel() {
  const set = TIMELOCK_CALLS[NETWORK.name];
  const calls = set?.calls ?? [];
  const { address } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending: switching } = useSwitchChain();
  const onChain = chainId === CONFIGURED_CHAIN_ID;
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => { const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30_000); return () => clearInterval(t); }, []);
  const admin = useReadContract({
    address: set?.timelock, abi: timelockAbi, functionName: "admin", chainId: CONFIGURED_CHAIN_ID, query: { enabled: Boolean(set && address) },
  });
  const reads = useReadContracts({
    contracts: calls.flatMap((call) => [
      { address: set!.timelock, abi: timelockAbi, functionName: "readyAt" as const, args: [operationId(call)] as const, chainId: CONFIGURED_CHAIN_ID },
      { address: call.doneWhen.address, abi: verifyAbi, functionName: "isRequester" as const, args: [call.doneWhen.requester] as const, chainId: CONFIGURED_CHAIN_ID },
    ]),
    query: { enabled: calls.length > 0 && Boolean(address), refetchInterval: 30_000 },
  });
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash });
  useEffect(() => { if (receipt.isSuccess) void reads.refetch(); }, [receipt.isSuccess]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!set || calls.length === 0) return null;
  const adminAddress = admin.data ? String(admin.data) : undefined;
  const rows = calls.map((call, i) => {
    const ready = reads.data?.[i * 2];
    const done = reads.data?.[i * 2 + 1];
    return {
      call,
      state: timelockCallState(address, adminAddress, done?.status === "success" ? Boolean(done.result) : undefined,
        ready?.status === "success" ? (ready.result as bigint) : undefined, now),
    };
  }).filter((row) => row.state.kind !== "hidden");
  if (rows.length === 0) return null;
  const busy = isPending || receipt.isLoading;
  const send = (functionName: "schedule" | "execute", call: TimelockCall) => {
    reset();
    writeContract({ address: set.timelock, abi: timelockAbi, functionName, args: [call.target, call.data, call.salt], chainId: CONFIGURED_CHAIN_ID });
  };

  return (
    <div className="validator-access-card" role="region" aria-label="Timelock changes">
      <span>Timelock changes</span>
      <strong>Each change is scheduled first and can be carried out 48 hours later, for 14 days.</strong>
      <ul>
        {rows.map(({ call, state }) => (
          <li key={call.salt}>
            <b>{call.label}</b>{" "}
            {state.kind === "done" && "Done."}
            {state.kind === "schedule" && "Not scheduled yet."}
            {state.kind === "waiting" && `Scheduled. You can carry it out from ${when(state.readyAt)}.`}
            {state.kind === "execute" && "Ready to carry out."}
            {state.kind === "expired" && "The 14 days to carry it out have passed. Cancel it, then schedule it again."}
            {(state.kind === "schedule" || state.kind === "execute" || state.kind === "expired") && (!onChain ? (
              <button type="button" className="primary-button" disabled={switching} onClick={() => switchChain({ chainId: CONFIGURED_CHAIN_ID })}>
                {switching ? "Confirm in wallet…" : `Switch wallet to ${NETWORK_LABEL}`}
              </button>
            ) : (
              <button type="button" className="primary-button" disabled={busy} onClick={() => {
                if (state.kind === "expired") {
                  reset();
                  writeContract({ address: set.timelock, abi: timelockAbi, functionName: "cancel", args: [operationId(call)], chainId: CONFIGURED_CHAIN_ID });
                } else send(state.kind, call);
              }}>
                {busy ? "Confirm in wallet…" : state.kind === "schedule" ? "Schedule" : state.kind === "execute" ? "Carry out" : "Cancel"}
              </button>
            ))}
          </li>
        ))}
      </ul>
      {receipt.isSuccess && <span role="status">Transaction confirmed.</span>}
      {error && <span role="alert">{friendlyError(error, "Transaction failed.")}</span>}
    </div>
  );
}
