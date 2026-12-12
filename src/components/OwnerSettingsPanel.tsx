import type { ComponentProps } from "react";
import ContractOwnerPanel from "./ContractOwnerPanel";
import OwnershipHandoverPanel from "./OwnershipHandoverPanel";
import OwnerWalletChangePanel from "./OwnerWalletChangePanel";
import OwnerFeesPanel from "./OwnerFeesPanel";
import { NETWORK } from "../config/network";
import { useRouteTab } from "../hooks/useRouteTab";

export const SETTINGS_GROUPS = ["ownership", "fees", "fee-wallets", "control"] as const;
type Group = typeof SETTINGS_GROUPS[number];

const GROUP_LABELS: Record<Group, string> = { ownership: "Ownership", fees: "Fees", "fee-wallets": "Where fees go", control: "Control" };

type Props = {
  address?: string;
  isOwner: boolean;
  authenticate: ComponentProps<typeof OwnerFeesPanel>["authenticate"];
};

/**
 * Admin → Settings (12 Dec 2026): the owner's setup items, which used to sit above the section picker, grouped in
 * one place.
 * - Ownership: transfer of ownership only (hand-overs waiting for this wallet, accepting the market contract,
 *   changing the owner wallet on mainnet).
 * - Fees: every platform fee per chain, and fees credited to this wallet.
 * - Where fees go: each contract's fee wallet, pointing future fees at a new wallet, sending waiting fees on (mainnet).
 * - Control: pausing new markets and stakes.
 * Owner tools need only the owner wallet's sign-in (the owner fingerprint check was removed on 12 Dec 2026).
 */
export default function OwnerSettingsPanel({ address, isOwner, authenticate }: Props) {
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
        <p className="site-note">Transfer of ownership: contracts handed to this wallet, and moving ownership to a new wallet. A contract waiting for you shows here with an Accept button.</p>
        <OwnershipHandoverPanel />
        <ContractOwnerPanel parts={["ownership"]} />
        {ownerWalletChange
          ? <OwnerWalletChangePanel part="ownership" />
          : <p className="site-note">Changing the owner wallet is done on the mainnet site.</p>}
      </>}

      {group === "fee-wallets" && <>
        <p className="site-note">The wallet each contract sends its fees to. You can point future fees at a new wallet, or send fees that are waiting now.</p>
        {ownerWalletChange
          ? <OwnerWalletChangePanel part="fees" />
          : <p className="site-note">Fee wallets are changed on the mainnet site.</p>}
      </>}

      {group === "fees" && <>
        <p className="site-note">Every fee the platform charged, per chain, and any fees waiting for this wallet.</p>
        <ContractOwnerPanel parts={["fees"]} />
        {isOwner && <OwnerFeesPanel address={address} authenticate={authenticate} />}
      </>}

      {group === "control" && <>
        <p className="site-note">Pausing new markets and stakes. Pausing never stops claims, refunds, votes or payouts.</p>
        <ContractOwnerPanel parts={["pause"]} />
      </>}
    </section>
  );
}
