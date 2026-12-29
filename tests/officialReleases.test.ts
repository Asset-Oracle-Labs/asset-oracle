import { test } from "node:test";
import assert from "node:assert/strict";
import { officialReleaseOf, releaseHost } from "../src/utils/officialReleases";
import { sourcePanelLabels } from "../src/utils/dataPanelLabels";
import { regionalSceneLabel, regionalSceneOf } from "../src/utils/regionalScene";

const KNBS = { officialUrl: "https://www.knbs.or.ke/release-calendar/" };
const KENYA_Q = "Will Kenya's inflation for December 2026 be higher than the month before? (KNBS)";

test("Kenya's inflation release gets its own name, tag, source and badge instead of the initials OR", () => {
  const release = officialReleaseOf(KNBS, KENYA_Q);
  assert.equal(release?.topic, "kenya-inflation");
  assert.equal(release?.title, "Kenya Inflation");
  assert.equal(release?.tag, "INFLATION");
  assert.equal(release?.source, "KNBS");
  assert.deepEqual(release?.headline, { label: "Yes if", value: "It rises" });
  const labels = sourcePanelLabels("official-release", "market-outcome", KNBS, KENYA_Q);
  assert.equal(labels?.title, "Kenya Inflation");
  assert.equal(labels?.source, "KNBS");
});

test("any other official release gets the general release badge and its site's name", () => {
  const release = officialReleaseOf({ officialUrl: "https://www.statssa.gov.za/" }, "Will South Africa's jobless rate be above 32%?");
  assert.equal(release?.topic, "official-release");
  assert.equal(release?.subtitle, "statssa.gov.za");
  assert.deepEqual(release?.headline, { label: "Answer", value: "Yes or no" });
  assert.equal(releaseHost("not a link"), "");
});

test("Wealth and award markets keep their own cards", () => {
  assert.equal(officialReleaseOf({ person: "elon-musk", officialUrl: "https://www.forbes.com/profile/elon-musk/" }, "Will Elon Musk be worth more?"), null);
  assert.equal(officialReleaseOf({ cultureTab: "awards", officialUrl: "https://www.grammy.com/" }, "Will Tems win?"), null);
});

test("Grammy markets get the award card with the award named", () => {
  const market = { resolutionRule: { sourceId: "official-release", query: { cultureTab: "awards", officialUrl: "https://www.grammy.com/awards/categories/best-african-music-performance/" } } };
  assert.equal(regionalSceneOf(market), "award");
  assert.equal(regionalSceneLabel(market, "award"), "Awards · Grammys");
  assert.equal(regionalSceneOf({ resolutionRule: { sourceId: "official-release", query: KNBS } }), null);
});
