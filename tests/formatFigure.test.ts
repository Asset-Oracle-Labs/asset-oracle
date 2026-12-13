import { test } from "node:test";
import assert from "node:assert/strict";
import { formatFigure } from "../src/utils/formatFigure.ts";

test("tiny figures keep their digits; ordinary ones read as before", () => {
  assert.equal(formatFigure(0.00000000119175), "0.00000000119175");
  assert.equal(formatFigure(63.6), "63.6");
  assert.equal(formatFigure(1.2895), "1.2895");
  assert.equal(formatFigure(540000), "540,000");
});
