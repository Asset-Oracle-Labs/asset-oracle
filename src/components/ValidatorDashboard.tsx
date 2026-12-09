import { useReadContract } from "wagmi";
import { assetOracleMarketManagerAddress } from "../contracts/assetOracle";
import { marketManagerV5Abi } from "../contracts/assetOracleVerify";
import VerifyValidatorDashboard from "./VerifyValidatorDashboard";
import type { Address } from "viem";

export default function ValidatorDashboard({ routeDepth = 1 }: { routeDepth?: number } = {}) {
  const verifyRead = useReadContract({
    address: assetOracleMarketManagerAddress,
    abi: marketManagerV5Abi,
    functionName: "verify",
    query: { retry: false, staleTime: 10 * 60_000 },
  });
  if (verifyRead.isPending) {
    return <section className="validator-dashboard page-section" aria-busy="true"><h1>Validator settlement</h1><p role="status">Loading Asset Oracle Verify…</p></section>;
  }
  const verifyAddress = verifyRead.isSuccess && verifyRead.data && !/^0x0{40}$/i.test(verifyRead.data) ? verifyRead.data : null;
  if (!verifyAddress) {
    return <section className="validator-dashboard page-section"><h1>Verify contract unavailable</h1><p>This market manager is not connected to Asset Oracle Verify. Legacy three-wallet validator settlement has been retired. Contact the owner to check the V5 deployment.</p></section>;
  }
  return <VerifyValidatorDashboard routeDepth={routeDepth} verifyAddress={verifyAddress as Address} />;
}
