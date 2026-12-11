import { getAddress, isAddress, type Address } from "viem";

/**
 * Plain checks for handing the mainnet contracts to a new owner wallet (admin page, "Change the owner wallet").
 * Kept free of React so the rules can be tested on their own.
 */

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;
/** OpenZeppelin AccessControl's administrator role (all zeros). */
export const DEFAULT_ADMIN_ROLE = `0x${"0".repeat(64)}` as `0x${string}`;

export function sameAddress(a?: string | null, b?: string | null): boolean {
  return Boolean(a && b && a.toLowerCase() === b.toLowerCase());
}

export function isRealAddress(value?: string | null): value is Address {
  return Boolean(value && isAddress(value, { strict: false }) && !sameAddress(value, ZERO_ADDRESS));
}

export function shortAddress(value?: string | null): string {
  if (!value) return "-";
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export type CheckedAddress = { address?: Address; problem?: string };

/**
 * A wallet address typed twice. Returns the address once both entries are the same real address,
 * otherwise a short problem to show. `notAllowed` lists addresses this step must not use, each with its reason.
 */
export function checkTypedTwice(
  first: string,
  second: string,
  notAllowed: ReadonlyArray<{ address?: string | null; reason: string }> = [],
): CheckedAddress {
  const a = first.trim();
  const b = second.trim();
  if (!a) return { problem: "Type the wallet address." };
  if (!isAddress(a, { strict: false })) return { problem: "That is not a wallet address. It starts with 0x and has 42 characters." };
  if (sameAddress(a, ZERO_ADDRESS)) return { problem: "That is the empty address. Use a real wallet." };
  if (!b) return { problem: "Type the same address a second time to check it." };
  if (!sameAddress(a, b)) return { problem: "The two addresses don't match. Check each character." };
  for (const item of notAllowed) {
    if (sameAddress(a, item.address)) return { problem: item.reason };
  }
  return { address: getAddress(a) };
}

export type OwnershipRead = { owner?: string; pendingOwner?: string; readOk: boolean };

export type OwnershipState =
  | "unread"        // the chain could not be read
  | "yours"         // the connected wallet owns it
  | "offered-to-you"// it waits for the connected wallet to accept
  | "offered"       // offered to some other wallet, waiting for that wallet
  | "owned-by-other";

export function ownershipState(row: OwnershipRead, connected?: string | null): OwnershipState {
  if (!row.readOk) return "unread";
  if (sameAddress(row.pendingOwner, connected)) return "offered-to-you";
  if (sameAddress(row.owner, connected)) return isRealAddress(row.pendingOwner) ? "offered" : "yours";
  if (isRealAddress(row.pendingOwner)) return "offered";
  return "owned-by-other";
}

/** Contracts the connected owner can still offer to `target` (already offered to `target` is skipped). */
export function rowsToOffer<T extends OwnershipRead>(rows: readonly T[], connected?: string | null, target?: string | null): T[] {
  if (!isRealAddress(target) || !connected) return [];
  return rows.filter((row) => row.readOk && sameAddress(row.owner, connected) && !sameAddress(row.pendingOwner, target) && !sameAddress(row.owner, target));
}

/** Contracts waiting for the connected wallet to accept. */
export function rowsToAccept<T extends OwnershipRead>(rows: readonly T[], connected?: string | null): T[] {
  if (!connected) return [];
  return rows.filter((row) => row.readOk && sameAddress(row.pendingOwner, connected));
}

/**
 * Escrow roles of one wallet. The admin role moves in one step (no accept), so it is granted only to an
 * address typed twice, and the old wallet's roles are removed only by a wallet that already holds both roles.
 */
export type EscrowRoles = { admin?: boolean; reviewer?: boolean };

export function escrowGrantSteps(target: EscrowRoles): Array<"admin" | "reviewer"> {
  const steps: Array<"admin" | "reviewer"> = [];
  if (target.reviewer === false) steps.push("reviewer");
  if (target.admin === false) steps.push("admin");
  return steps;
}

/** Removal order: the reviewer role first, then the admin role, so a stop halfway never leaves an admin-less escrow. */
export function escrowRemoveSteps(connected: EscrowRoles, old: EscrowRoles): Array<"reviewer" | "admin"> {
  if (connected.admin !== true || connected.reviewer !== true) return [];
  const steps: Array<"reviewer" | "admin"> = [];
  if (old.reviewer === true) steps.push("reviewer");
  if (old.admin === true) steps.push("admin");
  return steps;
}

export type FeeRow = OwnershipRead & { kind: string; treasury?: string; rewardPool?: string };

/**
 * Fee contracts whose future fees the connected owner can point at `feeWallet`.
 * Skips contracts it doesn't own, ones already paying `feeWallet`, and Markets rows whose validator reward
 * pool couldn't be read (their setter sets both, so the pool must be passed back unchanged).
 */
export function rowsToPointFees<T extends FeeRow>(rows: readonly T[], connected?: string | null, feeWallet?: string | null): T[] {
  if (!isRealAddress(feeWallet) || !connected) return [];
  return rows.filter((row) => row.kind !== "verify"
    && row.readOk
    && sameAddress(row.owner, connected)
    && isRealAddress(row.treasury)
    && !sameAddress(row.treasury, feeWallet)
    && (row.kind !== "market" || isRealAddress(row.rewardPool)));
}
