import { strict as assert } from "node:assert";
import { test } from "node:test";
import { decodeFunctionData, encodeAbiParameters, keccak256, parseAbi } from "viem";
import { TIMELOCK_CALLS, TIMELOCK_GRACE_SECONDS, timelockCallState } from "../src/config/timelockCalls.ts";

const owner = "0x348F4b8CDd0a1167389315bB36bC338310C521c6";
const other = "0x4D9E31B1a14e8F847Cc9FaA786A0f9fccE5bc934";
const call = TIMELOCK_CALLS.mainnet!.calls[0]!;

test("the Match Cards approval is setRequester(Match Cards, true) on Verify V2, as the deploy run printed", () => {
  const decoded = decodeFunctionData({ abi: parseAbi(["function setRequester(address requester, bool enabled)"]), data: call.data });
  assert.equal(decoded.functionName, "setRequester");
  assert.equal(String(decoded.args[0]).toLowerCase(), call.doneWhen.requester.toLowerCase());
  assert.equal(decoded.args[1], true);
  assert.equal(call.target, call.doneWhen.address);
  // The operation id the timelock keys readyAt by.
  const id = keccak256(encodeAbiParameters([{ type: "address" }, { type: "bytes" }, { type: "bytes32" }], [call.target, call.data, call.salt]));
  assert.match(id, /^0x[0-9a-f]{64}$/);
});

test("only the timelock's admin sees it, and only after every read", () => {
  assert.deepEqual(timelockCallState(other, owner, false, 0n, 1000), { kind: "hidden" });
  assert.deepEqual(timelockCallState(undefined, owner, false, 0n, 1000), { kind: "hidden" });
  assert.deepEqual(timelockCallState(owner, owner, undefined, 0n, 1000), { kind: "hidden" });
  assert.deepEqual(timelockCallState(owner, owner, false, undefined, 1000), { kind: "hidden" });
});

test("schedule, wait 48 hours, then carry it out; expired after the grace period; done once approved", () => {
  assert.deepEqual(timelockCallState(owner.toLowerCase(), owner, false, 0n, 1000), { kind: "schedule" });
  assert.deepEqual(timelockCallState(owner, owner, false, 5000n, 1000), { kind: "waiting", readyAt: 5000 });
  assert.deepEqual(timelockCallState(owner, owner, false, 5000n, 5000), { kind: "execute", readyAt: 5000 });
  assert.deepEqual(timelockCallState(owner, owner, false, 5000n, 5000 + TIMELOCK_GRACE_SECONDS + 1), { kind: "expired", readyAt: 5000 });
  assert.deepEqual(timelockCallState(owner, owner, true, 5000n, 1000), { kind: "done" });
});
