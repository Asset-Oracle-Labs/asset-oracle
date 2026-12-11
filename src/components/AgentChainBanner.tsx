import { useState } from "react";
import { useAccount } from "wagmi";
import { Repeat } from "lucide-react";
import { MULTI_CHAIN, SWITCHABLE_CHAINS, shortChainName, switchableChainById } from "../config/switchableChains";
import { readLinkChain } from "../utils/agentLink";
import "./WrongNetworkBanner.css";

type Props = { onSwitch: (chainId?: number) => Promise<boolean> };

/**
 * Mainnet links can name a chain (`chain=56` or `chain=8453`), for example a stake an AI assistant prepared on BNB
 * Smart Chain. The site runs on the wallet's chain, and the same market number means a different market on each
 * chain, so this asks the person to switch before they confirm anything. It reads the link once, on arrival.
 */
export default function AgentChainBanner({ onSwitch }: Props) {
  const [wanted] = useState(() => (MULTI_CHAIN ? readLinkChain(window.location.search, SWITCHABLE_CHAINS.map((chain) => chain.id)) : null));
  const { chainId, isConnected } = useAccount();
  const [busy, setBusy] = useState(false);
  if (wanted === null) return null;
  const chain = switchableChainById(wanted);
  const defaultChain = SWITCHABLE_CHAINS[0];
  if (!chain || (isConnected && chainId === wanted) || (!isConnected && wanted === defaultChain.id)) return null;

  async function switchNow() {
    setBusy(true);
    try { await onSwitch(wanted ?? undefined); } finally { setBusy(false); }
  }

  return (
    <section className="wrong-network-banner" role="status" aria-label={`This link is for ${chain.name}`}>
      <div className="wrong-network-head">
        <Repeat size={18} aria-hidden="true" />
        <strong>This link is for {chain.name}.</strong>
      </div>
      {isConnected
        ? <p>Switch your wallet to {chain.name} so the right market and amounts show before you confirm anything.</p>
        : <p>Connect your wallet and switch it to {chain.name} before you confirm anything. Until then, this page shows {defaultChain.name}, where the same number can be a different market.</p>}
      {isConnected && (
        <div className="wrong-network-actions">
          <button type="button" className="wrong-network-disconnect" onClick={() => void switchNow()} disabled={busy}>{busy ? "Switching..." : `Switch to ${shortChainName(wanted)}`}</button>
        </div>
      )}
    </section>
  );
}
