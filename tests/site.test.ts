import { test } from "node:test";
import assert from "node:assert/strict";
import { mailtoLink } from "../src/config/site.ts";

test("a mail link carries the address and an encoded subject", () => {
  assert.equal(mailtoLink("API early access", "team@example.com"), "mailto:team@example.com?subject=API%20early%20access");
});

test("no link is made when the contact address is empty", () => {
  assert.equal(mailtoLink("Support", ""), null);
  assert.equal(mailtoLink("Support", "   "), null);
});
