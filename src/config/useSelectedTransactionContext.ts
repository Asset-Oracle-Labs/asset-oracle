import { useChainId } from "wagmi";
import { NETWORK, feeTokenDecimals as configuredFeeTokenDecimals } from "./network";
import {
  CONFIGURED_CHAIN_ID,
  FEE_TOKEN_ADDRESS,
  assetOracleMarketManagerAddress,
} from "../contracts/assetOracle";
import { productionChainById } from "./productionChainRegistry";
import { useEvmChainContracts } from "./useEvmChainContracts";

/**
 * One wallet-selected transaction context for mainnet trading surfaces.
 * Mainnet addresses come only from the selected chain's registry and are
 * usable only after backend readiness and on-chain manager/USDT verification.
 * Enugu testnet retains its existing build-time configuration.
 */
export function useSelectedTransactionContext() {
  const walletChainId = useChainId();
  const mainnet = !NETWORK.isTestnet;
  const chainId = mainnet ? walletChainId : CONFIGURED_CHAIN_ID;
  const configured = mainnet ? productionChainById(chainId) : undefined;
  const verification = useEvmChainContracts("USDT");

  const managerAddress = mainnet
    ? verification.deployment?.marketManagerAddress
    : assetOracleMarketManagerAddress;
  const feeTokenAddress = mainnet
    ? verification.deployment?.feeToken.address
    : FEE_TOKEN_ADDRESS;
  const decimals = mainnet
    ? verification.feeTokenDecimals ?? configured?.feeToken.decimals ?? null
    : configuredFeeTokenDecimals();
  const parlayAddress = mainnet ? configured?.contracts.parlay : undefined;
  const positionExchangeAddress = mainnet ? configured?.contracts.positionExchange : undefined;

  return {
    chainId,
    mainnet,
    managerAddress,
    feeTokenAddress,
    feeTokenSymbol: "USDT" as const,
    feeTokenDecimals: decimals ?? 18,
    parlayAddress,
    positionExchangeAddress,
    verifyAddress: verification.deployment?.verifyAddress,
    resultsAddress: verification.deployment?.resultsAddress,
    isReady: mainnet
      ? Boolean(verification.isVerified && configured && managerAddress && feeTokenAddress)
      : walletChainId === CONFIGURED_CHAIN_ID,
    verificationError: verification.verificationError,
  };
}
