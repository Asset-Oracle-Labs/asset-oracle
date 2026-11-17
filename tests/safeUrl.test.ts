import assert from "node:assert/strict";
import { test } from "node:test";
import { safeHttpUrl } from "../src/utils/safeUrl.ts";

test("http and https sources are kept", () => {
  assert.equal(safeHttpUrl("https://www.coingecko.com/en/coins/bitcoin"), "https://www.coingecko.com/en/coins/bitcoin");
  assert.equal(safeHttpUrl("http://example.com/data"), "http://example.com/data");
  assert.equal(safeHttpUrl("  https://fred.stlouisfed.org/series/DFF  "), "https://fred.stlouisfed.org/series/DFF");
});

test("a bare domain becomes an https link", () => {
  assert.equal(safeHttpUrl("Firescreener.com"), "https://firescreener.com/");
});

test("script and other non-web schemes are refused", () => {
  assert.equal(safeHttpUrl("javascript:alert(1)"), null);
  assert.equal(safeHttpUrl("JavaScript:alert(1)"), null);
  assert.equal(safeHttpUrl("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(safeHttpUrl("vbscript:msgbox(1)"), null);
  assert.equal(safeHttpUrl("file:///etc/passwd"), null);
});

test("empty, spaced or host-less values are refused", () => {
  assert.equal(safeHttpUrl(""), null);
  assert.equal(safeHttpUrl(null), null);
  assert.equal(safeHttpUrl(undefined), null);
  assert.equal(safeHttpUrl("https://exa mple.com"), null);
  assert.equal(safeHttpUrl("localhost"), null);
});
