import { strict as assert } from "node:assert";
import { test } from "node:test";
import { TIMELOCK_HANDOVERS, timelockHandoverState } from "../src/config/timelockHandover.ts";

const handover = TIMELOCK_HANDOVERS.mainnet!;
const owner = "0x348F4b8CDd0a1167389315bB36bC338310C521c6";
const deployer = "0x4D9E31B1a14e8F847Cc9FaA786A0f9fccE5bc934";
const tl = handover.timelock;
const waitingAll = handover.contracts.map(() => ({ pendingOwner: tl.toLowerCase(), owner: deployer }));

test("mainnet lists the 16 contracts from the 26 Dec deploy and Match Cards from 27 Dec, each once", () => {
  assert.equal(handover.contracts.length, 17);
  assert.equal(new Set(handover.contracts.map((c) => c.address.toLowerCase())).size, 17);
  assert.equal(handover.contracts.at(-1)?.address, "0x54803aA3becB20c677FB20188eB9292032D3e914");
});

test("only the timelock's admin sees the button, and it accepts every waiting contract in order", () => {
  assert.deepEqual(timelockHandoverState(handover, deployer, owner, waitingAll), { kind: "not-admin" });
  assert.deepEqual(timelockHandoverState(handover, undefined, owner, waitingAll), { kind: "hidden" });
  const ready = timelockHandoverState(handover, owner.toLowerCase(), owner, waitingAll);
  assert.equal(ready.kind, "ready");
  assert.deepEqual(ready.kind === "ready" && ready.waiting, handover.contracts.map((c) => c.address));
});

test("skips contracts already accepted, and reports done when all are", () => {
  const some = waitingAll.map((r, i) => (i < 5 ? { pendingOwner: "0x0000000000000000000000000000000000000000", owner: tl } : r));
  const state = timelockHandoverState(handover, owner, owner, some);
  assert.equal(state.kind === "ready" && state.waiting.length, 12);
  assert.deepEqual(timelockHandoverState(handover, owner, owner, handover.contracts.map(() => ({ pendingOwner: null, owner: tl }))), { kind: "done" });
});

test("stops if any contract is offered to someone other than the timelock", () => {
  const wrong = waitingAll.map((r, i) => (i === 3 ? { pendingOwner: deployer, owner: deployer } : r));
  assert.equal(timelockHandoverState(handover, owner, owner, wrong).kind, "unexpected");
});

test("waits for every read before showing anything", () => {
  assert.deepEqual(timelockHandoverState(handover, owner, owner, waitingAll.slice(0, 3)), { kind: "hidden" });
});
