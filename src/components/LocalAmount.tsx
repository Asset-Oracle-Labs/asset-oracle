import { useSettings } from "../settings/SettingsContext";

/** " ≈ ₦14,570" after a USDT amount, in the visitor's display currency. Nothing when it doesn't apply. */
export default function LocalAmount({ usdt, className = "local-amount" }: { usdt: number; className?: string }) {
  const { local, settings } = useSettings();
  if (settings.hideBalances) return null;
  const text = local(usdt);
  return text ? <span className={className}> {text}</span> : null;
}
