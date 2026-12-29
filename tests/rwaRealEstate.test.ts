import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { brandLogoFor } from "../src/utils/brandLogos.ts";
import { economicDataTopicOf } from "../src/utils/economicTopics.ts";
import { sourcePanelLabels } from "../src/utils/dataPanelLabels.ts";

test("the RWA markets added on 29 Dec 2026 each have a picture, a name and a tag", () => {
  for (const [series, topic, title] of [["CSUSHPINSA", "home-prices", "US Home Prices"], ["HOUST", "housing-starts", "US Housing Starts"], ["HSN1F", "new-home-sales", "US New Home Sales"]] as const) {
    assert.equal(economicDataTopicOf(series), topic);
    assert.ok(existsSync(`public/economics/${topic}.webp`), topic);
    const labels = sourcePanelLabels("fred", "observations.0.value", { seriesId: series });
    assert.equal(labels?.title, title);
    assert.ok(labels?.tag);
  }
  for (const [symbol, file, title] of [["WTGXX", "wisdomtree-wtgxx", "WisdomTree WTGXX"], ["USTB", "superstate-ustb", "Superstate USTB"]] as const) {
    const logo = brandLogoFor({ sourceId: "rwapipe", metric: "total_tvl", query: { fundSymbol: symbol } });
    assert.equal(logo?.url, `/logos/${file}.webp`);
    assert.ok(existsSync(`public/logos/${file}.webp`), file);
    assert.equal(sourcePanelLabels("rwapipe", "total_tvl", { fundSymbol: symbol })?.title, title);
  }
});

test("a half-step line shows as written in the question (2.15%, not 2.2%)", () => {
  for (const series of ["CSUSHPINSA", "CPIAUCNS", "CPILFENS", "PPIFIS", "RSAFS", "INDPRO"]) {
    assert.equal(sourcePanelLabels("fred", "observations.0.value", { seriesId: series })?.format?.(2.15), "2.15%", series);
  }
});
