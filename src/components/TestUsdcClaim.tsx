import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAccount, useChainId, usePublicClient, useReadContract, useSwitchChain, useWalletClient, useWriteContract } from "wagmi";
import { NETWORK } from "../config/network";
import { CONFIGURED_CHAIN_ID } from "../contracts/assetOracle";
import { friendlyError } from "../utils/friendlyError";
import "./TestUsdcClaim.css";

/** Asset Oracle Test USDC (tUSDC): any wallet can claim 100 once every 24 hours. */
const testUsdcAbi = [
  { type: "function", name: "claim", stateMutability: "nonpayable", inputs: [], outputs: [] },
  { type: "function", name: "nextClaimAt", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ type: "uint256" }] },
] as const;

export const TEST_USDC_FAUCET_RWA = "https://faucet.assetchain.org";

/** True when this build uses our claimable Test USDC (testnet only). */
export function testUsdcClaimable(): boolean {
  return NETWORK.isTestnet && Boolean(NETWORK.feeToken.claimable);
}

function waitLabel(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.max(1, Math.ceil((seconds % 3600) / 60));
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** The token details a wallet is asked to show (wallet_watchAsset). */
export const TEST_USDC_WATCH = { symbol: "tUSDC", decimals: 6, image: "/tokens/tusdc.png" } as const;

/**
 * "Get 100 test USDC" for testers. Shows nothing on mainnet or when the testnet still uses Asset Chain's USDC.
 * compact: a one-line version for the betting panels.
 */
export function TestUsdcClaim({ compact = false }: { compact?: boolean }) {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending: switching } = useSwitchChain();
  const publicClient = usePublicClient({ chainId: CONFIGURED_CHAIN_ID });
  const { writeContractAsync } = useWriteContract();
  const { data: walletClient } = useWalletClient({ chainId: CONFIGURED_CHAIN_ID });
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const enabled = testUsdcClaimable() && Boolean(address);
  const next = useReadContract({
    address: NETWORK.feeToken.address, abi: testUsdcAbi, functionName: "nextClaimAt", args: address ? [address] : undefined,
    chainId: CONFIGURED_CHAIN_ID, query: { enabled },
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!testUsdcClaimable()) return null;
  const nextAt = next.data === undefined ? 0 : Number(next.data);
  const waiting = nextAt > now ? nextAt - now : 0;
  const wrongChain = isConnected && chainId !== CONFIGURED_CHAIN_ID;

  // Asks the connected wallet itself (installed, in-app or linked by WalletConnect) to show tUSDC. Only offered on
  // Asset Chain testnet: a wallet adds a token to the network it is on, so on another network it would land there.
  const addToWallet = async () => {
    setMessage("");
    if (!walletClient) { setMessage("Connect your wallet to add tUSDC."); return; }
    try {
      const added = await walletClient.watchAsset({
        type: "ERC20",
        options: { address: NETWORK.feeToken.address, symbol: TEST_USDC_WATCH.symbol, decimals: TEST_USDC_WATCH.decimals, image: `${window.location.origin}${TEST_USDC_WATCH.image}` },
      });
      setMessage(added ? "tUSDC is now in your wallet's token list." : "Your wallet didn't add tUSDC.");
    } catch (error) {
      // Wallets that can't take this request say "method not found"; never show that raw text.
      const text = error instanceof Error ? error.message : String(error);
      setMessage(/user rejected|user denied|cancel/i.test(text)
        ? "Request cancelled."
        : `Your wallet can't add tokens from here. In your wallet app, add a custom token on Asset Chain testnet with the address ${NETWORK.feeToken.address}.`);
    }
  };

  const claim = async () => {
    if (!publicClient) return;
    setBusy(true); setMessage("");
    try {
      const hash = await writeContractAsync({ address: NETWORK.feeToken.address, abi: testUsdcAbi, functionName: "claim", chainId: CONFIGURED_CHAIN_ID });
      await publicClient.waitForTransactionReceipt({ hash });
      setMessage("100 test USDC added to your wallet. Come back in 24 hours for more.");
      await next.refetch();
      void queryClient.invalidateQueries({ queryKey: ["balances"] });
    } catch (error) {
      setMessage(friendlyError(error, "Claim failed. You need a little RWA for gas."));
    } finally {
      setBusy(false);
    }
  };

  const button = !isConnected
    ? <span className="test-usdc-hint">Connect your wallet to claim.</span>
    : wrongChain
      ? <button type="button" className="secondary-button" disabled={switching} onClick={() => switchChain({ chainId: CONFIGURED_CHAIN_ID })}>{switching ? "Confirm in wallet…" : "Switch network"}</button>
      : waiting > 0
        ? <button type="button" className="secondary-button" disabled>Next claim in {waitLabel(waiting)}</button>
        : <button type="button" className="primary-button" disabled={busy} onClick={claim}>{busy ? "Check wallet…" : "Get 100 test USDC"}</button>;

  if (compact) {
    return (
      <div className="test-usdc-claim compact">
        <span>Need test USDC? It's free.</span>
        {button}
        {message && <p className="test-usdc-message" role="status">{message}</p>}
      </div>
    );
  }

  return (
    <section className="test-usdc-claim" aria-label="Get test USDC">
      <div className="test-usdc-head">
        <strong>Free test USDC</strong>
        <span>Claim 100 tUSDC every 24 hours. It's for testing only and has no value.</span>
      </div>
      <div className="test-usdc-actions">
        {button}
        {isConnected && !wrongChain && <button type="button" className="secondary-button" onClick={() => void addToWallet()}>Add tUSDC to wallet</button>}
      </div>
      <p className="test-usdc-hint">Each claim needs a little RWA for gas: get it free at <a href={TEST_USDC_FAUCET_RWA} target="_blank" rel="noreferrer">faucet.assetchain.org</a>.</p>
      {message && <p className="test-usdc-message" role="status">{message}</p>}
    </section>
  );
}
