import "../pages/matchCards.css";
import { useEffect, useState } from "react";
import { getAddress, isAddress, type Address } from "viem";
import { useAccount, useChainId, useReadContract, useReadContracts, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { NETWORK } from "../config/network";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { marketManagerV5Abi } from "../contracts/assetOracleVerify";
import { friendlyError } from "../utils/friendlyError";

/**
 * Admin → Settings → Ownership, testnet only (owner, 26 Dec 2026): setting up the Match Cards contract from the phone.
 * 1. The four addresses the "Deploy Match Cards (testnet)" run asks for, read from this testnet, each with Copy.
 * 2. After the run: paste the printed Match Cards address, accept its ownership, then approve it on Verify
 *    (setRequester(address, true)), so Verify takes its questions.
 */
const ownableAbi = [
  { type: "function", name: "pendingOwner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "acceptOwnership", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;
const verifyAdminAbi = [
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "isRequester", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "setRequester", stateMutability: "nonpayable", inputs: [{ name: "requester", type: "address" }, { name: "enabled", type: "bool" }], outputs: [] },
] as const;
const cardsAbi = [
  { type: "function", name: "verify", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
] as const;

function CopyRow({ label, value }: { label: string; value: string | null | undefined }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mc-setup-row">
      <span>{label}</span>
      <code>{value ?? "Not found"}</code>
      {value && <button type="button" className="secondary-button" onClick={() => { void navigator.clipboard?.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy"}</button>}
    </div>
  );
}

export default function MatchCardsSetupPanel() {
  const { address } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending: switching } = useSwitchChain();
  const transaction = useSelectedTransactionContext();
  const manager = transaction.managerAddress as Address | undefined;
  const onChain = chainId === transaction.chainId;
  const verify = useReadContract({ address: manager, abi: marketManagerV5Abi, functionName: "verify", chainId: transaction.chainId, query: { enabled: Boolean(manager) } });
  const verifyAddress = verify.data as Address | undefined;
  const [text, setText] = useState("");
  const cards = isAddress(text.trim()) ? getAddress(text.trim()) : null;
  const reads = useReadContracts({
    contracts: cards && verifyAddress ? [
      { address: cards, abi: ownableAbi, functionName: "pendingOwner", chainId: transaction.chainId },
      { address: cards, abi: ownableAbi, functionName: "owner", chainId: transaction.chainId },
      { address: cards, abi: cardsAbi, functionName: "verify", chainId: transaction.chainId },
      { address: verifyAddress, abi: verifyAdminAbi, functionName: "isRequester", args: [cards], chainId: transaction.chainId },
      { address: verifyAddress, abi: verifyAdminAbi, functionName: "owner", chainId: transaction.chainId },
    ] : [],
    query: { enabled: Boolean(cards && verifyAddress), refetchInterval: 15_000 },
  });
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash });
  useEffect(() => { if (receipt.isSuccess) void reads.refetch(); }, [receipt.isSuccess]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!NETWORK.isTestnet) return null;
  const me = address?.toLowerCase() ?? "";
  const lower = (i: number) => String(reads.data?.[i]?.result ?? "").toLowerCase();
  const offered = lower(0) === me && me !== "";
  const owned = lower(1) === me && me !== "";
  const sameVerify = Boolean(verifyAddress) && lower(2) === verifyAddress!.toLowerCase();
  const approved = reads.data?.[3]?.result === true;
  const verifyOwner = lower(4) === me && me !== "";
  const busy = isPending || receipt.isLoading;
  const found = Boolean(reads.data && reads.data[2]?.status === "success");

  return (
    <div className="validator-access-card mc-setup" role="region" aria-label="Match cards setup">
      <span>Match cards (testnet)</span>
      <strong>Addresses for the "Deploy Match Cards (testnet)" run</strong>
      <CopyRow label="verify" value={verifyAddress} />
      <CopyRow label="market_manager" value={manager} />
      <CopyRow label="test_usdc" value={transaction.feeTokenAddress} />
      <CopyRow label="bot" value={NETWORK.automationWalletAddress} />
      <strong>After the run: paste the Match Cards address it printed</strong>
      <input className="mc-setup-input" placeholder="0x…" value={text} onChange={(event) => setText(event.target.value)} spellCheck={false} autoCapitalize="off" />
      {text.trim() && !cards && <span role="alert">That isn't a contract address.</span>}
      {cards && reads.data && !found && <span role="alert">No Match Cards contract at that address on {NETWORK.label}.</span>}
      {cards && found && !sameVerify && <span role="alert">This contract uses another Verify, so it can't be approved here.</span>}
      {!onChain && (
        <button type="button" className="primary-button" disabled={switching} onClick={() => switchChain({ chainId: transaction.chainId })}>
          {switching ? "Confirm in wallet…" : `Switch wallet to ${NETWORK.label}`}
        </button>
      )}
      {cards && found && sameVerify && <>
        <div className="mc-setup-row">
          <span>1. Ownership</span>
          {owned ? <strong>Accepted</strong> : offered ? (
            <button type="button" className="primary-button" disabled={busy || !onChain} onClick={() => { reset(); writeContract({ address: cards, abi: ownableAbi, functionName: "acceptOwnership", chainId: transaction.chainId }); }}>
              {busy ? "Confirm in wallet…" : "Accept ownership"}
            </button>
          ) : <span>Not offered to this wallet</span>}
        </div>
        <div className="mc-setup-row">
          <span>2. Approve on Verify</span>
          {approved ? <strong>Approved</strong> : verifyOwner ? (
            <button type="button" className="primary-button" disabled={busy || !onChain || !owned} onClick={() => { reset(); writeContract({ address: verifyAddress!, abi: verifyAdminAbi, functionName: "setRequester", args: [cards, true], chainId: transaction.chainId }); }}>
              {busy ? "Confirm in wallet…" : "Approve Match Cards"}
            </button>
          ) : <span>Only the Verify owner wallet can approve</span>}
        </div>
        {approved && owned && <span role="status">Done. Last step: set MATCH_CARDS_ADDRESS on the testnet bot service.</span>}
      </>}
      {receipt.isSuccess && <span role="status">Transaction confirmed.</span>}
      {error && <span role="alert">{friendlyError(error, "Transaction failed.")}</span>}
    </div>
  );
}
