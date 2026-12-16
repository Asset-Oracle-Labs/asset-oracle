import { useEffect, useState } from "react";
import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { NETWORK } from "../config/network";
import { packFromSearch, priceLines, type CreditBalance, type CreditsInfo } from "../utils/agentCredits";

/**
 * Agent credits: a prepaid balance that pays for the AI connector's paid tools, used by every key of this wallet.
 * Bought like a plan: an exact stablecoin transfer from the connected wallet to the Treasury, then the backend checks
 * the transaction on-chain before adding the credits. An AI assistant's link (?credits=5) preselects a pack; the
 * person still presses Pay and confirms in their own wallet.
 */

const transferAbi = [{
  type: "function", name: "transfer", stateMutability: "nonpayable",
  inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }],
}] as const;

const CHECK_ATTEMPTS = 8;
const CHECK_DELAY_MS = 15_000;

export default function AgentCreditsPanel({ info, balance, submit }: {
  info: CreditsInfo | null;
  balance: CreditBalance | null;
  /** Sends the transaction hash to the backend; resolves with the new balance or throws its message. */
  submit: (pack: number, txHash: `0x${string}`) => Promise<string>;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const { writeContractAsync } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, chainId: info?.chainId });

  // A pack chosen by an AI assistant's link is only highlighted: nothing is sent until the person presses Pay.
  useEffect(() => {
    if (!info || selected) return;
    const fromLink = packFromSearch(window.location.search, info.packs);
    if (fromLink) setSelected(fromLink);
  }, [info, selected]);

  useEffect(() => {
    if (!txHash || !buying || !receipt.isSuccess) return;
    let cancelled = false;
    void (async () => {
      for (let attempt = 1; attempt <= CHECK_ATTEMPTS && !cancelled; attempt++) {
        setStatus(`Payment confirmed on-chain. Checking it (${attempt}/${CHECK_ATTEMPTS})…`);
        try {
          const newBalance = await submit(Number(buying), txHash);
          if (cancelled) return;
          setStatus(`${buying} ${info?.token.symbol ?? ""} of credits added. Balance: ${newBalance} ${info?.token.symbol ?? ""}.`);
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
  }, [txHash, buying, receipt.isSuccess, submit, info?.token.symbol]);

  async function buy(pack: { amount: string; amountAtomic: string | null }) {
    if (!info?.enabled || !info.treasury || !pack.amountAtomic) return;
    setError("");
    setStatus("Confirm the payment in your wallet…");
    setBuying(pack.amount);
    try {
      const hash = await writeContractAsync({
        address: info.token.address, abi: transferAbi, functionName: "transfer",
        args: [info.treasury, BigInt(pack.amountAtomic)], chainId: info.chainId,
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
    <div className="api-plans agent-credits">
      <h3>AI agent credits</h3>
      <p className="site-note">
        AI agents connected to Asset Oracle with one of your keys pay for the richer read tools from these credits, after
        {` ${info.freeCallsPerDay}`} free calls a day. A paid plan covers them instead, within its daily requests.
        {info.paymentsOn ? "" : " Agent calls are free here for now."}
      </p>
      {balance && (
        <p className="site-note">
          Balance: <strong>{balance.balance} {symbol}</strong> · {balance.freeCallsLeftToday} of {balance.freeCallsPerDay} free calls left today.
        </p>
      )}
      <ul className="agent-credits-prices">
        {priceLines(info.prices, symbol).map((line) => <li key={line}>{line}</li>)}
      </ul>
      <div className="api-plans-grid">
        {info.packs.map((pack) => (
          <article key={pack.amount} className={`api-plan-card${selected === pack.amount ? " is-current" : ""}`}>
            <strong>{pack.amount} {symbol}</strong>
            {info.enabled
              ? <button className="primary-button" type="button" disabled={!!buying || !pack.amountAtomic} onClick={() => void buy(pack)}>
                  {buying === pack.amount ? "Working…" : `Pay ${pack.amount} ${symbol}`}
                </button>
              : <span className="site-note">Not on sale yet</span>}
          </article>
        ))}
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
