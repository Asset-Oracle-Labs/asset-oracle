import { useReadContract } from "wagmi";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { useChainId } from "wagmi";
import { marketManagerV5Abi } from "../contracts/assetOracleVerify";
import VerifyValidatorDashboard from "./VerifyValidatorDashboard";
import type { Address } from "viem";

export default function ValidatorDashboard({ routeDepth = 1 }: { routeDepth?: number } = {}) {
  const transaction = useSelectedTransactionContext();
  const chainId = useChainId();
  const verifyRead = useReadContract({
    address: transaction.managerAddress as `0x${string}`,
    abi: marketManagerV5Abi,
    functionName: "verify",
    query: { enabled: transaction.isReady && chainId === transaction.chainId, retry: 2, staleTime: 10 * 60_000 },
  });
  if (!transaction.isReady || chainId !== transaction.chainId) {
    return <section className="validator-dashboard page-section"><h1>Verify unavailable</h1><p>Connect a wallet on a supported, verified chain to load validator settlement.</p></section>;
  }
  if (verifyRead.isPending) {
    return <section className="validator-dashboard page-section" aria-busy="true"><h1>Validator settlement</h1><p role="status">Loading Asset Oracle Verify…</p></section>;
  }
  // Keep the last answer when a later refresh fails (a busy RPC node); only a real answer of "no contract" says so.
  if (verifyRead.data === undefined) {
    return <section className="validator-dashboard page-section"><h1>Validator settlement</h1><p>The chain did not answer. Check your connection, then retry.</p><button className="secondary-button" type="button" onClick={() => void verifyRead.refetch()}>Retry</button></section>;
  }
  const verifyAddress = verifyRead.data && !/^0x0{40}$/i.test(verifyRead.data) ? verifyRead.data : null;
  if (!verifyAddress) {
    return <section className="validator-dashboard page-section"><h1>Verify contract unavailable</h1><p>This market manager is not connected to Asset Oracle Verify. Contact the owner to check the market contract deployment.</p></section>;
  }
  return <VerifyValidatorDashboard routeDepth={routeDepth} verifyAddress={verifyAddress as Address} />;
}
