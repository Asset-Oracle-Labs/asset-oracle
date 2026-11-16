import { test } from "node:test";
import assert from "node:assert/strict";
import { bundledTokenLogo } from "../src/utils/tokenLogos.ts";

test("the three Asset Chain tokens have bundled logos, whatever the address case", () => {
  assert.equal(bundledTokenLogo({ tokenAddress: "0x02afe9989D86a0357fbb238579FE035dc17BcAB0" })?.logoUrl, "/tokens/xrwa.svg");
  assert.equal(bundledTokenLogo({ tokenAddress: "0xf20f989CAf263C513f9183B4Fed88F14Fc04c8dB" })?.name, "Shalom");
  assert.equal(bundledTokenLogo({ tokenAddress: "0xEc6943BB984AED25eC96986898721a7f8aB6212E" })?.logoUrl, "/tokens/wnt.svg");
});

test("an unknown token or no query has no bundled logo", () => {
  assert.equal(bundledTokenLogo({ tokenAddress: "0x0000000000000000000000000000000000000001" }), null);
  assert.equal(bundledTokenLogo(null), null);
});
