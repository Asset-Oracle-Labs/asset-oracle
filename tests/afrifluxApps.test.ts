import { test } from "node:test";
import assert from "node:assert/strict";
import { brandLogoFor } from "../src/utils/brandLogos.ts";
import { regionalGroupOf } from "../src/utils/marketGroups.ts";

test("AfriFlux app markets sit under Regional → Stablecoin Apps with the product's own round logo", () => {
  const market = { question: "Will Quidax take in more than $512,000 in stablecoins on Thursday 10 December?", resolutionRule: { sourceId: "afriflux", query: { venue: "Quidax" } } };
  assert.equal(regionalGroupOf(market as Parameters<typeof regionalGroupOf>[0]), "apps");
  for (const venue of ["Azza", "Busha", "Monica", "Luno", "Roqqu", "Raenest", "Quidax", "Spenda", "HyperFX", "Flutterwave", "Obiex", "Grey Finance"]) {
    const logo = brandLogoFor({ sourceId: "afriflux", metric: "inflow_usd", query: { venue } });
    assert.ok(logo, venue);
    assert.match(logo!.url, /^\/logos\/[a-z]+\.webp$/);
  }
  assert.equal(brandLogoFor({ sourceId: "afriflux", metric: "wallets", query: { venue: "Some New App" } }), null);
});
