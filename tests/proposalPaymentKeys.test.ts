import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeAbiParameters, keccak256, stringToHex } from "viem";
import { proposalPaymentKeys } from "../src/config/proposalEscrow.ts";

test("proposal escrow: the live escrow's key and escrow V2's paymentKey(payer, id)", () => {
  const payer = "0x1111111111111111111111111111111111111111";
  const proposalId = "6a0b2f6e-31f4-4f43-9c2c-1d5f2a7f0b11";
  const id = keccak256(stringToHex(proposalId));
  const [v1, v2] = proposalPaymentKeys(payer, proposalId);
  assert.equal(v1, id);
  assert.equal(v2, keccak256(encodeAbiParameters([{ type: "address" }, { type: "bytes32" }], [payer, id])));
});
