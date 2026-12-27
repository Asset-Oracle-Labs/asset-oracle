import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useAccount } from "wagmi";
import { Check, Copy, QrCode, Wallet, X } from "lucide-react";
import { NETWORK } from "../config/network";
import { ASSET_CHAIN_BADGE, isAssetChain, RELEASED_CHAINS } from "../config/chains";
import { OwlletPayCard } from "./OwlletPay";
import { TestUsdcClaim, testUsdcClaimable } from "./TestUsdcClaim";
import "./FundSheet.css";

/** Owllet Pay's own logo, as on its card. */
const OWLLET_PAY_LOGO = "/partners/owllet-pay.webp";

type FundTab = "crypto" | "owllet";

/**
 * Fund your wallet (owner, 22 Dec 2026), opened from the bottom bar's Fund button. Mainnet: "Send USDT" (copy your
 * connected wallet's address and send USDT to it on the released chains: Asset Chain for now) beside "Owllet Pay" (the
 * Add money / Cash out card). Testnet has no real USDT, so it offers the free test USDC instead.
 */
export default function FundSheet({ onClose, onConnect }: { onClose: () => void; onConnect: () => void }) {
  const { address } = useAccount();
  const [tab, setTab] = useState<FundTab>("crypto");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Escape closes Owllet's own payment sheet first when it is open on top of this one.
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !document.querySelector(".owl-sheet")) onClose(); };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  async function copyAddress() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked: the full address is still shown to copy by hand */ }
  }

  const chainNames = RELEASED_CHAINS.map((chain) => chain.name.replace(" Smart Chain", " Chain"));
  const chainList = chainNames.length > 1 ? `${chainNames.slice(0, -1).join(", ")} or ${chainNames[chainNames.length - 1]}` : chainNames[0] ?? "";

  return createPortal(
    // Only a tap on this backdrop itself closes it, not one that bubbles up from Owllet's payment sheet.
    <div className="fund-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="fund-sheet" role="dialog" aria-modal="true" aria-labelledby="fund-title">
        <header className="fund-head">
          <h2 id="fund-title">Fund your wallet</h2>
          <button type="button" className="fund-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </header>

        {!address ? (
          <div className="fund-connect">
            <Wallet size={28} aria-hidden="true" />
            <p>Connect your wallet to see its address and add money to it.</p>
            <button type="button" className="primary-button" onClick={() => { onClose(); onConnect(); }}>Connect wallet</button>
          </div>
        ) : NETWORK.isTestnet ? (
          <div className="fund-body">
            <p className="fund-note">Testnet uses free test tokens with no money value, so there is nothing to buy here.</p>
            {testUsdcClaimable() ? <TestUsdcClaim /> : <p className="fund-note">Get test tokens from the Asset Chain faucet.</p>}
          </div>
        ) : (
          <>
            <div className="fund-tabs" role="tablist" aria-label="How to fund">
              <button type="button" role="tab" aria-selected={tab === "crypto"} className={tab === "crypto" ? "on" : ""} onClick={() => setTab("crypto")}>
                <span className="fund-tab-icon is-usdt" aria-hidden="true">₮</span> Send USDT
              </button>
              <button type="button" role="tab" aria-selected={tab === "owllet"} className={tab === "owllet" ? "on" : ""} onClick={() => setTab("owllet")}>
                <img src={OWLLET_PAY_LOGO} alt="" width={16} height={19} aria-hidden="true" /> Owllet Pay
              </button>
            </div>

            {tab === "crypto" ? (
              <div className="fund-body">
                <div className="fund-row">
                  <QrCode size={22} aria-hidden="true" />
                  <div className="fund-row-copy">
                    <strong>Copy your wallet address</strong>
                    <span>Send USDT to it on {chainList}.</span>
                  </div>
                  <span className="fund-chains" aria-hidden="true">
                    {/* Each released chain's logo; Asset Chain, the home network, bigger with its mark filling the circle
                        (owner, 27 Dec 2026). BNB and Base join here on their own once they are released. */}
                    {RELEASED_CHAINS.map((chain) => isAssetChain(chain)
                      ? <img key={chain.chainId} className="is-home" src={ASSET_CHAIN_BADGE} alt="" width={30} height={30} />
                      : <img key={chain.chainId} src={chain.logo} alt="" width={22} height={22} />)}
                  </span>
                </div>
                <div className="fund-address">
                  <code>{address}</code>
                  <button type="button" className="fund-copy" onClick={() => void copyAddress()}>
                    {copied ? <><Check size={16} aria-hidden="true" /> Copied</> : <><Copy size={16} aria-hidden="true" /> Copy</>}
                  </button>
                </div>
                <p className="fund-warning">
                  Send only USDT, and only on {chainList}. Other tokens, or USDT on another network, may be lost.
                </p>
              </div>
            ) : (
              <div className="fund-body fund-owllet">
                <OwlletPayCard />
                <p className="fund-note fund-owllet-fallback">Owllet Pay isn't available right now. You can still send USDT to your wallet.</p>
              </div>
            )}
          </>
        )}
      </section>
    </div>,
    document.body,
  );
}
