import { useState } from "react";
import { getAddress, isAddress, keccak256, toBytes, type Address } from "viem";
import {
  useAccount,
  useChainId,
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { CONFIGURED_CHAIN_ID, EXPLORER_URL } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";

const escrowAbi = [
  {
    type: "function", name: "hasRole", stateMutability: "view",
    inputs: [{ name: "role", type: "bytes32" }, { name: "account", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function", name: "setReviewer", stateMutability: "nonpayable",
    inputs: [{ name: "reviewer", type: "address" }, { name: "enabled", type: "bool" }],
    outputs: [],
  },
] as const;

const REVIEWER_ROLE = keccak256(toBytes("REVIEWER_ROLE"));

/**
 * Owner-only one-time setup: lets the bot's wallet refund proposers who do not answer a change request in time.
 * The contract only accepts this call from the escrow's administrator, so a wrong wallet simply fails.
 */
export default function BotRefundSetup() {
  const chainId = useChainId();
  const { address, isConnected } = useAccount();
  // Known addresses are filled in; the panel hides itself once the bot already has the permission
  // (new escrows are deployed with it set).
  const [escrowInput, setEscrowInput] = useState(NETWORK.proposalEscrowAddress ?? "");
  const [botInput, setBotInput] = useState(NETWORK.automationWalletAddress ?? "");
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { writeContractAsync, isPending } = useWriteContract();

  const escrow = isAddress(escrowInput.trim()) ? (getAddress(escrowInput.trim()) as Address) : undefined;
  const bot = isAddress(botInput.trim()) ? (getAddress(botInput.trim()) as Address) : undefined;
  const rightChain = chainId === CONFIGURED_CHAIN_ID;

  const roleRead = useReadContract({
    address: escrow,
    abi: escrowAbi,
    functionName: "hasRole",
    args: [REVIEWER_ROLE, bot ?? "0x0000000000000000000000000000000000000000"],
    query: { enabled: Boolean(escrow && bot && rightChain), refetchInterval: 10_000 },
  });
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });
  const alreadyAuthorised = roleRead.data === true || receipt.isSuccess;
  const setUpForKnownAddresses = roleRead.data === true &&
    escrow?.toLowerCase() === NETWORK.proposalEscrowAddress?.toLowerCase() &&
    bot?.toLowerCase() === NETWORK.automationWalletAddress?.toLowerCase();

  async function authorise() {
    setError("");
    if (!escrow || !bot) { setError("Enter both addresses first."); return; }
    if (!isConnected || !address) { setError("Connect the owner wallet first."); return; }
    if (!rightChain) { setError(`Switch your wallet to ${NETWORK.label}.`); return; }
    if (!checked) { setError("Tick the box to confirm both addresses are correct."); return; }
    try {
      const hash = await writeContractAsync({
        address: escrow, abi: escrowAbi, functionName: "setReviewer", args: [bot, true], chainId: NETWORK.chainId,
      });
      setTxHash(hash);
    } catch (err) {
      setError(err instanceof Error && /denied|rejected/i.test(err.message)
        ? "You cancelled the request in your wallet."
        : "The wallet request failed. Make sure you are using the owner wallet that administers the escrow contract.");
    }
  }

  // Nothing to set up: the bot can already refund on the current escrow.
  if (setUpForKnownAddresses) return null;

  return (
    <div className="resolution-preview" style={{ marginTop: 24 }}>
      <h4>Bot refunds (one-time setup)</h4>
      <p className="disabled-note">
        This lets the bot refund a proposer's 10 {NETWORK.feeToken.symbol} when they do not answer a change request within the time limit.
        Use the owner wallet. Paste the escrow contract address and the bot wallet address. This sends one blockchain transaction.
      </p>
      <label htmlFor="bot-refund-escrow">Escrow contract address</label>
      <input id="bot-refund-escrow" type="text" inputMode="text" autoComplete="off" spellCheck={false} placeholder="0x…"
        value={escrowInput} onChange={(event) => setEscrowInput(event.target.value)} style={{ width: "100%" }} />
      <label htmlFor="bot-refund-bot" style={{ display: "block", marginTop: 8 }}>Bot wallet address (AUTOMATION_WALLET_ADDRESS)</label>
      <input id="bot-refund-bot" type="text" inputMode="text" autoComplete="off" spellCheck={false} placeholder="0x…"
        value={botInput} onChange={(event) => setBotInput(event.target.value)} style={{ width: "100%" }} />
      {escrowInput && !escrow && <p role="alert">The escrow address is not a valid address.</p>}
      {botInput && !bot && <p role="alert">The bot wallet address is not a valid address.</p>}
      {escrow && bot && rightChain && roleRead.isSuccess && (
        <p role="status">{alreadyAuthorised ? "✓ The bot wallet already has refund permission. Nothing more to do." : "The bot wallet does not have refund permission yet."}</p>
      )}
      {escrow && bot && !alreadyAuthorised && (
        <>
          <label style={{ display: "block", marginTop: 8 }}>
            <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />{" "}
            I checked both addresses. The bot wallet will be allowed to refund proposal fees.
          </label>
          <button className="primary-button" type="button" disabled={isPending || receipt.isLoading || Boolean(txHash && !receipt.isError)} onClick={() => void authorise()}>
            {isPending ? "Confirm in wallet…" : receipt.isLoading ? "Confirming on-chain…" : "Allow the bot to refund"}
          </button>
        </>
      )}
      {txHash && <p><a href={`${EXPLORER_URL}/tx/${txHash}`} target="_blank" rel="noreferrer">View transaction</a></p>}
      {receipt.isSuccess && <p role="status">✓ Done. The bot can now refund proposers automatically.</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
