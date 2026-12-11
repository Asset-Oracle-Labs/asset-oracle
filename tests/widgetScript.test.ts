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

async function renderedHref(siteUrl: string, market: Record<string, unknown>): Promise<string> {
  const js = widgetScript("https://api.example.org", siteUrl);
  let shadowHtml = "";
  const shadow = {
    set innerHTML(value: string) {
      shadowHtml = value;
    },
    get innerHTML() {
      return shadowHtml;
    },
  };
  const script = {
    src: `${siteUrl}/widget.js`,
    parentNode: { insertBefore() {} },
    nextSibling: null,
    getAttribute: (name: string) => (name === "data-market" ? "14" : null),
  };
  const fakeDocument = {
    createElement: () => ({ attachShadow: () => shadow }),
    querySelectorAll: () => [script],
  };
  let resolveDrawn: () => void = () => {};
  const drawn = new Promise<void>((resolve) => {
    resolveDrawn = resolve;
  });
  const fakeFetch = () =>
    Promise.resolve({ ok: true, json: () => Promise.resolve(market) }).finally(() => setTimeout(resolveDrawn, 0));
  new Function("document", "fetch", "setInterval", js)(fakeDocument, fakeFetch, () => 0);
  await drawn;
  const match = /<a class='a' href='([^']*)'/.exec(shadowHtml);
  assert.ok(match, `no market link in: ${shadowHtml}`);
  return match[1];
}

const baseMarket = { marketId: 14, question: "Will it?", yesPercent: 60, status: "OPEN", closesAt: "2099-01-01T00:00:00Z" };

test("the widget opens https market links from the API", async () => {
  const href = await renderedHref("https://assetoracleapp.xyz", { ...baseMarket, url: "https://assetoracleapp.xyz/markets/14" });
  assert.equal(href, "https://assetoracleapp.xyz/markets/14");
});

test("the widget never renders a javascript: or data: market link", async () => {
  for (const url of ["javascript:alert(1)", " JavaScript:alert(1)", "data:text/html,hi", "http://evil.example/x"]) {
    const href = await renderedHref("https://assetoracleapp.xyz", { ...baseMarket, url });
    assert.equal(href, "https://assetoracleapp.xyz/markets/14", `url ${url}`);
  }
});

test("the widget falls back to the site's market page when the API gives no link", async () => {
  const href = await renderedHref("https://assetoracleapp.xyz", baseMarket);
  assert.equal(href, "https://assetoracleapp.xyz/markets/14");
});
