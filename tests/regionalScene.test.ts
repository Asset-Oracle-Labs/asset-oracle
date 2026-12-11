import { strict as assert } from "node:assert";
import { test } from "node:test";
import { regionalSceneLabel, regionalSceneOf } from "../src/utils/regionalScene.ts";

const market = (sourceId: string, query: Record<string, unknown>) => ({ resolutionRule: { sourceId, query } });

test("each Regional source gets its own banner and label", () => {
  assert.equal(regionalSceneOf(market("open-meteo", { kind: "precipitation", city: "Lagos" })), "rain");
  assert.equal(regionalSceneOf(market("open-meteo", { kind: "temperature_max", city: "Kano" })), "heat");
  assert.equal(regionalSceneOf(market("open-meteo", { kind: "pm2_5", city: "Cairo" })), "air");
  assert.equal(regionalSceneOf(market("open-meteo", { kind: "wave_height", city: "the Lagos coast" })), "waves");
  assert.equal(regionalSceneOf(market("open-meteo", { kind: "river_discharge", city: "Lokoja" })), "river");
  assert.equal(regionalSceneOf(market("usgs", { region: "Africa" })), "quake");
  assert.equal(regionalSceneOf(market("nasa-firms", { country: "NGA" })), "fire");
  assert.equal(regionalSceneOf(market("wikipedia", { article: "Burna_Boy" })), "wiki");
  assert.equal(regionalSceneOf(market("coingecko", {})), null);
  assert.equal(regionalSceneLabel(market("open-meteo", { kind: "precipitation", city: "Lagos" }), "rain"), "Rain · Lagos");
  assert.equal(regionalSceneLabel(market("open-meteo", { kind: "wave_height", city: "the Lagos coast" }), "waves"), "Waves · Lagos coast");
  assert.equal(regionalSceneLabel(market("usgs", {}), "quake"), "Earthquakes · World");
  assert.equal(regionalSceneLabel(market("nasa-firms", { country: "NGA" }), "fire"), "Wildfires · Nigeria");
  assert.equal(regionalSceneLabel(market("wikipedia", {}), "wiki"), "Wikipedia · Most read");
});
