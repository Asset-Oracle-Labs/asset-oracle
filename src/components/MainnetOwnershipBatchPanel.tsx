import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import {
  useAccount,
  useChainId,
  usePublicClient,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import { NETWORK } from "../config/network";
import { friendlyError } from "../utils/friendlyError";
import "./OwnerHealthPanel.css";

const MPC_VAULT = "0x6b55baE548C14Ee48295981348bAcb2b2AC3dCCf" as Address;
const ZERO = "0x0000000000000000000000000000000000000000";

const ownableAbi = [
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "pendingOwner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "acceptOwnership", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;

type OwnershipContract = { label: string; address: Address; ownershipControlled?: boolean };
type Mainnet = {
  key: "asset" | "bnb" | "base";
  chainId: number;
  name: string;
  explorer: string;
  contracts: readonly OwnershipContract[];
};

const MAINNETS: readonly Mainnet[] = [
  {
    key: "asset",
    chainId: 42420,
    name: "Asset Chain Mainnet",
    explorer: "https://scan.assetchain.org",
    contracts: [
      { label: "AssetOracleVerify", address: "0x44ffDbf5AC02D7Fe7BcEa91C8Cef3e212203962D" },
      { label: "AssetOracleMarketManagerV6", address: "0xeEAdC533d97cC4A04c94863cad52b2b098D74c37" },
      { label: "AssetOraclePositionExchange", address: "0xC02A2621Dae6E6599d69b0773f21890c828f8F37" },
      { label: "AssetOracleParlay", address: "0x0286192214244B667Fcd20D98766F9df16e2110b", ownershipControlled: false },
      { label: "AssetOracleResults", address: "0xA356e98F1fbCad37Cd02889a4107cD8657036D0F", ownershipControlled: false },
    ],
  },
  {
    key: "bnb",
    chainId: 56,
    name: "BNB Smart Chain",
    explorer: "https://bscscan.com",
    contracts: [
      { label: "AssetOracleVerify", address: "0x44ffDbf5AC02D7Fe7BcEa91C8Cef3e212203962D" },
      { label: "AssetOracleMarketManagerV6", address: "0xeEAdC533d97cC4A04c94863cad52b2b098D74c37" },
      { label: "AssetOraclePositionExchange", address: "0xC02A2621Dae6E6599d69b0773f21890c828f8F37" },
      { label: "AssetOracleParlay", address: "0x0286192214244B667Fcd20D98766F9df16e2110b" , ownershipControlled: false },
      { label: "AssetOracleResults", address: "0xA356e98F1fbCad37Cd02889a4107cD8657036D0F" , ownershipControlled: false },
    ],
  },
  {
    key: "base",
    chainId: 8453,
    name: "Base Mainnet",
    explorer: "https://basescan.org",
    contracts: [
      { label: "AssetOracleVerify", address: "0xeEAdC533d97cC4A04c94863cad52b2b098D74c37" },
      { label: "AssetOracleMarketManagerV6", address: "0xA356e98F1fbCad37Cd02889a4107cD8657036D0F" },
      { label: "AssetOraclePositionExchange", address: "0xdae4D9634cC8Aad285d7E10b896e8fAB2bF9458A" },
      { label: "AssetOracleParlay", address: "0x54B6e3BA9FF273B03F5d7DbEEC97c28BE445a4a1", ownershipControlled: false },
      { label: "AssetOracleResults", address: "0x24cad11c309Cf816981BC67EA5eb492F85291627", ownershipControlled: false },
    ],
  },
];

type ContractStatus = OwnershipContract & {
  owner?: Address;
  pendingOwner?: Address;
  readOk: boolean;
  accepted: boolean;
  offered: boolean;
};

function contractReads(chain: Mainnet) {
  return chain.contracts.filter((item) => item.ownershipControlled !== false).flatMap((item) => [
    { address: item.address, abi: ownableAbi, functionName: "owner" as const },
    { address: item.address, abi: ownableAbi, functionName: "pendingOwner" as const },
  ]);
}

function statusRows(chain: Mainnet, results: readonly { status: string; result?: unknown }[] | undefined): ContractStatus[] {
  const controlled = chain.contracts.filter((item) => item.ownershipControlled !== false);
  return chain.contracts.map((item) => {
    if (item.ownershipControlled === false) {
      return { ...item, readOk: true, accepted: false, offered: false };
    }
    const index = controlled.findIndex((candidate) => candidate.address === item.address);
    const ownerResult = results?.[index * 2];
    const pendingResult = results?.[index * 2 + 1];
    const readOk = ownerResult?.status === "success" && pendingResult?.status === "success";
    const owner = readOk ? ownerResult.result as Address : undefined;
    const pendingOwner = readOk ? pendingResult.result as Address : undefined;
    return {
      ...item, owner, pendingOwner, readOk,
      accepted: Boolean(owner && owner.toLowerCase() === MPC_VAULT.toLowerCase()),
      offered: Boolean(pendingOwner && pendingOwner.toLowerCase() === MPC_VAULT.toLowerCase()),
    };
  });
}

/** Mainnet-only ownership handover for the five V6 contracts on Asset Chain, BNB Chain and Base. */
export default function MainnetOwnershipBatchPanel() {
  const { address } = useAccount();
  const activeChainId = useChainId();
  const { switchChainAsync, isPending: isSwitching } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const [busyChainId, setBusyChainId] = useState<number | null>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const assetClient = usePublicClient({ chainId: 42420 });
  const bnbClient = usePublicClient({ chainId: 56 });
  const baseClient = usePublicClient({ chainId: 8453 });

  const readsEnabled = !NETWORK.isTestnet && !NETWORK.customChain;
  const assetReads = useQuery({
    queryKey: ["mainnet-ownership", 42420],
    queryFn: async () => Promise.all(contractReads(MAINNETS[0]).map(async ({ address, functionName }) => { try { return { status: "success" as const, result: await assetClient!.readContract({ address, abi: ownableAbi, functionName }) }; } catch { return { status: "failure" as const }; } })),
    enabled: readsEnabled && Boolean(assetClient),
    refetchInterval: 12_000,
  });
  const bnbReads = useQuery({
    queryKey: ["mainnet-ownership", 56],
    queryFn: async () => Promise.all(contractReads(MAINNETS[1]).map(async ({ address, functionName }) => { try { return { status: "success" as const, result: await bnbClient!.readContract({ address, abi: ownableAbi, functionName }) }; } catch { return { status: "failure" as const }; } })),
    enabled: readsEnabled && Boolean(bnbClient),
    refetchInterval: 12_000,
  });
  const baseReads = useQuery({
    queryKey: ["mainnet-ownership", 8453],
    queryFn: async () => Promise.all(contractReads(MAINNETS[2]).map(async ({ address, functionName }) => { try { return { status: "success" as const, result: await baseClient!.readContract({ address, abi: ownableAbi, functionName }) }; } catch { return { status: "failure" as const }; } })),
    enabled: readsEnabled && Boolean(baseClient),
    refetchInterval: 12_000,
  });

  const readGroups = [assetReads.data, bnbReads.data, baseReads.data] as const;
  const groups = useMemo(
    () => MAINNETS.map((chain, index) => ({ chain, rows: statusRows(chain, readGroups[index]) })),
    [assetReads.data, bnbReads.data, baseReads.data],
  );
  const allAccepted = groups.every((group) => group.rows.filter((row) => row.ownershipControlled !== false).every((row) => row.readOk && row.accepted));

  if (NETWORK.isTestnet || NETWORK.customChain || allAccepted) return null;

  const clients = new Map<number, typeof assetClient>([
    [42420, assetClient], [56, bnbClient], [8453, baseClient],
  ]);

  async function acceptAll(chain: Mainnet, rows: ContractStatus[]) {
    if (!address || address.toLowerCase() !== MPC_VAULT.toLowerCase()) {
      setError("Connect the MPCVault wallet to accept ownership.");
      return;
    }
    const pending = rows.filter((row) => row.offered && !row.accepted);
    if (pending.length === 0) return;
    const client = clients.get(chain.chainId);
    if (!client) {
      setError("The selected chain RPC client is unavailable.");
      return;
    }
    setBusyChainId(chain.chainId);
    setError("");
    setProgress(`Preparing ${pending.length} ownership acceptance(s) on ${chain.name}…`);
    try {
      for (let index = 0; index < pending.length; index += 1) {
        const item = pending[index];
        setProgress(`Accepting ${index + 1} of ${pending.length}: ${item.label} on ${chain.name}…`);
        const hash = await writeContractAsync({
          address: item.address,
          abi: ownableAbi,
          functionName: "acceptOwnership",
          chainId: chain.chainId,
        });
        const receipt = await client.waitForTransactionReceipt({ hash });
        if (receipt.status !== "success") throw new Error(`${item.label} acceptance reverted.`);
      }
      setProgress(`All offered ownership transfers on ${chain.name} have been accepted.`);
      await Promise.all([assetReads.refetch(), bnbReads.refetch(), baseReads.refetch()]);
    } catch (cause) {
      setError(friendlyError(cause, "Ownership acceptance stopped. Check the confirmed transactions before retrying."));
      await Promise.all([assetReads.refetch(), bnbReads.refetch(), baseReads.refetch()]);
    } finally {
      setBusyChainId(null);
    }
  }

  return (
    <section className="owner-health ownership-batch-panel" aria-label="Mainnet contract ownership acceptance">
      <div className="owner-health-head">
        <div>
          <span className="eyebrow">MPCVAULT OWNERSHIP</span>
          <h2>Accept mainnet contract ownership</h2>
          <p className="market-description">Review all five V6 contract addresses on each mainnet. Accept ownership transfers for the three ownership-controlled contracts, one chain at a time.</p>
        </div>
      </div>
      <div className="ownership-batch-note">
        <strong>Target owner</strong>
        <code>{MPC_VAULT}</code>
      </div>
      {groups.map(({ chain, rows }) => {
        const pending = rows.filter((row) => row.offered && !row.accepted);
        const controlledRows = rows.filter((row) => row.ownershipControlled !== false);
        const chainComplete = controlledRows.every((row) => row.readOk && row.accepted);
        const chainReadReady = controlledRows.every((row) => row.readOk);
        const wrongWallet = Boolean(address && address.toLowerCase() !== MPC_VAULT.toLowerCase());
        return (
          <section className="owner-health-block ownership-chain-card" key={chain.key}>
            <div className="owner-health-head">
              <div>
                <h3>{chain.name}</h3>
                <p className="site-note">Chain ID {chain.chainId} · <a href={chain.explorer} target="_blank" rel="noreferrer">Explorer</a></p>
              </div>
              <span className={`owner-health-pill is-${chainComplete ? "ok" : chainReadReady ? "warn" : "bad"}`}>
                {chainComplete ? "Ownership complete" : chainReadReady ? `${controlledRows.filter((row) => row.accepted).length}/3 accepted` : "Reading contracts…"}
              </span>
            </div>
            <div className="owner-health-table" role="table">
              {rows.map((row) => (
                <div className="owner-health-row ownership-contract-row" role="row" key={row.address}>
                  <span role="cell">
                    <strong>{row.label}</strong>
                    <code className="ownership-contract-address">{row.address}</code>
                  </span>
                  <span role="cell" className={`owner-health-pill is-${row.ownershipControlled === false ? "ok" : row.accepted ? "ok" : row.offered ? "warn" : "bad"}`}>
                    {row.ownershipControlled === false ? "No ownership controls" : !row.readOk ? "Read unavailable" : row.accepted ? "Accepted" : row.offered ? "Ready to accept" : row.pendingOwner && row.pendingOwner !== ZERO ? `Pending: ${row.pendingOwner.slice(0, 6)}…${row.pendingOwner.slice(-4)}` : "No pending transfer"}
                  </span>
                </div>
              ))}
            </div>
            {!chainComplete && pending.length > 0 && (
              activeChainId !== chain.chainId ? (
                <button className="primary-button" type="button" disabled={isSwitching || busyChainId !== null} onClick={() => {
                  setError("");
                  void switchChainAsync({ chainId: chain.chainId }).catch((cause) => setError(friendlyError(cause, `Could not switch to ${chain.name}.`)));
                }}>
                  {isSwitching ? "Switching network…" : `Switch wallet to ${chain.name}`}
                </button>
              ) : (
                <button className="primary-button" type="button" disabled={busyChainId !== null || !chainReadReady || wrongWallet} onClick={() => void acceptAll(chain, rows)}>
                  {busyChainId === chain.chainId ? "Accepting ownership…" : `Accept all ${pending.length} pending contracts`}
                </button>
              )
            )}
            {!chainComplete && pending.length === 0 && chainReadReady && (
              <p className="site-note">No transfers to the MPCVault are currently pending on this chain. Contracts already owned by the MPCVault are marked accepted.</p>
            )}
            {chainComplete && <p className="site-note">All three ownership-controlled contracts are owned by the MPCVault.</p>}
          </section>
        );
      })}
      {progress && <p role="status">{progress}</p>}
      {error && <p role="alert">{error}</p>}
      <p className="site-note">The Accept all button submits the offered contracts sequentially and waits for each confirmation. Your MPCVault wallet may request approval for each transaction. Parlay and Results are displayed for reference but do not expose ownership controls. This panel disappears after all nine ownership-controlled contracts confirm the MPCVault as owner.</p>
    </section>
  );
}
