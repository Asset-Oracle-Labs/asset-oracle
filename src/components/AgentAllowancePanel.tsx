import { useEffect, useMemo, useState } from "react";
import { formatUnits, getAddress, isAddress, maxUint256, parseUnits } from "viem";
import { useAccount, useChainId, useReadContract, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { KeyRound, ShieldCheck } from "lucide-react";
import {
  AGENT_ACTIONS, AGENT_ALLOWANCE_CONTRACTS, LAUNCH_DAILY_CEILING_USDT, MAX_ACTIONS_PER_DAY, MAX_ALLOWANCE_DAYS, actionMask, actionsIn,
  agentAllowanceAbi, agentKeyChecked, allowanceProblem, allowanceSummary, allowanceWarnings, buysIn, defaultAllowanceForm,
  erc20AllowanceAbi, needsExtraConfirm, newPairingCode, pairingMessage, pairingSigned, priceBps, sellsIn, type AgentActionKey,
  type AllowanceForm,
} from "../config/agentAllowance";
import { productionChainById } from "../config/productionChainRegistry";
import { useExchangeGatewayReady } from "../config/useExchangeGatewayReady";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { marketManagerV6Abi } from "../contracts/mainnetExtras";
import { friendlyError } from "../utils/friendlyError";

type Step = "approve" | "grant" | "operator" | "revoke" | "revokeAll" | "unapprove";

const numberParam = (params: URLSearchParams, key: string) => {
  const value = Number(params.get(key) ?? "");
  return Number.isFinite(value) && value > 0 ? value : undefined;
};

/**
 * Agent allowance setup and management (next contract version). Opened at /agents/allowance, usually from a link an
 * AI prepared (?agent=0x...&chain=56&budget=..&days=..). A link can carry anyone's agent key, so a key from the link
 * counts only once it has signed this page's pairing message (final audit AUD-M2). The link's budget and length are only
 * suggestions, and the starting limits are small: per action a tenth of the day, per market a quarter, 50 actions a
 * day, an approval of one day's budget, and no selling or buying positions until the person turns them on with a price
 * limit. The person reads every limit back in plain words and confirms twice in their own wallet (a third, separate
 * confirmation for budgets of half the ceiling or more, or longer than 30 days). They can cancel one agent, every
 * agent, or the approval itself at any time, without Asset Oracle. The exchange approval for sales is offered only once
 * the exchange reports this chain's Agent Allowance contract as its gateway (AUD-M3).
 */
export default function AgentAllowancePanel() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const wantedChain = numberParam(params, "chain");
  const walletChainId = useChainId();
  const chainId = wantedChain ?? walletChainId;
  const chain = productionChainById(chainId);
  const gateway = AGENT_ALLOWANCE_CONTRACTS[chainId];
  const transaction = useSelectedTransactionContext();
  const { address, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();
  const onChain = walletChainId === chainId;
  const decimals = chain?.feeToken.decimals ?? transaction.feeTokenDecimals;
  const token = chain?.feeToken.address;

  const agentFromLink = params.get("agent");
  const [agentText, setAgentText] = useState(() => agentFromLink ?? "");
  const [pairingCode] = useState(() => newPairingCode());
  const [pairingSignature, setPairingSignature] = useState("");
  const [paired, setPaired] = useState(false);
  const [form, setForm] = useState<AllowanceForm>(() => defaultAllowanceForm(numberParam(params, "budget"), numberParam(params, "days")));
  // The approval starts at one day's budget; the person can raise it.
  const [total, setTotal] = useState(() => String(form.dailyBudget));
  const [confirmed, setConfirmed] = useState(false);
  const [confirmedLarge, setConfirmedLarge] = useState(false);
  const [message, setMessage] = useState("");
  const [step, setStep] = useState<Step | null>(null);

  const agent = isAddress(agentText.trim()) ? getAddress(agentText.trim()) : undefined;
  const ready = Boolean(gateway && token && address && onChain);
  const current = useReadContract({
    address: gateway, abi: agentAllowanceAbi, functionName: "allowanceOf", args: address && agent ? [address, agent] : undefined,
    chainId, query: { enabled: ready && Boolean(agent), refetchInterval: 15_000 },
  });
  const ceilingRead = useReadContract({ address: gateway, abi: agentAllowanceAbi, functionName: "ceiling", chainId, query: { enabled: ready } });
  const approved = useReadContract({
    address: token, abi: erc20AllowanceAbi, functionName: "allowance", args: address && gateway ? [address, gateway] : undefined,
    chainId, query: { enabled: ready, refetchInterval: 15_000 },
  });
  const manager = chain?.contracts.marketManager;
  const exchange = chain?.contracts.positionExchange;
  const gatewayReady = useExchangeGatewayReady(chainId, exchange);
  const operator = useReadContract({
    address: manager, abi: marketManagerV6Abi, functionName: "positionOperator", args: address && exchange ? [address, exchange] : undefined,
    chainId, query: { enabled: ready && Boolean(manager && exchange) },
  });

  const ceiling = ceilingRead.data !== undefined ? Number(formatUnits(ceilingRead.data, decimals)) : LAUNCH_DAILY_CEILING_USDT;
  const fromLink = Boolean(agent && agentFromLink && agentFromLink.trim().toLowerCase() === agent.toLowerCase());
  const pairing = agent && address ? pairingMessage({ wallet: address, agent, chainId, code: pairingCode }) : "";
  useEffect(() => {
    let live = true;
    setPaired(false);
    if (!fromLink || !agent || !address || !pairingSignature.trim()) return;
    void pairingSigned({ wallet: address, agent, chainId, code: pairingCode, signature: pairingSignature }).then((ok) => { if (live) setPaired(ok); });
    return () => { live = false; };
  }, [fromLink, agent, address, chainId, pairingCode, pairingSignature]);
  const keyChecked = agent ? agentKeyChecked(agent, agentFromLink, paired) : false;
  const problem = !agent ? "Paste the address of your AI's agent key."
    : agent === address ? "The agent key must be a different address from your wallet."
      : !keyChecked ? "This agent key came in a link. Ask your own AI app to sign the pairing message below with this key, then paste the signature."
        : allowanceProblem(form, ceiling);
  const large = needsExtraConfirm(form, ceiling);
  const allConfirmed = confirmed && (!large || confirmedLarge);
  const endsAt = new Date(Date.now() + form.days * 86_400_000);
  const warnings = allowanceWarnings(form, ceiling);
  const totalUnits = (() => { try { return parseUnits(total || "0", decimals); } catch { return 0n; } })();
  const sells = sellsIn(form.actions);
  const buys = buysIn(form.actions);

  const { writeContract, data: hash, isPending, reset } = useWriteContract({
    mutation: { onError: (error) => { setMessage(friendlyError(error)); setStep(null); } },
  });
  const receipt = useWaitForTransactionReceipt({ hash, chainId });
  useEffect(() => {
    if (!receipt.isSuccess) return;
    const done: Record<Step, string> = {
      approve: "USDT approved. Now give the allowance.", grant: "Your AI's allowance is set. It can act within these limits now.",
      operator: "The exchange can now move positions when your AI sells.", revoke: "That allowance is cancelled.",
      revokeAll: "Every allowance you gave is cancelled.", unapprove: "The USDT approval is removed, so nothing more can be spent.",
    };
    setMessage(step ? done[step] : "");
    setStep(null);
    reset();
    void current.refetch(); void approved.refetch(); void operator.refetch();
  }, [receipt.isSuccess]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = isPending || receipt.isLoading;
  const send = (next: Step, run: () => void) => { setMessage(""); setStep(next); run(); };
  const toUnits = (value: number) => parseUnits(String(value), decimals);

  if (!chain) return <p className="site-note">Choose Asset Chain, BNB Smart Chain or Base in your wallet to set up an allowance.</p>;
  if (!gateway) {
    return (
      <div className="terms-notice" role="note">
        <ShieldCheck size={20} aria-hidden="true" />
        <p><strong>Agent allowances open with Asset Oracle's next contract version.</strong> Until then, your AI prepares each action and you confirm it in your own wallet.</p>
      </div>
    );
  }
  if (!isConnected || !address) return <p className="site-note">Connect your wallet to set up or manage your AI's allowance.</p>;
  if (!onChain) {
    return <button className="primary-action" type="button" onClick={() => switchChain({ chainId })}>Switch your wallet to {chain.name}</button>;
  }

  const live = current.data;
  const has = Boolean(live && live[0].validUntil > 0n);
  const toggle = (key: AgentActionKey) => setForm((old) => ({
    ...old, actions: old.actions.includes(key) ? old.actions.filter((item) => item !== key) : [...old.actions, key],
  }));
  const set = (key: keyof AllowanceForm) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = Number(event.target.value);
    setForm((old) => ({ ...old, [key]: value }));
    setConfirmed(false);
    setConfirmedLarge(false);
  };

  return (
    <div className="agent-allowance">
      <div className="site-section">
        <h2><KeyRound size={18} aria-hidden="true" /> Your AI's agent key</h2>
        <p className="site-note">The address your AI app shows for its own key. Asset Oracle never has this key, and it can't move your money by itself.</p>
        <input className="agent-allowance-input" value={agentText} onChange={(event) => { setAgentText(event.target.value); setConfirmed(false); }} placeholder="0x..." spellCheck={false} />
        {fromLink && agent && (
          <div className="agent-allowance-check">
            <p className="site-note agent-allowance-warning">
              This key came in a link, and a link can carry anyone's key. Ask your own AI app to sign this message with its agent key
              (a personal_sign message signature), then paste the signature below. Signing it moves no money.
            </p>
            <pre className="agent-allowance-pairing">{pairing}</pre>
            <button className="text-action" type="button" onClick={() => { void navigator.clipboard?.writeText(pairing); }}>Copy the pairing message</button>
            <label>Signature from your AI app
              <input className="agent-allowance-input" value={pairingSignature} placeholder="0x..." onChange={(event) => { setPairingSignature(event.target.value); setConfirmed(false); }} spellCheck={false} />
            </label>
            {paired && <p className="site-note" role="status">Signed by this key. Paired with the key ending {agent.slice(-6)}.</p>}
            {!paired && pairingSignature.trim() && <p className="site-note" role="alert">That signature isn't this key's signature over the message above.</p>}
          </div>
        )}
      </div>

      {has && live && (
        <div className="site-section">
          <h2>Current allowance on {chain.name}</h2>
          <ul className="agent-allowance-facts">
            <li>Daily budget: {formatUnits(live[0].dailyBudget, decimals)} USDT (spent today: {formatUnits(live[3], decimals)})</li>
            <li>Largest action: {formatUnits(live[0].perAction, decimals)} USDT. Most per market: {formatUnits(live[0].perMarket, decimals)} USDT</li>
            <li>May: {actionsIn(live[0].actions).map((key) => AGENT_ACTIONS.find((action) => action.key === key)?.label).join(", ")}</li>
            {actionsIn(live[0].actions).some((key) => AGENT_ACTIONS.find((action) => action.key === key)?.sells) && <li>Lowest sell price: {live[0].minSellPriceBps / 10_000} per unit</li>}
            {actionsIn(live[0].actions).some((key) => AGENT_ACTIONS.find((action) => action.key === key)?.buys) && <li>Highest buy price: {live[0].maxBuyPriceBps / 10_000} per unit</li>}
            <li>Ends: {new Date(Number(live[0].validUntil) * 1000).toLocaleString()} {live[1] ? "" : "(not active now)"}</li>
          </ul>
          <div className="agent-allowance-actions">
            <button className="text-action" type="button" disabled={busy} onClick={() => send("revoke", () => writeContract({ address: gateway, abi: agentAllowanceAbi, functionName: "revoke", args: [agent!], chainId }))}>Cancel this allowance</button>
          </div>
        </div>
      )}

      <div className="site-section">
        <h2>{has ? "Change the limits" : "Set the limits"}</h2>
        <div className="agent-allowance-grid">
          <label>Daily budget (USDT)<input type="number" min={1} max={ceiling} value={form.dailyBudget} onChange={set("dailyBudget")} /></label>
          <label>Largest single action (USDT)<input type="number" min={1} value={form.perAction} onChange={set("perAction")} /></label>
          <label>Most in one market (USDT)<input type="number" min={1} value={form.perMarket} onChange={set("perMarket")} /></label>
          <label>Actions a day<input type="number" min={1} max={MAX_ACTIONS_PER_DAY} value={form.maxActionsPerDay} onChange={set("maxActionsPerDay")} /></label>
          <label>Lasts (days)<input type="number" min={1} max={MAX_ALLOWANCE_DAYS} value={form.days} onChange={set("days")} /></label>
          <label>Total your AI can ever spend (USDT approval)<input type="number" min={0} value={total} onChange={(event) => setTotal(event.target.value)} /></label>
        </div>
        <fieldset className="agent-allowance-checks">
          <legend>What your AI may do</legend>
          {AGENT_ACTIONS.map((action) => (
            <label key={action.key}><input type="checkbox" checked={form.actions.includes(action.key)} onChange={() => { toggle(action.key); setConfirmed(false); }} /> {action.label}</label>
          ))}
        </fieldset>
        {(sells || buys) && (
          <div className="agent-allowance-grid">
            {sells && <label>Lowest sell price per unit (0 to 1)<input type="number" min={0.01} max={1} step={0.01} value={form.minSellPrice} onChange={set("minSellPrice")} /></label>}
            {buys && <label>Highest buy price per unit (0 to 1)<input type="number" min={0.01} max={1} step={0.01} value={form.maxBuyPrice} onChange={set("maxBuyPrice")} /></label>}
          </div>
        )}
        {(sells || buys) && <p className="site-note agent-allowance-warning">A unit pays about 1 USDT if its side wins. The contract refuses any sale or purchase outside these prices, whatever your AI signs.</p>}
        <p className="site-note">Today's ceiling on {chain.name} is {ceiling.toLocaleString("en-US")} USDT a day. Claims need no allowance: winnings always go straight to your wallet.</p>
      </div>

      <div className="site-section">
        <h2>Check and confirm</h2>
        {problem ? <p className="site-note" role="alert">{problem}</p> : (
          <>
            <p>{allowanceSummary(form, chain.name, endsAt)}</p>
            {warnings.map((warning) => <p key={warning} className="site-note agent-allowance-warning">{warning}</p>)}
            <label className="agent-allowance-confirm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I've read these limits.</label>
            {large && (
              <label className="agent-allowance-confirm"><input type="checkbox" checked={confirmedLarge} onChange={(event) => setConfirmedLarge(event.target.checked)} /> I understand my AI could spend up to {form.dailyBudget.toLocaleString("en-US")} USDT every day for {form.days} days.</label>
            )}
            <div className="agent-allowance-actions">
              <button className="primary-action" type="button" disabled={!allConfirmed || busy || totalUnits === 0n} onClick={() => send("approve", () => writeContract({ address: token!, abi: erc20AllowanceAbi, functionName: "approve", args: [gateway, totalUnits], chainId }))}>
                1. Approve {total} USDT
              </button>
              <button className="primary-action" type="button" disabled={!allConfirmed || busy || (approved.data ?? 0n) === 0n} onClick={() => send("grant", () => writeContract({
                address: gateway, abi: agentAllowanceAbi, functionName: "grant", chainId,
                args: [agent!, {
                  dailyBudget: toUnits(form.dailyBudget), perAction: toUnits(form.perAction), perMarket: toUnits(form.perMarket),
                  actions: actionMask(form.actions), maxActionsPerDay: form.maxActionsPerDay, validUntil: BigInt(Math.floor(endsAt.getTime() / 1000)),
                  minSellPriceBps: sells ? priceBps(form.minSellPrice) : 0, maxBuyPriceBps: buys ? priceBps(form.maxBuyPrice) : 0,
                }],
              }))}>
                2. {has ? "Replace the allowance" : "Give the allowance"}
              </button>
              {sells && operator.data === false && manager && exchange && gatewayReady && (
                <button className="primary-action" type="button" disabled={!allConfirmed || busy} onClick={() => send("operator", () => writeContract({ address: manager, abi: marketManagerV6Abi, functionName: "setPositionOperator", args: [exchange, true], chainId }))}>
                  3. Let the exchange move positions you sell
                </button>
              )}
            </div>
            {sells && operator.data === false && manager && exchange && !gatewayReady && (
              <p className="site-note">Selling through your AI opens once the exchange on {chain.name} is linked to this chain's allowance contract.</p>
            )}
            {totalUnits === maxUint256 && <p className="site-note">An unlimited approval isn't offered: choose a total.</p>}
          </>
        )}
      </div>

      <div className="site-section">
        <h2>Stop everything</h2>
        <p className="site-note">Approved now: {formatUnits(approved.data ?? 0n, decimals)} USDT. Either button below works on its own, straight from your wallet.</p>
        <div className="agent-allowance-actions">
          <button className="text-action" type="button" disabled={busy} onClick={() => send("revokeAll", () => writeContract({ address: gateway, abi: agentAllowanceAbi, functionName: "revokeAll", chainId }))}>Cancel all agents on {chain.name}</button>
          <button className="text-action" type="button" disabled={busy || (approved.data ?? 0n) === 0n} onClick={() => send("unapprove", () => writeContract({ address: token!, abi: erc20AllowanceAbi, functionName: "approve", args: [gateway, 0n], chainId }))}>Remove the USDT approval</button>
        </div>
      </div>

      {(busy || message) && <p className="site-note" role="status">{busy ? "Confirm in your wallet, then wait a moment..." : message}</p>}
    </div>
  );
}
