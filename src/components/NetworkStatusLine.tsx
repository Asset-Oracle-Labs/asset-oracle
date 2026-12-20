import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAccount } from "wagmi";
import { NETWORK } from "../config/network";
import { SUPPORTED_CHAINS } from "../config/chains";
import { MULTI_CHAIN, shortChainName } from "../config/switchableChains";
import ConnectAiPill from "./ConnectAiPill";
import "./NetworkStatusLine.css";

type NetworkState = "disconnected" | "detecting" | "correct" | "wrong";

type NetworkStatusPillProps = {
  networkState: NetworkState;
  /** Asks the wallet to switch (to the given chain, or Asset Chain); resolves true when the wallet accepted the request. */
  onSwitch: (chainId?: number) => Promise<boolean>;
};

/** How long to wait for the wallet to report the new network after it accepted the switch. */
const SWITCH_CONFIRM_MS = 10_000;

/**
 * The network pill: "Testnet active" / "Mainnet active" when the wallet is on this site's network,
 * "Switch to Testnet" / "Switch to Mainnet" (one tap) when it is not, "Switching… check your wallet" while the wallet is asked,
 * and "Didn't switch · Try again" when the switch was rejected or never happened.
 */
export function NetworkStatusPill({ networkState, onSwitch }: NetworkStatusPillProps) {
  const [phase, setPhase] = useState<"idle" | "switching" | "failed">("idle");
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (networkState !== "correct") return;
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    confirmTimer.current = null;
    setPhase("idle");
  }, [networkState]);
  useEffect(() => () => { if (confirmTimer.current) clearTimeout(confirmTimer.current); }, []);

  async function switchNetwork() {
    setPhase("switching");
    const accepted = await onSwitch().catch(() => false);
    if (!accepted) {
      setPhase("failed");
      return;
    }
    // The wallet accepted; give it a moment to report the new network before calling it a failure.
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    confirmTimer.current = setTimeout(() => {
      confirmTimer.current = null;
      setPhase((current) => (current === "switching" ? "failed" : current));
    }, SWITCH_CONFIRM_MS);
  }

  if (networkState === "disconnected") return null;
  if (networkState === "detecting") {
    return <span className="network-pill is-checking" role="status"><span className="network-pill-dot" aria-hidden="true" />Checking…</span>;
  }
  if (networkState === "correct") {
    return (
      <span className="network-pill is-active" role="status">
        <span className="network-pill-dot" aria-hidden="true" />
        {NETWORK.isTestnet ? "Testnet" : "Mainnet"} active
      </span>
    );
  }
  if (phase === "switching") {
    return (
      <span className="network-pill is-switching" role="status">
        <Loader2 className="network-pill-spinner" size={14} aria-hidden="true" />
        Switching… check your wallet
      </span>
    );
  }
  return (
    <button type="button" className={`network-pill is-wrong${phase === "failed" ? " is-failed" : ""}`} onClick={() => void switchNetwork()}>
      <span className="network-pill-dot" aria-hidden="true" />
      {phase === "failed" ? "Didn't switch · Try again" : `Switch to ${NETWORK.isTestnet ? "Testnet" : MULTI_CHAIN ? "Asset Chain" : "Mainnet"}`}
    </button>
  );
}

/**
 * Mainnet's chain picker: Asset Chain, BNB and Base. The whole site (markets, balances, predictions, sign-in) follows
 * the chain the wallet is on, so a tap here asks the wallet to switch and the site follows once it has.
 */
export function ChainPicker({ onSwitch }: { onSwitch: (chainId?: number) => Promise<boolean> }) {
  const { chainId: walletChainId } = useAccount();
  const [pending, setPending] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<number | null>(null);
  pendingRef.current = pending;

  useEffect(() => {
    if (pending === null || walletChainId !== pending) return;
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    confirmTimer.current = null;
    setPending(null);
  }, [walletChainId, pending]);
  useEffect(() => () => { if (confirmTimer.current) clearTimeout(confirmTimer.current); }, []);

  async function pick(chainId: number) {
    if (chainId === walletChainId || pending !== null) return;
    setFailed(null);
    setPending(chainId);
    const accepted = await onSwitch(chainId).catch(() => false);
    if (!accepted) {
      setPending(null);
      setFailed(chainId);
      return;
    }
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    confirmTimer.current = setTimeout(() => {
      confirmTimer.current = null;
      if (pendingRef.current !== chainId) return;
      setPending(null);
      setFailed(chainId);
    }, SWITCH_CONFIRM_MS);
  }

  return (
    <div className="chain-picker" role="group" aria-label="Choose a network">
      {SUPPORTED_CHAINS.map((chain) => {
        const active = chain.chainId === walletChainId;
        const switching = chain.chainId === pending;
        return (
          <button
            key={chain.chainId}
            type="button"
            className={`chain-picker-option${active ? " is-active" : ""}${switching ? " is-switching" : ""}${failed === chain.chainId ? " is-failed" : ""}`}
            aria-pressed={active}
            title={failed === chain.chainId ? `Your wallet didn't switch to ${chain.name}. Tap to try again.` : chain.name}
            onClick={() => void pick(chain.chainId)}
          >
            {switching
              ? <Loader2 className="network-pill-spinner" size={14} aria-hidden="true" />
              : <img src={chain.logo} alt="" width="18" height="18" />}
            <span>{shortChainName(chain.chainId)}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Mainnet's current-chain label: the logo and name of the chain the wallet is on (Asset Chain, BNB or Base).
 * It only shows where you are; switching is done with the network button beside the wallet, and the label follows.
 */
export function CurrentChainLabel() {
  const { chainId: walletChainId } = useAccount();
  const chain = SUPPORTED_CHAINS.find((item) => item.chainId === walletChainId);
  if (!chain) return null;
  return (
    <span className="chain-picker" role="status" aria-label={`Connected to ${chain.name}`}>
      <span className="chain-picker-option is-active" title={chain.name}>
        <img src={chain.logo} alt="" width="18" height="18" />
        <span>{shortChainName(chain.chainId)}</span>
      </span>
    </span>
  );
}

/**
 * The one-line network status at the top of Home. Testnet: "Asset Chain" and the pill. Mainnet on a supported chain:
 * only the current chain's label. Mainnet on any other chain: the switch pill (the wrong-network banner also offers
 * Asset Chain, BNB and Base). On the right, opposite the chain, the "Connect your AI" pill. Without a wallet the row
 * still shows, with only that pill, so people see it as soon as they arrive.
 */
export default function NetworkStatusLine({ onOpenAgents, ...props }: NetworkStatusPillProps & { onOpenAgents?: () => void }) {
  const aiPill = onOpenAgents ? <ConnectAiPill onOpen={onOpenAgents} /> : null;
  if (props.networkState === "disconnected") {
    if (!aiPill) return null;
    return <div className="network-status-line is-ai-only">{aiPill}</div>;
  }
  if (MULTI_CHAIN && props.networkState === "correct") {
    return (
      <div className="network-status-line">
        <CurrentChainLabel />
        {aiPill}
      </div>
    );
  }
  return (
    <div className="network-status-line">
      <span className="network-status-left">
        <span className="network-status-name">{NETWORK.isTestnet ? "Asset Chain" : NETWORK.chainName}</span>
        <NetworkStatusPill {...props} />
      </span>
      {aiPill}
    </div>
  );
}
