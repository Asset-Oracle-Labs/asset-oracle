import { useEffect, useMemo, useState } from "react";
import { formatUnits, getAddress, isAddress, maxUint256, parseUnits } from "viem";
import { useAccount, useChainId, useReadContract, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { KeyRound, ShieldCheck } from "lucide-react";
import {
  AGENT_ACTIONS, AGENT_ALLOWANCE_CONTRACTS, LAUNCH_DAILY_CEILING_USDT, MAX_ACTIONS_PER_DAY, MAX_ALLOWANCE_DAYS, actionMask, actionsIn,
  agentAllowanceAbi, allowanceProblem, allowanceSummary, allowanceWarnings, erc20AllowanceAbi, type AgentActionKey, type AllowanceForm,
} from "../config/agentAllowance";
import { productionChainById } from "../config/productionChainRegistry";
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
 * AI prepared (?agent=0x...&chain=56&budget=..&days=..). The person chooses every limit, reads them back in plain words
 * and confirms twice in their own wallet: a USDT approval for the total, then the allowance. They can cancel one agent,
 * every agent, or the approval itself at any time, without Asset Oracle.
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

  const [agentText, setAgentText] = useState(() => params.get("agent") ?? "");
  const budget = numberParam(params, "budget") ?? 1_000;
  const [form, setForm] = useState<AllowanceForm>(() => ({
    dailyBudget: budget, perAction: budget, perMarket: budget,
    days: Math.min(MAX_ALLOWANCE_DAYS, Math.round(numberParam(params, "days") ?? 30)),
    maxActionsPerDay: MAX_ACTIONS_PER_DAY, actions: ["STAKE", "QUICK_BET"],
  }));
  const [total, setTotal] = useState(() => String(budget * Math.min(30, form.days)));
  const [confirmed, setConfirmed] = useState(false);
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
  const operator = useReadContract({
    address: manager, abi: marketManagerV6Abi, functionName: "positionOperator", args: address && exchange ? [address, exchange] : undefined,
    chainId, query: { enabled: ready && Boolean(manager && exchange) },
  });

  const ceiling = ceilingRead.data !== undefined ? Number(formatUnits(ceilingRead.data, decimals)) : LAUNCH_DAILY_CEILING_USDT;
  const problem = !agent ? "Paste the address of your AI's agent key." : agent === address ? "The agent key must be a different address from your wallet." : allowanceProblem(form, ceiling);
  const endsAt = new Date(Date.now() + form.days * 86_400_000);
  const warnings = allowanceWarnings(form, ceiling);
  const totalUnits = (() => { try { return parseUnits(total || "0", decimals); } catch { return 0n; } })();
  const sells = form.actions.some((key) => AGENT_ACTIONS.find((action) => action.key === key)?.sells);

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
  };

  return (
    <div className="agent-allowance">
      <div className="site-section">
        <h2><KeyRound size={18} aria-hidden="true" /> Your AI's agent key</h2>
        <p className="site-note">The address your AI app shows for its own key. Asset Oracle never has this key, and it can't move your money by itself.</p>
        <input className="agent-allowance-input" value={agentText} onChange={(event) => { setAgentText(event.target.value); setConfirmed(false); }} placeholder="0x..." spellCheck={false} />
      </div>

      {has && live && (
        <div className="site-section">
          <h2>Current allowance on {chain.name}</h2>
          <ul className="agent-allowance-facts">
            <li>Daily budget: {formatUnits(live[0].dailyBudget, decimals)} USDT (spent today: {formatUnits(live[3], decimals)})</li>
            <li>Largest action: {formatUnits(live[0].perAction, decimals)} USDT. Most per market: {formatUnits(live[0].perMarket, decimals)} USDT</li>
            <li>May: {actionsIn(live[0].actions).map((key) => AGENT_ACTIONS.find((action) => action.key === key)?.label).join(", ")}</li>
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
        <p className="site-note">Today's ceiling on {chain.name} is {ceiling.toLocaleString("en-US")} USDT a day. Claims need no allowance: winnings always go straight to your wallet.</p>
      </div>

      <div className="site-section">
        <h2>Check and confirm</h2>
        {problem ? <p className="site-note" role="alert">{problem}</p> : (
          <>
            <p>{allowanceSummary(form, chain.name, endsAt)}</p>
            {warnings.map((warning) => <p key={warning} className="site-note agent-allowance-warning">{warning}</p>)}
            <label className="agent-allowance-confirm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I've read these limits.</label>
            <div className="agent-allowance-actions">
              <button className="primary-action" type="button" disabled={!confirmed || busy || totalUnits === 0n} onClick={() => send("approve", () => writeContract({ address: token!, abi: erc20AllowanceAbi, functionName: "approve", args: [gateway, totalUnits], chainId }))}>
                1. Approve {total} USDT
              </button>
              <button className="primary-action" type="button" disabled={!confirmed || busy || (approved.data ?? 0n) === 0n} onClick={() => send("grant", () => writeContract({
                address: gateway, abi: agentAllowanceAbi, functionName: "grant", chainId,
                args: [agent!, {
                  dailyBudget: toUnits(form.dailyBudget), perAction: toUnits(form.perAction), perMarket: toUnits(form.perMarket),
                  actions: actionMask(form.actions), maxActionsPerDay: form.maxActionsPerDay, validUntil: BigInt(Math.floor(endsAt.getTime() / 1000)),
                }],
              }))}>
                2. {has ? "Replace the allowance" : "Give the allowance"}
              </button>
              {sells && operator.data === false && manager && exchange && (
                <button className="primary-action" type="button" disabled={!confirmed || busy} onClick={() => send("operator", () => writeContract({ address: manager, abi: marketManagerV6Abi, functionName: "setPositionOperator", args: [exchange, true], chainId }))}>
                  3. Let the exchange move positions you sell
                </button>
              )}
            </div>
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
