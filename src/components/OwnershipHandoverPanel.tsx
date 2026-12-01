import { useEffect } from "react";
import type { Address } from "viem";
import { useAccount, useChainId, useReadContracts, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { CONFIGURED_CHAIN_ID, NETWORK_LABEL } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";
import { friendlyError } from "../utils/friendlyError";

/**
 * Newly deployed contracts whose ownership has been offered to the owner wallet (two-step ownership). The owner
 * accepts each one here with the wallet already connected to the site, instead of sending raw transactions.
 * Once accepted, a contract drops out of the panel; remove entries after the hand-over is done.
 */
const HANDOVERS: Record<string, ReadonlyArray<{ label: string; address: Address }>> = {
  testnet: [
    { label: "Asset Oracle Verify", address: "0x6cD652Eb7a60095E0F6f1D2bcD1BC4701B7A7Bb9" },
    { label: "Asset Oracle Markets V5", address: "0x93FC9985aDdFdC5111f9988c4C85f1cC72954d7D" },
  ],
  mainnet: [],
};

const ownableAbi = [
  { type: "function", name: "pendingOwner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "acceptOwnership", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;

export default function OwnershipHandoverPanel() {
  const contracts = HANDOVERS[NETWORK.name] ?? [];
  const { address } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending: switching } = useSwitchChain();
  const onChain = chainId === CONFIGURED_CHAIN_ID;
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

  if (!address || contracts.length === 0 || !reads.data) return null;
  const me = address.toLowerCase();
  const rows = contracts.map((item, index) => {
    const pending = String(reads.data?.[index * 2]?.result ?? "").toLowerCase();
    const owner = String(reads.data?.[index * 2 + 1]?.result ?? "").toLowerCase();
    return { ...item, offered: pending === me, accepted: owner === me };
  });
  if (!rows.some((row) => row.offered)) return null;
  const busy = isPending || receipt.isLoading;

  return (
    <div className="validator-access-card" role="region" aria-label="Accept contract ownership">
      <span>New contracts</span>
      <strong>You have been offered ownership of {rows.filter((row) => row.offered).length === 1 ? "a new contract" : "new contracts"}. Accept each one.</strong>
      {!onChain && (
        <button type="button" className="primary-button" disabled={switching} onClick={() => switchChain({ chainId: CONFIGURED_CHAIN_ID })}>
          {switching ? "Confirm in wallet…" : `Switch wallet to ${NETWORK_LABEL}`}
        </button>
      )}
      {rows.map((row) => (
        <div key={row.address}>
          <span>{row.label} <code>{row.address.slice(0, 6)}…{row.address.slice(-4)}</code></span>{" "}
          {row.accepted ? <strong>Accepted</strong> : row.offered ? (
            <button type="button" className="primary-button" disabled={busy || !onChain} onClick={() => {
              reset();
              writeContract({ address: row.address, abi: ownableAbi, functionName: "acceptOwnership", chainId: CONFIGURED_CHAIN_ID });
            }}>
              {busy ? "Confirm in wallet…" : "Accept ownership"}
            </button>
          ) : null}
        </div>
      ))}
      {receipt.isSuccess && <span role="status">Transaction confirmed.</span>}
      {error && <span role="alert">{friendlyError(error, "Transaction failed.")}</span>}
    </div>
  );
}
