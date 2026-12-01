import { useEffect, useState } from "react";
import { Check, ExternalLink, Droplets, Wallet, Network, Sparkles, X } from "lucide-react";
import { useAccount, useBalance, useChainId, useReadContract, useSwitchChain } from "wagmi";
import { CONFIGURED_CHAIN_ID, FEE_TOKEN_ADDRESS, FEE_TOKEN_SYMBOL, feeTokenAbi } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";
import { friendlyError } from "../utils/friendlyError";
import InstallAppButton from "./InstallAppButton";

/** One faucet for both test gas (RWA) and test USDC. */
export const TESTNET_FAUCET_URL = "https://assetclaw.xyz/testnet";
// Hidden per wallet: a new wallet in the same browser sees the guide (and the faucet) again.
const DISMISS_KEY = "asset-oracle:starter-guide-dismissed";
const dismissKeyFor = (address?: string) => address ? `${DISMISS_KEY}:${address.toLowerCase()}` : DISMISS_KEY;
function isDismissed(address?: string): boolean {
  try { return window.localStorage.getItem(dismissKeyFor(address)) === "1"; } catch { return false; }
}

type Props = { onConnect: () => void; onExploreMarkets: () => void; compact?: boolean };

/**
 * Testnet "Get started" guide: connect, add the network in one tap, claim test gas (RWA) and test USDC from
 * the Assetclaw faucet, then make a first prediction. Each step ticks
 * itself off from the wallet's real state. Hidden on mainnet and once dismissed.
 */
export default function StarterGuide({ onConnect, onExploreMarkets, compact = false }: Props) {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const [dismissed, setDismissed] = useState(() => isDismissed(address));
  useEffect(() => { setDismissed(isDismissed(address)); }, [address]);
  const [busy, setBusy] = useState<"" | "network">("");
  const [message, setMessage] = useState("");
  const onChain = isConnected && chainId === CONFIGURED_CHAIN_ID;

  const gas = useBalance({ address, chainId: CONFIGURED_CHAIN_ID, query: { enabled: Boolean(address) && onChain, refetchInterval: 20_000 } });
  const usdc = useReadContract({
    address: FEE_TOKEN_ADDRESS, abi: feeTokenAbi, functionName: "balanceOf", args: [address!],
    query: { enabled: Boolean(address) && onChain, refetchInterval: 20_000 },
  });

  if (!NETWORK.isTestnet || dismissed) return null;

  const hasGas = (gas.data?.value ?? 0n) > 0n;
  const hasUsdc = typeof usdc.data === "bigint" && usdc.data > 0n;

  async function addNetwork() {
    setBusy("network"); setMessage("");
    try { await switchChainAsync({ chainId: CONFIGURED_CHAIN_ID }); }
    catch (error) { setMessage(friendlyError(error, `Could not add ${NETWORK.chainName}. Add it from your wallet's network list.`)); }
    finally { setBusy(""); }
  }

  function dismiss() {
    try { window.localStorage.setItem(dismissKeyFor(address), "1"); } catch { /* ignore */ }
    setDismissed(true);
  }

  const steps = [
    {
      key: "connect", icon: Wallet, title: "Connect your wallet", done: isConnected,
      body: "MetaMask, Trust Wallet, OKX or any wallet that supports Asset Chain.",
      action: !isConnected ? <button type="button" className="primary-button" onClick={onConnect}>Connect wallet</button> : null,
    },
    {
      key: "network", icon: Network, title: `Add ${NETWORK.chainName}`, done: onChain,
      body: "One tap adds the test network to your wallet and switches to it.",
      action: isConnected && !onChain ? <button type="button" className="primary-button" disabled={busy === "network"} onClick={() => void addNetwork()}>{busy === "network" ? "Check your wallet…" : "Add network"}</button> : null,
    },
    {
      key: "faucet", icon: Droplets, title: `Get free test RWA and ${FEE_TOKEN_SYMBOL}`, done: hasGas && hasUsdc,
      body: `RWA pays for gas and test ${FEE_TOKEN_SYMBOL} is what you stake with. Claim both in one place.`,
      action: <a className={hasGas && hasUsdc ? "text-action" : "primary-button"} href={TESTNET_FAUCET_URL} target="_blank" rel="noopener noreferrer">Claim test gas and {FEE_TOKEN_SYMBOL} here <ExternalLink size={14} aria-hidden="true" /></a>,
    },
    {
      key: "predict", icon: Sparkles, title: "Make your first prediction", done: false,
      body: "Pick a market, choose YES or NO, and stake from 2 test USDC.",
      action: <button type="button" className={hasUsdc ? "primary-button" : "secondary-button"} onClick={onExploreMarkets}>Browse markets</button>,
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;

  return (
    <section className={compact ? "starter-guide is-compact" : "starter-guide"} aria-labelledby="starter-guide-title">
      <div className="starter-guide-head">
        <div>
          <span className="eyebrow">TESTNET · {doneCount} OF {steps.length - 1} READY</span>
          <h2 id="starter-guide-title">Get started in a minute</h2>
          <p>Everything here uses free test tokens with no real value.</p>
        </div>
        <button type="button" className="starter-guide-dismiss" aria-label="Hide the starter guide" onClick={dismiss}><X size={18} /></button>
      </div>
      <ol className="starter-guide-steps">
        {steps.map(({ key, icon: Icon, title, body, done, action }) => (
          <li key={key} className={done ? "is-done" : ""}>
            <span className="starter-step-icon" aria-hidden="true">{done ? <Check size={18} /> : <Icon size={18} />}</span>
            <div className="starter-step-body">
              <strong>{title}{done && <span className="visually-hidden"> (done)</span>}</strong>
              <p>{body}</p>
              {(!done || key === "faucet") && action}
            </div>
          </li>
        ))}
      </ol>
      {message && <p className="wallet-message" role="status">{message}</p>}
      <div className="starter-install"><InstallAppButton className="text-action" /><span>Open Asset Oracle like an app, from your home screen.</span></div>
    </section>
  );
}
