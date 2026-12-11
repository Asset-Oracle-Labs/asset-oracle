import test from "node:test";
import assert from "node:assert/strict";
import { widgetScript } from "../src/widget/widgetScript";

test("the widget script points at this network's API and site, and escapes market text", () => {
  const js = widgetScript("https://api.example.org/", "https://assetoracleapp.xyz/");
  assert.ok(js.includes('var API = "https://api.example.org", SITE = "https://assetoracleapp.xyz"'));
  assert.ok(js.includes("/api/widget/market/"));
  assert.ok(js.includes("attachShadow"));
  assert.ok(js.includes("function esc("));
  assert.doesNotThrow(() => new Function(js));
});
