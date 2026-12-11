import { strict as assert } from "node:assert";
import test from "node:test";
import { RIPPLE_TARGETS, rippleGeometry } from "../src/utils/tapRipple.ts";

test("the ripple is centred on the finger and covers the whole tapped item", () => {
  const box = { left: 100, top: 50, width: 200, height: 40 };
  const ripple = rippleGeometry(box, 150, 70);
  assert.equal(Math.round(ripple.size), 440);
  assert.equal(Math.round(ripple.left + ripple.size / 2), 50);
  assert.equal(Math.round(ripple.top + ripple.size / 2), 20);
});

test("buttons, links, cards and tabs get the ripple", () => {
  for (const name of ["button", "a[href]", "[role='tab']", ".market-card", ".regional-card"]) assert.ok(RIPPLE_TARGETS.includes(name));
});
