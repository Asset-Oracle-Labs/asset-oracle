import type { ComponentProps } from "react";
import AdminPasskeyPanel from "./AdminPasskeyPanel";
import ContractOwnerPanel from "./ContractOwnerPanel";
import OwnershipHandoverPanel from "./OwnershipHandoverPanel";
import OwnerWalletChangePanel from "./OwnerWalletChangePanel";
import OwnerFeesPanel from "./OwnerFeesPanel";
import { NETWORK } from "../config/network";
import { useRouteTab } from "../hooks/useRouteTab";
import type { PasskeyGate } from "../utils/adminPasskeys";

export const SETTINGS_GROUPS = ["ownership", "fees", "control"] as const;
type Group = typeof SETTINGS_GROUPS[number];

const GROUP_LABELS: Record<Group, string> = { ownership: "Ownership", fees: "Fees", control: "Control" };

type Props = {
  address?: string;
  isOwner: boolean;
  authenticate: ComponentProps<typeof AdminPasskeyPanel>["authenticate"];
  passkeyGate: PasskeyGate;
  onGateChange: (gate: PasskeyGate) => void;
};

/**
 * Admin → Settings (12 Dec 2026): the owner's setup items, which used to sit above the section picker, grouped in
 * one place.
 * - Ownership: contract hand-overs waiting for this wallet, accepting the market contract, changing the owner wallet (mainnet).
 * - Fees: every platform fee per chain, and fees credited to this wallet.
 * - Control: the fingerprint check for owner tools, and pausing new markets and stakes.
 * The on-chain parts stay open while the fingerprint check is pending (the contracts check the wallet themselves);
 * the Fees report needs the server, so it waits for the check.
 */
export default function OwnerSettingsPanel({ address, isOwner, authenticate, passkeyGate, onGateChange }: Props) {
  const [group, setGroup] = useRouteTab("admin-settings-group", SETTINGS_GROUPS, "ownership", 2);
  const ownerWalletChange = !NETWORK.isTestnet && !NETWORK.customChain;

  return (
    <section className="owner-settings" aria-label="Settings">
      <nav className="admin-section-nav owner-settings-nav" aria-label="Settings group">
        {SETTINGS_GROUPS.map((item) => (
          <button
            key={item}
            type="button"
            className={item === group ? "primary-button" : "secondary-button"}
            aria-current={item === group ? "page" : undefined}
            onClick={() => setGroup(item)}
          >
            {GROUP_LABELS[item]}
          </button>
        ))}
      </nav>

      {group === "ownership" && <>
        <p className="site-note">Contracts handed to this wallet, and moving ownership to a new wallet. A contract waiting for you shows here with an Accept button.</p>
        <OwnershipHandoverPanel />
        <ContractOwnerPanel parts={["ownership"]} />
        {ownerWalletChange
          ? <OwnerWalletChangePanel />
          : <p className="site-note">Changing the owner wallet is done on the mainnet site.</p>}
      </>}

      {group === "fees" && <>
        <p className="site-note">Every fee the platform charged, per chain, and any fees waiting for this wallet.</p>
        <ContractOwnerPanel parts={["fees"]} />
        {isOwner && (passkeyGate === "confirm"
          ? <p className="site-note">Confirm with your fingerprint at the top of the page to see the fee report.</p>
          : <OwnerFeesPanel address={address} authenticate={authenticate} />)}
      </>}

      {group === "control" && <>
        <p className="site-note">The fingerprint check that protects the owner tools, and pausing new markets and stakes. Pausing never stops claims, refunds, votes or payouts.</p>
        {passkeyGate === "confirm"
          ? <p className="site-note">Confirm with your fingerprint at the top of the page first.</p>
          : <AdminPasskeyPanel address={address} authenticate={authenticate} onGateChange={onGateChange} />}
        <ContractOwnerPanel parts={["pause"]} />
      </>}
    </section>
  );
}
