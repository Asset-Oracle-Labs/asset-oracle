import { test } from "node:test";
import assert from "node:assert/strict";
import { appFlowModelOf, appInitials, compactDollars } from "../src/utils/appFlow.ts";
import { brandLogoFor } from "../src/utils/brandLogos.ts";

test("an app's own weekly market gets a banner with its logo and last week's money in (owner, 14 Dec 2026)", () => {
  const model = appFlowModelOf({ sourceId: "afriflux", metric: "inflow_usd", targetValue: 2_910_000, query: { venue: "Spenda", snapshot: { value: 2_910_000 } } });
  assert.equal(model?.kind, "single");
  if (model?.kind !== "single") return;
  assert.equal(model.app.name, "Spenda");
  assert.equal(model.app.logo?.url, "/logos/spenda.webp");
  assert.equal(model.line, 2_910_000);
  assert.equal(compactDollars(model.line!), "$2.91M");
  // With no target on the rule, the snapshot the bot took when it opened the market gives the line.
  const fromSnapshot = appFlowModelOf({ sourceId: "afriflux", metric: "inflow_usd", query: { venue: "Busha", snapshot: { value: 416_000 } } });
  assert.equal(fromSnapshot?.kind === "single" ? fromSnapshot.line : undefined, 416_000);
});

test("a race shows both apps' logos side by side", () => {
  const model = appFlowModelOf({ sourceId: "afriflux", metric: "inflow_lead", targetValue: 0, query: { venue: "Monica", versusVenue: "Quidax" } });
  assert.equal(model?.kind, "race");
  if (model?.kind !== "race") return;
  assert.equal(model.app.logo?.url, "/logos/monica.webp");
  assert.equal(model.versus.logo?.url, "/logos/quidax.webp");
});

test("every weekly app has a logo; an app without one shows its initials; other markets get no banner", () => {
  for (const venue of ["Spenda", "Obiex", "Grey Finance", "Busha", "Monica", "Quidax"]) {
    assert.ok(brandLogoFor({ sourceId: "afriflux", metric: "inflow_usd", query: { venue } }), venue);
  }
  assert.equal(brandLogoFor({ sourceId: "afriflux", query: { venue: "Grey Finance" } })?.url, "/logos/greyfinance.webp");
  const unknown = appFlowModelOf({ sourceId: "afriflux", metric: "inflow_usd", query: { venue: "Some New App" } });
  assert.equal(unknown?.kind === "single" ? unknown.app.logo : "missing", null);
  assert.equal(appInitials("Grey Finance"), "GF");
  assert.equal(appInitials("Spenda"), "SP");
  assert.equal(appFlowModelOf({ sourceId: "coingecko", query: { coinId: "bitcoin" } }), null);
  assert.equal(appFlowModelOf({ sourceId: "afriflux", query: {} }), null);
  assert.equal(appFlowModelOf(null), null);
  assert.equal(compactDollars(416_000), "$416K");
  assert.equal(compactDollars(12_300_000_000), "$12.3B");
});
