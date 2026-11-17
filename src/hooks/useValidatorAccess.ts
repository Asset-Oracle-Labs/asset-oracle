import { useEffect } from "react";
import { useReadContracts } from "wagmi";
import { assetOracleMarketManagerAbi, assetOracleMarketManagerAddress } from "../contracts/assetOracle";
import { readPersisted, writePersisted } from "../data/persist";
import { usePublicWalletRole } from "../data/queries";

export type ValidatorAccess =
  | { status: "checking" }
  | { status: "allowed"; source: "chain" | "remembered" | "backend" }
  | { status: "denied"; backendListsWallet: boolean }
  | { status: "unavailable"; retry: () => void };

const REMEMBER_MS = 12 * 60 * 60_000;

/**
 * Whether this wallet may use the validator dashboard.
 *
 * The on-chain manager is the authority (it also rejects any vote from a non-validator), and its
 * roster cannot change once markets exist. So a confirmed answer is remembered for the visit, and
 * a slow or failed network read never throws an already-confirmed validator out of the dashboard.
 * The read is retried with back-off; if the chain still cannot be reached, the backend's validator
 * list decides whether to show the dashboard.
 */
export function useValidatorAccess(address: string | undefined, networkReady: boolean): ValidatorAccess {
  const enabled = Boolean(address && networkReady && assetOracleMarketManagerAddress);
  const read = useReadContracts({
    allowFailure: false,
    contracts: address ? [{
      address: assetOracleMarketManagerAddress,
      abi: assetOracleMarketManagerAbi,
      functionName: "isValidator" as const,
      args: [address as `0x${string}`] as const,
    }] : [],
    query: {
      enabled,
      staleTime: 10 * 60_000,
      refetchInterval: 10 * 60_000,
      retry: 4,
      retryDelay: (attempt) => Math.min(1_000 * 2 ** attempt, 8_000),
    },
  });
  const role = usePublicWalletRole(address, Boolean(address));
  const rememberKey = `validator-access:${(address ?? "").toLowerCase()}`;
  const onchain = read.data ? read.data[0] === true : undefined;

  useEffect(() => {
    if (address && onchain !== undefined) writePersisted(rememberKey, onchain, "session");
  }, [address, onchain, rememberKey]);

  if (!address) return { status: "denied", backendListsWallet: false };
  const backendListsWallet = role.data?.humanValidator === true;
  if (onchain === true) return { status: "allowed", source: "chain" };
  if (onchain === false) return { status: "denied", backendListsWallet };

  const remembered = readPersisted<boolean>(rememberKey, REMEMBER_MS, "session")?.value;
  if (remembered === true) return { status: "allowed", source: "remembered" };
  // While the chain read is still trying (with retries), show "checking", never an error.
  if (read.isError) {
    if (role.data) return backendListsWallet ? { status: "allowed", source: "backend" } : { status: "denied", backendListsWallet: false };
    if (role.isPending) return { status: "checking" };
    return { status: "unavailable", retry: () => { void read.refetch(); void role.refetch(); } };
  }
  return { status: "checking" };
}
