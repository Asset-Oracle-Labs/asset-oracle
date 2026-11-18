import { useEffect, useState } from "react";
import { Check, ExternalLink, Droplets, Wallet, Network, Coins, Sparkles, X } from "lucide-react";
import { useAccount, useBalance, useChainId, useReadContract, useSignMessage, useSwitchChain } from "wagmi";
import { CONFIGURED_CHAIN_ID, FEE_TOKEN_ADDRESS, FEE_TOKEN_SYMBOL, feeTokenAbi } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";
import { claimTestUsdc, ensureWalletSession, getFaucetStatus, type FaucetStatus } from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import InstallAppButton from "./InstallAppButton";

/** The Asset Chain testnet faucet for gas (RWA). */
export const RWA_FAUCET_URL = "https://faucet.assetchain.org/";
// Hidden per wallet: a new wallet in the same browser sees the guide (and the faucet) again.
const DISMISS_KEY = "asset-oracle:starter-guide-dismissed";
const dismissKeyFor = (address?: string) => address ? `${DISMISS_KEY}:${address.toLowerCase()}` : DISMISS_KEY;
function isDismissed(address?: string): boolean {
  try { return window.localStorage.getItem(dismissKeyFor(address)) === "1"; } catch { return false; }
}

type Props = { onConnect: () => void; onExploreMarkets: () => void; compact?: boolean };

/**
 * Testnet "Get started" guide: connect, add the network in one tap, get test RWA for gas from the
 * Asset Chain faucet, get test USDC from our faucet, then make a first prediction. Each step ticks
 * itself off from the wallet's real state. Hidden on mainnet and once dismissed.
 */
export default function StarterGuide({ onConnect, onExploreMarkets, compact = false }: Props) {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const { signMessageAsync } = useSignMessage();
  const [dismissed, setDismissed] = useState(() => isDismissed(address));
  useEffect(() => { setDismissed(isDismissed(address)); }, [address]);
  const [faucet, setFaucet] = useState<FaucetStatus | null>(null);
  const [busy, setBusy] = useState<"" | "network" | "faucet">("");
  // Ticks every minute so "next claim in …" stays current.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const [message, setMessage] = useState("");
  const onChain = isConnected && chainId === CONFIGURED_CHAIN_ID;

  const gas = useBalance({ address, chainId: CONFIGURED_CHAIN_ID, query: { enabled: Boolean(address) && onChain, refetchInterval: 20_000 } });
  const usdc = useReadContract({
    address: FEE_TOKEN_ADDRESS, abi: feeTokenAbi, functionName: "balanceOf", args: [address!],
    query: { enabled: Boolean(address) && onChain, refetchInterval: 20_000 },
  });

  useEffect(() => {
    if (!NETWORK.isTestnet || dismissed) return;
    let cancelled = false;
    getFaucetStatus(address).then((status) => { if (!cancelled) setFaucet(status); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [address, dismissed]);

  if (!NETWORK.isTestnet || dismissed) return null;

  const hasGas = (gas.data?.value ?? 0n) > 0n;
  const hasUsdc = typeof usdc.data === "bigint" && usdc.data > 0n;
  const nextClaim = faucet?.nextClaimAt ? new Date(faucet.nextClaimAt) : null;
  // After a claim the button shows "Sent" until the next claim is allowed (24 hours).
  const claimedRecently = Boolean(nextClaim && nextClaim.getTime() > now);
  const waitText = (() => {
    if (!nextClaim) return "";
    const minutes = Math.max(1, Math.ceil((nextClaim.getTime() - now) / 60_000));
    const hours = Math.floor(minutes / 60);
    return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
  })();

  async function addNetwork() {
    setBusy("network"); setMessage("");
    try { await switchChainAsync({ chainId: CONFIGURED_CHAIN_ID }); }
    catch (error) { setMessage(friendlyError(error, `Could not add ${NETWORK.chainName}. Add it from your wallet's network list.`)); }
    finally { setBusy(""); }
  }

  async function claim() {
    if (!address) return;
    setMessage("");
    // Say exactly what is missing instead of greying the button out.
    if (!onChain) { setMessage(`Add ${NETWORK.chainName} first (step 2), then tap again.`); return; }
    if (!hasGas) { setMessage("Your wallet needs a little test RWA for gas first. Get it free from the RWA faucet (step 3), then tap again."); return; }
    setBusy("faucet");
    try {
      await ensureWalletSession(address, (text) => signMessageAsync({ message: text }));
      const result = await claimTestUsdc(address);
      setMessage(`${result.amount} test ${FEE_TOKEN_SYMBOL} has been sent to your wallet.`);
      void usdc.refetch();
      // Show "Sent" at once; the server's own record follows.
      setFaucet((current) => current ? { ...current, nextClaimAt: new Date(Date.now() + 24 * 3_600_000).toISOString() } : current);
      void getFaucetStatus(address).then(setFaucet).catch(() => undefined);
    } catch (error) {
      setMessage(friendlyError(error, "The faucet could not send right now. Please try again in a minute."));
    } finally { setBusy(""); }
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
      key: "gas", icon: Droplets, title: "Get free test RWA (for gas)", done: hasGas,
      body: "Every transaction needs a little RWA. Paste your wallet address on the Asset Chain faucet.",
      action: <a className={hasGas ? "text-action" : "primary-button"} href={RWA_FAUCET_URL} target="_blank" rel="noopener noreferrer">Open the RWA faucet <ExternalLink size={14} aria-hidden="true" /></a>,
    },
    {
      key: "usdc", icon: Coins, title: `Get free test ${FEE_TOKEN_SYMBOL}`, done: hasUsdc,
      body: faucet?.enabled
        ? `${faucet.amount} test ${FEE_TOKEN_SYMBOL} once a day, to stake with. Your wallet needs some RWA first.`
        : `Test ${FEE_TOKEN_SYMBOL} is what you stake with.`,
      action: (
        <div className="starter-actions">
          {faucet?.enabled && isConnected && (claimedRecently
            ? <button type="button" className="secondary-button" disabled aria-disabled="true">✓ Sent · next claim in {waitText}</button>
            : <button type="button" className="primary-button" disabled={busy === "faucet"} onClick={() => void claim()}>
                {busy === "faucet" ? "Sending…" : `Get ${faucet.amount} ${FEE_TOKEN_SYMBOL}`}
              </button>)}
        </div>
      ),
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
              {(!done || key === "usdc") && action}
            </div>
          </li>
        ))}
      </ol>
      {message && <p className="wallet-message" role="status">{message}</p>}
      <div className="starter-install"><InstallAppButton className="text-action" /><span>Open Asset Oracle like an app, from your home screen.</span></div>
    </section>
  );
}
