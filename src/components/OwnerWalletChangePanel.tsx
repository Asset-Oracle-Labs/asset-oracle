import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatUnits, keccak256, toBytes, type Address, type PublicClient } from "viem";
import { useAccount, useChainId, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { NETWORK } from "../config/network";
import { PRODUCTION_CHAIN_REGISTRY, type ProductionChainDeployment } from "../config/productionChainRegistry";
import { quickRoundsAssets } from "../config/quickRoundsAssets";
import { friendlyError } from "../utils/friendlyError";
import {
  DEFAULT_ADMIN_ROLE,
  checkTypedTwice,
  escrowGrantSteps,
  escrowRemoveSteps,
  isRealAddress,
  ownershipState,
  rowsToAccept,
  rowsToOffer,
  rowsToPointFees,
  shortAddress,
  type EscrowRoles,
  type OwnershipRead,
} from "../utils/ownerHandover";
import "./OwnerHealthPanel.css";
import "./OwnerWalletChangePanel.css";

/**
 * Mainnet only: hand every owned contract to a new owner wallet, without redeploying anything.
 *
 * - Two-step contracts (Markets V6, Verify, Position Exchange on each chain, and each Quick Rounds contract):
 *   the current owner offers ownership, the new wallet accepts. Nothing changes until the accept.
 * - The proposal fee escrow uses roles that move in one step, so the new address is typed twice, and the old
 *   wallet's roles can only be removed from a wallet that already holds both roles (the new one).
 * - Fee wallets are shown, and the owner can point future fees at a wallet typed twice in that section. The escrow's payout wallet is fixed.
 * Every step is signed in the owner's own wallet; the contracts reject anyone else.
 * `part` picks the half to show: Admin → Settings shows the ownership hand-over under Ownership and the fee wallets
 * under Where fees go.
 */

const REVIEWER_ROLE = keccak256(toBytes("REVIEWER_ROLE"));

const ownableAbi = [
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "pendingOwner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "transferOwnership", stateMutability: "nonpayable", inputs: [{ name: "newOwner", type: "address" }], outputs: [] },
  { type: "function", name: "acceptOwnership", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;

const feeAbi = [
  { type: "function", name: "treasury", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "validatorRewardPool", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "withdrawable", stateMutability: "view", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "withdrawFor", stateMutability: "nonpayable", inputs: [{ name: "account", type: "address" }, { name: "token", type: "address" }], outputs: [] },
  { type: "function", name: "setFeeRecipients", stateMutability: "nonpayable", inputs: [{ name: "treasury_", type: "address" }, { name: "validatorPool_", type: "address" }], outputs: [] },
  { type: "function", name: "setTreasury", stateMutability: "nonpayable", inputs: [{ name: "treasury_", type: "address" }], outputs: [] },
  { type: "function", name: "feesOwed", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "tokenDecimals", stateMutability: "view", inputs: [], outputs: [{ type: "uint8" }] },
  { type: "function", name: "withdrawFees", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;

const escrowAbi = [
  { type: "function", name: "treasury", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "hasRole", stateMutability: "view", inputs: [{ name: "role", type: "bytes32" }, { name: "account", type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "grantRole", stateMutability: "nonpayable", inputs: [{ name: "role", type: "bytes32" }, { name: "account", type: "address" }], outputs: [] },
  { type: "function", name: "revokeRole", stateMutability: "nonpayable", inputs: [{ name: "role", type: "bytes32" }, { name: "account", type: "address" }], outputs: [] },
  { type: "function", name: "setReviewer", stateMutability: "nonpayable", inputs: [{ name: "reviewer", type: "address" }, { name: "enabled", type: "bool" }], outputs: [] },
] as const;

type Kind = "verify" | "market" | "exchange" | "quick";
type ContractDef = { label: string; address: Address; kind: Kind };
type Row = ContractDef & OwnershipRead & {
  treasury?: Address;
  rewardPool?: Address;
  waiting?: bigint;
  decimals?: number;
};
type ChainPlan = { chain: ProductionChainDeployment; contracts: ContractDef[] };
type Step = { label: string; send: () => Promise<`0x${string}`> };

function chainPlans(): ChainPlan[] {
  const quick = quickRoundsAssets(import.meta.env as Record<string, unknown>, false, NETWORK.quickRoundsAddress);
  const base = (chain: ProductionChainDeployment): ContractDef[] => [
    { label: "Markets V6", address: chain.contracts.marketManager, kind: "market" },
    { label: "Verify", address: chain.contracts.verify, kind: "verify" },
    { label: "Position Exchange", address: chain.contracts.positionExchange, kind: "exchange" },
  ];
  return [
    {
      chain: PRODUCTION_CHAIN_REGISTRY.asset,
      contracts: [
        ...base(PRODUCTION_CHAIN_REGISTRY.asset),
        ...quick.map((asset) => ({ label: `Quick Rounds ${asset.label}`, address: asset.address, kind: "quick" as const })),
      ],
    },
    { chain: PRODUCTION_CHAIN_REGISTRY.bnb, contracts: base(PRODUCTION_CHAIN_REGISTRY.bnb) },
    { chain: PRODUCTION_CHAIN_REGISTRY.base, contracts: base(PRODUCTION_CHAIN_REGISTRY.base) },
  ];
}

async function attempt<T>(read: () => Promise<T>): Promise<T | undefined> {
  try { return await read(); } catch { return undefined; }
}

async function readRows(client: PublicClient, plan: ChainPlan): Promise<Row[]> {
  return Promise.all(plan.contracts.map(async (item): Promise<Row> => {
    const [owner, pendingOwner] = await Promise.all([
      attempt(() => client.readContract({ address: item.address, abi: ownableAbi, functionName: "owner" })),
      attempt(() => client.readContract({ address: item.address, abi: ownableAbi, functionName: "pendingOwner" })),
    ]);
    const row: Row = { ...item, owner, pendingOwner, readOk: owner !== undefined && pendingOwner !== undefined };
    if (item.kind === "verify") return row;
    row.treasury = await attempt(() => client.readContract({ address: item.address, abi: feeAbi, functionName: "treasury" }));
    if (item.kind === "market") {
      row.rewardPool = await attempt(() => client.readContract({ address: item.address, abi: feeAbi, functionName: "validatorRewardPool" }));
      row.decimals = plan.chain.feeToken.decimals;
      if (row.treasury) {
        row.waiting = await attempt(() => client.readContract({
          address: item.address, abi: feeAbi, functionName: "withdrawable", args: [row.treasury!, plan.chain.feeToken.address],
        }));
      }
    }
    if (item.kind === "quick") {
      row.waiting = await attempt(() => client.readContract({ address: item.address, abi: feeAbi, functionName: "feesOwed" }));
      row.decimals = await attempt(() => client.readContract({ address: item.address, abi: feeAbi, functionName: "tokenDecimals" }));
    }
    return row;
  }));
}

function statusPill(row: Row, connected?: string): { text: string; tone: "ok" | "warn" | "bad" } {
  switch (ownershipState(row, connected)) {
    case "unread": return { text: "Couldn't read", tone: "bad" };
    case "yours": return { text: "Owned by this wallet", tone: "ok" };
    case "offered-to-you": return { text: "Ready for you to accept", tone: "warn" };
    case "offered": return { text: `Offered to ${shortAddress(row.pendingOwner)}`, tone: "warn" };
    default: return { text: "Owned by another wallet", tone: "ok" };
  }
}

export default function OwnerWalletChangePanel({ part }: { part: "ownership" | "fees" }) {
  const { address } = useAccount();
  const activeChainId = useChainId();
  const { switchChainAsync, isPending: switching } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const plans = useMemo(chainPlans, []);
  const clients: Record<number, PublicClient | undefined> = {
    [PRODUCTION_CHAIN_REGISTRY.asset.chainId]: usePublicClient({ chainId: PRODUCTION_CHAIN_REGISTRY.asset.chainId }) as unknown as PublicClient | undefined,
    [PRODUCTION_CHAIN_REGISTRY.bnb.chainId]: usePublicClient({ chainId: PRODUCTION_CHAIN_REGISTRY.bnb.chainId }) as unknown as PublicClient | undefined,
    [PRODUCTION_CHAIN_REGISTRY.base.chainId]: usePublicClient({ chainId: PRODUCTION_CHAIN_REGISTRY.base.chainId }) as unknown as PublicClient | undefined,
  };

  const [newFirst, setNewFirst] = useState("");
  const [newSecond, setNewSecond] = useState("");
  const [oldFirst, setOldFirst] = useState("");
  const [oldSecond, setOldSecond] = useState("");
  const [feeFirst, setFeeFirst] = useState("");
  const [feeSecond, setFeeSecond] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  const readsOn = !NETWORK.isTestnet && !NETWORK.customChain;
  const chainReads = useQuery({
    queryKey: ["owner-wallet-change", "contracts"],
    queryFn: () => Promise.all(plans.map((plan) => {
      const client = clients[plan.chain.chainId];
      return client ? readRows(client, plan) : Promise.resolve(plan.contracts.map((item): Row => ({ ...item, readOk: false })));
    })),
    enabled: readsOn,
    refetchInterval: 15_000,
  });
  const groups = plans.map((plan, index) => ({ ...plan, rows: chainReads.data?.[index] ?? [] }));
  const allRows = groups.flatMap((group) => group.rows);
  const currentOwners = [...new Set(allRows.map((row) => row.owner?.toLowerCase()).filter(Boolean))] as string[];

  const target = checkTypedTwice(newFirst, newSecond, [
    { address, reason: "That is the wallet you are connected with now. Type the new wallet's address." },
    { address: NETWORK.automationWalletAddress, reason: "That is the bot's wallet. The owner must be a different wallet." },
  ]);
  const newWallet = target.address;
  const old = checkTypedTwice(oldFirst, oldSecond, [
    { address, reason: "That is the wallet you are connected with. Type the old wallet's address." },
    { address: NETWORK.automationWalletAddress, reason: "That is the bot's wallet. It keeps its reviewer role so it can refund proposers." },
  ]);
  const oldWallet = old.address;
  const feeCheck = checkTypedTwice(feeFirst, feeSecond, [
    { address: NETWORK.automationWalletAddress, reason: "That is the bot's wallet. Fees should go to your treasury." },
  ]);
  const feeWallet = feeCheck.address;

  const escrow = NETWORK.proposalEscrowAddress;
  const escrowChainId = PRODUCTION_CHAIN_REGISTRY.asset.chainId;
  const escrowClient = clients[escrowChainId];
  const escrowRead = useQuery({
    queryKey: ["owner-wallet-change", "escrow", escrow, address?.toLowerCase(), newWallet?.toLowerCase(), oldWallet?.toLowerCase()],
    queryFn: async () => {
      const roles = async (account?: Address): Promise<EscrowRoles> => {
        if (!account || !escrow || !escrowClient) return {};
        const [admin, reviewer] = await Promise.all([
          attempt(() => escrowClient.readContract({ address: escrow, abi: escrowAbi, functionName: "hasRole", args: [DEFAULT_ADMIN_ROLE, account] })),
          attempt(() => escrowClient.readContract({ address: escrow, abi: escrowAbi, functionName: "hasRole", args: [REVIEWER_ROLE, account] })),
        ]);
        return { admin, reviewer };
      };
      const [payout, me, next, previous] = await Promise.all([
        escrow && escrowClient ? attempt(() => escrowClient.readContract({ address: escrow, abi: escrowAbi, functionName: "treasury" })) : Promise.resolve(undefined),
        roles(address), roles(newWallet), roles(oldWallet),
      ]);
      return { payout, me, next, previous };
    },
    enabled: readsOn && Boolean(escrow && escrowClient),
    refetchInterval: 15_000,
  });

  if (!readsOn) return null;

  async function run(chainId: number, steps: Step[], done: string) {
    setError("");
    if (!address) { setError("Connect a wallet first."); return; }
    if (activeChainId !== chainId) { setError("Switch your wallet to that chain first."); return; }
    const client = clients[chainId];
    if (!client) { setError("This chain can't be reached right now. Try again in a moment."); return; }
    setBusy(true);
    try {
      for (let index = 0; index < steps.length; index += 1) {
        setProgress(`Step ${index + 1} of ${steps.length}: ${steps[index].label}. Confirm in your wallet…`);
        const hash = await steps[index].send();
        setProgress(`Step ${index + 1} of ${steps.length}: ${steps[index].label}. Waiting for the chain to confirm…`);
        const receipt = await client.waitForTransactionReceipt({ hash });
        if (receipt.status !== "success") throw new Error(`${steps[index].label} was refused by the contract.`);
      }
      setProgress(done);
    } catch (cause) {
      setProgress("");
      setError(friendlyError(cause, "This stopped partway. The list below shows what went through; you can press the button again for the rest."));
    } finally {
      setBusy(false);
      void chainReads.refetch();
      void escrowRead.refetch();
    }
  }

  function switchButton(chainId: number, name: string) {
    return (
      <button type="button" className="secondary-button" disabled={switching || busy} onClick={() => {
        setError("");
        void switchChainAsync({ chainId }).catch((cause) => setError(friendlyError(cause, `Could not switch your wallet to ${name}.`)));
      }}>
        {switching ? "Confirm in wallet…" : `Switch wallet to ${name}`}
      </button>
    );
  }

  const roleText = (value?: boolean) => (value === true ? "Yes" : value === false ? "No" : "-");
  const escrowData = escrowRead.data;
  const grantSteps = newWallet && escrowData?.me.admin === true ? escrowGrantSteps(escrowData.next) : [];
  const removeSteps = oldWallet && escrowData ? escrowRemoveSteps(escrowData.me, escrowData.previous) : [];
  const canRemove = escrowData?.me.admin === true && escrowData.me.reviewer === true;

  const feeSection = (
      <section className="owner-health-block">
        <div className="owner-health-head"><h3>Where fees go</h3></div>
        <p className="site-note">
          Changing the owner doesn't change where fees go. Skip this to keep fees going to the same wallet as today.
          Fees already waiting always go to the wallet they were earned for. Only the wallet that owns a contract can
          change its fee wallet. Markets V6 keeps its validator reward pool exactly as it is.
        </p>
        <div className="owner-change-form">
          <label htmlFor="owner-change-fee">Send future fees to</label>
          <input id="owner-change-fee" type="text" autoComplete="off" spellCheck={false} placeholder="0x…" value={feeFirst} onChange={(event) => setFeeFirst(event.target.value)} />
          <label htmlFor="owner-change-fee-again">Type it again</label>
          <input id="owner-change-fee-again" type="text" autoComplete="off" spellCheck={false} placeholder="0x…" value={feeSecond} onChange={(event) => setFeeSecond(event.target.value)}
            onPaste={(event) => event.preventDefault()} />
          {(feeFirst || feeSecond) && feeCheck.problem && <p role="alert">{feeCheck.problem}</p>}
          {feeWallet && <p role="status">Future fees will go to <code className="owner-change-strong">{feeWallet}</code>. This doesn't change the owner.</p>}
        </div>
        {groups.map(({ chain, rows }) => {
          const feeRows = rows.filter((row) => row.kind !== "verify");
          const toPoint = rowsToPointFees(feeRows, address, feeWallet);
          const onChain = activeChainId === chain.chainId;
          return (
            <div key={chain.key} className="owner-change-fees">
              <strong>{chain.name}</strong>
              <div className="owner-health-table" role="table">
                {feeRows.map((row) => (
                  <div className="owner-health-row owner-change-row" role="row" key={row.address}>
                    <span role="cell">{row.label}</span>
                    <span role="cell">Fee wallet <code title={row.treasury}>{shortAddress(row.treasury)}</code></span>
                    <span role="cell">{row.waiting !== undefined && row.decimals !== undefined ? `${formatUnits(row.waiting, row.decimals)} waiting` : ""}</span>
                    <span role="cell">
                      {row.waiting !== undefined && row.waiting > 0n && row.treasury && (onChain ? (
                        <button type="button" className="secondary-button" disabled={busy} onClick={() => void run(chain.chainId, [{
                          label: `send ${row.label}'s waiting fees to its fee wallet`,
                          send: () => row.kind === "market"
                            ? writeContractAsync({ address: row.address, abi: feeAbi, functionName: "withdrawFor", args: [row.treasury!, chain.feeToken.address], chainId: chain.chainId })
                            : writeContractAsync({ address: row.address, abi: feeAbi, functionName: "withdrawFees", chainId: chain.chainId }),
                        }], "Waiting fees sent to the fee wallet.")}>Send now</button>
                      ) : null)}
                    </span>
                  </div>
                ))}
              </div>
              {toPoint.length > 0 && feeWallet && (onChain ? (
                <button type="button" className="secondary-button" disabled={busy} onClick={() => void run(chain.chainId, toPoint.map((row) => ({
                  label: `point ${row.label}'s fees to ${shortAddress(feeWallet)}`,
                  send: () => row.kind === "market"
                    ? writeContractAsync({ address: row.address, abi: feeAbi, functionName: "setFeeRecipients", args: [feeWallet, row.rewardPool!], chainId: chain.chainId })
                    : writeContractAsync({ address: row.address, abi: feeAbi, functionName: "setTreasury", args: [feeWallet], chainId: chain.chainId }),
                })), `Future fees on ${chain.name} now go to ${shortAddress(feeWallet)}.`)}>
                  {busy ? "Working…" : `Send future fees on ${chain.name} to ${shortAddress(feeWallet)}`}
                </button>
              ) : switchButton(chain.chainId, chain.name))}
            </div>
          );
        })}
      </section>
  );

  if (part === "fees") return (
    <section className="owner-health owner-change" aria-label="Where fees go">
      <p className="site-note">Connected wallet: {address ? <code>{address}</code> : "none"}</p>
      {feeSection}
      {progress && <p role="status">{progress}</p>}
      {error && <p role="alert">{error}</p>}
      {chainReads.isError && <p role="alert">The contracts couldn't be read just now. The page tries again every 15 seconds.</p>}
    </section>
  );

  return (
    <section className="owner-health owner-change" aria-label="Change the owner wallet">
      <div className="owner-health-head">
        <div>
          <span className="eyebrow">OWNER WALLET</span>
          <h2>Change the owner wallet</h2>
          <p className="market-description">
            Each contract moves in two steps: the current owner offers it, then the new wallet accepts it. Nothing
            changes until the new wallet accepts, and nothing is redeployed. Keep the old wallet until every row
            below shows the new owner.
          </p>
        </div>
      </div>

      <p className="site-note">Connected wallet: {address ? <code>{address}</code> : "none"}</p>
      {currentOwners.length > 0 && (
        <p className="site-note">Owner today: {currentOwners.map((owner) => <code key={owner}>{owner}</code>)}</p>
      )}

      <div className="owner-health-block owner-change-form">
        <h3>New owner wallet</h3>
        <label htmlFor="owner-change-new">New wallet's address</label>
        <input id="owner-change-new" type="text" autoComplete="off" spellCheck={false} placeholder="0x…" value={newFirst} onChange={(event) => setNewFirst(event.target.value)} />
        <label htmlFor="owner-change-new-again">Type it again</label>
        <input id="owner-change-new-again" type="text" autoComplete="off" spellCheck={false} placeholder="0x…" value={newSecond} onChange={(event) => setNewSecond(event.target.value)}
          onPaste={(event) => event.preventDefault()} />
        {(newFirst || newSecond) && target.problem && <p role="alert">{target.problem}</p>}
        {newWallet && <p role="status">New owner will be <code className="owner-change-strong">{newWallet}</code>. Check it against the wallet app before you offer.</p>}
        <p className="site-note">Only the current owner needs this box. The new wallet just connects and presses Accept.</p>
      </div>

      {groups.map(({ chain, rows }) => {
        const toOffer = rowsToOffer(rows, address, newWallet);
        const toAccept = rowsToAccept(rows, address);
        const onChain = activeChainId === chain.chainId;
        return (
          <section className="owner-health-block" key={chain.key}>
            <div className="owner-health-head"><h3>{chain.name}</h3></div>
            <div className="owner-health-table" role="table">
              <div className="owner-health-row owner-change-row owner-change-head" role="row">
                <span role="columnheader">Contract</span>
                <span role="columnheader">Owner</span>
                <span role="columnheader">Offered to</span>
                <span role="columnheader">Status</span>
              </div>
              {rows.length === 0 && <p className="site-note">Reading {chain.name}…</p>}
              {rows.map((row) => {
                const pill = statusPill(row, address);
                return (
                  <div className="owner-health-row owner-change-row" role="row" key={row.address}>
                    <span role="cell"><strong>{row.label}</strong> <code title={row.address}>{shortAddress(row.address)}</code></span>
                    <span role="cell"><code title={row.owner}>{shortAddress(row.owner)}</code></span>
                    <span role="cell"><code title={row.pendingOwner}>{isRealAddress(row.pendingOwner) ? shortAddress(row.pendingOwner) : "-"}</code></span>
                    <span role="cell" className={`owner-health-pill is-${pill.tone}`}>{pill.text}</span>
                  </div>
                );
              })}
            </div>
            {(toOffer.length > 0 || toAccept.length > 0) && !onChain && switchButton(chain.chainId, chain.name)}
            {onChain && toOffer.length > 0 && newWallet && (
              <button type="button" className="primary-button" disabled={busy} onClick={() => void run(chain.chainId, toOffer.map((row) => ({
                label: `offer ${row.label}`,
                send: () => writeContractAsync({ address: row.address, abi: ownableAbi, functionName: "transferOwnership", args: [newWallet], chainId: chain.chainId }),
              })), `Offered on ${chain.name}. Now connect the new wallet and press Accept.`)}>
                {busy ? "Working…" : `Offer ${toOffer.length} contract${toOffer.length === 1 ? "" : "s"} to ${shortAddress(newWallet)}`}
              </button>
            )}
            {onChain && toAccept.length > 0 && (
              <button type="button" className="primary-button" disabled={busy} onClick={() => void run(chain.chainId, toAccept.map((row) => ({
                label: `accept ${row.label}`,
                send: () => writeContractAsync({ address: row.address, abi: ownableAbi, functionName: "acceptOwnership", chainId: chain.chainId }),
              })), `Accepted on ${chain.name}. This wallet is now the owner there.`)}>
                {busy ? "Working…" : `Accept ${toAccept.length} contract${toAccept.length === 1 ? "" : "s"}`}
              </button>
            )}
          </section>
        );
      })}

      {escrow && (
        <section className="owner-health-block">
          <div className="owner-health-head"><h3>Proposal fee escrow ({PRODUCTION_CHAIN_REGISTRY.asset.name})</h3></div>
          <p className="site-note">
            This contract uses roles instead of an owner, and a role moves the moment it is given, with no accept step.
            Its payout wallet <code>{escrowData?.payout ?? "…"}</code> is fixed and can't be changed.
          </p>
          <div className="owner-health-table" role="table">
            <div className="owner-health-row owner-change-row owner-change-head" role="row">
              <span role="columnheader">Wallet</span><span role="columnheader">Admin</span><span role="columnheader">Reviewer</span><span role="columnheader" />
            </div>
            {address && <div className="owner-health-row owner-change-row" role="row">
              <span role="cell">This wallet <code>{shortAddress(address)}</code></span>
              <span role="cell">{roleText(escrowData?.me.admin)}</span><span role="cell">{roleText(escrowData?.me.reviewer)}</span><span role="cell" />
            </div>}
            {newWallet && <div className="owner-health-row owner-change-row" role="row">
              <span role="cell">New wallet <code>{shortAddress(newWallet)}</code></span>
              <span role="cell">{roleText(escrowData?.next.admin)}</span><span role="cell">{roleText(escrowData?.next.reviewer)}</span><span role="cell" />
            </div>}
            {oldWallet && <div className="owner-health-row owner-change-row" role="row">
              <span role="cell">Old wallet <code>{shortAddress(oldWallet)}</code></span>
              <span role="cell">{roleText(escrowData?.previous.admin)}</span><span role="cell">{roleText(escrowData?.previous.reviewer)}</span><span role="cell" />
            </div>}
          </div>

          {grantSteps.length > 0 && newWallet && (activeChainId !== escrowChainId ? switchButton(escrowChainId, PRODUCTION_CHAIN_REGISTRY.asset.name) : (
            <button type="button" className="primary-button" disabled={busy} onClick={() => void run(escrowChainId, grantSteps.map((role) => ({
              label: role === "admin" ? "give the new wallet the admin role" : "give the new wallet the reviewer role",
              send: () => role === "admin"
                ? writeContractAsync({ address: escrow, abi: escrowAbi, functionName: "grantRole", args: [DEFAULT_ADMIN_ROLE, newWallet], chainId: escrowChainId })
                : writeContractAsync({ address: escrow, abi: escrowAbi, functionName: "setReviewer", args: [newWallet, true], chainId: escrowChainId }),
            })), "The new wallet now has the escrow roles. The old wallet keeps its roles until you remove them.")}>
              {busy ? "Working…" : `Give ${shortAddress(newWallet)} the escrow roles`}
            </button>
          ))}

          {canRemove && (
            <div className="owner-change-form">
              <h4>Last step: remove the old wallet's escrow roles</h4>
              <p className="site-note">
                Do this only after every contract above shows the new owner and the new wallet works on the site.
                It can't be undone from the old wallet. It has to be done from the new wallet, which proves the new wallet holds both roles.
              </p>
              <label htmlFor="owner-change-old">Old wallet's address</label>
              <input id="owner-change-old" type="text" autoComplete="off" spellCheck={false} placeholder="0x…" value={oldFirst} onChange={(event) => setOldFirst(event.target.value)} />
              <label htmlFor="owner-change-old-again">Type it again</label>
              <input id="owner-change-old-again" type="text" autoComplete="off" spellCheck={false} placeholder="0x…" value={oldSecond} onChange={(event) => setOldSecond(event.target.value)}
                onPaste={(event) => event.preventDefault()} />
              {(oldFirst || oldSecond) && old.problem && <p role="alert">{old.problem}</p>}
              {oldWallet && removeSteps.length === 0 && escrowData && <p role="status">That wallet holds no escrow roles. Nothing to remove.</p>}
              {oldWallet && removeSteps.length > 0 && (activeChainId !== escrowChainId ? switchButton(escrowChainId, PRODUCTION_CHAIN_REGISTRY.asset.name) : (
                <button type="button" className="secondary-button" disabled={busy} onClick={() => void run(escrowChainId, removeSteps.map((role) => ({
                  label: role === "admin" ? "remove the old wallet's admin role" : "remove the old wallet's reviewer role",
                  send: () => role === "admin"
                    ? writeContractAsync({ address: escrow, abi: escrowAbi, functionName: "revokeRole", args: [DEFAULT_ADMIN_ROLE, oldWallet], chainId: escrowChainId })
                    : writeContractAsync({ address: escrow, abi: escrowAbi, functionName: "setReviewer", args: [oldWallet, false], chainId: escrowChainId }),
                })), "The old wallet no longer has any escrow role.")}>
                  {busy ? "Working…" : `Remove ${shortAddress(oldWallet)}'s escrow roles`}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {progress && <p role="status">{progress}</p>}
      {error && <p role="alert">{error}</p>}
      {chainReads.isError && <p role="alert">The contracts couldn't be read just now. The page tries again every 15 seconds.</p>}
    </section>
  );
}
