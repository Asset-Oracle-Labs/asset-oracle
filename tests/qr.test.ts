import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeQr } from "../src/utils/qr.ts";

test("QR codes have the right size and finder patterns", () => {
  const small = encodeQr("hi");
  assert.equal(small.length, 21);
  const link = encodeQr("https://testnet.assetoracleapp.xyz/markets/12?ref=AB12CD");
  assert.ok(link.length >= 29 && link.length <= 57);
  // Top-left finder: dark ring, light ring, dark centre.
  assert.equal(link[0][0], true);
  assert.equal(link[1][1], false);
  assert.equal(link[3][3], true);
  // Version 7+ codes (long text) still encode.
  assert.equal(encodeQr("x".repeat(200)).length, 57);
});
