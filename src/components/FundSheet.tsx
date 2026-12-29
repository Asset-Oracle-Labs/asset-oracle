import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useAccount } from "wagmi";
import { Check, Copy, ExternalLink, Fuel, QrCode, Wallet, X } from "lucide-react";
import { NETWORK } from "../config/network";
import { ASSET_CHAIN_BADGE, isAssetChain, RELEASED_CHAINS } from "../config/chains";
import { OwlletPayCard } from "./OwlletPay";
import { TEST_USDC_FAUCET_RWA, TestUsdcClaim, testUsdcClaimable } from "./TestUsdcClaim";
import "./FundSheet.css";

/** Owllet Pay's own logo, as on its card. */
const OWLLET_PAY_LOGO = "/partners/owllet-pay.webp";

/** The faucet's address as people see it, without https://. */
const FAUCET_LABEL = TEST_USDC_FAUCET_RWA.replace(/^https?:\/\//, "").replace(/\/$/, "");

/** Least test RWA to wait for at the faucet: enough gas for many claims and stakes. */
const MIN_TEST_RWA = "0.2";

type FundTab = "crypto" | "owllet" | "gas" | "claim";

/** 0x1234ab…cdef5678: start and end of an address, so it fits on one line on a phone. */
function shortAddress(address: string): string {
  return address.length > 20 ? `${address.slice(0, 10)}…${address.slice(-8)}` : address;
}

/**
 * Fund your wallet (owner, 22 Dec 2026), opened from the bottom bar's Fund button. Mainnet: "Send USDT" (copy your
 * connected wallet's address and send USDT to it on the released chains: Asset Chain for now) beside "Owllet Pay" (the
 * Add money / Cash out card). Testnet has no real USDT, so it shows "Get gas" beside "Claim test USDC" the same way
 * (owner, 29 Dec 2026): Get gas lists the steps to get free test RWA from the Asset Chain faucet, starting with the
 * wallet's address to copy; Claim test USDC is the free 100 tUSDC claim.
 */
export default function FundSheet({ onClose, onConnect }: { onClose: () => void; onConnect: () => void }) {
  const { address } = useAccount();
  const [tab, setTab] = useState<FundTab>(NETWORK.isTestnet ? "gas" : "crypto");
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
          <>
            <div className="fund-tabs" role="tablist" aria-label="Get test tokens">
              <button type="button" role="tab" aria-selected={tab === "gas"} className={tab === "gas" ? "on" : ""} onClick={() => setTab("gas")}>
                <Fuel size={18} aria-hidden="true" /> Get gas
              </button>
              <button type="button" role="tab" aria-selected={tab === "claim"} className={tab === "claim" ? "on" : ""} onClick={() => setTab("claim")}>
                <img src="/tokens/tusdc.png" alt="" width={20} height={20} aria-hidden="true" /> Claim test USDC
              </button>
            </div>

            {tab === "gas" ? (
              <div className="fund-body">
                <p className="fund-note">Every action on testnet needs a little test RWA for gas. It's free from the Asset Chain faucet.</p>
                <ol className="fund-steps">
                  <li className="fund-step">
                    <span className="fund-step-num" aria-hidden="true">1</span>
                    <div className="fund-row-copy">
                      <strong>Copy your wallet address</strong>
                      {/* One thin line (owner, 29 Dec 2026): the address shortened in the middle, Copy beside it.
                          Copy still copies the whole address. */}
                      <div className="fund-address is-inline">
                        <code title={address}>{shortAddress(address)}</code>
                        <button type="button" className="fund-copy" onClick={() => void copyAddress()}>
                          {copied ? <><Check size={16} aria-hidden="true" /> Copied</> : <><Copy size={16} aria-hidden="true" /> Copy</>}
                        </button>
                      </div>
                    </div>
                  </li>
                  <li className="fund-step">
                    <span className="fund-step-num" aria-hidden="true">2</span>
                    <div className="fund-row-copy">
                      <div className="fund-step-line">
                        <strong>Open the faucet</strong>
                        <a className="fund-copy fund-link" href={TEST_USDC_FAUCET_RWA} target="_blank" rel="noreferrer">
                          {FAUCET_LABEL} <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </li>
                  <li className="fund-step">
                    <span className="fund-step-num" aria-hidden="true">3</span>
                    <div className="fund-row-copy">
                      <strong>Paste your address</strong>
                      <span>Paste it in the wallet address box on the faucet, then tap Start Mining RWA.</span>
                    </div>
                  </li>
                  <li className="fund-step">
                    <span className="fund-step-num" aria-hidden="true">4</span>
                    <div className="fund-row-copy">
                      <strong>Wait for at least {MIN_TEST_RWA} RWA</strong>
                      <span>Let it mine until it shows {MIN_TEST_RWA} RWA or more, then tap Claim on the faucet.</span>
                    </div>
                  </li>
                  <li className="fund-step">
                    <span className="fund-step-num" aria-hidden="true">5</span>
                    <div className="fund-row-copy">
                      <strong>Click Claim test USDC</strong>
                    </div>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="fund-body">
                {testUsdcClaimable() ? <TestUsdcClaim /> : <p className="fund-note">Test USDC can't be claimed on this site right now.</p>}
                <p className="fund-note">No RWA for gas yet? <button type="button" className="fund-text-link" onClick={() => setTab("gas")}>See how to get gas</button>.</p>
              </div>
            )}
          </>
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
