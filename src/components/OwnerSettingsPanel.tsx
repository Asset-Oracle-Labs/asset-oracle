import type { ComponentProps } from "react";
import ContractOwnerPanel from "./ContractOwnerPanel";
import OwnershipHandoverPanel from "./OwnershipHandoverPanel";
import TimelockHandoverPanel from "./TimelockHandoverPanel";
import TimelockCallsPanel from "./TimelockCallsPanel";
import MatchCardsSetupPanel from "./MatchCardsSetupPanel";
import OwnerWalletChangePanel from "./OwnerWalletChangePanel";
import OwnerFeesPanel from "./OwnerFeesPanel";
import { NETWORK } from "../config/network";

export const SETTINGS_GROUPS = ["ownership", "fees", "fee-wallets", "control"] as const;
export type SettingsGroup = typeof SETTINGS_GROUPS[number];

type Props = {
  /** Which part to show. The Admin page's Settings category picks it (Ownership, Fee wallets, Fees, Pausing). */
  group: SettingsGroup;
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
 * - Control (shown as Pausing): pausing new markets and stakes.
 * Owner tools need only the owner wallet's sign-in (the owner fingerprint check was removed on 12 Dec 2026).
 * Since 23 Dec 2026 the four parts are sections of the Admin page's Settings category, so this panel has no tab row
 * of its own.
 */
export default function OwnerSettingsPanel({ group, address, isOwner, authenticate }: Props) {
  const ownerWalletChange = !NETWORK.isTestnet && !NETWORK.customChain;

  return (
    <section className="owner-settings" aria-label="Settings">

      {group === "ownership" && <>
        <p className="site-note">Transfer of ownership: contracts handed to this wallet, and moving ownership to a new wallet. A contract waiting for you shows here with an Accept button.</p>
        <OwnershipHandoverPanel />
        <TimelockHandoverPanel />
        <TimelockCallsPanel />
        <ContractOwnerPanel parts={["ownership"]} />
        {isOwner && <MatchCardsSetupPanel />}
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
