import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { NETWORK } from "../config/network";
import "./NetworkStatusLine.css";

type NetworkState = "disconnected" | "detecting" | "correct" | "wrong";

type NetworkStatusPillProps = {
  networkState: NetworkState;
  /** Asks the wallet to switch; resolves true when the wallet accepted the request. */
  onSwitch: () => Promise<boolean>;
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
      {phase === "failed" ? "Didn't switch · Try again" : `Switch to ${NETWORK.isTestnet ? "Testnet" : "Mainnet"}`}
    </button>
  );
}

/** The one-line network status at the top of Home: "Asset Chain" and the pill. Hidden without a wallet. */
export default function NetworkStatusLine(props: NetworkStatusPillProps) {
  if (props.networkState === "disconnected") return null;
  return (
    <div className="network-status-line">
      <span className="network-status-name">Asset Chain</span>
      <NetworkStatusPill {...props} />
    </div>
  );
}
