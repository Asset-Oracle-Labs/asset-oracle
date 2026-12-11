import { useReadContract, useChainId } from "wagmi";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { productionChainById } from "../config/productionChainRegistry";
import {
  assetOracleMarketManagerAbi,
  feeTokenAbi,
} from "../contracts/assetOracle";
import { NETWORK, feeTokenDecimals } from "../config/network";

export default function OnchainMarketStatus() {
  const chainId = useChainId();
  const transaction = useSelectedTransactionContext();
  const selected = productionChainById(transaction.chainId);
  const manager = transaction.managerAddress as `0x${string}` | undefined;
  const token = transaction.feeTokenAddress as `0x${string}` | undefined;
  const explorer = selected?.explorerUrl ?? NETWORK.explorerUrl;
  const configured = Boolean(manager && token);
  const correctNetwork = chainId === transaction.chainId && transaction.isReady;

  const marketCount = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "marketCount",
    query: { enabled: configured && correctNetwork, refetchInterval: 30_000 },
  });
  const stablecoin = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "stablecoins",
    args: [NETWORK.feeToken.stablecoinIndex],
    query: { enabled: configured && correctNetwork, refetchInterval: 30_000 },
  });
  const tokenDecimals = useReadContract({
    address: token,
    abi: feeTokenAbi,
    functionName: "decimals",
    query: { enabled: correctNetwork, refetchInterval: 60_000 },
  });

  const tokenConfigured = Boolean(
    stablecoin.data &&
      stablecoin.data[2] &&
      stablecoin.data[0].toLowerCase() === token?.toLowerCase() &&
      Number(stablecoin.data[1]) === transaction.feeTokenDecimals &&
      tokenDecimals.data === transaction.feeTokenDecimals,
  );
  const verificationPending =
    configured &&
    correctNetwork &&
    (marketCount.isPending || stablecoin.isPending || tokenDecimals.isPending);
  const verificationFailed =
    configured &&
    correctNetwork &&
    (marketCount.isError || stablecoin.isError || tokenDecimals.isError);

  return (
    <section className="resolution-preview onchain-status" aria-live="polite">
      <span className="eyebrow">ON-CHAIN CONTRACT STATUS</span>
      <h2>{NETWORK.isTestnet ? "Asset Chain testnet" : selected?.name ?? "Unsupported network"}</h2>
      {!configured ? (
        <p>Contract reads are not enabled yet. The market manager address will be added only after deployment and independent explorer verification.</p>
      ) : !correctNetwork ? (
        <p>Switch your wallet or app network to {NETWORK.isTestnet ? NETWORK.chainName : selected?.name ?? "a supported network"} (Chain ID {transaction.chainId}) to read the configured contract.</p>
      ) : verificationPending ? (
        <p>Checking the deployed market manager, contract code, and {NETWORK.isTestnet ? NETWORK.feeToken.symbol : "USDT"} configuration…</p>
      ) : verificationFailed ? (
        <p role="status">Contract or token verification failed through the configured RPC. Please try again shortly.</p>
      ) : (
        <>
          <div className="market-detail-grid">
            <article className="detail-info-card"><span>On-chain markets</span><strong>{marketCount.data?.toString() ?? "Unavailable"}</strong></article>
            <article className="detail-info-card"><span>{NETWORK.isTestnet ? "Testnet " : ""}{NETWORK.isTestnet ? NETWORK.feeToken.symbol : "USDT"}</span><strong>{tokenConfigured ? `Address and ${feeTokenDecimals()} decimals verified` : "Configuration not verified"}</strong></article>
          </div>
          <p>This is the contract’s on-chain market count, not the number of proposals published by the Asset Oracle backend.</p>
          {manager && <p><a href={explorer + "/address/" + manager} target="_blank" rel="noreferrer">View market manager on {NETWORK.isTestnet ? "testnet " : ""}{selected?.explorerName ?? "explorer"}</a></p>}
        </>
      )}
    </section>
  );
}
