import { useState } from "react";
import { AlertTriangle, Copy, LogOut } from "lucide-react";
import { assetChain } from "../config/assetChain";
import { NETWORK } from "../config/network";
import { ChainPicker, NetworkStatusPill } from "./NetworkStatusLine";
import { MULTI_CHAIN } from "../config/switchableChains";
import { releasedProductionChains } from "../config/chainRelease";
import "./WrongNetworkBanner.css";

/** "Switch to Asset Chain to continue." while it is the only released chain; a pick once BNB or Base is released. */
function mainnetPickLine(): string {
  const names = releasedProductionChains().map((chain) => chain.name.replace(" Smart Chain", ""));
  if (names.length <= 1) return `Switch to ${names[0] ?? "Asset Chain"} to continue.`;
  return `Pick ${names.slice(0, -1).join(", ")} or ${names[names.length - 1]} to continue. The whole site runs on the network you pick.`;
}

type Props = {
  networkState: "disconnected" | "detecting" | "correct" | "wrong";
  onSwitch: (chainId?: number) => Promise<boolean>;
  onDisconnect: () => void;
};

/**
 * Shown on every page while the connected wallet is on another network: one tap to switch, a Disconnect button
 * (some wallets refuse to switch and leave no other way out), and the details to add the network by hand.
 */
export default function WrongNetworkBanner({ networkState, onSwitch, onDisconnect }: Props) {
  const [copied, setCopied] = useState("");
  if (networkState !== "wrong") return null;
  const details: Array<[string, string]> = [
    ["Network name", assetChain.name],
    ["RPC URL", assetChain.rpcUrls.default.http[0]],
    ["Chain ID", String(assetChain.id)],
    ["Currency symbol", NETWORK.nativeSymbol],
    ["Block explorer", NETWORK.explorerUrl],
  ];
  async function copy(label: string, value: string) {
    try { await navigator.clipboard.writeText(value); setCopied(label); setTimeout(() => setCopied(""), 1500); } catch { /* clipboard blocked: the value is still shown */ }
  }
  return (
    <section className="wrong-network-banner" role="alert" aria-label="Wrong network">
      <div className="wrong-network-head">
        <AlertTriangle size={18} aria-hidden="true" />
        <strong>Your wallet is on another network.</strong>
      </div>
      {MULTI_CHAIN
        ? <p>{mainnetPickLine()} If your wallet won't switch, add Asset Chain below or disconnect.</p>
        : <p>Switch to {NETWORK.chainName} to continue. If your wallet won't switch, add the network below or disconnect.</p>}
      <div className="wrong-network-actions">
        {MULTI_CHAIN ? <ChainPicker onSwitch={onSwitch} /> : <NetworkStatusPill networkState={networkState} onSwitch={onSwitch} />}
        <button type="button" className="wrong-network-disconnect" onClick={onDisconnect}><LogOut size={15} aria-hidden="true" /> Disconnect</button>
      </div>
      <details className="wrong-network-manual">
        <summary>Add {NETWORK.chainName} to your wallet by hand</summary>
        <p>In your wallet, open Networks → Add network → Add manually, then enter:</p>
        <dl>
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <span>{value}</span>
                <button type="button" onClick={() => void copy(label, value)} aria-label={`Copy ${label}`}>{copied === label ? "Copied" : <Copy size={14} aria-hidden="true" />}</button>
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
