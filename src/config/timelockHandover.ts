import type { Address } from "viem";

/**
 * The next contract set on Asset Chain mainnet (deployed 26 Dec 2026, run 51991089321). Every contract below offered its
 * ownership to the owner timelock; the owner wallet (the timelock's admin) accepts them all in one call,
 * `acceptOwnerships(targets)`. Match Cards (27 Dec 2026, run 52101264344) joined the list later. Remove the list once
 * the hand-over is done.
 */
export type TimelockHandover = { timelock: Address; contracts: ReadonlyArray<{ label: string; address: Address }> };

export const TIMELOCK_HANDOVERS: Record<string, TimelockHandover | undefined> = {
  mainnet: {
    timelock: "0xB49a0805c190D8d10837db9935815fCf7Be054b5",
    contracts: [
      { label: "Rewards pot", address: "0xAE0242134B1B9cCc58639af0B6D31a74750Fb001" },
      { label: "Verify V2", address: "0xf0DB0862885b34D392fAE9230c2DaCdCE31629D8" },
      { label: "Markets V7", address: "0x2a6f4131c498A9ab0d87f282cAD0d09Ac155D8Be" },
      { label: "Position exchange V2", address: "0xd12D6D523a17CD4DFE6B3f19a22Bc0c8D92A5B5B" },
      { label: "Parlay V2", address: "0xa95fDd36a5eE22F95c73015E367382aa988fc1eC" },
      { label: "Quick Rounds BTC", address: "0x79CC9d072c33481A35E1cC2038eA1c2d5b2D473C" },
      { label: "Quick Rounds ETH", address: "0x309853c4F6C5aA700127550fBC446034b07c7757" },
      { label: "Quick Rounds Gold", address: "0x88c1101Eb9fB7441b9805A8d197E23c33635A7a3" },
      { label: "Quick Rounds SOL", address: "0x737a52bD28332927eD2D5E1174DC635fBFdDF6e0" },
      { label: "Quick Rounds BNB", address: "0xACd6e80087FE07da5ca867Db3d749cEf083E8092" },
      { label: "Quick Rounds Zcash", address: "0x400979e4F27466E723a91649D943A283f00857e6" },
      { label: "Quick Rounds HYPE", address: "0x694dEEE681f34Ad3d7562D2519c922B9e25506eC" },
      { label: "Quick Rounds XRP", address: "0xE9D9c4210B0b358Eee5eFb6F5B0416842Cadc8A9" },
      { label: "Quick Rounds Pi", address: "0x447cC4554CD0E77D475817731a68a32570CC4337" },
      { label: "Quick Rounds RWA (paused, Soon)", address: "0x5a81a2cFD59Bd6322e0628cF4550bB208E0f3e34" },
      { label: "Agent Allowance", address: "0x7b9e7089110204F74Fe97e9202CDE12Aa0334b3B" },
      // Added 27 Dec 2026, run 52101264344.
      { label: "Match Cards", address: "0x54803aA3becB20c677FB20188eB9292032D3e914" },
    ],
  },
};

const same = (a?: string | null, b?: string | null) => Boolean(a && b && a.toLowerCase() === b.toLowerCase());

export type HandoverRead = { pendingOwner?: string | null; owner?: string | null };
export type HandoverState =
  | { kind: "hidden" }
  | { kind: "not-admin" }
  | { kind: "ready"; waiting: Address[]; accepted: number }
  | { kind: "done" }
  | { kind: "unexpected"; problem: string };

/**
 * Pure: what the panel shows. Only the timelock's admin may accept. "ready" lists the contracts still waiting for the
 * timelock, in the deploy order; a contract owned or offered to anyone else stops the panel, so a wrong list can't be
 * accepted by mistake.
 */
export function timelockHandoverState(
  handover: TimelockHandover | undefined,
  wallet: string | undefined,
  timelockAdmin: string | null | undefined,
  reads: ReadonlyArray<HandoverRead | undefined>,
): HandoverState {
  if (!handover || handover.contracts.length === 0 || !wallet || !timelockAdmin) return { kind: "hidden" };
  if (!same(wallet, timelockAdmin)) return { kind: "not-admin" };
  if (reads.length !== handover.contracts.length || reads.some((r) => !r)) return { kind: "hidden" };
  const waiting: Address[] = [];
  let accepted = 0;
  for (let i = 0; i < handover.contracts.length; i++) {
    const item = handover.contracts[i];
    const read = reads[i]!;
    if (same(read.owner, handover.timelock)) { accepted++; continue; }
    if (same(read.pendingOwner, handover.timelock)) { waiting.push(item.address); continue; }
    return { kind: "unexpected", problem: `${item.label} is not waiting for the timelock. Don't accept; ask for a check first.` };
  }
  return waiting.length === 0 ? { kind: "done" } : { kind: "ready", waiting, accepted };
}
