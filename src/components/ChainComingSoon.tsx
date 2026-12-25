import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import type { ProductionChainDeployment } from "../config/productionChainRegistry";
import { MAINNET_CHAIN_PRESENTATION } from "../config/chains";
import { releasedChainNames, releasedProductionChains } from "../config/chainRelease";
import "./ChainComingSoon.css";

/** "BNB Chain" and "Base", as the owner calls them. */
function displayName(chain: ProductionChainDeployment): string {
  return chain.name.replace(" Smart Chain", " Chain");
}

/**
 * The whole site while the wallet is on a mainnet chain that isn't released yet (owner, 24 Dec 2026): BNB Chain and
 * Base show this screen, on an off-white background in Asset Oracle's colours, in place of every page, until the owner
 * releases them in src/config/chainRelease.ts. One tap switches the wallet back to Asset Chain.
 */
export default function ChainComingSoon({ chain, onSwitch, onDisconnect }: {
  chain: ProductionChainDeployment;
  onSwitch: (chainId?: number) => Promise<boolean>;
  onDisconnect: () => void;
}) {
  const [switching, setSwitching] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = displayName(chain);
  const home = releasedProductionChains()[0];
  const homeName = home ? displayName(home) : "Asset Chain";
  const logo = MAINNET_CHAIN_PRESENTATION[chain.chainId]?.logo;

  async function switchBack() {
    if (!home) return;
    setSwitching(true);
    setFailed(false);
    const accepted = await onSwitch(home.chainId).catch(() => false);
    setSwitching(false);
    if (!accepted) setFailed(true);
  }

  return (
    <section className="chain-soon" aria-labelledby="chain-soon-title" data-chain={chain.key}>
      <span className="chain-soon-ring" aria-hidden="true" />
      <div className="chain-soon-card">
        <div className="chain-soon-logos" aria-hidden="true">
          <img className="chain-soon-mark" src="/splash-mark.png" alt="" width={56} height={56} />
          {logo && <>
            <span className="chain-soon-plus">+</span>
            <img className="chain-soon-chain" src={logo} alt="" width={56} height={56} />
          </>}
        </div>
        <p className="chain-soon-eyebrow">Asset Oracle on {name}</p>
        <h1 id="chain-soon-title" className="chain-soon-title">Coming soon</h1>
        <p className="chain-soon-lede">
          Asset Oracle isn't open on {name} yet. Markets, Quick Rounds and everything else run on {releasedChainNames("and")} for now.
        </p>
        <p className="chain-soon-note">Your tokens on {name} stay in your own wallet.</p>
        <div className="chain-soon-actions">
          {home && (
            <button type="button" className="chain-soon-switch" disabled={switching} onClick={() => void switchBack()}>
              {switching ? <><Loader2 className="chain-soon-spin" size={16} aria-hidden="true" /> Check your wallet…</> : `Switch to ${homeName}`}
            </button>
          )}
          <button type="button" className="chain-soon-disconnect" onClick={onDisconnect}>
            <LogOut size={15} aria-hidden="true" /> Disconnect
          </button>
        </div>
        {failed && <p className="chain-soon-error" role="alert">Your wallet didn't switch. Switch to {homeName} in your wallet, or try again.</p>}
        <p className="chain-soon-follow">
          Follow <a href="https://t.me/assetoracle" target="_blank" rel="noopener noreferrer">Telegram</a> for news on {name}.
        </p>
      </div>
    </section>
  );
}
