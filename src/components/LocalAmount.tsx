import { useSettings } from "../settings/SettingsContext";
import { NETWORK } from "../config/network";

/** " ≈ ₦14,570" after a USDT amount, in the visitor's display currency. Nothing when it doesn't apply. */
export default function LocalAmount({ usdt, className = "local-amount" }: { usdt: number; className?: string }) {
  const { local, settings } = useSettings();
  // Mainnet only (owner, 21 Dec 2026): testnet tokens have no money value.
  if (NETWORK.isTestnet || settings.hideBalances) return null;
  const text = local(usdt);
  return text ? <span className={className}> {text}</span> : null;
}
