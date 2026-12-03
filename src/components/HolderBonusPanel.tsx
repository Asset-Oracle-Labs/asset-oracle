import { useCallback, useState } from "react";
import { Gift, RefreshCw } from "lucide-react";
import { useSignMessage } from "wagmi";
import { claimHolderBonus, getHolderBonus, type HolderBonusStatus } from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import { FEE_TOKEN_SYMBOL } from "../contracts/assetOracle";

const NAMES = { shalom: "SHALOM holder bonus", nft: "AssetClaw Genesis 625 NFT holder bonus" } as const;

/**
 * Holder bonus: wallets holding enough SHALOM, or an AssetClaw Genesis 625 NFT, get the 1% trading fee back on their
 * first predictions (each bonus separately). Refunds are paid weekly to the wallet; nothing changes when staking.
 */
export default function HolderBonusPanel({ address }: { address: string }) {
  const { signMessageAsync } = useSignMessage();
  const signMessage = useCallback((message: string) => signMessageAsync({ message }), [signMessageAsync]);
  const [status, setStatus] = useState<HolderBonusStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function run(action: () => Promise<HolderBonusStatus>) {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await action();
      setStatus(result);
      if (result.message) setNotice(result.message);
    } catch (err) {
      setError(friendlyError(err, "The holder bonus could not be loaded."));
    } finally { setBusy(false); }
  }

  const canClaim = status?.bonuses.some((bonus) => bonus.eligible && !bonus.claimed) ?? false;

  return (
    <section className="account-record-section holder-bonus">
      <h2><Gift size={20} aria-hidden="true" /> Holder bonus</h2>
      <p>
        Hold at least {status ? status.shalomMin.toLocaleString() : "50,000"} SHALOM, or an AssetClaw Genesis 625 NFT, and get the 1% trading
        fee back on your first {status?.predictions ?? 10} predictions. Hold both and you get both, one after the other. Refunds arrive in
        your wallet in {FEE_TOKEN_SYMBOL} once a week, while you still hold.
      </p>
      {!status ? (
        <button className="secondary-button" type="button" disabled={busy} onClick={() => void run(() => getHolderBonus(address, signMessage))}>
          <RefreshCw size={16} /> {busy ? "Checking…" : "Check my bonus"}
        </button>
      ) : !status.enabled ? (
        <p role="status">The holder bonus isn't open yet. Check back soon.</p>
      ) : (
        <div className="account-summary-card" style={{ display: "grid", gap: 10 }}>
          {!status.holdingsChecked && <p role="status">We couldn't check your SHALOM and NFT balance just now. Try again in a minute.</p>}
          {status.bonuses.map((bonus) => (
            <div key={bonus.kind}>
              <strong>{NAMES[bonus.kind]}:</strong>{" "}
              {bonus.claimed
                ? `${Math.min(bonus.used, status.predictions)} of ${status.predictions} predictions used · ${Number(bonus.refundedUsdt).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${FEE_TOKEN_SYMBOL} refunded`
                : bonus.eligible ? "ready to claim" : "not held in this wallet"}
            </div>
          ))}
          {canClaim && (
            <button className="primary-button" type="button" disabled={busy} onClick={() => void run(() => claimHolderBonus(address, signMessage))}>
              {busy ? "Claiming…" : "Claim holder bonus"}
            </button>
          )}
        </div>
      )}
      {notice && <p className="wallet-message" role="status">{notice}</p>}
      {error && <p className="wallet-message" role="alert">{error}</p>}
    </section>
  );
}
