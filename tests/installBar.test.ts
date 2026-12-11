import { strict as assert } from "node:assert";
import { test } from "node:test";
import { barTop } from "../src/utils/installBar.ts";

test("the install bar rests on the header line, or near the top once the header scrolls away", () => {
  assert.equal(barTop(64.4), 64);
  assert.equal(barTop(-30), 8);
  assert.equal(barTop(null), 8);
});
