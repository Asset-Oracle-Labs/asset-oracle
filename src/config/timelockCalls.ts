import type { Address, Hex } from "viem";

/**
 * Owner changes that go through the owner timelock on mainnet: scheduled now, carried out 48 hours later, within the
 * 14 days after that. Each call's target, data and salt are exactly what the deploy run printed, so the operation id
 * matches. Remove an entry once it is done.
 */
export type TimelockCall = { label: string; target: Address; data: Hex; salt: Hex; doneWhen: { address: Address; requester: Address } };
export type TimelockCalls = { timelock: Address; calls: ReadonlyArray<TimelockCall> };

export const TIMELOCK_CALLS: Record<string, TimelockCalls | undefined> = {
  mainnet: {
    timelock: "0xB49a0805c190D8d10837db9935815fCf7Be054b5",
    calls: [
      {
        // Deploy Match Cards (Asset Chain mainnet), run 52101264344: Verify V2 setRequester(Match Cards, true).
        label: "Approve Match Cards on Verify",
        target: "0xf0DB0862885b34D392fAE9230c2DaCdCE31629D8",
        data: "0xfe6ec4ed00000000000000000000000054803aa3becb20c677fb20188eb9292032d3e9140000000000000000000000000000000000000000000000000000000000000001",
        salt: "0x94488a50fcfa9f7365ce5baa1e944ca9dafd60386f974ed30117c1f994496c85",
        doneWhen: { address: "0xf0DB0862885b34D392fAE9230c2DaCdCE31629D8", requester: "0x54803aA3becB20c677FB20188eB9292032D3e914" },
      },
    ],
  },
};

/** The timelock's grace period: a scheduled call can be carried out up to 14 days after it becomes ready. */
export const TIMELOCK_GRACE_SECONDS = 14 * 24 * 3600;

export type TimelockCallState =
  | { kind: "hidden" }
  | { kind: "done" }
  | { kind: "schedule" }
  | { kind: "waiting"; readyAt: number }
  | { kind: "execute"; readyAt: number }
  | { kind: "expired"; readyAt: number };

const same = (a?: string | null, b?: string | null) => Boolean(a && b && a.toLowerCase() === b.toLowerCase());

/**
 * Pure: what one call's row shows. Only the timelock's admin sees it. readyAt is the timelock's readyAt(operationId)
 * in seconds (0 when not scheduled); now is the chain's time in seconds.
 */
export function timelockCallState(wallet: string | undefined, timelockAdmin: string | null | undefined, done: boolean | undefined,
  readyAt: bigint | undefined, now: number): TimelockCallState {
  if (!wallet || !timelockAdmin || !same(wallet, timelockAdmin) || done === undefined || readyAt === undefined) return { kind: "hidden" };
  if (done) return { kind: "done" };
  const at = Number(readyAt);
  if (at === 0) return { kind: "schedule" };
  if (now < at) return { kind: "waiting", readyAt: at };
  if (now > at + TIMELOCK_GRACE_SECONDS) return { kind: "expired", readyAt: at };
  return { kind: "execute", readyAt: at };
}
