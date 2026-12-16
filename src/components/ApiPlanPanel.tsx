import { useEffect, useState } from "react";
import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { NETWORK } from "../config/network";
import BrandedSelect from "./BrandedSelect";
import { accessLine, planTotal, type Plan } from "../utils/apiPlans";

/**
 * Developer API plans. A paid plan is bought from the developer's own wallet: an exact stablecoin transfer to the
 * Treasury, then the transaction hash is sent to the backend, which checks it on-chain before switching the plan on.
 * The plan covers every key of the wallet.
 */
export type PlansInfo = {
  enabled: boolean;
  chainId: number;
  token: { symbol: string; address: `0x${string}`; decimals: number | null };
  treasury: `0x${string}` | null;
  months: number[];
  plans: Plan[];
  note: string;
  yearly?: { months: number; charged: number; note: string };
  launchOffer?: { percent: number; until: string; plans: string[] } | null;
  enterprise?: { label: string; contact: string; note: string; fromMonthly?: number };
};

const transferAbi = [{
  type: "function", name: "transfer", stateMutability: "nonpayable",
  inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }],
}] as const;

/** Confirmations the backend waits for; we retry the check for a while after the transfer is mined. */
const CHECK_ATTEMPTS = 8;
const CHECK_DELAY_MS = 15_000;

export default function ApiPlanPanel({ info, currentPlan, expiresAt, submit }: {
  info: PlansInfo | null;
  currentPlan: string;
  expiresAt: string | null;
  /** Sends the transaction hash to the backend; resolves with the new end date or throws its message. */
  submit: (plan: string, months: number, txHash: `0x${string}`) => Promise<string>;
}) {
  const [months, setMonths] = useState(1);
  const [buying, setBuying] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const { writeContractAsync } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, chainId: info?.chainId });

  // Once the transfer is mined, ask the backend to verify it (retrying while confirmations build up).
  useEffect(() => {
    if (!txHash || !buying || !receipt.isSuccess) return;
    let cancelled = false;
    void (async () => {
      for (let attempt = 1; attempt <= CHECK_ATTEMPTS && !cancelled; attempt++) {
        setStatus(`Payment confirmed on-chain. Checking it (${attempt}/${CHECK_ATTEMPTS})…`);
        try {
          const end = await submit(buying, months, txHash);
          if (cancelled) return;
          setStatus(`Your ${buying} plan is active until ${new Date(end).toLocaleDateString()}.`);
          setBuying(null);
          setTxHash(undefined);
          return;
        } catch (err) {
          const message = err instanceof Error ? err.message : "The payment could not be verified.";
          if (!/confirmation/i.test(message) || attempt === CHECK_ATTEMPTS) {
            if (!cancelled) {
              setError(`${message} Your payment is safe on-chain; keep this transaction hash: ${txHash}`);
              setStatus("");
              setBuying(null);
            }
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, CHECK_DELAY_MS));
        }
      }
    })();
    return () => { cancelled = true; };
  }, [txHash, buying, receipt.isSuccess, months, submit]);

  async function buy(plan: Plan) {
    if (!info?.enabled || !info.treasury || info.token.decimals === null) return;
    setError("");
    setStatus("Confirm the payment in your wallet…");
    setBuying(plan.name);
    try {
      const amount = planTotal(plan, months, info.token.decimals).atomic;
      if (amount === null || amount <= 0n) throw new Error("price unavailable");
      const hash = await writeContractAsync({
        address: info.token.address, abi: transferAbi, functionName: "transfer",
        args: [info.treasury, amount], chainId: info.chainId,
      });
      setTxHash(hash);
      setStatus("Payment sent. Waiting for it to be mined…");
    } catch (err) {
      setBuying(null);
      setStatus("");
      setError(err instanceof Error && /rejected|denied/i.test(err.message) ? "Payment cancelled. Nothing was sent." : "The payment was not sent. Check your balance and network, then try again.");
    }
  }

  if (!info) return null;
  const symbol = info.token.symbol;
  return (
    <div className="api-plans">
      <h3>Plans</h3>
      <p className="site-note">
        Current plan: <strong>{info.plans.find((plan) => plan.name === currentPlan)?.label ?? "Free"}</strong>
        {expiresAt ? `, active until ${new Date(expiresAt).toLocaleDateString()}` : ""}. A plan covers all your keys.
      </p>
      {info.enabled && (
        <div className="api-plans-months">
          <label htmlFor="api-plan-months">Choose how long</label>
          <BrandedSelect
            id="api-plan-months"
            className="api-plans-months-select"
            value={months}
            onChange={(value) => setMonths(Number(value))}
            disabled={!!buying}
            ariaLabel="Plan length"
            dropDown
            options={info.months.map((value) => ({
              value: String(value),
              label: value === 1 ? "30 days" : value === (info.yearly?.months ?? 0)
                ? `${value * 30} days (pay for ${info.yearly?.charged})`
                : `${value * 30} days (${value} × 30 days)`,
            }))}
          />
          <span className="api-plans-months-hint">The Pay buttons below show the total for the length you choose.</span>
        </div>
      )}
      {info.launchOffer && (
        <p className="api-plans-offer" role="note">
          Launch offer: {info.launchOffer.percent}% off {info.launchOffer.plans.map((name) => info.plans.find((p) => p.name === name)?.label ?? name).join(" and ")} until {new Date(info.launchOffer.until).toLocaleDateString()}.
        </p>
      )}
      <div className="api-plans-grid">
        {info.plans.map((plan) => (
          <article key={plan.name} className={`api-plan-card${plan.name === currentPlan ? " is-current" : ""}`}>
            <strong>{plan.label}</strong>
            <span className="api-plan-price">{plan.monthlyPrice === 0 ? "Free" : `${plan.monthlyPrice} ${symbol} / 30 days`}</span>
            <span>{plan.dailyLimit.toLocaleString()} requests a day</span>
            <span>{plan.perMinute.toLocaleString()} a minute · up to {plan.maxKeysPerWallet} keys</span>
            {plan.access && <span className="api-plan-access">{accessLine(plan.access)}</span>}
            {plan.monthlyPrice > 0 && (info.enabled
              ? <button className="primary-button" type="button" disabled={!!buying} onClick={() => void buy(plan)}>
                  {buying === plan.name ? "Working…" : `Pay ${planTotal(plan, months, info.token.decimals).amount} ${symbol}`}
                </button>
              : <span className="site-note">Available on mainnet</span>)}
          </article>
        ))}
        {info.enterprise && (
          <article className="api-plan-card">
            <strong>{info.enterprise.label}</strong>
            <span className="api-plan-price">{info.enterprise.fromMonthly ? `From ${info.enterprise.fromMonthly} ${symbol} / 30 days` : "Custom"}</span>
            <span>{info.enterprise.note}</span>
            <a className="secondary-button" href={`mailto:${info.enterprise.contact}?subject=${encodeURIComponent("Asset Oracle Data: Enterprise")}`}>Contact us</a>
          </article>
        )}
      </div>
      {info.enabled && (
        <p className="site-note">
          {info.note} Payment goes from your connected wallet to the Asset Oracle Treasury on {NETWORK.chainName}.
        </p>
      )}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert" className="api-keys-error">{error}</p>}
    </div>
  );
}
