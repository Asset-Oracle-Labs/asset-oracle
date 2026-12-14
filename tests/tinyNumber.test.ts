import { test } from "node:test";
import assert from "node:assert/strict";
import { formatTiny, shortTinyInText, shortTinyText } from "../src/utils/tinyNumber.ts";

test("3 or more zeros after the point are counted and written small (owner's notes, 14 Dec 2026)", () => {
  assert.equal(shortTinyText("0.02"), "0.02");
  assert.equal(shortTinyText("0.002"), "0.002");
  assert.equal(shortTinyText("0.0002"), "0.₃2");
  assert.equal(shortTinyText("0.00002"), "0.₄2");
  assert.equal(shortTinyText("0.0000000016065"), "0.₈16065");
  assert.equal(shortTinyText("0.000000000000045"), "0.₁₃45");
});

test("numbers: only below 0.001, digits kept", () => {
  assert.equal(formatTiny(0.00000000119175), "0.₈119175");
  assert.equal(formatTiny(0.0002), "0.₃2");
  assert.equal(formatTiny(0.002), null);
  assert.equal(formatTiny(0.5), null);
  assert.equal(formatTiny(0), null);
  assert.equal(formatTiny(-0.00005), "-0.₄5");
});

test("questions: every tiny number in the text, nothing else", () => {
  assert.equal(shortTinyInText("Will OciCat (OCICAT)'s average price over the next 24 hours be above 0.0000000016065 USD?"),
    "Will OciCat (OCICAT)'s average price over the next 24 hours be above 0.₈16065 USD?");
  assert.equal(shortTinyInText("Will BNB trade above 450 USD?"), "Will BNB trade above 450 USD?");
  assert.equal(shortTinyInText("Will GBP buy less than 1.2895 USD?"), "Will GBP buy less than 1.2895 USD?");
  assert.equal(shortTinyInText("Will it be above $0.0002 or 0.002?"), "Will it be above $0.₃2 or 0.002?");
});
